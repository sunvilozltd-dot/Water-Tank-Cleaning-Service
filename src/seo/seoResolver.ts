import { SITE_DOMAIN } from '../config/siteDomain';
import { SUNVILOZ_BUSINESS_CONFIG } from '../config/businessConfig';

// Authoritative primary public Call & WhatsApp contact (01609-999612)
export const PRIMARY_PHONE_E164 = SUNVILOZ_BUSINESS_CONFIG.phone;
export const PRIMARY_PHONE_DIGITS = '01609999612';
export const PRIMARY_PHONE_DISPLAY = SUNVILOZ_BUSINESS_CONFIG.displayPhone;

// Footer-only Hotline (strictly for Footer.tsx, never outside the visible footer)
export const FOOTER_HOTLINE_E164 = SUNVILOZ_BUSINESS_CONFIG.footerHotline;
export const FOOTER_HOTLINE_DIGITS = '09649112288';
export const FOOTER_HOTLINE_DISPLAY = SUNVILOZ_BUSINESS_CONFIG.footerHotlineDisplay;

// Backward-compatible aliases pointing to the authoritative primary public phone
export const HOTLINE_E164 = PRIMARY_PHONE_E164;
export const HOTLINE_DIGITS = PRIMARY_PHONE_DIGITS;
export const HOTLINE_DISPLAY = PRIMARY_PHONE_DISPLAY;

export const WHATSAPP_E164 = PRIMARY_PHONE_E164;
export const WHATSAPP_DIGITS = SUNVILOZ_BUSINESS_CONFIG.whatsappNumber;
export const WHATSAPP_DISPLAY = PRIMARY_PHONE_DISPLAY;
export const WHATSAPP_LOCAL = PRIMARY_PHONE_DIGITS;

export function normalizePathname(rawPath?: string): string {
  const withoutQuery = (rawPath || '/').split('?')[0].split('#')[0].trim();
  if (!withoutQuery || withoutQuery === '/') return '/';
  const clean = `/${withoutQuery.replace(/^\/+|\/+$/g, '')}`;
  return clean || '/';
}

export function extractRouteKey(canonicalPath?: string, canonicalUrl?: string): string {
  if (canonicalPath && canonicalPath.trim()) {
    return normalizePathname(canonicalPath);
  }
  if (canonicalUrl && canonicalUrl.trim()) {
    try {
      const parsed = new URL(canonicalUrl.trim());
      return normalizePathname(parsed.pathname);
    } catch {
      if (canonicalUrl.trim().startsWith('/')) {
        return normalizePathname(canonicalUrl);
      }
    }
  }
  if (typeof window !== 'undefined' && window.location?.pathname) {
    return normalizePathname(window.location.pathname);
  }
  return '/';
}

export function normalizeBdE164(rawPhone?: string, fallback: string = PRIMARY_PHONE_E164): string {
  let cleaned = (rawPhone || '').replace(/[\s\-().]/g, '').trim();
  if (!cleaned) return fallback;

  // Convert international 00 prefix (e.g. 008801609999612) to +
  if (cleaned.startsWith('00')) {
    cleaned = `+${cleaned.slice(2)}`;
  }

  const hadPlus = cleaned.startsWith('+');
  let digits = cleaned.replace(/[^0-9]/g, '');
  if (!digits) return fallback;

  // Preserve legitimate non-BD international numbers explicitly starting with + (not +880)
  if (hadPlus && !digits.startsWith('880') && !digits.startsWith('88')) {
    return `+${digits}`;
  }

  // Collapse accidental repeated 880 prefixes (e.g. 8808801609999612 -> 8801609999612)
  while (digits.startsWith('880880')) {
    digits = digits.slice(3);
  }

  // Strip 880 or 88 country code to normalize the local subscriber part cleanly
  if (digits.startsWith('880')) {
    digits = digits.slice(3);
  } else if (digits.startsWith('88') && digits.length >= 11) {
    digits = digits.slice(2);
  }

  // Remove leading trunk 0 from local BD mobile/IP-telephony digits
  while (digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  if (!digits) return fallback;
  return `+880${digits}`;
}

/**
 * Detects legacy footer-only hotline values (09649-112288 / 09649112288 / +8809649112288)
 * so Supabase site_settings/header hydration cannot reintroduce the old number outside the footer.
 */
export function isFooterOnlyHotline(rawPhone?: string): boolean {
  const digits = (rawPhone || '').replace(/[^0-9]/g, '');
  return (
    digits === '09649112288' ||
    digits === '9649112288' ||
    digits === '8809649112288' ||
    digits === '008809649112288'
  );
}

export function resolveAuthoritativeHotline(rawPhone?: string): string {
  if (!rawPhone || !rawPhone.trim() || isFooterOnlyHotline(rawPhone)) {
    return PRIMARY_PHONE_E164;
  }
  return normalizeBdE164(rawPhone, PRIMARY_PHONE_E164);
}

export function resolveAuthoritativeHotlineDisplay(rawDisplay?: string, rawPhone?: string): string {
  if (!rawDisplay || !rawDisplay.trim() || isFooterOnlyHotline(rawDisplay)) {
    if (rawPhone && rawPhone.trim() && !isFooterOnlyHotline(rawPhone)) {
      const normalized = normalizeBdE164(rawPhone, PRIMARY_PHONE_E164);
      if (normalized === PRIMARY_PHONE_E164) return PRIMARY_PHONE_DISPLAY;
      return rawPhone.trim();
    }
    return PRIMARY_PHONE_DISPLAY;
  }
  const digits = rawDisplay.replace(/[^0-9]/g, '');
  if (digits === '01609999612' || digits === '8801609999612' || digits === '1609999612') {
    return PRIMARY_PHONE_DISPLAY;
  }
  return rawDisplay.trim();
}

export function getCanonicalUrl(path: string, baseOrigin: string = SITE_DOMAIN): string {
  const cleanBase = (baseOrigin || SITE_DOMAIN).replace(/\/+$/, '');
  const cleanPath = normalizePathname(path);
  return `${cleanBase}${cleanPath === '/' ? '/' : cleanPath}`;
}

export const DEFAULT_HOME_SEO_TITLE = 'Water Tank Cleaning Service in Dhaka | SUNVILOZ';
export const DEFAULT_HOME_SEO_DESCRIPTION =
  'Water tank cleaning service in Dhaka for overhead and underground water tanks and pipelines. Trained team, high-pressure wash, and food-grade sanitization. WhatsApp: 01609-999612.';

export function formatSeoTitle(rawTitle?: string): string {
  const brand = 'SUNVILOZ CLEAN CARE';
  if (!rawTitle || !rawTitle.trim()) return DEFAULT_HOME_SEO_TITLE;
  const trimmed = rawTitle.trim();
  if (trimmed.toLowerCase().includes('sunviloz')) {
    return trimmed;
  }
  return `${trimmed} | ${brand}`;
}
