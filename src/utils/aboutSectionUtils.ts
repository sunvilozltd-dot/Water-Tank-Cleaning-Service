import { isDemoOrStockUrl } from '../services/imageSyncService';
import { buildWhatsAppDirectUrl } from './whatsapp';
import type { FullSiteConfig, SiteImagesConfig } from '../types/siteConfig';

export type AboutLanguage = 'bn' | 'en';

export interface LegacyAwareOwnerRecord {
  name?: unknown;
  nameEn?: unknown;
  nameBn?: unknown;
  role?: unknown;
  roleEn?: unknown;
  roleBn?: unknown;
  photoUrl?: unknown;
  photo?: unknown;
  image?: unknown;
  promise?: unknown;
  promiseEn?: unknown;
  promiseBn?: unknown;
}

export interface NormalizedAboutOwnerProfile {
  photoUrl: string;
  name: string;
  role: string;
  promise: string;
  hasCaption: boolean;
  photoAlt: string;
}

const DEFAULT_ABOUT_WHATSAPP_NUMBER = '8801609999612';

const ABOUT_WHATSAPP_MESSAGES: Record<AboutLanguage, string> = {
  bn: 'আসসালামু আলাইকুম। আমি SUNVILOZ Clean & Care-এর সেবা সম্পর্কে বিস্তারিত জানতে ও পরামর্শ পেতে চাই।',
  en: 'Hello Sunviloz Clean Care, I would like to learn more about your tank cleaning services.'
};

/**
 * Validates and cleans an image URL for the About section.
 * Rejects non-strings, whitespace-only values, demo/stock placeholders,
 * protocol-relative URLs, and unsafe schemes.
 */
export const sanitizeAboutImageUrl = (value: unknown): string => {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || isDemoOrStockUrl(trimmed)) return '';

  const lower = trimmed.toLowerCase();
  if (lower.startsWith('http://') || lower.startsWith('https://')) {
    return trimmed;
  }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  return '';
};

/**
 * Cleans an Admin-managed text field, discarding non-strings, empty strings,
 * and bracketed placeholder tokens such as "[নাম যোগ করুন]".
 */
export const sanitizeAboutText = (value: unknown): string => {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) return '';
  return trimmed;
};

/**
 * Picks the best localized text for the active language while safely falling
 * back across languages and legacy single-language Admin fields.
 */
export const pickLocalizedAboutText = (
  lang: AboutLanguage,
  bnValue: unknown,
  enValue: unknown,
  legacyFallback?: unknown
): string => {
  const bn = sanitizeAboutText(bnValue);
  const en = sanitizeAboutText(enValue);
  const fallback = sanitizeAboutText(legacyFallback);

  if (lang === 'bn') {
    return bn || en || fallback;
  }
  return en || bn || fallback;
};

/**
 * Picks the first valid non-stock image URL from a prioritized list of fields.
 */
export const pickFirstValidAboutImageUrl = (...candidates: unknown[]): string => {
  for (const candidate of candidates) {
    const cleaned = sanitizeAboutImageUrl(candidate);
    if (cleaned) return cleaned;
  }
  return '';
};

/**
 * Normalizes founder/team profile data from SiteConfig & SiteImages for AboutPreviewSection.
 * Safely tolerates missing objects, nullish values, and older Admin record shapes.
 */
export const normalizeAboutOwnerProfile = (params: {
  business?: Partial<FullSiteConfig['business']> | null;
  images?: Partial<SiteImagesConfig> | null;
  lang: AboutLanguage;
}): NormalizedAboutOwnerProfile => {
  const { business, images, lang } = params;
  const owner: LegacyAwareOwnerRecord | undefined =
    business && typeof business.owner === 'object' && business.owner !== null
      ? (business.owner as LegacyAwareOwnerRecord)
      : undefined;

  const photoUrl = pickFirstValidAboutImageUrl(
    images?.ownerPhoto,
    owner?.photoUrl,
    owner?.photo,
    owner?.image
  );

  const name = pickLocalizedAboutText(lang, owner?.nameBn, owner?.nameEn, owner?.name);
  const role = pickLocalizedAboutText(lang, owner?.roleBn, owner?.roleEn, owner?.role);
  const promise = pickLocalizedAboutText(lang, owner?.promiseBn, owner?.promiseEn, owner?.promise);
  const hasCaption = Boolean(name || role || promise);

  const photoAlt = name
    ? lang === 'bn'
      ? `${name} — সানভিলোজ ক্লিন কেয়ার`
      : `${name} — Sunviloz Clean Care`
    : lang === 'bn'
      ? 'সানভিলোজ ক্লিন কেয়ার টিম ছবি'
      : 'Sunviloz Clean Care founder or team photo';

  return {
    photoUrl,
    name,
    role,
    promise,
    hasCaption,
    photoAlt
  };
};

/**
 * Builds the About section WhatsApp contact link with a safe phone fallback
 * when Admin business config is missing or incomplete.
 */
export const buildAboutWhatsAppUrl = (
  whatsappNumber: unknown,
  lang: AboutLanguage
): string => {
  const cleanedPhone =
    typeof whatsappNumber === 'string' && whatsappNumber.replace(/\D/g, '').length >= 7
      ? whatsappNumber.trim()
      : DEFAULT_ABOUT_WHATSAPP_NUMBER;

  return buildWhatsAppDirectUrl(cleanedPhone, ABOUT_WHATSAPP_MESSAGES[lang]);
};
