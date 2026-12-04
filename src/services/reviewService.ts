import {
  CustomerReview,
  PublicCustomerReview,
  ReviewSubmissionPayload,
  ReviewImportInputRow,
  ReviewImportCommitResult,
  ReviewStats,
  ReviewLanguage,
  GoogleReviewUser
} from '../types/review';
import { supabase, isSupabaseConfigured } from '../utils/supabaseClient';
import {
  buildReviewImportPreview,
  detectReviewLanguage,
  MAX_OWNER_IMPORT_REVIEWS,
  sanitizeReviewText
} from '../utils/reviewImportUtils';

const GOOGLE_USER_SESSION_KEY = 'sunviloz_google_reviewer_session';
export const REVIEWS_CHANGED_EVENT = 'sunviloz_customer_reviews_changed';

// Text-only public column projections on public_customer_reviews view
// (strictly excludes email, google_user_id, photos, avatars, hidden rows, and moderation notes)
const PUBLIC_VIEW_EXTENDED_COLUMNS =
  'id, customer_name, service_type, area, rating, description, original_language, translated_text_bn, translated_text_en, source, external_source_label, is_verified_google, created_at, approved_at';

const PUBLIC_VIEW_LEGACY_COLUMNS =
  'id, customer_name, service_type, rating, description, is_verified_google, created_at, approved_at';

// In-memory request deduplication key for active submission attempts
const inFlightSubmissions = new Set<string>();

function notifyReviewsChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(REVIEWS_CHANGED_EVENT));
  }
}

function mapDbRowToCustomerReview(item: any, omitPrivate: boolean): CustomerReview {
  const description = typeof item.description === 'string' ? item.description : '';
  const detectedLang: ReviewLanguage =
    item.original_language === 'bn' || item.original_language === 'en'
      ? item.original_language
      : detectReviewLanguage(description);

  return {
    id: String(item.id),
    customerName: String(item.customer_name || ''),
    customerEmail: omitPrivate ? '' : String(item.customer_email || ''),
    googleUserId: omitPrivate ? undefined : item.google_user_id || undefined,
    serviceType: String(item.service_type || ''),
    area: item.area ? String(item.area) : undefined,
    rating: Math.max(1, Math.min(5, Number(item.rating) || 5)),
    description,
    originalLanguage: detectedLang,
    translatedTextBn: item.translated_text_bn ? String(item.translated_text_bn) : undefined,
    translatedTextEn: item.translated_text_en ? String(item.translated_text_en) : undefined,
    source: item.source === 'imported' ? 'imported' : 'website',
    externalSourceLabel: item.external_source_label ? String(item.external_source_label) : undefined,
    importFingerprint: omitPrivate ? undefined : item.import_fingerprint || undefined,
    ownerPermissionConfirmed: omitPrivate ? undefined : Boolean(item.owner_permission_confirmed),
    status: (item.status || 'published') as CustomerReview['status'],
    rejectionReason: omitPrivate ? undefined : item.rejection_reason || undefined,
    hiddenReason: omitPrivate ? undefined : item.hidden_reason || undefined,
    isVerifiedGoogle: Boolean(item.is_verified_google),
    isSpam: Boolean(item.is_spam),
    createdAt: item.created_at || new Date().toISOString(),
    updatedAt: item.updated_at || undefined,
    approvedAt: item.approved_at || item.created_at || undefined
  };
}

function mapPublicViewRow(item: any): PublicCustomerReview {
  const description = typeof item.description === 'string' ? item.description : '';
  const detectedLang: ReviewLanguage =
    item.original_language === 'bn' || item.original_language === 'en'
      ? item.original_language
      : detectReviewLanguage(description);

  return {
    id: String(item.id),
    customerName: String(item.customer_name || ''),
    serviceType: String(item.service_type || ''),
    area: item.area ? String(item.area) : undefined,
    rating: Math.max(1, Math.min(5, Number(item.rating) || 5)),
    description,
    originalLanguage: detectedLang,
    translatedTextBn: item.translated_text_bn ? String(item.translated_text_bn) : undefined,
    translatedTextEn: item.translated_text_en ? String(item.translated_text_en) : undefined,
    source: item.source === 'imported' ? 'imported' : 'website',
    externalSourceLabel: item.external_source_label ? String(item.external_source_label) : undefined,
    isVerifiedGoogle: Boolean(item.is_verified_google),
    createdAt: item.created_at || new Date().toISOString(),
    approvedAt: item.approved_at || item.created_at || undefined
  };
}

