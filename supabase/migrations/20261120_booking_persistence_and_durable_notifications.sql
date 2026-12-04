-- ==============================================================================
-- SUNVILOZ CLEAN CARE — BOOKING PERSISTENCE, IDEMPOTENCY & DURABLE NOTIFICATIONS
-- Migration: 20261120_booking_persistence_and_durable_notifications.sql
-- Purpose:
--   1. Upgrade public.complete_customer_lead (keeping all 22 existing parameters
--      and JSONB return shape 100% backward-compatible) to persist:
--      number_of_tanks, building_type, tank_location, estimated_price,
--      number_of_flats, house_number, road_number, thana, postcode, landmark,
--      capacity_unknown, is_abandoned = false, completion_step = 5, and
--      idempotency_key.
--   2. Automatically enforce number_of_tanks = 2 when both overhead & reserve
--      tanks are selected if caller passes < 2 or omits the count.
--   3. Always return the effective ownership_token on BOTH fresh bookings AND
--      draft-completion updates (preserving hashed lead_token_hash storage and
--      legacy lead protection).
--   4. Enforce idempotency on p_idempotency_key (including concurrent race guard)
--      so double clicks and retries never create duplicate bookings.
--   5. Atomically enqueue a durable 'pending' record in public.lead_notifications
--      inside a non-fatal sub-block so notifications survive immediate page close
--      and NEVER fail or roll back a saved customer lead.
--   6. Add service_role-only public.get_due_lead_notifications() for durable
--      background retry/drain via /api/leads/notify?cron=1.
-- ==============================================================================

-- 1. Ensure required columns & unique partial idempotency index exist on public.leads
DO $$
BEGIN
    ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS number_of_tanks INTEGER DEFAULT 1;
    ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS building_type TEXT;
    ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS tank_location TEXT;
    ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS number_of_flats TEXT;
    ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS estimated_price NUMERIC;
    ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS lead_token_hash TEXT;
    ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS idempotency_key TEXT;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_leads_idempotency_key
    ON public.leads (idempotency_key)
    WHERE idempotency_key IS NOT NULL;

-- 2. Drop prior 22-parameter overload cleanly so PostgREST resolves unambiguous RPC calls
DROP FUNCTION IF EXISTS public.complete_customer_lead(
    UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT,
    BOOLEAN, BOOLEAN, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT
);

