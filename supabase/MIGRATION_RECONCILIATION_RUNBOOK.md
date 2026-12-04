# Supabase Migration Reconciliation & Safe Rollout Runbook

## 1. Unique-Timestamp Migration Sequence (Collision Fix)

Previously, two legacy groups of migrations shared 8-digit version prefixes (`20261101` × 3 files and `20261103` × 4 files). Because Supabase CLI keys `supabase_migrations.schema_migrations.version` by the numeric prefix before the first `_`, duplicate prefixes collide on clean installs (`supabase db reset`) and upgrades (`supabase db push`).

The repository now uses a **unique-timestamp migration sequence** ordered strictly by SQL dependencies so fresh databases apply cleanly end-to-end while existing databases can be reconciled without touching data, RLS policies, function permissions, or Storage access.

### Verified SQL Dependency Order

| Previous Colliding Filename | Dependency Order | Unique-Timestamp Filename | Dependency Rationale |
| :--- | :---: | :--- | :--- |
| `20261101_admin_rbac.sql` | 1 | `20261101000001_admin_rbac.sql` | Creates `public.admin_users` before `complete_schema` policies reference it. |
| `20261101_complete_schema.sql` | 2 | `20261101000002_complete_schema.sql` | Creates core tables (`leads`, `audit_logs`, `site_header`, `navigation_items`, `homepage_sections`, `media_library`, `tracking_settings`), Storage buckets, and initial seed rows. |
| `20261101_production_security_hardening.sql` | 3 | `20261101000003_production_security_hardening.sql` | Tightens RLS policies on `leads`, `audit_logs`, and `admin_users` created above. |
| `20261103_lead_uuid_sync_and_notifications.sql` | 4 | `20261103000001_lead_uuid_sync_and_notifications.sql` | Creates `public.lead_notifications` and baseline `capture_partial_lead` / `complete_customer_lead` RPCs. |
| `20261103_lead_security_and_retry_system.sql` | 5 | `20261103000002_lead_security_and_retry_system.sql` | Adds `ownership_token`, `idempotency_key`, retry columns, and `claim_lead_notification` / `update_lead_notification_result`. |
| `20261103_final_reliability_and_security_patch.sql` | 6 | `20261103000003_final_reliability_and_security_patch.sql` | Hardens RPC signatures and `REVOKE`/`GRANT` permissions on lead and notification functions. |
| `20261103_lead_performance_indexes.sql` | 7 | `20261103000004_lead_performance_indexes.sql` | Adds B-tree indexes on `public.leads` and `public.audit_logs`. |

---

## 2. Reconciling an Existing Database (Staging FIRST, Then Production)

> **Important:** Run these steps on a **staging** database (or staging clone of production) and review the results before touching production. Never drop tables or truncate data during reconciliation.

### Step A — Inspect Currently Recorded Migration History (Read-Only)
Run in Supabase SQL Editor or via `supabase migration list`:

```sql
SELECT version, name
FROM supabase_migrations.schema_migrations
ORDER BY version;
```

### Step B — Verify Legacy Objects Already Exist in the Target Database (Read-Only)
Confirm that the objects from the `20261101*` and `20261103*` groups are already present before marking them applied:

```sql
SELECT
  to_regclass('public.admin_users') AS has_admin_users,
  to_regclass('public.leads') AS has_leads,
  to_regclass('public.homepage_sections') AS has_homepage_sections,
  to_regclass('public.lead_notifications') AS has_lead_notifications,
  to_regprocedure('public.is_admin(uuid)') AS has_is_admin,
  to_regprocedure('public.claim_lead_notification(uuid, text, boolean)') AS has_claim_fn;
```

### Step C — Repair `schema_migrations` Mapping (Only for Legacy Versions Already Applied)
Adjust the version list below to match your exact output from Step A:

```bash
# 1. Remove the colliding 8-digit entries if present in schema_migrations
supabase migration repair --status reverted 20261101 20261103

# 2. Mark the corresponding unique 14-digit versions already present in the DB as applied
supabase migration repair --status applied \
  20261101000001 20261101000002 20261101000003 \
  20261103000001 20261103000002 20261103000003 20261103000004

# 3. Preview pending migrations without mutating schema
supabase db push --dry-run
```

If any of the 7 files were **not** previously applied in that database (for example, `idx_leads_status_created_at` from `20261103000004` is missing), omit that version from `--status applied` so `supabase db push` applies it cleanly.

### Step D — Validate Both Fresh Install and Upgrade in Staging
1. **Fresh install test (local/staging):**
   ```bash
   supabase db reset
   ```
   Confirm all migrations from `20261017` through `20261120` apply with zero errors.
2. **In-place upgrade test (staging copy of production):**
   ```bash
   supabase db push --dry-run
   supabase db push
   ```
3. **Preserve check (read-only):** Confirm existing `leads`, `customer_reviews`, `homepage_sections`, `site_settings`, `admin_users`, RLS policies, and Storage bucket policies (`site-assets`, `site-media`, `site-videos`) remain intact.