export function isReviewPubliclyVisible(
  r: Pick<CustomerReview, 'status' | 'isSpam'> | PublicCustomerReview
): boolean {
  if ('isSpam' in r && r.isSpam) return false;
  if ('status' in r) {
    return r.status === 'published' || r.status === 'approved';
  }
  return true;
}

/**
 * Generates a valid standard RFC4122 v4 UUID for database compatibility.
 */
export function generateUUID(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Extracts up to 2 uppercase text initials for text-only reviewer avatars.
 */
export function getReviewerInitials(name: string): string {
  const clean = (name || '').trim();
  if (!clean) return 'C';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return Array.from(parts[0]).slice(0, 1).join('').toUpperCase();
  }
  const first = Array.from(parts[0])[0] || '';
  const last = Array.from(parts[parts.length - 1])[0] || '';
  return `${first}${last}`.toUpperCase();
}

/**
 * Returns SSR-injected public reviews synchronously when available.
 */
export function getInitialSsrPublicReviews(): PublicCustomerReview[] {
  const globalSnap = (globalThis as any).__INITIAL_PUBLIC_REVIEWS__;
  if (Array.isArray(globalSnap)) return globalSnap as PublicCustomerReview[];
  if (typeof window !== 'undefined' && Array.isArray((window as any).__INITIAL_PUBLIC_REVIEWS__)) {
    return (window as any).__INITIAL_PUBLIC_REVIEWS__ as PublicCustomerReview[];
  }
  return [];
}

function sortByDateDesc<T extends { createdAt: string }>(items: T[]): T[] {
  return [...items].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

/**
 * Retrieves public published text-only reviews strictly from the privacy-safe
 * `public_customer_reviews` Supabase view.
 * Never reads or writes Supabase Storage; never fabricates local-only published entries.
 */
export async function getPublicApprovedReviews(): Promise<PublicCustomerReview[]> {
  if (!isSupabaseConfigured()) {
    return getInitialSsrPublicReviews();
  }

  try {
    let queryResult: { data: any[] | null; error: any } = await supabase
      .from('public_customer_reviews')
      .select(PUBLIC_VIEW_EXTENDED_COLUMNS)
      .order('created_at', { ascending: false });

    // Backward-compatible fallback if older public_customer_reviews view has not yet been upgraded
    if (queryResult.error && /column .* does not exist/i.test(queryResult.error.message || '')) {
      queryResult = await supabase
        .from('public_customer_reviews')
        .select(PUBLIC_VIEW_LEGACY_COLUMNS)
        .order('created_at', { ascending: false });
    }

    if (!queryResult.error && Array.isArray(queryResult.data)) {
      const seenIds = new Set<string>();
      const uniquePublished: PublicCustomerReview[] = [];
      for (const row of queryResult.data) {
        const mapped = mapPublicViewRow(row);
        if (!mapped.id || seenIds.has(mapped.id)) continue;
        seenIds.add(mapped.id);
        uniquePublished.push(mapped);
      }
      return sortByDateDesc(uniquePublished);
    }
  } catch {
    // Fall back to SSR snapshot on transient network error (never fake local-only rows)
  }

  return getInitialSsrPublicReviews();
}

/**
 * Retrieves all reviews (published, hidden, pending, rejected, imported) for Admin Dashboard.
 * Strictly queries Supabase `customer_reviews` (authorized by Admin RLS).
 */
export async function getAllReviewsForAdmin(): Promise<CustomerReview[]> {
  if (!isSupabaseConfigured()) {
    return [];
  }

  try {
    const { data, error } = await supabase
      .from('customer_reviews')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      return sortByDateDesc(data.map((item: any) => mapDbRowToCustomerReview(item, false)));
    }
  } catch {
    // Return empty array on transient error; UI will show actual DB state
  }

  return [];
}