-- 3. Upgraded public.complete_customer_lead (22 existing params + 11 optional trailing params)
CREATE OR REPLACE FUNCTION public.complete_customer_lead(
    p_lead_id UUID DEFAULT NULL,
    p_customer_name TEXT DEFAULT NULL,
    p_phone TEXT DEFAULT NULL,
    p_whatsapp TEXT DEFAULT NULL,
    p_email TEXT DEFAULT NULL,
    p_area TEXT DEFAULT 'Dhaka',
    p_address TEXT DEFAULT NULL,
    p_service_type TEXT DEFAULT 'Water Tank Cleaning',
    p_tank_type TEXT DEFAULT NULL,
    p_tank_capacity TEXT DEFAULT NULL,
    p_floors TEXT DEFAULT NULL,
    p_flats TEXT DEFAULT NULL,
    p_additional_pipeline BOOLEAN DEFAULT false,
    p_additional_amc BOOLEAN DEFAULT false,
    p_preferred_date TEXT DEFAULT NULL,
    p_preferred_time TEXT DEFAULT NULL,
    p_message TEXT DEFAULT NULL,
    p_source TEXT DEFAULT 'Website Booking Form',
    p_utm_source TEXT DEFAULT NULL,
    p_utm_medium TEXT DEFAULT NULL,
    p_utm_campaign TEXT DEFAULT NULL,
    p_ownership_token TEXT DEFAULT NULL,
    p_number_of_tanks INT DEFAULT NULL,
    p_building_type TEXT DEFAULT NULL,
    p_tank_location TEXT DEFAULT NULL,
    p_estimated_price NUMERIC DEFAULT NULL,
    p_idempotency_key TEXT DEFAULT NULL,
    p_house_number TEXT DEFAULT NULL,
    p_road_number TEXT DEFAULT NULL,
    p_thana TEXT DEFAULT NULL,
    p_postcode TEXT DEFAULT NULL,
    p_landmark TEXT DEFAULT NULL,
    p_capacity_unknown BOOLEAN DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_lead RECORD;
    v_existing RECORD;
    v_clean_phone TEXT;
    v_clean_name TEXT;
    v_clean_idem TEXT;
    v_clean_token TEXT;
    v_final_id UUID := p_lead_id;
    v_final_lead_number TEXT;
    v_token TEXT;
    v_token_hash TEXT;
    v_effective_tanks INT;
    v_tank_hint TEXT;
    v_is_update BOOLEAN := false;
    v_is_admin BOOLEAN := false;
    v_now TIMESTAMPTZ := now();
BEGIN
    v_clean_name := COALESCE(NULLIF(trim(COALESCE(p_customer_name, '')), ''), 'Website Visitor');
    v_clean_phone := regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g');
    v_clean_idem := NULLIF(trim(COALESCE(p_idempotency_key, '')), '');
    v_clean_token := NULLIF(trim(COALESCE(p_ownership_token, '')), '');

    IF auth.uid() IS NOT NULL THEN
        SELECT public.is_admin(auth.uid()) INTO v_is_admin;
    END IF;

    -- Derive authoritative tank count: guarantee >= 2 when both overhead & reserve tanks are selected
    v_tank_hint := lower(COALESCE(p_tank_type, '') || ' ' || COALESCE(p_service_type, ''));
    IF p_number_of_tanks IS NOT NULL AND p_number_of_tanks >= 1 THEN
        v_effective_tanks := LEAST(p_number_of_tanks, 50);
        IF v_effective_tanks < 2 AND (
            v_tank_hint ~ '(both|উভয়|উভয়|combo|ছাদ\s*\+\s*রিজার্ভার|ছাদ\s*\+\s*নিচ|overhead.*underground|overhead.*reserve)'
        ) THEN
            v_effective_tanks := 2;
        END IF;
    ELSIF v_tank_hint ~ '(both|উভয়|উভয়|combo|ছাদ\s*\+\s*রিজার্ভার|ছাদ\s*\+\s*নিচ|overhead.*underground|overhead.*reserve)' THEN
        v_effective_tanks := 2;
    ELSE
        v_effective_tanks := 1;
    END IF;

    -- 1. Idempotency check: prevent duplicate submissions on double clicks & retries
    IF v_clean_idem IS NOT NULL THEN
        SELECT * INTO v_existing
        FROM public.leads
        WHERE idempotency_key = v_clean_idem
        LIMIT 1;

        IF FOUND THEN
            -- Already completed booking -> return existing row idempotently without modifying or duplicating
            IF COALESCE(v_existing.is_abandoned, false) = false
               AND lower(COALESCE(v_existing.status, '')) <> 'incomplete' THEN
                RETURN jsonb_build_object(
                    'success', true,
                    'id', v_existing.id,
                    'lead_number', v_existing.lead_number,
                    'ownership_token', v_clean_token,
                    'is_updated', false,
                    'is_duplicate_prevented', true,
                    'status', v_existing.status
                );
            END IF;

            -- Existing incomplete draft created with same idempotency_key -> promote it cleanly
            IF v_final_id IS NULL THEN
                v_final_id := v_existing.id;
            END IF;
        END IF;
    END IF;

    -- 2. Draft completion path: verify existence, legacy protection, and ownership token hash
    IF v_final_id IS NOT NULL THEN
        SELECT * INTO v_lead
        FROM public.leads
        WHERE id = v_final_id;

        IF FOUND THEN
            v_is_update := true;
            v_final_lead_number := v_lead.lead_number;

            IF NOT v_is_admin THEN
                IF v_lead.lead_token_hash IS NULL THEN
                    RAISE EXCEPTION 'Anonymous completion is not permitted on legacy records. Please contact support.';
                END IF;

                IF v_clean_token IS NULL OR length(v_clean_token) < 16 THEN
                    RAISE EXCEPTION 'Ownership token is required to complete this lead.';
                END IF;

                IF v_lead.lead_token_hash != encode(sha256(v_clean_token::bytea), 'hex') THEN
                    RAISE EXCEPTION 'Unauthorized: Invalid lead ownership token.';
                END IF;

                IF v_lead.status IN ('Confirmed', 'Booked', 'Completed') THEN
                    RETURN jsonb_build_object(
                        'success', true,
                        'id', v_lead.id,
                        'lead_number', v_lead.lead_number,
                        'ownership_token', v_clean_token,
                        'message', 'Lead already finalized.',
                        'is_updated', false,
                        'is_duplicate_prevented', true,
                        'status', v_lead.status
                    );
                END IF;
            END IF;

            -- Preserve verified caller ownership token in return payload
            v_token := v_clean_token;

            UPDATE public.leads
            SET
                customer_name = COALESCE(NULLIF(v_clean_name, ''), customer_name),
                phone = COALESCE(NULLIF(trim(COALESCE(p_phone, '')), ''), phone),
                whatsapp = COALESCE(NULLIF(trim(COALESCE(p_whatsapp, '')), ''), COALESCE(NULLIF(trim(COALESCE(p_phone, '')), ''), whatsapp)),
                email = COALESCE(NULLIF(trim(COALESCE(p_email, '')), ''), email),
                area = COALESCE(NULLIF(trim(COALESCE(p_area, '')), ''), area),
                house_number = COALESCE(NULLIF(trim(COALESCE(p_house_number, '')), ''), house_number),
                road_number = COALESCE(NULLIF(trim(COALESCE(p_road_number, '')), ''), road_number),
                thana = COALESCE(NULLIF(trim(COALESCE(p_thana, '')), ''), thana),
                postcode = COALESCE(NULLIF(trim(COALESCE(p_postcode, '')), ''), postcode),
                landmark = COALESCE(NULLIF(trim(COALESCE(p_landmark, '')), ''), landmark),
                address = COALESCE(NULLIF(trim(COALESCE(p_address, '')), ''), address),
                service_type = COALESCE(NULLIF(trim(COALESCE(p_service_type, '')), ''), service_type),
                tank_type = COALESCE(NULLIF(trim(COALESCE(p_tank_type, '')), ''), tank_type),
                tank_capacity = COALESCE(NULLIF(trim(COALESCE(p_tank_capacity, '')), ''), tank_capacity),
                capacity_unknown = COALESCE(p_capacity_unknown, capacity_unknown),
                number_of_tanks = v_effective_tanks,
                building_type = COALESCE(NULLIF(trim(COALESCE(p_building_type, '')), ''), building_type),
                tank_location = COALESCE(NULLIF(trim(COALESCE(p_tank_location, '')), ''), tank_location),
                estimated_price = COALESCE(p_estimated_price, estimated_price),
                building_floors = COALESCE(NULLIF(trim(COALESCE(p_floors, '')), ''), building_floors),
                flat_count = COALESCE(NULLIF(trim(COALESCE(p_flats, '')), ''), flat_count),
                number_of_flats = COALESCE(NULLIF(trim(COALESCE(p_flats, '')), ''), number_of_flats),
                additional_pipeline_cleaning = COALESCE(p_additional_pipeline, additional_pipeline_cleaning),
                additional_amc = COALESCE(p_additional_amc, additional_amc),
                preferred_date = COALESCE(NULLIF(trim(COALESCE(p_preferred_date, '')), ''), preferred_date),
                preferred_time = COALESCE(NULLIF(trim(COALESCE(p_preferred_time, '')), ''), preferred_time),
                message = COALESCE(NULLIF(trim(COALESCE(p_message, '')), ''), message),
                idempotency_key = COALESCE(idempotency_key, v_clean_idem),
                status = 'New',
                lead_status = 'New',
                is_abandoned = false,
                completion_step = 5,
                last_active_step_name = 'Completed Booking Request',
                source = COALESCE(NULLIF(trim(COALESCE(p_source, '')), ''), source),
                utm_source = COALESCE(NULLIF(trim(COALESCE(p_utm_source, '')), ''), utm_source),
                utm_medium = COALESCE(NULLIF(trim(COALESCE(p_utm_medium, '')), ''), utm_medium),
                utm_campaign = COALESCE(NULLIF(trim(COALESCE(p_utm_campaign, '')), ''), utm_campaign),
                updated_at = v_now
            WHERE id = v_final_id;
        END IF;
    END IF;

    -- 3. Fresh booking insert path
    IF NOT v_is_update THEN
        IF length(v_clean_name) < 2 THEN
            RAISE EXCEPTION 'Customer name must be at least 2 characters long.';
        END IF;
        IF length(v_clean_phone) < 10 THEN
            RAISE EXCEPTION 'A valid phone number is required (min 10 digits).';
        END IF;

        IF v_clean_token IS NOT NULL AND length(v_clean_token) >= 16 THEN
            v_token := v_clean_token;
        ELSE
            v_token := encode(sha256((gen_random_uuid()::text || clock_timestamp()::text || random()::text)::bytea), 'hex');
        END IF;
        v_token_hash := encode(sha256(v_token::bytea), 'hex');

        v_final_id := gen_random_uuid();
        v_final_lead_number := 'SVC-' || to_char(v_now, 'YYYYMMDD') || '-' || LPAD(floor(random() * 9000 + 1000)::text, 4, '0');

        BEGIN
            INSERT INTO public.leads (
                id,
                lead_number,
                customer_name,
                phone,
                whatsapp,
                email,
                area,
                house_number,
                road_number,
                thana,
                postcode,
                landmark,
                address,
                service_type,
                tank_type,
                tank_capacity,
                capacity_unknown,
                number_of_tanks,
                building_type,
                tank_location,
                estimated_price,
                building_floors,
                flat_count,
                number_of_flats,
                additional_pipeline_cleaning,
                additional_amc,
                preferred_date,
                preferred_time,
                message,
                status,
                lead_status,
                is_abandoned,
                completion_step,
                last_active_step_name,
                source,
                utm_source,
                utm_medium,
                utm_campaign,
                lead_token_hash,
                idempotency_key,
                created_at,
                updated_at
            ) VALUES (
                v_final_id,
                v_final_lead_number,
                v_clean_name,
                p_phone,
                COALESCE(NULLIF(trim(COALESCE(p_whatsapp, '')), ''), p_phone),
                NULLIF(trim(COALESCE(p_email, '')), ''),
                COALESCE(NULLIF(trim(COALESCE(p_area, '')), ''), 'Dhaka'),
                NULLIF(trim(COALESCE(p_house_number, '')), ''),
                NULLIF(trim(COALESCE(p_road_number, '')), ''),
                NULLIF(trim(COALESCE(p_thana, '')), ''),
                NULLIF(trim(COALESCE(p_postcode, '')), ''),
                NULLIF(trim(COALESCE(p_landmark, '')), ''),
                NULLIF(trim(COALESCE(p_address, '')), ''),
                COALESCE(NULLIF(trim(COALESCE(p_service_type, '')), ''), 'Water Tank Cleaning'),
                NULLIF(trim(COALESCE(p_tank_type, '')), ''),
                NULLIF(trim(COALESCE(p_tank_capacity, '')), ''),
                COALESCE(p_capacity_unknown, false),
                v_effective_tanks,
                NULLIF(trim(COALESCE(p_building_type, '')), ''),
                NULLIF(trim(COALESCE(p_tank_location, '')), ''),
                p_estimated_price,
                NULLIF(trim(COALESCE(p_floors, '')), ''),
                NULLIF(trim(COALESCE(p_flats, '')), ''),
                NULLIF(trim(COALESCE(p_flats, '')), ''),
                COALESCE(p_additional_pipeline, false),
                COALESCE(p_additional_amc, false),
                NULLIF(trim(COALESCE(p_preferred_date, '')), ''),
                NULLIF(trim(COALESCE(p_preferred_time, '')), ''),
                NULLIF(trim(COALESCE(p_message, '')), ''),
                'New',
                'New',
                false,
                5,
                'Completed Booking Request',
                COALESCE(NULLIF(trim(COALESCE(p_source, '')), ''), 'Website Booking Form'),
                NULLIF(trim(COALESCE(p_utm_source, '')), ''),
                NULLIF(trim(COALESCE(p_utm_medium, '')), ''),
                NULLIF(trim(COALESCE(p_utm_campaign, '')), ''),
                v_token_hash,
                v_clean_idem,
                v_now,
                v_now
            );
        EXCEPTION WHEN unique_violation THEN
            -- Simultaneous double-click race on idempotency_key: return winning record cleanly
            IF v_clean_idem IS NOT NULL THEN
                SELECT * INTO v_existing
                FROM public.leads
                WHERE idempotency_key = v_clean_idem
                LIMIT 1;

                IF FOUND THEN
                    RETURN jsonb_build_object(
                        'success', true,
                        'id', v_existing.id,
                        'lead_number', v_existing.lead_number,
                        'ownership_token', v_clean_token,
                        'is_updated', false,
                        'is_duplicate_prevented', true,
                        'status', v_existing.status
                    );
                END IF;
            END IF;
            RAISE;
        END;
    END IF;

    -- 4. Atomically enqueue durable 'pending' notification row (NON-FATAL: never fails/rolls back lead save)
    BEGIN
        INSERT INTO public.lead_notifications (
            lead_id,
            notification_type,
            recipient,
            status,
            retry_count,
            max_retries,
            next_retry_at,
            created_at,
            updated_at
        ) VALUES (
            v_final_id,
            'complete_lead',
            'sunvilozltd@gmail.com',
            'pending',
            0,
            3,
            v_now,
            v_now,
            v_now
        )
        ON CONFLICT (lead_id, notification_type) DO NOTHING;
    EXCEPTION WHEN OTHERS THEN
        NULL;
    END;

    RETURN jsonb_build_object(
        'success', true,
        'id', v_final_id,
        'lead_number', v_final_lead_number,
        'ownership_token', v_token,
        'is_updated', v_is_update,
        'is_duplicate_prevented', false,
        'number_of_tanks', v_effective_tanks,
        'status', 'New'
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.complete_customer_lead(
    UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT,
    BOOLEAN, BOOLEAN, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT,
    INT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN
) FROM public;

GRANT EXECUTE ON FUNCTION public.complete_customer_lead(
    UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT,
    BOOLEAN, BOOLEAN, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT,
    INT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN
) TO anon, authenticated, service_role;

-- 4. Service-role-only helper to fetch due pending/failed notifications for durable retry/drain
CREATE OR REPLACE FUNCTION public.get_due_lead_notifications(
    p_limit INT DEFAULT 20
)
RETURNS TABLE (
    lead_id UUID,
    notification_type TEXT,
    status TEXT,
    retry_count INT,
    max_retries INT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    RETURN QUERY
    SELECT
        ln.lead_id,
        ln.notification_type,
        ln.status,
        ln.retry_count,
        ln.max_retries
    FROM public.lead_notifications ln
    WHERE ln.status IN ('pending', 'failed')
      AND COALESCE(ln.retry_count, 0) < COALESCE(ln.max_retries, 3)
      AND (ln.next_retry_at IS NULL OR ln.next_retry_at <= now())
      AND (ln.locked_until IS NULL OR ln.locked_until < now())
    ORDER BY ln.created_at ASC
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 20), 1), 50);
END;
$$;

REVOKE ALL ON FUNCTION public.get_due_lead_notifications(INT) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_due_lead_notifications(INT) TO service_role;
