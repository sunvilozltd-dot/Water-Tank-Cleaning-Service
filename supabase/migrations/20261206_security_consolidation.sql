-- ==============================================================================
-- SUNVILOZ CLEAN CARE — SECURITY & RLS CONSOLIDATION MIGRATION
-- Migration: 20261206_security_consolidation.sql
--
-- IDEMPOTENT & NON-DESTRUCTIVE:
--   - Safe to re-run on both fresh and existing databases.
--   - Deletes NO application data and NEVER modifies or deletes rows in
--     public.admin_users.
--   - Preserves existing RPC grants for create_partial_lead, update_partial_lead,
--     complete_customer_lead, and submit_guest_customer_review.
--
-- WHAT THIS MIGRATION REMOVES / HARDENS:
--   1. Replaces public.is_admin(user_id uuid) and public.is_super_admin(user_id uuid)
--      so they authorize STRICTLY on admin_users.id = user_id AND is_active = true
--      AND role check (removes ALL email / auth.jwt() email matching).
--   2. Removes the legacy auth.users email-based auto-promotion trigger
--      (on_auth_user_created) if present and privileges permit (no rows deleted).
--   3. Fixes public.admin_users SELECT policy so JWT email matching is removed:
--      authenticated users can read only their own row by auth.uid() = id, and
--      super_admins can read/manage all admin_users rows.
--   4. Drops permissive anon "...fallback" policies from 20261106 and unrestricted
--      "FOR ALL TO authenticated USING (true)" policies across:
--      site_settings, services, work_videos, special_offers, services_faqs,
--      blog_posts, portfolio_projects, customer_reviews, site_header,
--      navigation_items, homepage_sections, media_library, tracking_settings,
--      and any anon INSERT/UPDATE/DELETE policies on storage.objects.
--   5. Drops legacy anonymous INSERT policies on audit_logs (audit_logs stays
--      strictly admin-only as established in 20261102).
--   6. Emits RAISE NOTICE (without dropping) for any unexpected remaining policy
--      granting anon or public ALL, UPDATE, or DELETE in pg_policies.
--   7. Re-asserts least-privilege policies for public read (published/active
--      content only), admin-only mutations via public.is_admin(auth.uid()),
--      admin-only storage writes on site-assets / site-media / site-videos,
--      validated anon INSERT on leads and cta_events, and preserves the
--      public_customer_reviews view + guest review RPC without direct anon
--      access to public.customer_reviews.
--
-- MANUAL VERIFICATION REQUIRED IN SUPABASE DASHBOARD:
--   1. Authentication -> Providers / Sign-in settings:
--      - Ensure "Allow new users to sign up" (public signups) is DISABLED
--        (unless explicitly needed for non-admin flows).
--      - Ensure "Confirm email" is ENABLED so unverified emails cannot sign in.
--   2. Database -> public.admin_users:
--      - Verify every active admin row has its real auth.users.id UUID (not a
--        placeholder UUID) so public.is_admin(auth.uid()) matches cleanly.
--   3. Run supabase/scripts/verify_policies.sql in the SQL Editor after applying
--      this migration and review all query outputs and NOTICE messages.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. STRICT ID-ONLY SECURITY DEFINER RBAC FUNCTIONS
--    Parameter name MUST remain `user_id` (PostgreSQL rejects renaming params
--    in CREATE OR REPLACE FUNCTION).
-- ------------------------------------------------------------------------------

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

