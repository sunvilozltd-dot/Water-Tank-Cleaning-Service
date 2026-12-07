-- ==============================================================================
-- SUNVILOZ CLEAN CARE — READ-ONLY RLS & RBAC VERIFICATION QUERIES
-- File: supabase/scripts/verify_policies.sql
-- Usage: Run in Supabase SQL Editor after applying 20261206_security_consolidation.sql.
--        All statements below are strictly read-only SELECT queries.
-- ==============================================================================

-- 1. List all pg_policies where anon or public has ALL, INSERT, UPDATE, or DELETE
--    Expected: ONLY validated INSERT policies on public.leads and public.cta_events
--    (zero ALL, UPDATE, or DELETE policies for anon/public).
SELECT
    schemaname,
    tablename,
    policyname,
    cmd,
    roles,
    qual,
    with_check
FROM pg_policies
WHERE ('anon' = ANY(roles) OR 'public' = ANY(roles))
  AND cmd IN ('ALL', 'INSERT', 'UPDATE', 'DELETE')
ORDER BY schemaname, tablename, cmd, policyname;

-- 2. List all storage.objects policies
--    Expected: Public SELECT only on site-assets / site-media / site-videos;
--    INSERT / UPDATE / DELETE restricted to authenticated + public.is_admin(auth.uid()).
SELECT
    schemaname,
    tablename,
    policyname,
    cmd,
    roles,
    qual,
    with_check
FROM pg_policies
WHERE schemaname = 'storage'
  AND tablename = 'objects'
ORDER BY cmd, policyname;

-- 3. Verify public.is_admin and public.is_super_admin exist exactly once each,
--    with parameter name `user_id`, SECURITY DEFINER, and safe search_path.
SELECT
    n.nspname AS schema_name,
    p.proname AS function_name,
    COUNT(*) OVER (PARTITION BY n.nspname, p.proname) AS overload_count,
    pg_get_function_identity_arguments(p.oid) AS identity_args,
    p.prosecdef AS is_security_definer,
    p.proconfig AS function_config
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('is_admin', 'is_super_admin')
ORDER BY p.proname, identity_args;
