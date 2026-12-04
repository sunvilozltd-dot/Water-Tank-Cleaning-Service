-- ============================================================================
-- Read-Only Pre-Apply Preview for 20261118_update_blog_posts_content.sql
-- Purpose: Inspect the exact rows in public.blog_posts that 20261118 will
--          update, verify count = 10, detect any newer Admin CMS edits, and
--          confirm IDs, slugs, published flags, and published_at dates before
--          running any UPDATE.
-- Safe to run anytime (SELECT only — zero writes).
-- ============================================================================

WITH target_posts(expected_id, expected_slug) AS (
  VALUES
    ('art-why-cleaning-important',        'why-water-tank-cleaning-is-important'),
    ('art-cleaning-frequency',            'how-often-to-clean-water-tank'),
    ('art-pricing-guide',                 'water-tank-cleaning-price-in-dhaka'),
    ('art-underground-guide',             'underground-reserve-tank-cleaning-guide'),
    ('art-overhead-guide',                'overhead-water-tank-cleaning-guide'),
    ('art-algae-causes',                  'causes-of-algae-in-water-tank'),
    ('art-bad-smell-causes',              'causes-of-water-tank-bad-smell'),
    ('art-dirty-water-reasons',           'reasons-for-dirty-water-tank'),
    ('art-consequences-dirty-tank',       'what-happens-if-water-tank-not-cleaned'),
    ('art-benefits-professional-cleaning','benefits-of-professional-water-tank-cleaning')
)
SELECT
  t.expected_id,
  t.expected_slug,
  bp.id AS db_id,
  bp.slug AS db_slug,
  bp.published AS db_published,
  bp.published_at AS db_published_at,
  bp.updated_at AS db_updated_at,
  bp.title_bn AS current_title_bn,
  CASE
    WHEN bp.id IS NULL THEN 'MISSING_IN_DB'
    WHEN bp.updated_at IS NOT NULL AND bp.updated_at > '2026-12-03T00:00:00Z'::timestamptz THEN 'REVIEW_NEWER_CMS_EDIT'
    ELSE 'READY_TO_UPDATE'
  END AS preflight_status
FROM target_posts t
LEFT JOIN public.blog_posts bp
  ON bp.id = t.expected_id OR bp.slug = t.expected_slug
ORDER BY t.expected_id;

-- Summary count check: matched_rows should equal 10 and duplicate_or_extra_matches should equal 0
WITH target_posts(expected_id, expected_slug) AS (
  VALUES
    ('art-why-cleaning-important',        'why-water-tank-cleaning-is-important'),
    ('art-cleaning-frequency',            'how-often-to-clean-water-tank'),
    ('art-pricing-guide',                 'water-tank-cleaning-price-in-dhaka'),
    ('art-underground-guide',             'underground-reserve-tank-cleaning-guide'),
    ('art-overhead-guide',                'overhead-water-tank-cleaning-guide'),
    ('art-algae-causes',                  'causes-of-algae-in-water-tank'),
    ('art-bad-smell-causes',              'causes-of-water-tank-bad-smell'),
    ('art-dirty-water-reasons',           'reasons-for-dirty-water-tank'),
    ('art-consequences-dirty-tank',       'what-happens-if-water-tank-not-cleaned'),
    ('art-benefits-professional-cleaning','benefits-of-professional-water-tank-cleaning')
)
SELECT
  COUNT(*) AS matched_rows,
  COUNT(*) FILTER (WHERE bp.published IS TRUE) AS published_matches,
  COUNT(*) FILTER (WHERE bp.updated_at > '2026-12-03T00:00:00Z'::timestamptz) AS newer_cms_edits_count
FROM public.blog_posts bp
WHERE EXISTS (
  SELECT 1
  FROM target_posts t
  WHERE bp.id = t.expected_id OR bp.slug = t.expected_slug
);
