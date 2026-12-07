-- Safe, idempotent migration: copy any non-empty, non-demo legacy cover media
-- from `public.site_settings.config -> 'hero'` into `public.homepage_sections` (`id = 'sec-hero'`)
-- ONLY when `sec-hero` does not already have managed cover media (`coverMediaManaged = true` or existing URLs).
--
-- Prepared for staging/production review. Do NOT execute automatically without authorization.

DO $$
DECLARE
  v_legacy_hero jsonb;
  v_v1 text := '';
  v_v2 text := '';
  v_v3 text := '';
  v_p1 text := '';
  v_p2 text := '';
  v_p3 text := '';
  v_existing_settings jsonb;
  v_existing_content jsonb;
  v_existing_managed boolean := false;
  v_existing_has_media boolean := false;
BEGIN
  IF to_regclass('public.site_settings') IS NULL OR to_regclass('public.homepage_sections') IS NULL THEN
    RAISE NOTICE 'Skipping legacy hero cover migration: required tables not present.';
    RETURN;
  END IF;

  SELECT config -> 'hero'
    INTO v_legacy_hero
    FROM public.site_settings
   WHERE id = 'primary'
   LIMIT 1;

  IF v_legacy_hero IS NULL THEN
    RETURN;
  END IF;

  -- Extract and sanitize legacy URLs (exclude bundled demo paths & placeholders)
  v_v1 := btrim(coalesce(v_legacy_hero ->> 'videoUrl', ''));
  v_v2 := btrim(coalesce(v_legacy_hero ->> 'video2Url', ''));
  v_v3 := btrim(coalesce(v_legacy_hero ->> 'video3Url', ''));
  v_p1 := btrim(coalesce(v_legacy_hero ->> 'posterImageUrl', ''));
  v_p2 := btrim(coalesce(v_legacy_hero ->> 'posterImage2Url', ''));
  v_p3 := btrim(coalesce(v_legacy_hero ->> 'posterImage3Url', ''));

  IF lower(v_v1) LIKE '%/videos/tank-cleaning%' OR lower(v_v1) LIKE '%placeholder%' OR lower(v_v1) LIKE 'blob:%' THEN v_v1 := ''; END IF;
  IF lower(v_v2) LIKE '%/videos/tank-cleaning%' OR lower(v_v2) LIKE '%placeholder%' OR lower(v_v2) LIKE 'blob:%' THEN v_v2 := ''; END IF;
  IF lower(v_v3) LIKE '%/videos/tank-cleaning%' OR lower(v_v3) LIKE '%placeholder%' OR lower(v_v3) LIKE 'blob:%' THEN v_v3 := ''; END IF;
  IF lower(v_p1) LIKE '%placeholder%' OR lower(v_p1) LIKE '%unsplash.com%' OR lower(v_p1) LIKE 'blob:%' THEN v_p1 := ''; END IF;
  IF lower(v_p2) LIKE '%placeholder%' OR lower(v_p2) LIKE '%unsplash.com%' OR lower(v_p2) LIKE 'blob:%' THEN v_p2 := ''; END IF;
  IF lower(v_p3) LIKE '%placeholder%' OR lower(v_p3) LIKE '%unsplash.com%' OR lower(v_p3) LIKE 'blob:%' THEN v_p3 := ''; END IF;

  IF v_v1 = '' AND v_v2 = '' AND v_v3 = '' AND v_p1 = '' AND v_p2 = '' AND v_p3 = '' THEN
    RETURN;
  END IF;

  SELECT
    coalesce(settings, '{}'::jsonb),
    coalesce(content, '{}'::jsonb),
    coalesce((settings ->> 'coverMediaManaged')::boolean, false)
      OR coalesce((content ->> 'coverMediaManaged')::boolean, false),
    (
      btrim(coalesce(video_url, settings ->> 'video1Url', content ->> 'video1Url', '')) <> '' OR
      btrim(coalesce(settings ->> 'video2Url', content ->> 'video2Url', '')) <> '' OR
      btrim(coalesce(settings ->> 'video3Url', content ->> 'video3Url', '')) <> '' OR
      btrim(coalesce(poster_image_url, settings ->> 'posterImage1Url', content ->> 'posterImage1Url', '')) <> '' OR
      btrim(coalesce(settings ->> 'posterImage2Url', content ->> 'posterImage2Url', '')) <> '' OR
      btrim(coalesce(settings ->> 'posterImage3Url', content ->> 'posterImage3Url', '')) <> ''
    )
    INTO v_existing_settings, v_existing_content, v_existing_managed, v_existing_has_media
    FROM public.homepage_sections
   WHERE id = 'sec-hero'
   LIMIT 1;

  -- Never overwrite sec-hero if it is already managed or already contains published cover media
  IF v_existing_managed OR v_existing_has_media THEN
    RETURN;
  END IF;

  IF EXISTS (SELECT 1 FROM public.homepage_sections WHERE id = 'sec-hero') THEN
    UPDATE public.homepage_sections
       SET video_url = CASE WHEN v_v1 <> '' THEN v_v1 ELSE video_url END,
           poster_image_url = CASE WHEN v_p1 <> '' THEN v_p1 ELSE poster_image_url END,
           settings = v_existing_settings || jsonb_build_object(
             'coverMediaManaged', true,
             'video1Url', v_v1,
             'video2Url', v_v2,
             'video3Url', v_v3,
             'posterImage1Url', v_p1,
             'posterImage2Url', v_p2,
             'posterImage3Url', v_p3
           ),
           content = v_existing_content || jsonb_build_object(
             'coverMediaManaged', true,
             'video1Url', v_v1,
             'video2Url', v_v2,
             'video3Url', v_v3,
             'posterImage1Url', v_p1,
             'posterImage2Url', v_p2,
             'posterImage3Url', v_p3
           ),
           updated_at = now()
     WHERE id = 'sec-hero';
  END IF;
END $$;