---

## 3. Verify `20261117_reviews_bilingual_and_import.sql` Against Existing `public_customer_reviews`

`20261117_reviews_bilingual_and_import.sql` safely upgrades existing databases using `DROP VIEW IF EXISTS public.public_customer_reviews;` before recreating the restricted public view (preventing PostgreSQL `42P16` column-rename errors).

```sql
-- 1. Confirm only intended columns exist on public_customer_reviews (zero email/user_id/moderation columns)
SELECT column_name
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'public_customer_reviews'
ORDER BY ordinal_position;

-- 2. Confirm anon role cannot read base table customer_reviews directly
SET LOCAL ROLE anon;
SELECT COUNT(*) FROM public.public_customer_reviews; -- succeeds (published non-spam only)
-- SELECT * FROM public.customer_reviews; -- MUST fail / return 0 rows
RESET ROLE;
```

---

## 4. Preview `20261118_update_blog_posts_content.sql` BEFORE Applying

1. Run the read-only preview script `supabase/scripts/preview_20261118_blog_posts_diff.sql` in SQL Editor.
2. Verify exactly 10 existing rows match the intended IDs/slugs and review `has_newer_cms_edit` before applying.
3. Confirm `published` and `published_at` remain untouched.

---

## 5. Verify `20261119_guest_reviews_rpc.sql` (Guest Website Reviews)

```sql
SET LOCAL ROLE anon;
SELECT id, customer_name, rating, source, is_verified_google
FROM public.submit_guest_customer_review(
  'Test Guest',
  'Rooftop Water Tank Cleaning (ছাদের ট্যাংক ক্লিনিং)',
  'Uttara',
  5,
  'Very professional and clean overhead water tank cleaning service.',
  'en',
  'staging-test-req-001',
  ''
);
RESET ROLE;

DELETE FROM public.customer_reviews WHERE client_request_id = 'staging-test-req-001';
```

---

## 6. Apply & Verify `20261120_booking_persistence_and_durable_notifications.sql`

This additive migration upgrades `public.complete_customer_lead(...)` (all new parameters have safe `DEFAULT` values for 100% backward compatibility) and adds durable server-side notification queuing:

1. Persists `number_of_tanks`, `building_type`, `tank_location`, `estimated_price`, `number_of_flats`, and `idempotency_key` on both fresh bookings and draft-completion updates.
2. Automatically enforces `number_of_tanks = 2` when both overhead and reserve tanks are selected if the caller did not pass a higher count.
3. Always returns the effective `ownership_token` (including when completing an existing draft) so server notification dispatch never fails with a missing-token error.
4. Enforces idempotency via `p_idempotency_key` so double clicks and network retries return the existing lead without creating duplicates.
5. Atomically enqueues a `pending` record in `public.lead_notifications` (`ON CONFLICT (lead_id, notification_type) DO NOTHING`) inside a non-fatal sub-block so notification delivery survives immediate tab close and NEVER rolls back a saved lead.
6. Adds `public.get_due_lead_notifications(p_limit INT)` (restricted strictly to `service_role`) for durable retry/drain via `/api/leads/notify?cron=1`.

### Staging Verification SQL
```sql
-- 1. Fresh booking for both overhead & reserve tanks with idempotency key
SET LOCAL ROLE anon;
SELECT * FROM public.complete_customer_lead(
  p_lead_id => NULL,
  p_customer_name => 'Staging Tank Test',
  p_phone => '01700000099',
  p_area => 'Uttara',
  p_service_type => 'Both Water Tank Cleaning',
  p_tank_type => 'Both',
  p_number_of_tanks => 2,
  p_building_type => 'Residential Apartment',
  p_idempotency_key => 'staging-idem-test-001'
);

-- 2. Repeat with identical idempotency key -> must return same id & is_duplicate_prevented = true
SELECT * FROM public.complete_customer_lead(
  p_lead_id => NULL,
  p_customer_name => 'Staging Tank Test',
  p_phone => '01700000099',
  p_area => 'Uttara',
  p_service_type => 'Both Water Tank Cleaning',
  p_tank_type => 'Both',
  p_number_of_tanks => 2,
  p_building_type => 'Residential Apartment',
  p_idempotency_key => 'staging-idem-test-001'
);
RESET ROLE;

-- 3. Verify lead fields and durable pending notification row
SELECT id, lead_number, tank_type, number_of_tanks, building_type, idempotency_key, ownership_token IS NOT NULL AS has_token
FROM public.leads
WHERE idempotency_key = 'staging-idem-test-001';

SELECT lead_id, notification_type, status, retry_count
FROM public.lead_notifications
WHERE lead_id IN (SELECT id FROM public.leads WHERE idempotency_key = 'staging-idem-test-001');

-- 4. Clean up staging test data
DELETE FROM public.leads WHERE idempotency_key = 'staging-idem-test-001';
```