CREATE OR REPLACE FUNCTION public.is_super_admin(user_id uuid)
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
          AND role = 'super_admin'
    );
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.is_super_admin(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_super_admin(uuid) TO authenticated;

-- Safely remove legacy email-based auto-promotion trigger on auth.users if present
-- (never touches existing rows in public.admin_users)
DO $$
BEGIN
    DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE '[20261206_security_consolidation] Insufficient privilege to drop trigger on_auth_user_created on auth.users; verify manually in Supabase Dashboard.';
END $$;

-- ------------------------------------------------------------------------------
-- 2. ADMIN_USERS RLS POLICIES (STRICT ID-ONLY; ZERO JWT EMAIL MATCHING)
-- ------------------------------------------------------------------------------

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own admin role" ON public.admin_users;
DROP POLICY IF EXISTS "Users can read own admin record" ON public.admin_users;
DROP POLICY IF EXISTS "Super admins can view all admin users" ON public.admin_users;
DROP POLICY IF EXISTS "Super admins can manage admin users" ON public.admin_users;
DROP POLICY IF EXISTS "Super admins can update admin users" ON public.admin_users;
DROP POLICY IF EXISTS "Super admins can delete admin users" ON public.admin_users;
DROP POLICY IF EXISTS "Super admins can insert admin users" ON public.admin_users;

-- Authenticated users may read ONLY their own row by UUID; super admins may read all
CREATE POLICY "Users can read own admin record"
ON public.admin_users FOR SELECT TO authenticated
USING (
    auth.uid() = id
    OR public.is_super_admin(auth.uid())
);

-- Only active super_admins may insert, update, or delete admin_users rows
CREATE POLICY "Super admins can manage admin users"
ON public.admin_users FOR ALL TO authenticated
USING (public.is_super_admin(auth.uid()))
WITH CHECK (public.is_super_admin(auth.uid()));

-- ------------------------------------------------------------------------------
-- 3. DROP KNOWN PERMISSIVE ANON / LEGACY POLICIES & RE-ASSERT CONTENT POLICIES
-- ------------------------------------------------------------------------------

-- 3.1 site_settings
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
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

-- 3.2 image_registry
DO $$
BEGIN
    IF to_regclass('public.image_registry') IS NOT NULL THEN
        EXECUTE 'ALTER TABLE public.image_registry ENABLE ROW LEVEL SECURITY';
        EXECUTE 'DROP POLICY IF EXISTS "Public read image_registry" ON public.image_registry';
        EXECUTE 'DROP POLICY IF EXISTS "Admin manage image_registry" ON public.image_registry';
        EXECUTE 'CREATE POLICY "Public read image_registry" ON public.image_registry FOR SELECT TO anon, authenticated USING (true)';
        EXECUTE 'CREATE POLICY "Admin manage image_registry" ON public.image_registry FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()))';
    END IF;
END $$;

-- 3.3 services
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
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

-- 3.4 work_videos
ALTER TABLE public.work_videos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow manage work videos fallback" ON public.work_videos;
DROP POLICY IF EXISTS "Authenticated can manage work videos" ON public.work_videos;
DROP POLICY IF EXISTS "Public can view work videos" ON public.work_videos;
DROP POLICY IF EXISTS "Admin manage work videos" ON public.work_videos;

CREATE POLICY "Public can view work videos"
ON public.work_videos FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Admin manage work videos"
ON public.work_videos FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

-- 3.5 special_offers
ALTER TABLE public.special_offers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow manage special offers fallback" ON public.special_offers;
DROP POLICY IF EXISTS "Authenticated can manage special offers" ON public.special_offers;
DROP POLICY IF EXISTS "Public can view special offers" ON public.special_offers;
DROP POLICY IF EXISTS "Admin manage special offers" ON public.special_offers;

CREATE POLICY "Public can view special offers"
ON public.special_offers FOR SELECT TO anon, authenticated
USING (is_active = true);

CREATE POLICY "Admin manage special offers"
ON public.special_offers FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

-- 3.6 services_faqs
ALTER TABLE public.services_faqs ENABLE ROW LEVEL SECURITY;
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

-- 3.7 blog_posts
ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;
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

-- 3.8 portfolio_projects
ALTER TABLE public.portfolio_projects ENABLE ROW LEVEL SECURITY;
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

-- 3.9 site_header, navigation_items, homepage_sections, media_library, tracking_settings
ALTER TABLE public.site_header ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow read site_header" ON public.site_header;
DROP POLICY IF EXISTS "Allow update site_header" ON public.site_header;
DROP POLICY IF EXISTS "Public can view site header" ON public.site_header;
DROP POLICY IF EXISTS "Only admins can manage site header" ON public.site_header;

CREATE POLICY "Public can view site header"
ON public.site_header FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Only admins can manage site header"
ON public.site_header FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

ALTER TABLE public.navigation_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow read navigation_items" ON public.navigation_items;
DROP POLICY IF EXISTS "Allow manage navigation_items" ON public.navigation_items;
DROP POLICY IF EXISTS "Public can view navigation items" ON public.navigation_items;
DROP POLICY IF EXISTS "Only admins can manage navigation items" ON public.navigation_items;

CREATE POLICY "Public can view navigation items"
ON public.navigation_items FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Only admins can manage navigation items"
ON public.navigation_items FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

ALTER TABLE public.homepage_sections ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow read homepage_sections" ON public.homepage_sections;
DROP POLICY IF EXISTS "Allow manage homepage_sections" ON public.homepage_sections;
DROP POLICY IF EXISTS "Public can view homepage sections" ON public.homepage_sections;
DROP POLICY IF EXISTS "Only admins can manage homepage sections" ON public.homepage_sections;

CREATE POLICY "Public can view homepage sections"
ON public.homepage_sections FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Only admins can manage homepage sections"
ON public.homepage_sections FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

ALTER TABLE public.media_library ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow read media_library" ON public.media_library;
DROP POLICY IF EXISTS "Allow manage media_library" ON public.media_library;
DROP POLICY IF EXISTS "Public can view media library" ON public.media_library;
DROP POLICY IF EXISTS "Only admins can manage media library" ON public.media_library;

CREATE POLICY "Public can view media library"
ON public.media_library FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Only admins can manage media library"
ON public.media_library FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

ALTER TABLE public.tracking_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow read tracking_settings" ON public.tracking_settings;
DROP POLICY IF EXISTS "Allow manage tracking_settings" ON public.tracking_settings;
DROP POLICY IF EXISTS "Public can view tracking settings" ON public.tracking_settings;
DROP POLICY IF EXISTS "Only admins can manage tracking settings" ON public.tracking_settings;

CREATE POLICY "Public can view tracking settings"
ON public.tracking_settings FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Only admins can manage tracking settings"
ON public.tracking_settings FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

-- 3.10 service_zones, zone_areas, url_redirects, content_revisions, indexnow_logs, indexnow_outbox, site_seed_history
ALTER TABLE public.service_zones ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read published visible zones" ON public.service_zones;
DROP POLICY IF EXISTS "Admin full access service_zones" ON public.service_zones;

CREATE POLICY "Public read published visible zones"
ON public.service_zones FOR SELECT TO anon, authenticated
USING (is_visible = true AND status = 'published');

CREATE POLICY "Admin full access service_zones"
ON public.service_zones FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

ALTER TABLE public.zone_areas ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read published visible areas" ON public.zone_areas;
DROP POLICY IF EXISTS "Admin full access zone_areas" ON public.zone_areas;

CREATE POLICY "Public read published visible areas"
ON public.zone_areas FOR SELECT TO anon, authenticated
USING (is_visible = true AND status = 'published');

CREATE POLICY "Admin full access zone_areas"
ON public.zone_areas FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

ALTER TABLE public.url_redirects ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read active redirects" ON public.url_redirects;
DROP POLICY IF EXISTS "Admin full access url_redirects" ON public.url_redirects;

CREATE POLICY "Public read active redirects"
ON public.url_redirects FOR SELECT TO anon, authenticated
USING (is_active = true);

CREATE POLICY "Admin full access url_redirects"
ON public.url_redirects FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

ALTER TABLE public.content_revisions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admin full access content_revisions" ON public.content_revisions;
CREATE POLICY "Admin full access content_revisions"
ON public.content_revisions FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

ALTER TABLE public.indexnow_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admin full access indexnow_logs" ON public.indexnow_logs;
CREATE POLICY "Admin full access indexnow_logs"
ON public.indexnow_logs FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

ALTER TABLE public.indexnow_outbox ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admin full access indexnow_outbox" ON public.indexnow_outbox;
CREATE POLICY "Admin full access indexnow_outbox"
ON public.indexnow_outbox FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

ALTER TABLE public.site_seed_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admin access site_seed_history" ON public.site_seed_history;
CREATE POLICY "Admin access site_seed_history"
ON public.site_seed_history FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

-- ------------------------------------------------------------------------------
-- 4. CUSTOMER REVIEWS (Preserve public_customer_reviews view & guest RPC)
--    Base table remains strictly locked against direct anon access; public
--    reads use public.public_customer_reviews (status IN published/approved,
--    is_spam = false), and guest writes use submit_guest_customer_review().
-- ------------------------------------------------------------------------------

ALTER TABLE public.customer_reviews ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.customer_reviews FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.customer_reviews TO authenticated;

DROP POLICY IF EXISTS "Allow admin delete fallback" ON public.customer_reviews;
DROP POLICY IF EXISTS "Admins can manage all reviews" ON public.customer_reviews;
DROP POLICY IF EXISTS "Admins can view all customer reviews" ON public.customer_reviews;
DROP POLICY IF EXISTS "Admins can update review status" ON public.customer_reviews;
DROP POLICY IF EXISTS "Admins can delete reviews" ON public.customer_reviews;
DROP POLICY IF EXISTS "Public can view approved customer reviews" ON public.customer_reviews;
DROP POLICY IF EXISTS "Public can view published customer reviews" ON public.customer_reviews;
DROP POLICY IF EXISTS "Customers can submit reviews as pending" ON public.customer_reviews;
DROP POLICY IF EXISTS "Public can submit instant reviews" ON public.customer_reviews;
DROP POLICY IF EXISTS "Authenticated Google users can submit website reviews" ON public.customer_reviews;
DROP POLICY IF EXISTS "Admin select all customer reviews" ON public.customer_reviews;
DROP POLICY IF EXISTS "Admins can insert imported customer reviews" ON public.customer_reviews;
DROP POLICY IF EXISTS "Admin update customer reviews" ON public.customer_reviews;
DROP POLICY IF EXISTS "Admin delete customer reviews" ON public.customer_reviews;

CREATE POLICY "Admin select all customer reviews"
ON public.customer_reviews FOR SELECT TO authenticated
USING (public.is_admin(auth.uid()));

CREATE POLICY "Admins can insert imported customer reviews"
ON public.customer_reviews FOR INSERT TO authenticated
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
ON public.customer_reviews FOR UPDATE TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (
    public.is_admin(auth.uid())
    AND photo_url IS NULL
    AND avatar_url IS NULL
);

CREATE POLICY "Admin delete customer reviews"
ON public.customer_reviews FOR DELETE TO authenticated
USING (public.is_admin(auth.uid()));

-- Ensure public_customer_reviews read view remains accessible to anon & authenticated
DO $$
BEGIN
    IF to_regclass('public.public_customer_reviews') IS NOT NULL THEN
        EXECUTE 'GRANT SELECT ON TABLE public.public_customer_reviews TO anon, authenticated';
    END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 5. LEADS, CTA EVENTS & AUDIT LOGS
--    Keep validated anon INSERT on leads and cta_events; keep audit_logs
--    admin-only (matching 20261102). RPC grants for create_partial_lead,
--    update_partial_lead, complete_customer_lead, and submit_guest_customer_review
--    are NOT revoked or modified.
-- ------------------------------------------------------------------------------

-- 5.1 leads
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can insert quotation leads" ON public.leads;
DROP POLICY IF EXISTS "Allow anonymous visitors to insert quotation leads" ON public.leads;
DROP POLICY IF EXISTS "Allow public visitors to insert quotation leads" ON public.leads;
DROP POLICY IF EXISTS "Allow anon to select own lead" ON public.leads;
DROP POLICY IF EXISTS "Public can select leads" ON public.leads;
DROP POLICY IF EXISTS "Public can view leads" ON public.leads;
DROP POLICY IF EXISTS "Allow authenticated staff to view and manage leads" ON public.leads;
DROP POLICY IF EXISTS "Only active admins can view and manage leads" ON public.leads;

CREATE POLICY "Allow public visitors to insert quotation leads"
ON public.leads FOR INSERT TO anon, authenticated
WITH CHECK (
    length(trim(customer_name)) >= 2
    AND length(regexp_replace(phone, '\D', '', 'g')) >= 10
);

CREATE POLICY "Only active admins can view and manage leads"
ON public.leads FOR ALL TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

-- 5.2 cta_events
ALTER TABLE public.cta_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public insert cta_events" ON public.cta_events;
DROP POLICY IF EXISTS "Admin read cta_events" ON public.cta_events;
DROP POLICY IF EXISTS "Admin manage cta_events" ON public.cta_events;

CREATE POLICY "Public insert cta_events"
ON public.cta_events FOR INSERT TO anon, authenticated
WITH CHECK (event_name IN ('click_call', 'click_whatsapp'));

CREATE POLICY "Admin read cta_events"
ON public.cta_events FOR SELECT TO authenticated
USING (public.is_admin(auth.uid()));

-- 5.3 audit_logs
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow insert to audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Allow read audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Only active admins can view audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Only admins can view audit logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Allow system and admin insert audit logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Only active admins can insert audit logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Admins can view audit logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Anyone can insert audit logs" ON public.audit_logs;

CREATE POLICY "Only active admins can view audit logs"
ON public.audit_logs FOR SELECT TO authenticated
USING (public.is_admin(auth.uid()));

CREATE POLICY "Only active admins can insert audit logs"
ON public.audit_logs FOR INSERT TO authenticated
WITH CHECK (public.is_admin(auth.uid()));

-- ------------------------------------------------------------------------------
-- 6. STORAGE.OBJECTS SECURITY
--    Drop all known/remaining anon INSERT/UPDATE/DELETE policies on
--    storage.objects; allow public SELECT and admin-only writes strictly on
--    buckets: site-assets, site-media, site-videos.
-- ------------------------------------------------------------------------------

DROP POLICY IF EXISTS "Public can view site assets" ON storage.objects;
DROP POLICY IF EXISTS "Public can view site storage" ON storage.objects;
DROP POLICY IF EXISTS "Allow uploads to site storage" ON storage.objects;
DROP POLICY IF EXISTS "Only admins can upload to site storage" ON storage.objects;
DROP POLICY IF EXISTS "Only admins can update site storage" ON storage.objects;
DROP POLICY IF EXISTS "Only admins can delete site storage" ON storage.objects;

-- Drop any other lingering anon INSERT / UPDATE / DELETE / ALL policies on storage.objects
DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN
        SELECT policyname
        FROM pg_policies
        WHERE schemaname = 'storage'
          AND tablename = 'objects'
          AND cmd IN ('ALL', 'INSERT', 'UPDATE', 'DELETE')
          AND ('anon' = ANY(roles) OR 'public' = ANY(roles))
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', pol.policyname);
    END LOOP;
END $$;

CREATE POLICY "Public can view site storage"
ON storage.objects FOR SELECT TO anon, authenticated
USING (bucket_id IN ('site-assets', 'site-media', 'site-videos'));

CREATE POLICY "Only admins can upload to site storage"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
    bucket_id IN ('site-assets', 'site-media', 'site-videos')
    AND public.is_admin(auth.uid())
);

