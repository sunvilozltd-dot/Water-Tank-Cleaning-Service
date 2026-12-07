-- ==============================================================================
-- SUNVILOZ CLEAN CARE — READ-ONLY PRE-DEPLOY VERIFICATION FOR SEO TABLES
-- Script: supabase/scripts/verify_seo_tables.sql
--
-- Strictly READ-ONLY (SELECT queries only). Run in Supabase SQL Editor after
-- applying 20261207_restore_missing_seo_tables.sql and BEFORE redeploying Vercel.
-- ==============================================================================

-- 1. Verify all 9 required SEO/content tables + key existing tables exist, have RLS
--    enabled, and show anon privilege posture (expect table_exists=true, rls_enabled=true,
--    anon_can_select=true, and anon_has_write_grant=false on all 9 seo_restore tables;
--    leads intentionally allows validated anon INSERT for public quote forms).
WITH required_tables(table_name, expected_group) AS (
  VALUES
    ('site_settings',      'seo_restore'),
    ('service_zones',      'seo_restore'),
    ('zone_areas',         'seo_restore'),
    ('services',           'seo_restore'),
    ('blog_posts',         'seo_restore'),
    ('portfolio_projects', 'seo_restore'),
    ('url_redirects',      'seo_restore'),
    ('image_registry',     'seo_restore'),
    ('services_faqs',      'seo_restore'),
    ('homepage_sections',  'existing_preserved'),
    ('leads',              'existing_preserved'),
    ('admin_users',        'existing_preserved')
)
SELECT
  rt.expected_group,
  rt.table_name,
  (c.oid IS NOT NULL) AS table_exists,
  COALESCE(c.relrowsecurity, false) AS rls_enabled,
  CASE
    WHEN c.oid IS NOT NULL THEN has_table_privilege('anon', c.oid, 'SELECT')
    ELSE false
  END AS anon_can_select,
  CASE
    WHEN c.oid IS NOT NULL THEN (
      has_table_privilege('anon', c.oid, 'INSERT')
      OR has_table_privilege('anon', c.oid, 'UPDATE')
      OR has_table_privilege('anon', c.oid, 'DELETE')
    )
    ELSE false
  END AS anon_has_write_grant
FROM required_tables rt
LEFT JOIN pg_namespace n ON n.nspname = 'public'
LEFT JOIN pg_class c ON c.relnamespace = n.oid AND c.relname = rt.table_name AND c.relkind = 'r'
ORDER BY rt.expected_group, rt.table_name;

-- 2. Verify critical columns expected by strict SEO prerender & Admin stores exist
--    (should return ZERO rows if every expected column is present).
WITH expected_columns(table_name, column_name) AS (
  VALUES
    ('site_settings',      'id'),
    ('site_settings',      'config'),
    ('site_settings',      'updated_at'),
    ('site_settings',      'updated_by'),
    ('service_zones',      'id'),
    ('service_zones',      'slug'),
    ('service_zones',      'published_data'),
    ('service_zones',      'is_visible'),
    ('service_zones',      'status'),
    ('zone_areas',         'id'),
    ('zone_areas',         'zone_id'),
    ('zone_areas',         'slug'),
    ('zone_areas',         'published_data'),
    ('zone_areas',         'is_visible'),
    ('zone_areas',         'status'),
    ('services',           'id'),
    ('services',           'slug'),
    ('services',           'is_active'),
    ('services',           'display_order'),
    ('services',           'extended_content'),
    ('services',           'published_at'),
    ('blog_posts',         'id'),
    ('blog_posts',         'slug'),
    ('blog_posts',         'published'),
    ('blog_posts',         'published_at'),
    ('blog_posts',         'seo'),
    ('portfolio_projects', 'id'),
    ('portfolio_projects', 'slug'),
    ('portfolio_projects', 'area_slug'),
    ('portfolio_projects', 'status'),
    ('portfolio_projects', 'customer_consent_granted'),
    ('portfolio_projects', 'details'),
    ('url_redirects',      'id'),
    ('url_redirects',      'from_path'),
    ('url_redirects',      'to_path'),
    ('url_redirects',      'status_code'),
    ('url_redirects',      'is_active'),
    ('image_registry',     'id'),
    ('image_registry',     'service_images'),
    ('image_registry',     'site_images'),
    ('image_registry',     'hero_videos'),
    ('image_registry',     'project_images'),
    ('image_registry',     'hero_slides'),
    ('image_registry',     'hero_slides_managed'),
    ('services_faqs',      'id'),
    ('services_faqs',      'category'),
    ('services_faqs',      'sort_order'),
    ('services_faqs',      'is_active')
)
SELECT
  ec.table_name AS missing_from_table,
  ec.column_name AS missing_column
FROM expected_columns ec
LEFT JOIN information_schema.columns c
  ON c.table_schema = 'public'
 AND c.table_name = ec.table_name
 AND c.column_name = ec.column_name
WHERE c.column_name IS NULL
ORDER BY ec.table_name, ec.column_name;

-- 3. Inspect active RLS policies across the 9 restored tables
--    (Confirm every table has 1 scoped SELECT policy and 1 admin-only ALL policy,
--     with ZERO anon write/fallback policies.)
SELECT
  tablename,
  policyname,
  cmd,
  roles,
  qual AS using_expr,
  with_check AS with_check_expr
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN (
    'site_settings',
    'service_zones',
    'zone_areas',
    'services',
    'blog_posts',
    'portfolio_projects',
    'url_redirects',
    'image_registry',
    'services_faqs'
  )
ORDER BY tablename, cmd, policyname;

-- 4. Verify public.is_admin(uuid) is SECURITY DEFINER with safe search_path
--    and cannot be executed by anon/public.
SELECT
  p.proname AS function_name,
  pg_get_function_identity_arguments(p.oid) AS args,
  p.prosecdef AS is_security_definer,
  p.proconfig AS function_config,
  has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_can_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_can_execute
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname = 'is_admin';

-- 5. Confirm existing preserved records (sec-hero & leads) are still intact, and
--    check active admin_users rows have real matching auth.users.id UUIDs.
SELECT
  (SELECT count(*) FROM public.homepage_sections WHERE id = 'sec-hero') AS sec_hero_rows,
  (SELECT count(*) FROM public.homepage_sections) AS total_homepage_sections,
  (SELECT count(*) FROM public.leads) AS total_leads,
  (SELECT count(*) FROM public.admin_users WHERE is_active = true) AS active_admin_rows,
  (
    SELECT count(*)
    FROM public.admin_users au
    JOIN auth.users u ON u.id = au.id
    WHERE au.is_active = true
  ) AS active_admins_linked_to_auth;