/**
 * Checks via trusted server RPC whether the currently signed-in Google user
 * has already submitted an active website review for this service.
 */
export async function hasAlreadyReviewedService(
  _email: string,
  serviceType: string
): Promise<boolean> {
  const cleanService = serviceType.trim();
  if (!cleanService || !isSupabaseConfigured()) return false;

  try {
    const { data, error } = await supabase.rpc('has_reviewed_service', {
      p_service_type: cleanService
    });

    if (!error && typeof data === 'boolean') {
      return data;
    }
  } catch {
    // Server RPC enforces duplicate constraint authoritatively on submit even if pre-check fails
  }

  return false;
}

/**
 * Maps PostgreSQL / RPC error messages into clear Bangla + English user feedback.
 */
function formatReviewPersistenceError(error: { code?: string; message?: string }): string {
  const msg = error.message || '';
  if (/RATE_LIMIT_EXCEEDED/i.test(msg)) {
    return 'অতিরিক্ত অনুরোধের কারণে এই মুহূর্তে রিভিউ জমা নেওয়া যাচ্ছে না। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন। (Too many review submissions right now. Please wait a moment and try again.)';
  }
  if (/DUPLICATE_SERVICE_REVIEW/i.test(msg)) {
    return 'সম্প্রতি এই সার্ভিসের জন্য আপনার একটি রিভিউ ইতিমধ্যে জমা হয়েছে। অন্য সার্ভিসের অভিজ্ঞতা শেয়ার করতে সার্ভিস পরিবর্তন করুন। (A review for this service was already submitted recently. Please choose a different service or try again later.)';
  }
  if (error.code === '23505' || /DUPLICATE_CONTENT_REVIEW/i.test(msg)) {
    return 'একই রিভিউ ইতিমধ্যে প্রকাশিত রয়েছে। (This review has already been published.)';
  }
  if (/SPAM_DETECTED/i.test(msg)) {
    return 'আপনার রিভিউটি যাচাই পরীক্ষায় উত্তীর্ণ হয়নি। অনুগ্রহ করে অতিরিক্ত লিংক ছাড়া সাধারণ ভাষায় আপনার অভিজ্ঞতা লিখুন। (Your review could not be accepted. Please submit plain customer feedback without multiple links.)';
  }
  if (/INVALID_NAME/i.test(msg)) {
    return 'অনুগ্রহ করে ২ থেকে ১২০ অক্ষরের মধ্যে আপনার নাম লিখুন। (Please enter a display name between 2 and 120 characters.)';
  }
  if (/INVALID_SERVICE/i.test(msg)) {
    return 'অনুগ্রহ করে সঠিক সার্ভিসের ধরন নির্বাচন করুন। (Please select a valid service type.)';
  }
  if (/INVALID_AREA/i.test(msg)) {
    return 'এলাকার নাম সর্বোচ্চ ৮০ অক্ষরের মধ্যে হতে হবে। (Area must be 80 characters or fewer.)';
  }
  if (/INVALID_RATING/i.test(msg)) {
    return 'অনুগ্রহ করে ১ থেকে ৫ স্টারের মধ্যে রেটিং নির্বাচন করুন। (Please select a rating between 1 and 5 stars.)';
  }
  if (/INVALID_DESCRIPTION/i.test(msg)) {
    return 'অনুগ্রহ করে ১০ থেকে ১০০০ অক্ষরের মধ্যে আপনার মতামত লিখুন। (Please write feedback between 10 and 1000 characters.)';
  }
  return 'রিভিউ ডাটাবেজে সংরক্ষণ করা যায়নি। আপনার লেখাটি অক্ষত আছে — অনুগ্রহ করে একটু পর আবার চেষ্টা করুন। (Could not save your review right now. Your draft is preserved — please retry.)';
}

