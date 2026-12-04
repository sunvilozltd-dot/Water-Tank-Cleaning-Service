import {
  AVAILABLE_REVIEW_SERVICE_OPTIONS,
  CustomerReview,
  PublicCustomerReview,
  ReviewImportInputRow,
  ReviewImportPreviewItem,
  ReviewImportSummary,
  ReviewLanguage
} from '../types/review';

export const MAX_OWNER_IMPORT_REVIEWS = 98;

/**
 * Detects whether text is primarily Bengali or English based on Unicode Bengali block.
 */
export function detectReviewLanguage(text: string): ReviewLanguage {
  if (!text) return 'bn';
  const bengaliMatches = text.match(/[\u0980-\u09FF]/g) || [];
  const latinMatches = text.match(/[A-Za-z]/g) || [];
  if (bengaliMatches.length === 0 && latinMatches.length > 0) return 'en';
  if (bengaliMatches.length >= latinMatches.length) return 'bn';
  return bengaliMatches.length >= 6 ? 'bn' : 'en';
}

/**
 * Normalizes text for deterministic duplicate comparison (case-insensitive, collapsed whitespace & punctuation).
 */
export function normalizeForFingerprint(value: string): string {
  return (value || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * Extracts YYYY-MM-DD UTC date portion safely for fingerprint comparison.
 */
export function extractDateBucket(dateStr?: string): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

/**
 * Deterministic fingerprint for duplicate detection across imports and submissions.
 * Uses customer name + rating + normalized review text (+ date bucket when provided).
 */
export function computeReviewFingerprint(params: {
  customerName: string;
  rating: number;
  description: string;
  createdAt?: string;
}): string {
  const normName = normalizeForFingerprint(params.customerName);
  const normRating = String(Math.max(1, Math.min(5, Math.round(Number(params.rating) || 0))));
  const normDesc = normalizeForFingerprint(params.description);
  const dateBucket = extractDateBucket(params.createdAt);
  const base = `${normName}|${normRating}|${normDesc}`;
  // Simple deterministic FNV-1a 64-bit-like hex pair so it works identically in Node and Browser without async SubtleCrypto
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < base.length; i++) {
    const ch = base.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex = `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
  return dateBucket ? `rev_${hex}_${dateBucket}` : `rev_${hex}`;
}

/**
 * Content-only fingerprint (ignoring date) so re-importing the exact same review text from the same customer & rating
 * with a slightly reformatted timestamp is still flagged as a duplicate.
 */
export function computeContentFingerprint(params: {
  customerName: string;
  rating: number;
  description: string;
}): string {
  return computeReviewFingerprint({
    customerName: params.customerName,
    rating: params.rating,
    description: params.description
  });
}

/**
 * Strips HTML tags and unsafe script patterns while preserving the customer's exact wording & punctuation.
 */
export function sanitizeReviewText(input: string): string {
  if (!input || typeof input !== 'string') return '';
  return input
    .replace(/<[^>]*>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/\bon\w+\s*=/gi, '')
    .trim();
}

/**
 * Resolves localized display label for a stored service type value.
 */
export function getLocalizedReviewServiceLabel(serviceType: string, lang: 'bn' | 'en'): string {
  const clean = (serviceType || '').trim();
  if (!clean) {
    return lang === 'bn' ? 'পানির ট্যাংক পরিষ্কার সার্ভিস' : 'Water Tank Cleaning Service';
  }
  const lower = clean.toLowerCase();
  const exact = AVAILABLE_REVIEW_SERVICE_OPTIONS.find(
    opt =>
      opt.value.toLowerCase() === lower ||
      opt.labelEn.toLowerCase() === lower ||
      opt.labelBn.toLowerCase() === lower
  );
  if (exact) {
    return lang === 'bn' ? exact.labelBn : exact.labelEn;
  }
  if (lower.includes('pipeline') || lower.includes('পাইপলাইন')) {
    return lang === 'bn' ? 'পানির পাইপলাইন পরিষ্কার ও ফ্লাশিং' : 'Water Pipeline Cleaning & Flushing';
  }
  if (lower.includes('underground') || lower.includes('reserve') || lower.includes('রিজার্ভ') || lower.includes('ভূগর্ভস্থ')) {
    return lang === 'bn' ? 'আন্ডারগ্রাউন্ড / রিজার্ভ ট্যাংক পরিষ্কার' : 'Underground / Reserve Tank Cleaning';
  }
  if (lower.includes('overhead') || lower.includes('rooftop') || lower.includes('ছাদের') || lower.includes('ওভারহেড')) {
    return lang === 'bn' ? 'ছাদের / ওভারহেড ট্যাংক পরিষ্কার' : 'Overhead / Rooftop Tank Cleaning';
  }
  if (lower.includes('both') || lower.includes('উভয়')) {
    return lang === 'bn' ? 'ওভারহেড ও রিজার্ভ উভয় ট্যাংক পরিষ্কার' : 'Both Overhead & Reserve Tank Cleaning';
  }
  return clean;
}

/**
 * Determines what text to display for a review given the active site language and toggle state.
 * Preserves original wording and only shows a translation when an accurate stored translation exists.
 */
export function resolveReviewDisplayText(
  review: Pick<PublicCustomerReview, 'description' | 'originalLanguage' | 'translatedTextBn' | 'translatedTextEn'>,
  siteLang: 'bn' | 'en',
  showOriginal: boolean
): {
  text: string;
  isShowingTranslation: boolean;
  hasTranslationForCurrentLang: boolean;
  originalLanguage: ReviewLanguage;
} {
  const originalLanguage: ReviewLanguage =
    review.originalLanguage === 'bn' || review.originalLanguage === 'en'
      ? review.originalLanguage
      : detectReviewLanguage(review.description);

  const candidateTranslation =
    siteLang === 'en'
      ? (review.translatedTextEn || '').trim()
      : (review.translatedTextBn || '').trim();

  const hasTranslationForCurrentLang = Boolean(
    candidateTranslation &&
      originalLanguage !== siteLang &&
      normalizeForFingerprint(candidateTranslation) !== normalizeForFingerprint(review.description)
  );

  if (hasTranslationForCurrentLang && !showOriginal) {
    return {
      text: candidateTranslation,
      isShowingTranslation: true,
      hasTranslationForCurrentLang: true,
      originalLanguage
    };
  }

  return {
    text: review.description,
    isShowingTranslation: false,
    hasTranslationForCurrentLang,
    originalLanguage
  };
}

/**
 * RFC-4180 compliant CSV parser supporting UTF-8 Bangla, quoted fields, embedded commas, and multi-line values.
 */
export function parseCsvMatrix(csvText: string): string[][] {
  const input = csvText.replace(/^\uFEFF/, ''); // Strip UTF-8 BOM
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows.filter(row => row.some(cell => cell.trim() !== ''));
}

function mapRawObjectToImportRow(obj: Record<string, any>): Partial<ReviewImportInputRow> {
  const getVal = (...keys: string[]): string => {
    for (const k of keys) {
      const matchedKey = Object.keys(obj).find(ok => ok.trim().toLowerCase() === k.toLowerCase());
      if (matchedKey !== undefined && obj[matchedKey] !== null && obj[matchedKey] !== undefined) {
        const str = String(obj[matchedKey]).trim();
        if (str) return str;
      }
    }
    return '';
  };

  const rawRating = getVal('rating', 'stars', 'star_rating', 'score');
  const parsedRating = rawRating ? Number(rawRating) : NaN;
  const rawLang = getVal('original_language', 'originalLanguage', 'language', 'lang').toLowerCase();
  const originalLanguage: ReviewLanguage | undefined =
    rawLang === 'bn' || rawLang === 'bengali' || rawLang === 'bangla'
      ? 'bn'
      : rawLang === 'en' || rawLang === 'english'
      ? 'en'
      : undefined;

  return {
    customerName: getVal('customer_name', 'customerName', 'name', 'author', 'reviewer_name', 'reviewer'),
    rating: parsedRating,
    date: getVal('date', 'created_at', 'createdAt', 'review_date', 'published_at', 'timestamp'),
    serviceType: getVal('service_type', 'serviceType', 'service', 'category') || 'Water Tank Cleaning Service',
    area: getVal('area', 'location', 'neighborhood', 'city') || undefined,
    description: getVal('review_text', 'description', 'text', 'comment', 'review', 'feedback', 'body'),
    originalLanguage,
    translatedTextBn: getVal('translated_text_bn', 'translatedTextBn', 'translation_bn', 'bn_translation') || undefined,
    translatedTextEn: getVal('translated_text_en', 'translatedTextEn', 'translation_en', 'en_translation') || undefined,
    externalSourceLabel: getVal('source_label', 'external_source_label', 'externalSourceLabel', 'source') || undefined
  };
}

/**
 * Parses either a JSON array/object (`{ reviews: [...] }`) or CSV text into raw import rows.
 */
export function parseReviewImportInput(rawText: string): {
  rows: Partial<ReviewImportInputRow>[];
  format: 'json' | 'csv';
  error?: string;
} {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    return { rows: [], format: 'json', error: 'ফাইল বা টেক্সট খালি রয়েছে (Input is empty).' };
  }

  // Try JSON first when starting with [ or {
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.reviews)
        ? parsed.reviews
        : null;
      if (!list) {
        return {
          rows: [],
          format: 'json',
          error: 'JSON অবশ্যই একটি array অথবা {"reviews": [...]} ফরম্যাটে হতে হবে।'
        };
      }
      return {
        rows: list.map((item: any) =>
          item && typeof item === 'object' ? mapRawObjectToImportRow(item) : {}
        ),
        format: 'json'
      };
    } catch (e: any) {
      return {
        rows: [],
        format: 'json',
        error: `JSON পার্স করা যায়নি: ${e?.message || 'Invalid JSON syntax'}`
      };
    }
  }

  // Parse as CSV
  const matrix = parseCsvMatrix(trimmed);
  if (matrix.length < 2) {
    return {
      rows: [],
      format: 'csv',
      error: 'CSV-তে অবশ্যই হেডার রো এবং কমপক্ষে একটি রিভিউ রো থাকতে হবে।'
    };
  }

  const headers = matrix[0].map(h => h.trim());
  const rows: Partial<ReviewImportInputRow>[] = [];
  for (let i = 1; i < matrix.length; i++) {
    const cells = matrix[i];
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = (cells[idx] || '').trim();
    });
    rows.push(mapRawObjectToImportRow(obj));
  }
  return { rows, format: 'csv' };
}

/**
 * Parses flexible date inputs (ISO, YYYY-MM-DD, DD/MM/YYYY, MMM DD YYYY) preserving the original date.
 */
export function parseOriginalReviewDate(rawDate?: string): string | null {
  if (!rawDate || !rawDate.trim()) return null;
  const trimmed = rawDate.trim();

  // Handle DD/MM/YYYY or DD-MM-YYYY explicitly if unambiguous
  const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmyMatch) {
    const first = Number(dmyMatch[1]);
    const second = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    if (first > 12 && second <= 12) {
      const d = new Date(Date.UTC(year, second - 1, first, 12, 0, 0));
      if (!Number.isNaN(d.getTime())) return d.toISOString();
    }
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  const year = parsed.getUTCFullYear();
  if (year < 2015 || year > new Date().getUTCFullYear() + 1) return null;
  return parsed.toISOString();
}

/**
 * Validates and deduplicates parsed owner-supplied reviews against existing reviews and within the same batch.
 */
export function buildReviewImportPreview(
  rawRows: Partial<ReviewImportInputRow>[],
  existingReviews: Pick<CustomerReview, 'customerName' | 'rating' | 'description' | 'createdAt' | 'importFingerprint'>[]
): ReviewImportSummary {
  const existingFingerprints = new Set<string>();
  const existingContentFingerprints = new Set<string>();

  for (const rev of existingReviews) {
    if (rev.importFingerprint) {
      existingFingerprints.add(rev.importFingerprint);
    }
    existingFingerprints.add(
      computeReviewFingerprint({
        customerName: rev.customerName,
        rating: rev.rating,
        description: rev.description,
        createdAt: rev.createdAt
      })
    );
    existingContentFingerprints.add(
      computeContentFingerprint({
        customerName: rev.customerName,
        rating: rev.rating,
        description: rev.description
      })
    );
  }

  const seenBatchFingerprints = new Set<string>();
  const seenBatchContentFingerprints = new Set<string>();
  const exceededMaxLimit = rawRows.length > MAX_OWNER_IMPORT_REVIEWS;

  const items: ReviewImportPreviewItem[] = rawRows.map((raw, idx) => {
    const rowIndex = idx + 1;

    if (rowIndex > MAX_OWNER_IMPORT_REVIEWS) {
      return {
        rowIndex,
        raw,
        status: 'invalid',
        reason: `সর্বোচ্চ ${MAX_OWNER_IMPORT_REVIEWS}টি রিভিউ সীমা অতিক্রম করেছে (Exceeds ${MAX_OWNER_IMPORT_REVIEWS}-review limit).`
      };
    }

    const cleanName = sanitizeReviewText(raw.customerName || '');
    const cleanDesc = sanitizeReviewText(raw.description || '');
    const cleanService = sanitizeReviewText(raw.serviceType || 'Water Tank Cleaning Service');
    const cleanArea = raw.area ? sanitizeReviewText(raw.area) : undefined;
    const cleanTransBn = raw.translatedTextBn ? sanitizeReviewText(raw.translatedTextBn) : undefined;
    const cleanTransEn = raw.translatedTextEn ? sanitizeReviewText(raw.translatedTextEn) : undefined;
    const cleanSourceLabel = raw.externalSourceLabel ? sanitizeReviewText(raw.externalSourceLabel) : undefined;

    if (!cleanName || cleanName.length < 2) {
      return { rowIndex, raw, status: 'invalid', reason: 'গ্রাহকের নাম অনুপস্থিত বা খুব ছোট (Missing customer name).' };
    }
    if (!Number.isFinite(raw.rating) || Number(raw.rating) < 1 || Number(raw.rating) > 5) {
      return { rowIndex, raw, status: 'invalid', reason: 'রেটিং ১ থেকে ৫ এর মধ্যে হতে হবে (Rating must be 1–5).' };
    }
    const cleanRating = Math.round(Number(raw.rating));

    if (!cleanDesc || cleanDesc.length < 5) {
      return { rowIndex, raw, status: 'invalid', reason: 'রিভিউ টেক্সট অনুপস্থিত বা খুব ছোট (Review text too short).' };
    }

    const createdAtIso = parseOriginalReviewDate(raw.date);
    if (!createdAtIso) {
      return {
        rowIndex,
        raw,
        status: 'invalid',
        reason: 'সঠিক মূল তারিখ প্রয়োজন, যেমন 2025-08-14 (Valid original date required).'
      };
    }

    const originalLanguage: ReviewLanguage =
      raw.originalLanguage === 'bn' || raw.originalLanguage === 'en'
        ? raw.originalLanguage
        : detectReviewLanguage(cleanDesc);

    const fingerprint = computeReviewFingerprint({
      customerName: cleanName,
      rating: cleanRating,
      description: cleanDesc,
      createdAt: createdAtIso
    });
    const contentFp = computeContentFingerprint({
      customerName: cleanName,
      rating: cleanRating,
      description: cleanDesc
    });

    if (existingFingerprints.has(fingerprint) || existingContentFingerprints.has(contentFp)) {
      return {
        rowIndex,
        raw,
        status: 'duplicate_in_db',
        reason: 'এই রিভিউটি ইতিমধ্যেই ডাটাবেজে সংরক্ষিত আছে (Already exists in database).'
      };
    }

    if (seenBatchFingerprints.has(fingerprint) || seenBatchContentFingerprints.has(contentFp)) {
      return {
        rowIndex,
        raw,
        status: 'duplicate_in_file',
        reason: 'একই ফাইলের ভেতরে ডুপ্লিকেট সারি পাওয়া গেছে (Duplicate row inside import batch).'
      };
    }

    seenBatchFingerprints.add(fingerprint);
    seenBatchContentFingerprints.add(contentFp);

    return {
      rowIndex,
      raw,
      status: 'valid',
      normalized: {
        customerName: cleanName,
        rating: cleanRating,
        date: raw.date || createdAtIso.slice(0, 10),
        createdAtIso,
        serviceType: cleanService,
        area: cleanArea,
        description: cleanDesc,
        originalLanguage,
        translatedTextBn: originalLanguage === 'en' ? cleanTransBn : undefined,
        translatedTextEn: originalLanguage === 'bn' ? cleanTransEn : undefined,
        externalSourceLabel: cleanSourceLabel,
        fingerprint
      }
    };
  });

  return {
    totalParsed: rawRows.length,
    validCount: items.filter(i => i.status === 'valid').length,
    duplicateInDbCount: items.filter(i => i.status === 'duplicate_in_db').length,
    duplicateInFileCount: items.filter(i => i.status === 'duplicate_in_file').length,
    invalidCount: items.filter(i => i.status === 'invalid').length,
    exceededMaxLimit,
    maxAllowed: MAX_OWNER_IMPORT_REVIEWS,
    items
  };
}

export const CSV_IMPORT_TEMPLATE = [
  'customer_name,rating,date,service_type,area,review_text,original_language,translated_text_bn,translated_text_en,source_label',
  '"Example Customer Name",5,2025-11-15,"Rooftop Water Tank Cleaning (ছাদের ট্যাংক ক্লিনিং)","Uttara","Write exact original customer feedback here",en,"বাংলা অনুবাদ (যদি থাকে)","","Owner Verified Customer Archive"'
].join('\n');

export const JSON_IMPORT_TEMPLATE = JSON.stringify(
  [
    {
      customer_name: 'Example Customer Name',
      rating: 5,
      date: '2025-11-15',
      service_type: 'Rooftop Water Tank Cleaning (ছাদের ট্যাংক ক্লিনিং)',
      area: 'Uttara',
      review_text: 'Write exact original customer feedback here',
      original_language: 'en',
      translated_text_bn: '',
      translated_text_en: '',
      source_label: 'Owner Verified Customer Archive'
    }
  ],
  null,
  2
);
