-- ==============================================================================
-- SUNVILOZ CLEAN CARE — TEXT-ONLY BILINGUAL REVIEWS, PRIVACY-SAFE VIEW,
-- VERIFIED GOOGLE WRITE RPC & OWNER IMPORT
-- Migration: 20261117_reviews_bilingual_and_import.sql
--
-- Upgrade-safe on existing databases (with 20261104 / 20261106 / 20261115)
-- AND safe on fresh installations. Preserves all historical customer_reviews rows.
-- Enforces:
--   1. Text-only writes (photo_url IS NULL AND avatar_url IS NULL).
--   2. Public reads strictly via public.public_customer_reviews view (no email,
--      google_user_id, hidden/rejected/pending rows, or moderation data exposed).
--   3. Trusted server-side Google OAuth verification in submit_google_customer_review().
-- ==============================================================================

-- 1. Fresh-install safety: create base table if not already present
CREATE TABLE IF NOT EXISTS public.customer_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  google_user_id TEXT,
  service_type TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  description TEXT NOT NULL,
  photo_url TEXT,
  avatar_url TEXT,
  status TEXT NOT NULL DEFAULT 'published',
  rejection_reason TEXT,
  is_verified_google BOOLEAN DEFAULT FALSE,
  is_spam BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  approved_at TIMESTAMPTZ
);

-- 2. Non-destructive additive columns for bilingual text, area, source, moderation, and owner import
ALTER TABLE public.customer_reviews
  ADD COLUMN IF NOT EXISTS area TEXT,
  ADD COLUMN IF NOT EXISTS original_language TEXT DEFAULT 'bn',
  ADD COLUMN IF NOT EXISTS translated_text_bn TEXT,
  ADD COLUMN IF NOT EXISTS translated_text_en TEXT,
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'website',
  ADD COLUMN IF NOT EXISTS external_source_label TEXT,
  ADD COLUMN IF NOT EXISTS import_fingerprint TEXT,
  ADD COLUMN IF NOT EXISTS owner_permission_confirmed BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS hidden_reason TEXT;

-- 3. Expand status check constraint to support 'published' and 'hidden' while preserving legacy 'approved'/'pending'/'rejected'
ALTER TABLE public.customer_reviews
  DROP CONSTRAINT IF EXISTS customer_reviews_status_check;

ALTER TABLE public.customer_reviews
  ADD CONSTRAINT customer_reviews_status_check
  CHECK (status IN ('published', 'approved', 'pending', 'hidden', 'rejected'));

-- 4. Constraints for original_language and source
ALTER TABLE public.customer_reviews
  DROP CONSTRAINT IF EXISTS customer_reviews_original_language_check;

ALTER TABLE public.customer_reviews
  ADD CONSTRAINT customer_reviews_original_language_check
  CHECK (original_language IN ('bn', 'en'));

ALTER TABLE public.customer_reviews
  DROP CONSTRAINT IF EXISTS customer_reviews_source_check;

ALTER TABLE public.customer_reviews
  ADD CONSTRAINT customer_reviews_source_check
  CHECK (source IN ('website', 'imported'));

-- 5. Default status for new valid reviews is 'published'
ALTER TABLE public.customer_reviews
  ALTER COLUMN status SET DEFAULT 'published';

-- 6. Performance & duplicate-prevention indexes
CREATE INDEX IF NOT EXISTS idx_customer_reviews_status ON public.customer_reviews (status);
CREATE INDEX IF NOT EXISTS idx_customer_reviews_service ON public.customer_reviews (service_type);
CREATE INDEX IF NOT EXISTS idx_customer_reviews_email ON public.customer_reviews (customer_email);
CREATE INDEX IF NOT EXISTS idx_customer_reviews_created ON public.customer_reviews (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_customer_reviews_source ON public.customer_reviews (source);

-- One active website review per Google email + service type
DROP INDEX IF EXISTS public.idx_unique_customer_service_review;
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_customer_service_review
  ON public.customer_reviews (LOWER(TRIM(customer_email)), LOWER(TRIM(service_type)))
  WHERE source = 'website'
    AND customer_email IS NOT NULL
    AND length(trim(customer_email)) > 0
    AND is_spam = FALSE
    AND status IN ('published', 'approved', 'pending');

-- Owner-supplied bulk imports: prevent duplicate imports via normalized fingerprint
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_customer_reviews_import_fingerprint
  ON public.customer_reviews (import_fingerprint)
  WHERE import_fingerprint IS NOT NULL;

-- 7. Lock down base table privileges & drop ALL legacy permissive policies
ALTER TABLE public.customer_reviews ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.customer_reviews FROM PUBLIC;
REVOKE ALL ON TABLE public.customer_reviews FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.customer_reviews TO authenticated;

DROP POLICY IF EXISTS "Public can view approved customer reviews" ON public.customer_reviews;
DROP POLICY IF EXISTS "Public can view published customer reviews" ON public.customer_reviews;
DROP POLICY IF EXISTS "Customers can submit reviews as pending" ON public.customer_reviews;
DROP POLICY IF EXISTS "Public can submit instant reviews" ON public.customer_reviews;
DROP POLICY IF EXISTS "Authenticated Google users can submit website reviews" ON public.customer_reviews;
DROP POLICY IF EXISTS "Admins can view all customer reviews" ON public.customer_reviews;
DROP POLICY IF EXISTS "Admins can update review status" ON public.customer_reviews;
DROP POLICY IF EXISTS "Admins can delete reviews" ON public.customer_reviews;
DROP POLICY IF EXISTS "Admins can manage all reviews" ON public.customer_reviews;
DROP POLICY IF EXISTS "Allow admin delete fallback" ON public.customer_reviews;
DROP POLICY IF EXISTS "Admins can insert imported customer reviews" ON public.customer_reviews;
DROP POLICY IF EXISTS "Admin select all customer reviews" ON public.customer_reviews;
DROP POLICY IF EXISTS "Admin update customer reviews" ON public.customer_reviews;
DROP POLICY IF EXISTS "Admin delete customer reviews" ON public.customer_reviews;

-- Base table policies: strictly Admin-only (public reads go through public_customer_reviews view;
-- customer website writes go through submit_google_customer_review() SECURITY DEFINER RPC)
CREATE POLICY "Admin select all customer reviews"
  ON public.customer_reviews
  FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

CREATE POLICY "Admins can insert imported customer reviews"
  ON public.customer_reviews
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin(auth.uid())
    AND photo_url IS NULL
    AND avatar_url IS NULL
    AND rating >= 1
    AND rating <= 5
    AND length(trim(customer_name)) >= 2
    AND length(trim(description)) >= 5
  );

