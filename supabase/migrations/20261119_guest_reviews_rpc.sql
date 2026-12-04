-- ============================================================================
-- SUNVILOZ CLEAN CARE — GUEST WEBSITE REVIEWS (SERVER-SIDE RPC + RATE LIMITING)
-- Migration: 20261119_guest_reviews_rpc.sql
--
-- Purpose:
--   1. Allow guest text-only customer reviews without requiring Google sign-in,
--      an account, email address, phone number, profile photo, or attachment.
--   2. Preserve all historical reviews, public_customer_reviews column safety,
--      and existing Admin RBAC moderation policies.
--   3. Keep direct anonymous INSERT/UPDATE/DELETE/SELECT on public.customer_reviews
--      strictly disabled (REVOKE ALL FROM PUBLIC, anon).
--   4. Provide a server-side SECURITY DEFINER RPC (submit_guest_customer_review)
--      that validates permitted fields, enforces rate limiting and duplicate
--      submission protection, derives source/status/verification on the server,
--      applies identical rules to all 1–5 star ratings, and publishes valid
--      reviews immediately upon confirmed database write.
-- ============================================================================

-- 1. Make customer_email nullable for guest reviews while keeping existing emails intact
ALTER TABLE public.customer_reviews
  ALTER COLUMN customer_email DROP NOT NULL;

-- 2. Add idempotency key column for safe retry deduplication
ALTER TABLE public.customer_reviews
  ADD COLUMN IF NOT EXISTS client_request_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_reviews_client_request_id
  ON public.customer_reviews (client_request_id)
  WHERE client_request_id IS NOT NULL;