/**
 * Submits a new text-only guest customer website review via the server-side
 * `submit_guest_customer_review` Supabase SECURITY DEFINER RPC.
 *
 * Guarantees:
 * - No account, Google sign-in, email, phone number, profile photo, or attachment required.
 * - Direct anonymous writes to `public.customer_reviews` remain disabled; server RPC validates
 *   permitted fields, enforces rate limiting & duplicate protection, and derives source/status.
 * - Strictly confirms Supabase Postgres persistence before returning `{ success: true }`.
 * - NEVER fakes success with localStorage when Supabase is unconfigured or fails.
 * - Text-only: rejects any attachment/photo fields and makes 0 Supabase Storage calls.
 * - Applies identical validation and immediate publication rules across all 1–5 star ratings.
 */
export async function submitCustomerReview(
  payload: ReviewSubmissionPayload
): Promise<{ success: boolean; message: string; review?: PublicCustomerReview }> {
  // Reject any unexpected attachment/photo/account fields if passed via untrusted caller
  const rawPayload = payload as unknown as Record<string, unknown>;
  if (
    rawPayload.photoUrl ||
    rawPayload.photo_url ||
    rawPayload.avatarUrl ||
    rawPayload.avatar_url ||
    rawPayload.attachment ||
    rawPayload.customerEmail ||
    rawPayload.customer_email ||
    rawPayload.phone ||
    rawPayload.phoneNumber
  ) {
    return {
      success: false,
      message:
        'শুধুমাত্র টেক্সট রিভিউ গ্রহণযোগ্য; ছবি, ফাইল, ইমেইল বা ফোন নম্বর ছাড়াই রিভিউ জমা দিন। (Reviews are text-only and do not accept attachments, email, or phone numbers.)'
    };
  }

  if (!isSupabaseConfigured()) {
    return {
      success: false,
      message:
        'এই মুহূর্তে রিভিউ সার্ভার সংযুক্ত নয়, তাই রিভিউ প্রকাশ করা যায়নি। আপনার লেখাটি অক্ষত আছে — অনুগ্রহ করে একটু পর আবার চেষ্টা করুন। (Review server is currently unavailable. Your draft is preserved — please try again later.)'
    };
  }

  const cleanName = sanitizeReviewText(payload.customerName);
  const cleanDesc = sanitizeReviewText(payload.description);
  const cleanService = sanitizeReviewText(payload.serviceType);
  const cleanArea = payload.area ? sanitizeReviewText(payload.area) : undefined;
  const cleanClientRequestId = payload.clientRequestId
    ? sanitizeReviewText(payload.clientRequestId).slice(0, 120)
    : generateUUID();
  const honeypotValue = typeof payload.honeypot === 'string' ? payload.honeypot.trim() : '';

  if (honeypotValue.length > 0) {
    return {
      success: false,
      message:
        'আপনার রিভিউটি যাচাই পরীক্ষায় উত্তীর্ণ হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন। (Submission could not be verified. Please try again.)'
    };
  }

  if (!cleanName || cleanName.length < 2 || cleanName.length > 120) {
    return {
      success: false,
      message: 'অনুগ্রহ করে ২ থেকে ১২০ অক্ষরের মধ্যে আপনার নাম লিখুন। (Please enter your display name between 2 and 120 characters.)'
    };
  }
  if (!cleanService || cleanService.length < 2 || cleanService.length > 120) {
    return {
      success: false,
      message: 'অনুগ্রহ করে সার্ভিসের ধরন নির্বাচন করুন। (Please select a service type.)'
    };
  }
  if (cleanArea && cleanArea.length > 80) {
    return {
      success: false,
      message: 'এলাকার নাম সর্বোচ্চ ৮০ অক্ষরের মধ্যে লিখুন। (Area must be 80 characters or fewer.)'
    };
  }
  if (!Number.isFinite(payload.rating) || payload.rating < 1 || payload.rating > 5) {
    return {
      success: false,
      message: '১ থেকে ৫ স্টারের মধ্যে রেটিং দিন। (Rating must be between 1 and 5 stars.)'
    };
  }
  if (!cleanDesc || cleanDesc.length < 10) {
    return {
      success: false,
      message: 'কমপক্ষে ১০ অক্ষরের রিভিউ লিখুন। (Please write at least 10 characters.)'
    };
  }
  if (cleanDesc.length > 1000) {
    return {
      success: false,
      message: 'রিভিউ সর্বোচ্চ ১০০০ অক্ষরের মধ্যে হতে হবে। (Review must be under 1000 characters.)'
    };
  }

  const ratingInt = Math.round(payload.rating);
  const originalLanguage: ReviewLanguage =
    payload.originalLanguage === 'bn' || payload.originalLanguage === 'en'
      ? payload.originalLanguage
      : detectReviewLanguage(cleanDesc);

  const lockKey = `${cleanClientRequestId}::${cleanName.toLowerCase()}::${cleanService.toLowerCase()}::${ratingInt}`;
  if (inFlightSubmissions.has(lockKey)) {
    return {
      success: false,
      message: 'আপনার রিভিউটি প্রক্রিয়াধীন রয়েছে, অনুগ্রহ করে অপেক্ষা করুন। (Your review is already being submitted.)'
    };
  }

  inFlightSubmissions.add(lockKey);
  try {
    const { data, error } = await supabase.rpc('submit_guest_customer_review', {
      p_customer_name: cleanName,
      p_service_type: cleanService,
      p_area: cleanArea || null,
      p_rating: ratingInt,
      p_description: cleanDesc,
      p_original_language: originalLanguage,
      p_client_request_id: cleanClientRequestId,
      p_honeypot: honeypotValue
    });

    if (error) {
      return {
        success: false,
        message: formatReviewPersistenceError(error)
      };
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row || !row.id) {
      return {
        success: false,
        message:
          'ডাটাবেজ থেকে রিভিউ সংরক্ষণের নিশ্চয়তা পাওয়া যায়নি। আপনার লেখাটি অক্ষত আছে — অনুগ্রহ করে আবার চেষ্টা করুন। (Could not confirm review persistence. Your draft is preserved — please retry.)'
      };
    }

    const persistedReview = mapPublicViewRow(row);
    notifyReviewsChanged();

    return {
      success: true,
      message:
        'আপনার রিভিউটি সফলভাবে প্রকাশিত হয়েছে! সানভিলোজ ক্লিন কেয়ারের সাথে অভিজ্ঞতা শেয়ার করার জন্য ধন্যবাদ।',
      review: persistedReview
    };
  } catch {
    return {
      success: false,
      message:
        'নেটওয়ার্ক ত্রুটির কারণে রিভিউ সংরক্ষণ করা যায়নি। আপনার লেখাটি অক্ষত আছে — অনুগ্রহ করে আবার চেষ্টা করুন। (Network error while saving review. Your draft is preserved — please retry.)'
    };
  } finally {
    inFlightSubmissions.delete(lockKey);
  }
}