CREATE POLICY "Admin update customer reviews"
  ON public.customer_reviews
  FOR UPDATE
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (
    public.is_admin(auth.uid())
    AND photo_url IS NULL
    AND avatar_url IS NULL
  );

CREATE POLICY "Admin delete customer reviews"
  ON public.customer_reviews
  FOR DELETE
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- 8. Migration-safe recreation of privacy-safe public view
--    DROP VIEW first because earlier 20261104 view included photo_url & avatar_url,
--    which PostgreSQL rejects altering in place via CREATE OR REPLACE VIEW.
DROP VIEW IF EXISTS public.public_customer_reviews;

CREATE VIEW public.public_customer_reviews AS
SELECT
  id,
  customer_name,
  service_type,
  area,
  rating,
  description,
  original_language,
  translated_text_bn,
  translated_text_en,
  source,
  external_source_label,
  is_verified_google,
  created_at,
  approved_at
FROM public.customer_reviews
WHERE status IN ('published', 'approved')
  AND is_spam = FALSE;

-- Ensure view runs with definer/owner privileges (PG15+ safe) so anon/authenticated can
-- read strictly these 14 safe public columns without any direct SELECT access on customer_reviews.
DO $$
BEGIN
  IF current_setting('server_version_num')::int >= 150000 THEN
    EXECUTE 'ALTER VIEW public.public_customer_reviews SET (security_invoker = false)';
  END IF;
END $$;

REVOKE ALL ON TABLE public.public_customer_reviews FROM PUBLIC;
GRANT SELECT ON TABLE public.public_customer_reviews TO anon, authenticated;

-- 9. Trusted server-side duplicate check RPC for authenticated Google reviewers
CREATE OR REPLACE FUNCTION public.has_reviewed_service(p_service_type TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT;
  v_service TEXT := lower(trim(coalesce(p_service_type, '')));
BEGIN
  IF v_uid IS NULL OR v_service = '' THEN
    RETURN FALSE;
  END IF;

  SELECT lower(trim(u.email))
    INTO v_email
  FROM auth.users u
  WHERE u.id = v_uid;

  IF v_email IS NULL OR v_email = '' THEN
    RETURN FALSE;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.customer_reviews r
    WHERE r.source = 'website'
      AND lower(trim(r.customer_email)) = v_email
      AND lower(trim(r.service_type)) = v_service
      AND r.is_spam = FALSE
      AND r.status IN ('published', 'approved', 'pending')
  );
END;
$$;