-- 3. Private server-side rate-limit ledger (never readable or writable by anon/authenticated)
CREATE TABLE IF NOT EXISTS public.review_submission_rate_limits (
  id BIGSERIAL PRIMARY KEY,
  requester_hash TEXT NOT NULL,
  service_type TEXT NOT NULL,
  client_request_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_review_rate_limits_requester_created
  ON public.review_submission_rate_limits (requester_hash, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_review_rate_limits_created_at
  ON public.review_submission_rate_limits (created_at);

ALTER TABLE public.review_submission_rate_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.review_submission_rate_limits FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.review_submission_rate_limits_id_seq FROM PUBLIC, anon, authenticated;

-- 4. Re-affirm strict lockdown of base customer_reviews table against direct anonymous access
ALTER TABLE public.customer_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.customer_reviews FROM PUBLIC, anon;

-- Ensure public_customer_reviews view remains accessible for read-only public listings
GRANT SELECT ON public.public_customer_reviews TO anon, authenticated;

-- 5. Server-side guest submission RPC
CREATE OR REPLACE FUNCTION public.submit_guest_customer_review(
  p_customer_name TEXT,
  p_service_type TEXT,
  p_area TEXT DEFAULT NULL,
  p_rating INTEGER DEFAULT 5,
  p_description TEXT DEFAULT '',
  p_original_language TEXT DEFAULT NULL,
  p_client_request_id TEXT DEFAULT NULL,
  p_honeypot TEXT DEFAULT NULL
)
RETURNS public.public_customer_reviews
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_name TEXT;
  v_service TEXT;
  v_area TEXT;
  v_desc TEXT;
  v_lang TEXT;
  v_client_req_id TEXT;
  v_honeypot TEXT;
  v_headers JSONB := '{}'::jsonb;
  v_raw_ip TEXT := '';
  v_has_ip BOOLEAN := FALSE;
  v_requester_hash TEXT;
  v_norm_desc TEXT;
  v_url_matches INTEGER := 0;
  v_recent_burst_count INTEGER := 0;
  v_recent_hourly_count INTEGER := 0;
  v_recent_service_count INTEGER := 0;
  v_existing_id UUID;
  v_inserted_id UUID;
  v_result public.public_customer_reviews;
BEGIN
  -- 5.1 Honeypot check (reject automated bot submissions)
  v_honeypot := btrim(coalesce(p_honeypot, ''));
  IF length(v_honeypot) > 0 THEN
    RAISE EXCEPTION 'SPAM_DETECTED' USING ERRCODE = '22023';
  END IF;

  -- 5.2 Sanitize and validate permitted fields (identical rules across all 1-5 star ratings)
  v_name := btrim(regexp_replace(coalesce(p_customer_name, ''), '\s+', ' ', 'g'));
  v_service := btrim(regexp_replace(coalesce(p_service_type, ''), '\s+', ' ', 'g'));
  v_area := NULLIF(btrim(regexp_replace(coalesce(p_area, ''), '\s+', ' ', 'g')), '');
  v_desc := btrim(regexp_replace(coalesce(p_description, ''), E'\\r\\n', E'\\n', 'g'));
  v_client_req_id := NULLIF(btrim(coalesce(p_client_request_id, '')), '');

  IF v_client_req_id IS NOT NULL AND length(v_client_req_id) > 120 THEN
    v_client_req_id := left(v_client_req_id, 120);
  END IF;

  IF length(v_name) < 2 OR length(v_name) > 120 THEN
    RAISE EXCEPTION 'INVALID_NAME' USING ERRCODE = '22023';
  END IF;

  IF length(v_service) < 2 OR length(v_service) > 120 THEN
    RAISE EXCEPTION 'INVALID_SERVICE' USING ERRCODE = '22023';
  END IF;

  IF v_area IS NOT NULL AND length(v_area) > 80 THEN
    RAISE EXCEPTION 'INVALID_AREA' USING ERRCODE = '22023';
  END IF;

  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'INVALID_RATING' USING ERRCODE = '22023';
  END IF;

  IF length(v_desc) < 10 OR length(v_desc) > 1000 THEN
    RAISE EXCEPTION 'INVALID_DESCRIPTION' USING ERRCODE = '22023';
  END IF;

  -- Reject blatant HTML script injection or multi-link spam floods (applied uniformly to all ratings)
  IF v_desc ~* '<\s*script' OR v_name ~* '<\s*script' THEN
    RAISE EXCEPTION 'SPAM_DETECTED' USING ERRCODE = '22023';
  END IF;

  SELECT count(*) INTO v_url_matches
  FROM regexp_matches(v_desc, 'https?://|www\.', 'gi');

  IF v_url_matches >= 2 THEN
    RAISE EXCEPTION 'SPAM_DETECTED' USING ERRCODE = '22023';
  END IF;

  -- Determine original language ('bn' or 'en')
  IF p_original_language IN ('bn', 'en') THEN
    v_lang := p_original_language;
  ELSIF v_desc ~ '[\u0980-\u09FF]' THEN
    v_lang := 'bn';
  ELSE
    v_lang := 'en';
  END IF;

  -- 5.3 Idempotent retry check: if this exact client_request_id already committed,
  -- return the published row cleanly without inserting a duplicate.
  IF v_client_req_id IS NOT NULL THEN
    SELECT id INTO v_existing_id
    FROM public.customer_reviews
    WHERE client_request_id = v_client_req_id
    LIMIT 1;

    IF v_existing_id IS NOT NULL THEN
      SELECT * INTO v_result
      FROM public.public_customer_reviews
      WHERE id = v_existing_id;

      IF v_result.id IS NOT NULL THEN
        RETURN v_result;
      END IF;
    END IF;
  END IF;

  -- 5.4 Extract client IP from PostgREST request.headers and one-way hash it (never store raw IP)
  BEGIN
    v_headers := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  EXCEPTION WHEN OTHERS THEN
    v_headers := '{}'::jsonb;
  END;

  v_raw_ip := btrim(coalesce(
    nullif(v_headers->>'cf-connecting-ip', ''),
    nullif(split_part(coalesce(v_headers->>'x-forwarded-for', ''), ',', 1), ''),
    nullif(v_headers->>'x-real-ip', ''),
    ''
  ));

  IF length(v_raw_ip) > 0 THEN
    v_has_ip := TRUE;
    v_requester_hash := md5('sunviloz_guest_review_v1:' || lower(v_raw_ip));
  ELSE
    -- Fallback fingerprint for direct SQL test sessions without HTTP headers
    v_has_ip := FALSE;
    v_requester_hash := md5('sunviloz_guest_review_direct_v1:' || lower(v_name) || ':' || lower(v_service));
  END IF;

  -- Prune expired rate-limit entries (> 24 hours old)
  DELETE FROM public.review_submission_rate_limits
  WHERE created_at < now() - INTERVAL '24 hours';

  -- 5.5 Server-side rate limiting
  -- Burst guard: max 1 submission per 30 seconds per requester hash
  SELECT count(*) INTO v_recent_burst_count
  FROM public.review_submission_rate_limits
  WHERE requester_hash = v_requester_hash
    AND created_at > now() - INTERVAL '30 seconds';

  IF v_recent_burst_count >= 1 THEN
    RAISE EXCEPTION 'RATE_LIMIT_EXCEEDED' USING ERRCODE = 'P0001';
  END IF;

  -- Rolling hourly cap: max 5 guest submissions per hour per IP hash
  IF v_has_ip THEN
    SELECT count(*) INTO v_recent_hourly_count
    FROM public.review_submission_rate_limits
    WHERE requester_hash = v_requester_hash
      AND created_at > now() - INTERVAL '1 hour';

    IF v_recent_hourly_count >= 5 THEN
      RAISE EXCEPTION 'RATE_LIMIT_EXCEEDED' USING ERRCODE = 'P0001';
    END IF;

    -- Prevent duplicate submissions for the same service from the same IP within 24 hours
    SELECT count(*) INTO v_recent_service_count
    FROM public.review_submission_rate_limits
    WHERE requester_hash = v_requester_hash
      AND lower(service_type) = lower(v_service)
      AND created_at > now() - INTERVAL '24 hours';

    IF v_recent_service_count >= 1 THEN
      RAISE EXCEPTION 'DUPLICATE_SERVICE_REVIEW' USING ERRCODE = '23505';
    END IF;
  END IF;

  -- 5.6 Duplicate content protection across published/active reviews
  v_norm_desc := lower(btrim(regexp_replace(v_desc, '\s+', ' ', 'g')));

  IF EXISTS (
    SELECT 1
    FROM public.customer_reviews
    WHERE lower(btrim(customer_name)) = lower(v_name)
      AND rating = p_rating
      AND lower(btrim(regexp_replace(description, '\s+', ' ', 'g'))) = v_norm_desc
      AND is_spam = FALSE
      AND status IN ('published', 'approved', 'pending')
  ) THEN
    RAISE EXCEPTION 'DUPLICATE_CONTENT_REVIEW' USING ERRCODE = '23505';
  END IF;

  -- 5.7 Insert text-only guest review with strictly server-derived source, status, and verification flags
  INSERT INTO public.customer_reviews (
    customer_name,
    customer_email,
    google_user_id,
    service_type,
    area,
    rating,
    description,
    original_language,
    source,
    external_source_label,
    client_request_id,
    photo_url,
    avatar_url,
    status,
    is_verified_google,
    is_spam,
    created_at,
    approved_at
  )
  VALUES (
    v_name,
    NULL,
    NULL,
    v_service,
    v_area,
    p_rating,
    v_desc,
    v_lang,
    'website',
    NULL,
    v_client_req_id,
    NULL,
    NULL,
    'published',
    FALSE,
    FALSE,
    now(),
    now()
  )
  RETURNING id INTO v_inserted_id;

  -- Record submission in private rate-limit ledger
  INSERT INTO public.review_submission_rate_limits (
    requester_hash,
    service_type,
    client_request_id,
    created_at
  )
  VALUES (
    v_requester_hash,
    v_service,
    v_client_req_id,
    now()
  );

  SELECT * INTO v_result
  FROM public.public_customer_reviews
  WHERE id = v_inserted_id;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_guest_customer_review(TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_guest_customer_review(TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