CREATE POLICY "Only admins can update site storage"
ON storage.objects FOR UPDATE TO authenticated
USING (
    bucket_id IN ('site-assets', 'site-media', 'site-videos')
    AND public.is_admin(auth.uid())
)
WITH CHECK (
    bucket_id IN ('site-assets', 'site-media', 'site-videos')
    AND public.is_admin(auth.uid())
);

CREATE POLICY "Only admins can delete site storage"
ON storage.objects FOR DELETE TO authenticated
USING (
    bucket_id IN ('site-assets', 'site-media', 'site-videos')
    AND public.is_admin(auth.uid())
);

-- ------------------------------------------------------------------------------
-- 7. AUDIT NOTICE SWEEP (READ-ONLY: REPORTS ANY REMAINING ANON/PUBLIC
--    ALL / UPDATE / DELETE POLICIES WITHOUT DROPPING THEM)
-- ------------------------------------------------------------------------------

DO $$
DECLARE
    pol RECORD;
    found_any BOOLEAN := false;
BEGIN
    FOR pol IN
        SELECT schemaname, tablename, policyname, cmd, roles
        FROM pg_policies
        WHERE schemaname IN ('public', 'storage')
          AND cmd IN ('ALL', 'UPDATE', 'DELETE')
          AND ('anon' = ANY(roles) OR 'public' = ANY(roles))
        ORDER BY schemaname, tablename, policyname
    LOOP
        found_any := true;
        RAISE NOTICE '[SECURITY REVIEW] Remaining permissive policy: %.% -> "%" (cmd=%, roles=%)',
            pol.schemaname, pol.tablename, pol.policyname, pol.cmd, pol.roles;
    END LOOP;

    IF NOT found_any THEN
        RAISE NOTICE '[SECURITY REVIEW] OK: Zero remaining anon/public ALL, UPDATE, or DELETE policies found in public/storage schemas.';
    END IF;
END $$;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