REVOKE ALL ON FUNCTION public.has_reviewed_service(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_reviewed_service(TEXT) TO authenticated;

-- 10. Trusted server-side Google-verified review submission RPC
--     Verifies auth.uid() and Google OAuth identity directly against auth.identities & auth.users,
--     derives google_user_id, customer_email, and is_verified_google server-side,
--     enforces text-only storage (photo_url = NULL, avatar_url = NULL), and prevents duplicates.
CREATE OR REPLACE FUNCTION public.submit_google_customer_review(
  p_customer_name TEXT,
  p_service_type TEXT,
  p_area TEXT DEFAULT NULL,
  p_rating INTEGER DEFAULT 5,
  p_description TEXT DEFAULT '',
  p_original_language TEXT DEFAULT NULL
)
RETURNS public.public_customer_reviews
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT;
  v_has_google BOOLEAN := FALSE;
  v_name TEXT := trim(regexp_replace(coalesce(p_customer_name, ''), '\s+', ' ', 'g'));
  v_service TEXT := trim(regexp_replace(coalesce(p_service_type, ''), '\s+', ' ', 'g'));
  v_area TEXT := NULLIF(trim(regexp_replace(coalesce(p_area, ''), '\s+', ' ', 'g')), '');
  v_desc TEXT := trim(coalesce(p_description, ''));
  v_lang TEXT;
  v_now TIMESTAMPTZ := now();
  v_inserted_id UUID;
  v_public_row public.public_customer_reviews;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'GOOGLE_AUTH_REQUIRED: Please sign in with Google to submit a review.'
      USING ERRCODE = '42501';
  END IF;

  -- Verify a genuine Google OAuth identity is attached to this authenticated user
  SELECT EXISTS (
    SELECT 1
    FROM auth.identities i
    WHERE i.user_id = v_uid
      AND i.provider = 'google'
  ) INTO v_has_google;

  IF NOT v_has_google THEN
    RAISE EXCEPTION 'GOOGLE_AUTH_REQUIRED: A verified Google account sign-in is required.'
      USING ERRCODE = '42501';
  END IF;

  SELECT lower(trim(u.email))
    INTO v_email
  FROM auth.users u
  WHERE u.id = v_uid;

  IF v_email IS NULL OR position('@' in v_email) = 0 THEN
    RAISE EXCEPTION 'GOOGLE_EMAIL_MISSING: Your Google account email could not be verified.'
      USING ERRCODE = '42501';
  END IF;

  IF length(v_name) < 2 OR length(v_name) > 120 THEN
    RAISE EXCEPTION 'INVALID_NAME: Display name must be between 2 and 120 characters.'
      USING ERRCODE = '22023';
  END IF;

  IF length(v_service) < 2 OR length(v_service) > 120 THEN
    RAISE EXCEPTION 'INVALID_SERVICE: Please select a valid service type.'
      USING ERRCODE = '22023';
  END IF;

  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'INVALID_RATING: Rating must be between 1 and 5.'
      USING ERRCODE = '22023';
  END IF;

  IF length(v_desc) < 10 OR length(v_desc) > 1000 THEN
    RAISE EXCEPTION 'INVALID_DESCRIPTION: Review text must be between 10 and 1000 characters.'
      USING ERRCODE = '22023';
  END IF;

  IF v_area IS NOT NULL AND length(v_area) > 80 THEN
    v_area := left(v_area, 80);
  END IF;

  IF p_original_language IN ('bn', 'en') THEN
    v_lang := p_original_language;
  ELSIF v_desc ~ '[\u0980-\u09FF]' THEN
    v_lang := 'bn';
  ELSE
    v_lang := 'en';
  END IF;

  -- Prevent duplicate active website reviews for the same Google account + service
  IF EXISTS (
    SELECT 1
    FROM public.customer_reviews r
    WHERE r.source = 'website'
      AND lower(trim(r.customer_email)) = v_email
      AND lower(trim(r.service_type)) = lower(v_service)
      AND r.is_spam = FALSE
      AND r.status IN ('published', 'approved', 'pending')
  ) THEN
    RAISE EXCEPTION 'DUPLICATE_SERVICE_REVIEW: You have already reviewed this service.'
      USING ERRCODE = '23505';
  END IF;

  -- Prevent exact retry/repeat-click duplicates with identical normalized content
  IF EXISTS (
    SELECT 1
    FROM public.customer_reviews r
    WHERE r.is_spam = FALSE
      AND r.status IN ('published', 'approved', 'pending')
      AND lower(trim(r.customer_name)) = lower(v_name)
      AND r.rating = p_rating
      AND lower(regexp_replace(trim(r.description), '\s+', ' ', 'g')) =
          lower(regexp_replace(v_desc, '\s+', ' ', 'g'))
  ) THEN
    RAISE EXCEPTION 'DUPLICATE_CONTENT_REVIEW: This review has already been published.'
      USING ERRCODE = '23505';
  END IF;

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
    photo_url,
    avatar_url,
    status,
    is_verified_google,
    is_spam,
    created_at,
    updated_at,
    approved_at
  )
  VALUES (
    v_name,
    v_email,
    v_uid::text,
    v_service,
    v_area,
    p_rating,
    v_desc,
    v_lang,
    'website',
    NULL,
    NULL,
    'published',
    TRUE,
    FALSE,
    v_now,
    v_now,
    v_now
  )
  RETURNING id INTO v_inserted_id;

  SELECT
    id,
    customer_name,
    service_type,
    area,
    rating,
    description,
    original_language,
    translated_text_bn,
    translated_text_en,
    source,
    external_source_label,
    is_verified_google,
    created_at,
    approved_at
  INTO v_public_row
  FROM public.customer_reviews
  WHERE id = v_inserted_id;

  RETURN v_public_row;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_google_customer_review(TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_google_customer_review(TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT) TO authenticated;