/**
 * Admin action: Import up to 98 genuine owner-supplied text-only customer reviews with duplicate detection.
 * Preserves original rating, date, and wording. Confirms Supabase persistence before reporting success.
 * Never writes to Supabase Storage or saves images.
 */
export async function importOwnerReviews(
  rawRows: Partial<ReviewImportInputRow>[],
  options: { ownerPermissionConfirmed: boolean }
): Promise<ReviewImportCommitResult> {
  if (!options.ownerPermissionConfirmed) {
    return {
      success: false,
      importedCount: 0,
      skippedDuplicateCount: 0,
      skippedInvalidCount: rawRows.length,
      message:
        'ইমপোর্ট করার আগে মালিকের প্রকাশের অনুমতি নিশ্চিত করুন (Owner permission confirmation is required).',
      importedIds: []
    };
  }

  if (!isSupabaseConfigured()) {
    return {
      success: false,
      importedCount: 0,
      skippedDuplicateCount: 0,
      skippedInvalidCount: rawRows.length,
      message:
        'Supabase ডাটাবেজ সংযুক্ত নয়; ইমপোর্ট সংরক্ষণ করা যায়নি (Supabase is not configured; cannot persist imported reviews).',
      importedIds: []
    };
  }

  if (rawRows.length > MAX_OWNER_IMPORT_REVIEWS) {
    return {
      success: false,
      importedCount: 0,
      skippedDuplicateCount: 0,
      skippedInvalidCount: rawRows.length,
      message: `একবারে সর্বোচ্চ ${MAX_OWNER_IMPORT_REVIEWS}টি রিভিউ ইমপোর্ট করা যাবে (Maximum ${MAX_OWNER_IMPORT_REVIEWS} reviews per import).`,
      importedIds: []
    };
  }

  const existing = await getAllReviewsForAdmin();
  const preview = buildReviewImportPreview(rawRows, existing);
  const validItems = preview.items.filter(i => i.status === 'valid' && i.normalized);

  if (validItems.length === 0) {
    return {
      success: false,
      importedCount: 0,
      skippedDuplicateCount: preview.duplicateInDbCount + preview.duplicateInFileCount,
      skippedInvalidCount: preview.invalidCount,
      message: 'ইমপোর্ট করার মতো কোনো নতুন বৈধ রিভিউ পাওয়া যায়নি (সবগুলো ডুপ্লিকেট বা অসম্পূর্ণ)।',
      importedIds: []
    };
  }

  const now = new Date().toISOString();
  const recordsToInsert: CustomerReview[] = validItems.map(item => {
    const norm = item.normalized!;
    return {
      id: generateUUID(),
      customerName: norm.customerName,
      customerEmail: `import+${norm.fingerprint}@sunviloz.internal`,
      serviceType: norm.serviceType,
      area: norm.area,
      rating: norm.rating,
      description: norm.description,
      originalLanguage: norm.originalLanguage,
      translatedTextBn: norm.translatedTextBn,
      translatedTextEn: norm.translatedTextEn,
      source: 'imported',
      externalSourceLabel: norm.externalSourceLabel || 'Owner Verified Customer Feedback',
      importFingerprint: norm.fingerprint,
      ownerPermissionConfirmed: true,
      status: 'published',
      isVerifiedGoogle: false,
      isSpam: false,
      createdAt: norm.createdAtIso,
      updatedAt: now,
      approvedAt: norm.createdAtIso
    };
  });

  const persisted: CustomerReview[] = [];
  let dbSkippedDuplicates = 0;

  for (const rec of recordsToInsert) {
    const fullPayload = {
      id: rec.id,
      customer_name: rec.customerName,
      customer_email: rec.customerEmail,
      google_user_id: null,
      service_type: rec.serviceType,
      area: rec.area || null,
      rating: rec.rating,
      description: rec.description,
      original_language: rec.originalLanguage || 'bn',
      translated_text_bn: rec.translatedTextBn || null,
      translated_text_en: rec.translatedTextEn || null,
      source: 'imported',
      external_source_label: rec.externalSourceLabel || null,
      import_fingerprint: rec.importFingerprint || null,
      owner_permission_confirmed: true,
      photo_url: null,
      avatar_url: null,
      status: 'published',
      is_verified_google: false,
      is_spam: false,
      created_at: rec.createdAt,
      updated_at: now,
      approved_at: rec.approvedAt
    };

    const res = await supabase.from('customer_reviews').insert(fullPayload).select('id').single();

    if (!res.error && res.data?.id) {
      persisted.push(rec);
    } else if (res.error?.code === '23505') {
      dbSkippedDuplicates++;
    } else {
      return {
        success: false,
        importedCount: persisted.length,
        skippedDuplicateCount: preview.duplicateInDbCount + preview.duplicateInFileCount + dbSkippedDuplicates,
        skippedInvalidCount: preview.invalidCount,
        message: `ডাটাবেজে ইমপোর্ট করতে ত্রুটি: ${res.error?.message || 'অজানা ত্রুটি'}`,
        importedIds: persisted.map(p => p.id)
      };
    }
  }

  if (persisted.length > 0) {
    notifyReviewsChanged();
  }

  return {
    success: persisted.length > 0,
    importedCount: persisted.length,
    skippedDuplicateCount: preview.duplicateInDbCount + preview.duplicateInFileCount + dbSkippedDuplicates,
    skippedInvalidCount: preview.invalidCount,
    message:
      persisted.length > 0
        ? `${persisted.length}টি রিভিউ সফলভাবে ডাটাবেজে ইমপোর্ট ও প্রকাশিত হয়েছে।`
        : 'কোনো নতুন রিভিউ ইমপোর্ট করা হয়নি (সবগুলো ইতিমধ্যে ডাটাবেজে বিদ্যমান)।',
    importedIds: persisted.map(p => p.id)
  };
}

