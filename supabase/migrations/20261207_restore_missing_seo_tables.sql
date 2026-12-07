-- ==============================================================================
-- SUNVILOZ CLEAN CARE — TARGETED, RERUNNABLE SEO & PUBLIC CONTENT TABLES RESTORE
-- Migration: 20261207_restore_missing_seo_tables.sql
--
-- PURPOSE:
--   Safely provisions ONLY the 9 public tables missing from a partially
--   initialized Supabase database that already contains:
--     admin_users, audit_logs, homepage_sections (including sec-hero), leads,
--     media_library, navigation_items, site_header, tracking_settings
--
--   Tables provisioned / synchronized by this migration:
--     1. public.site_settings
--     2. public.service_zones
--     3. public.zone_areas            (depends on public.service_zones)
--     4. public.services              (includes extended_content from 20261116)
--     5. public.blog_posts
--     6. public.portfolio_projects    (includes all 17 case-study/SEO cols from 20261116)
--     7. public.url_redirects
--     8. public.image_registry        (includes optional nullable hero_slides fields)
--     9. public.services_faqs
--
-- SAFETY GUARANTEES:
--   - 100% idempotent and rerunnable (CREATE TABLE IF NOT EXISTS, ADD COLUMN IF NOT EXISTS,
--     CREATE INDEX IF NOT EXISTS, DROP POLICY/TRIGGER IF EXISTS).
--   - Zero destructive DDL (no DROP TABLE, TRUNCATE, DELETE, UPDATE, or INSERT).
--   - Never modifies existing tables or rows (sec-hero, leads, admin_users, etc.).
--   - Keeps RLS enabled on all 9 tables with least-privilege policies aligned to
--     20261116_case_studies_and_seo_fields.sql and 20261206_security_consolidation.sql.
--   - Uses strict ID-only public.is_admin(user_id uuid) (zero JWT email matching).
--   - Reloads PostgREST schema cache via NOTIFY pgrst, 'reload schema'.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ------------------------------------------------------------------------------
-- 0. REQUIRED HELPER FUNCTIONS (NON-DESTRUCTIVE, STRICT ID-ONLY RBAC)
--    Parameter name MUST remain `user_id` for PostgreSQL CREATE OR REPLACE
--    compatibility with existing 20261102 / 20261115 / 20261206 definitions.
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.touch_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_admin(user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE id = user_id
      AND is_active = true
      AND role IN ('super_admin', 'admin', 'manager', 'editor')
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO authenticated;

-- ------------------------------------------------------------------------------
-- 1. SITE SETTINGS (Master config, contacts, hero settings, public SEO overrides)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.site_settings (
  id TEXT PRIMARY KEY DEFAULT 'primary',
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by TEXT
);

ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_by TEXT;

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.site_settings FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.site_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.site_settings TO authenticated;

DROP POLICY IF EXISTS "Allow manage site settings fallback" ON public.site_settings;
DROP POLICY IF EXISTS "Authenticated users can manage site settings" ON public.site_settings;
DROP POLICY IF EXISTS "Public can view site settings" ON public.site_settings;
DROP POLICY IF EXISTS "Admin manage site settings" ON public.site_settings;

CREATE POLICY "Public can view site settings"
ON public.site_settings FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Admin manage site settings"
ON public.site_settings FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

DROP TRIGGER IF EXISTS trg_site_settings_updated_at ON public.site_settings;
CREATE TRIGGER trg_site_settings_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at_column();

-- ------------------------------------------------------------------------------
-- 2. SERVICE ZONES (Must be created before public.zone_areas FK)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.service_zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name_en TEXT NOT NULL,
  name_bn TEXT NOT NULL,
  summary_en TEXT NOT NULL DEFAULT '',
  summary_bn TEXT NOT NULL DEFAULT '',
  featured_slug TEXT NOT NULL DEFAULT 'dhaka',
  places_text TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 1,
  is_visible BOOLEAN NOT NULL DEFAULT true,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  draft_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  published_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  version INTEGER NOT NULL DEFAULT 1,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.service_zones
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_service_zones_sort
  ON public.service_zones (sort_order, is_visible);

ALTER TABLE public.service_zones ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.service_zones FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.service_zones TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.service_zones TO authenticated;

DROP POLICY IF EXISTS "Public read published visible zones" ON public.service_zones;
DROP POLICY IF EXISTS "Admin full access service_zones" ON public.service_zones;

CREATE POLICY "Public read published visible zones"
ON public.service_zones FOR SELECT TO anon, authenticated
USING (is_visible = true AND status = 'published');

CREATE POLICY "Admin full access service_zones"
ON public.service_zones FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

DROP TRIGGER IF EXISTS trg_service_zones_updated_at ON public.service_zones;
CREATE TRIGGER trg_service_zones_updated_at
  BEFORE UPDATE ON public.service_zones
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at_column();

-- ------------------------------------------------------------------------------
-- 3. ZONE AREAS (References public.service_zones(id))
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.zone_areas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  zone_id UUID REFERENCES public.service_zones(id) ON DELETE SET NULL,
  slug TEXT UNIQUE NOT NULL,
  area_name TEXT NOT NULL,
  area_name_bn TEXT NOT NULL,
  is_core_city BOOLEAN NOT NULL DEFAULT false,
  is_visible BOOLEAN NOT NULL DEFAULT true,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  sort_order INTEGER NOT NULL DEFAULT 1,
  draft_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  published_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  version INTEGER NOT NULL DEFAULT 1,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.zone_areas
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_zone_areas_zone
  ON public.zone_areas (zone_id, sort_order, is_visible);

ALTER TABLE public.zone_areas ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.zone_areas FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.zone_areas TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.zone_areas TO authenticated;

DROP POLICY IF EXISTS "Public read published visible areas" ON public.zone_areas;
DROP POLICY IF EXISTS "Admin full access zone_areas" ON public.zone_areas;

CREATE POLICY "Public read published visible areas"
ON public.zone_areas FOR SELECT TO anon, authenticated
USING (is_visible = true AND status = 'published');

CREATE POLICY "Admin full access zone_areas"
ON public.zone_areas FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

DROP TRIGGER IF EXISTS trg_zone_areas_updated_at ON public.zone_areas;
CREATE TRIGGER trg_zone_areas_updated_at
  BEFORE UPDATE ON public.zone_areas
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at_column();

-- ------------------------------------------------------------------------------
-- 4. SERVICES (Includes extended_content JSONB from 20261116)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.services (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  title_bn TEXT,
  name TEXT,
  short_desc TEXT,
  short_desc_bn TEXT,
  full_desc TEXT,
  full_desc_bn TEXT,
  category TEXT,
  icon_name TEXT,
  icon TEXT,
  image TEXT,
  featured_image TEXT,
  is_active BOOLEAN DEFAULT true,
  display_order INTEGER DEFAULT 0,
  show_on_homepage BOOLEAN DEFAULT true,
  show_in_navigation BOOLEAN DEFAULT true,
  show_in_quote_form BOOLEAN DEFAULT true,
  starting_price NUMERIC,
  starting_price_bn TEXT,
  popular BOOLEAN DEFAULT false,
  is_custom_added BOOLEAN DEFAULT false,
  seo_title TEXT,
  meta_title TEXT,
  meta_description TEXT,
  meta_desc TEXT,
  form_config JSONB DEFAULT '{}'::jsonb,
  benefits JSONB DEFAULT '[]'::jsonb,
  benefits_bn JSONB DEFAULT '[]'::jsonb,
  process JSONB DEFAULT '[]'::jsonb,
  process_bn JSONB DEFAULT '[]'::jsonb,
  ideal_for JSONB DEFAULT '[]'::jsonb,
  ideal_for_bn JSONB DEFAULT '[]'::jsonb,
  faqs JSONB DEFAULT '[]'::jsonb,
  extended_content JSONB NOT NULL DEFAULT '{}'::jsonb,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS extended_content JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_services_slug ON public.services (slug);
CREATE INDEX IF NOT EXISTS idx_services_order ON public.services (display_order);

ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.services FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.services TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.services TO authenticated;

DROP POLICY IF EXISTS "Allow manage services fallback" ON public.services;
DROP POLICY IF EXISTS "Authenticated can manage services" ON public.services;
DROP POLICY IF EXISTS "Public can read active services" ON public.services;
DROP POLICY IF EXISTS "Admin manage services" ON public.services;

CREATE POLICY "Public can read active services"
ON public.services FOR SELECT TO anon, authenticated
USING (is_active = true);

CREATE POLICY "Admin manage services"
ON public.services FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

DROP TRIGGER IF EXISTS trg_services_updated_at ON public.services;
CREATE TRIGGER trg_services_updated_at
  BEFORE UPDATE ON public.services
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at_column();

-- ------------------------------------------------------------------------------
-- 5. BLOG POSTS
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.blog_posts (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  category TEXT,
  category_bn TEXT,
  title TEXT NOT NULL,
  title_bn TEXT,
  excerpt TEXT,
  excerpt_bn TEXT,
  content TEXT NOT NULL,
  content_bn TEXT,
  image_url TEXT,
  author TEXT,
  published_at TEXT,
  read_time TEXT,
  read_time_bn TEXT,
  featured BOOLEAN DEFAULT false,
  published BOOLEAN DEFAULT true,
  seo JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.blog_posts
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_blog_posts_published_date
  ON public.blog_posts (published, published_at DESC);

ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.blog_posts FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.blog_posts TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.blog_posts TO authenticated;

DROP POLICY IF EXISTS "Allow manage blog posts fallback" ON public.blog_posts;
DROP POLICY IF EXISTS "Authenticated can manage blog posts" ON public.blog_posts;
DROP POLICY IF EXISTS "Public can view published blog posts" ON public.blog_posts;
DROP POLICY IF EXISTS "Admin manage blog posts" ON public.blog_posts;

CREATE POLICY "Public can view published blog posts"
ON public.blog_posts FOR SELECT TO anon, authenticated
USING (published = true);

CREATE POLICY "Admin manage blog posts"
ON public.blog_posts FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

DROP TRIGGER IF EXISTS trg_blog_posts_updated_at ON public.blog_posts;
CREATE TRIGGER trg_blog_posts_updated_at
  BEFORE UPDATE ON public.blog_posts
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at_column();

-- ------------------------------------------------------------------------------
-- 6. PORTFOLIO PROJECTS (Includes all 17 Case-Study & SEO columns from 20261116)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.portfolio_projects (
  id TEXT PRIMARY KEY,
  slug TEXT,
  title TEXT NOT NULL,
  title_bn TEXT,
  category TEXT,
  area TEXT,
  area_slug TEXT,
  location TEXT,
  location_bn TEXT,
  tank_type TEXT,
  capacity TEXT,
  service_date TEXT,
  completed_date TEXT,
  duration TEXT,
  before_img TEXT,
  before_image TEXT,
  after_img TEXT,
  after_image TEXT,
  before_caption TEXT,
  before_caption_bn TEXT,
  after_caption TEXT,
  after_caption_bn TEXT,
  summary TEXT,
  summary_bn TEXT,
  description TEXT,
  description_bn TEXT,
  customer_problem TEXT,
  customer_problem_bn TEXT,
  work_done TEXT,
  work_done_bn TEXT,
  actual_result TEXT,
  actual_result_bn TEXT,
  meta_title TEXT,
  meta_description TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  featured BOOLEAN DEFAULT false,
  related_service_slug TEXT,
  customer_consent_granted BOOLEAN DEFAULT true,
  status TEXT NOT NULL DEFAULT 'published',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.portfolio_projects
  ADD COLUMN IF NOT EXISTS slug TEXT,
  ADD COLUMN IF NOT EXISTS area_slug TEXT,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS duration TEXT,
  ADD COLUMN IF NOT EXISTS customer_problem TEXT,
  ADD COLUMN IF NOT EXISTS customer_problem_bn TEXT,
  ADD COLUMN IF NOT EXISTS work_done TEXT,
  ADD COLUMN IF NOT EXISTS work_done_bn TEXT,
  ADD COLUMN IF NOT EXISTS actual_result TEXT,
  ADD COLUMN IF NOT EXISTS actual_result_bn TEXT,
  ADD COLUMN IF NOT EXISTS before_caption TEXT,
  ADD COLUMN IF NOT EXISTS before_caption_bn TEXT,
  ADD COLUMN IF NOT EXISTS after_caption TEXT,
  ADD COLUMN IF NOT EXISTS after_caption_bn TEXT,
  ADD COLUMN IF NOT EXISTS meta_title TEXT,
  ADD COLUMN IF NOT EXISTS meta_description TEXT,
  ADD COLUMN IF NOT EXISTS details JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'portfolio_projects_status_check'
      AND conrelid = 'public.portfolio_projects'::regclass
  ) THEN
    ALTER TABLE public.portfolio_projects
      ADD CONSTRAINT portfolio_projects_status_check
      CHECK (status IN ('draft', 'published'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_portfolio_projects_slug_unique
  ON public.portfolio_projects (slug)
  WHERE slug IS NOT NULL AND length(trim(slug)) > 0;

CREATE INDEX IF NOT EXISTS idx_portfolio_projects_status_consent
  ON public.portfolio_projects (status, customer_consent_granted, service_date DESC);

ALTER TABLE public.portfolio_projects ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.portfolio_projects FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.portfolio_projects TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.portfolio_projects TO authenticated;

DROP POLICY IF EXISTS "Allow manage portfolio projects fallback" ON public.portfolio_projects;
DROP POLICY IF EXISTS "Authenticated can manage portfolio projects" ON public.portfolio_projects;
DROP POLICY IF EXISTS "Public can view portfolio projects" ON public.portfolio_projects;
DROP POLICY IF EXISTS "Public can view published consented portfolio projects" ON public.portfolio_projects;
DROP POLICY IF EXISTS "Admin manage portfolio projects" ON public.portfolio_projects;

CREATE POLICY "Public can view published consented portfolio projects"
ON public.portfolio_projects FOR SELECT TO anon, authenticated
USING (
  COALESCE(status, 'published') = 'published'
  AND customer_consent_granted = true
);

CREATE POLICY "Admin manage portfolio projects"
ON public.portfolio_projects FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

DROP TRIGGER IF EXISTS trg_portfolio_projects_updated_at ON public.portfolio_projects;
CREATE TRIGGER trg_portfolio_projects_updated_at
  BEFORE UPDATE ON public.portfolio_projects
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at_column();

-- ------------------------------------------------------------------------------
-- 7. URL REDIRECTS
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.url_redirects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_path TEXT UNIQUE NOT NULL,
  to_path TEXT NOT NULL,
  status_code INTEGER NOT NULL DEFAULT 301 CHECK (status_code IN (301, 302)),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_url_redirects_active_from
  ON public.url_redirects (from_path)
  WHERE is_active = true;

ALTER TABLE public.url_redirects ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.url_redirects FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.url_redirects TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.url_redirects TO authenticated;

DROP POLICY IF EXISTS "Public read active redirects" ON public.url_redirects;
DROP POLICY IF EXISTS "Admin full access url_redirects" ON public.url_redirects;

CREATE POLICY "Public read active redirects"
ON public.url_redirects FOR SELECT TO anon, authenticated
USING (is_active = true);

CREATE POLICY "Admin full access url_redirects"
ON public.url_redirects FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

-- ------------------------------------------------------------------------------
-- 8. IMAGE REGISTRY
--    hero_slides and hero_slides_managed remain nullable so siteDataFetcher
--    continues falling back to homepage_sections (sec-hero) when unmanaged.
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.image_registry (
  id TEXT PRIMARY KEY DEFAULT 'primary',
  version INTEGER NOT NULL DEFAULT 1,
  service_images JSONB NOT NULL DEFAULT '{}'::jsonb,
  site_images JSONB NOT NULL DEFAULT '{}'::jsonb,
  hero_videos JSONB NOT NULL DEFAULT '{}'::jsonb,
  project_images JSONB NOT NULL DEFAULT '{}'::jsonb,
  hero_slides JSONB,
  hero_slides_managed BOOLEAN,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.image_registry
  ADD COLUMN IF NOT EXISTS hero_slides JSONB,
  ADD COLUMN IF NOT EXISTS hero_slides_managed BOOLEAN,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE public.image_registry ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.image_registry FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.image_registry TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.image_registry TO authenticated;

DROP POLICY IF EXISTS "Public read image_registry" ON public.image_registry;
DROP POLICY IF EXISTS "Admin manage image_registry" ON public.image_registry;

CREATE POLICY "Public read image_registry"
ON public.image_registry FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Admin manage image_registry"
ON public.image_registry FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

DROP TRIGGER IF EXISTS trg_image_registry_updated_at ON public.image_registry;
CREATE TRIGGER trg_image_registry_updated_at
  BEFORE UPDATE ON public.image_registry
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at_column();

-- ------------------------------------------------------------------------------
-- 9. SERVICES FAQS
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.services_faqs (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  category_title_bn TEXT,
  category_title_en TEXT,
  question_bn TEXT NOT NULL,
  question_en TEXT NOT NULL,
  answer_bn TEXT NOT NULL,
  answer_en TEXT NOT NULL,
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.services_faqs
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_services_faqs_order
  ON public.services_faqs (sort_order, is_active);

ALTER TABLE public.services_faqs ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.services_faqs FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.services_faqs TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.services_faqs TO authenticated;

DROP POLICY IF EXISTS "Allow manage services faqs fallback" ON public.services_faqs;
DROP POLICY IF EXISTS "Authenticated can manage services faqs" ON public.services_faqs;
DROP POLICY IF EXISTS "Public can view services faqs" ON public.services_faqs;
DROP POLICY IF EXISTS "Admin manage services faqs" ON public.services_faqs;

CREATE POLICY "Public can view services faqs"
ON public.services_faqs FOR SELECT TO anon, authenticated
USING (is_active = true);

CREATE POLICY "Admin manage services faqs"
ON public.services_faqs FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

DROP TRIGGER IF EXISTS trg_services_faqs_updated_at ON public.services_faqs;
CREATE TRIGGER trg_services_faqs_updated_at
  BEFORE UPDATE ON public.services_faqs
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at_column();

-- ------------------------------------------------------------------------------
-- 10. RELOAD POSTGREST SCHEMA CACHE
-- ------------------------------------------------------------------------------

NOTIFY pgrst, 'reload schema';