/**
 * Admin action: Publish / restore a review (from pending, hidden, or rejected).
 * Confirms Supabase persistence before returning true.
 */
export async function approveReview(id: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  const now = new Date().toISOString();

  let res = await supabase
    .from('customer_reviews')
    .update({
      status: 'published',
      is_spam: false,
      hidden_reason: null,
      rejection_reason: null,
      approved_at: now,
      updated_at: now
    })
    .eq('id', id)
    .select('id');

  if (res.error && /column .* does not exist/i.test(res.error.message || '')) {
    res = await supabase
      .from('customer_reviews')
      .update({
        status: 'published',
        is_spam: false,
        rejection_reason: null,
        approved_at: now,
        updated_at: now
      })
      .eq('id', id)
      .select('id');
  }

  if (res.error || !res.data || res.data.length === 0) return false;
  notifyReviewsChanged();
  return true;
}

/**
 * Admin action: Hide spam or inappropriate content without deleting the record or ID.
 * Confirms Supabase persistence before returning true.
 */
export async function hideReview(id: string, reason?: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  const now = new Date().toISOString();
  const cleanReason = sanitizeReviewText(
    reason || 'Hidden by admin moderation (spam or inappropriate content)'
  );

  let res = await supabase
    .from('customer_reviews')
    .update({
      status: 'hidden',
      hidden_reason: cleanReason,
      rejection_reason: cleanReason,
      updated_at: now
    })
    .eq('id', id)
    .select('id');

  if (
    res.error &&
    (/check constraint/i.test(res.error.message || '') ||
      /column .* does not exist/i.test(res.error.message || ''))
  ) {
    res = await supabase
      .from('customer_reviews')
      .update({
        status: 'rejected',
        rejection_reason: cleanReason,
        updated_at: now
      })
      .eq('id', id)
      .select('id');
  }

  if (res.error || !res.data || res.data.length === 0) return false;
  notifyReviewsChanged();
  return true;
}

/**
 * Admin action: Reject a review with reason (preserves backward compatibility)
 */
export async function rejectReview(id: string, reason?: string): Promise<boolean> {
  return hideReview(id, reason || 'Does not meet review guidelines');
}

/**
 * Admin action: Add or update bilingual translation while strictly preserving customer's original wording.
 * Confirms Supabase persistence before returning true.
 */
export async function updateReviewTranslations(
  id: string,
  updates: {
    originalLanguage: ReviewLanguage;
    translatedTextBn?: string;
    translatedTextEn?: string;
  }
): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  const now = new Date().toISOString();
  const cleanBn = updates.translatedTextBn ? sanitizeReviewText(updates.translatedTextBn) : undefined;
  const cleanEn = updates.translatedTextEn ? sanitizeReviewText(updates.translatedTextEn) : undefined;

  const res = await supabase
    .from('customer_reviews')
    .update({
      original_language: updates.originalLanguage,
      translated_text_bn: updates.originalLanguage === 'en' ? cleanBn || null : null,
      translated_text_en: updates.originalLanguage === 'bn' ? cleanEn || null : null,
      updated_at: now
    })
    .eq('id', id)
    .select('id');

  if (res.error || !res.data || res.data.length === 0) return false;
  notifyReviewsChanged();
  return true;
}

/**
 * Admin action: Permanently delete a review from Supabase.
 * Confirms Supabase persistence before returning true.
 */
export async function deleteReview(id: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;

  const { data, error } = await supabase
    .from('customer_reviews')
    .delete()
    .eq('id', id)
    .select('id');

  if (error || !data || data.length === 0) return false;
  notifyReviewsChanged();
  return true;
}

/**
 * Admin action: Mark review as spam (hides immediately from public website).
 * Confirms Supabase persistence before returning true.
 */
export async function markReviewAsSpam(id: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  const now = new Date().toISOString();

  let res = await supabase
    .from('customer_reviews')
    .update({
      is_spam: true,
      status: 'rejected',
      rejection_reason: 'Flagged as spam',
      hidden_reason: 'Flagged as spam',
      updated_at: now
    })
    .eq('id', id)
    .select('id');

  if (res.error && /column .* does not exist/i.test(res.error.message || '')) {
    res = await supabase
      .from('customer_reviews')
      .update({
        is_spam: true,
        status: 'rejected',
        rejection_reason: 'Flagged as spam',
        updated_at: now
      })
      .eq('id', id)
      .select('id');
  }

  if (res.error || !res.data || res.data.length === 0) return false;
  notifyReviewsChanged();
  return true;
}

/**
 * Calculates accurate statistics from published reviews, counting each review strictly once.
 */
export function calculateReviewStats(
  reviews: PublicCustomerReview[] | CustomerReview[]
): ReviewStats {
  const seenIds = new Set<string>();
  const publishedUnique = reviews.filter(r => {
    if (!isReviewPubliclyVisible(r)) return false;
    if (seenIds.has(r.id)) return false;
    seenIds.add(r.id);
    return true;
  });

  const totalApproved = publishedUnique.length;

  if (totalApproved === 0) {
    return {
      totalApproved: 0,
      averageRating: 0,
      countsByRating: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
      percentagesByRating: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
    };
  }

  const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let sum = 0;

  for (const rev of publishedUnique) {
    const star = Math.max(1, Math.min(5, Math.round(rev.rating))) as 1 | 2 | 3 | 4 | 5;
    counts[star] = (counts[star] || 0) + 1;
    sum += star;
  }

  const averageRating = Number((sum / totalApproved).toFixed(1));

  const percentages = {
    5: Math.round((counts[5] / totalApproved) * 100),
    4: Math.round((counts[4] / totalApproved) * 100),
    3: Math.round((counts[3] / totalApproved) * 100),
    2: Math.round((counts[2] / totalApproved) * 100),
    1: Math.round((counts[1] / totalApproved) * 100)
  };

  return {
    totalApproved,
    averageRating,
    countsByRating: counts,
    percentagesByRating: percentages
  };
}

// ==============================================================================
// GOOGLE ACCOUNT VERIFICATION SESSION HELPERS FOR REVIEW SUBMISSION (TEXT-ONLY)
// ==============================================================================

export function getStoredGoogleReviewer(): GoogleReviewUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      sessionStorage.getItem(GOOGLE_USER_SESSION_KEY) ||
      localStorage.getItem(GOOGLE_USER_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      !parsed.email ||
      typeof parsed.email !== 'string' ||
      !parsed.googleId ||
      parsed.googleId.startsWith('g_')
    ) {
      clearGoogleReviewer();
      return null;
    }
    return {
      email: parsed.email,
      name: String(parsed.name || parsed.email.split('@')[0]),
      googleId: parsed.googleId
    };
  } catch {
    return null;
  }
}

export function saveGoogleReviewer(user: GoogleReviewUser): void {
  if (typeof window === 'undefined') return;
  try {
    const cleanUser: GoogleReviewUser = {
      email: user.email,
      name: user.name,
      googleId: user.googleId
    };
    const serialized = JSON.stringify(cleanUser);
    sessionStorage.setItem(GOOGLE_USER_SESSION_KEY, serialized);
    localStorage.setItem(GOOGLE_USER_SESSION_KEY, serialized);
  } catch (err) {
    console.error('Failed to store Google reviewer session:', err);
  }
}

export function clearGoogleReviewer(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(GOOGLE_USER_SESSION_KEY);
    localStorage.removeItem(GOOGLE_USER_SESSION_KEY);
  } catch {
    // Ignore
  }
}
