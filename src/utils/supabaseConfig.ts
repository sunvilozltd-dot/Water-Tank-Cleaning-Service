/**
 * Zero-dependency Supabase environment check.
 * Kept separate from `supabaseClient.ts` so public startup bundles can check
 * configuration status without eagerly importing `@supabase/supabase-js` (~210 kB).
 */
const viteSupabaseUrl =
  typeof import.meta !== 'undefined' && import.meta.env
    ? String(import.meta.env.VITE_SUPABASE_URL || '').trim()
    : '';
const viteSupabaseAnonKey =
  typeof import.meta !== 'undefined' && import.meta.env
    ? String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim()
    : '';

const nodeSupabaseUrl =
  typeof process !== 'undefined' && process.env
    ? String(process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim()
    : '';
const nodeSupabaseAnonKey =
  typeof process !== 'undefined' && process.env
    ? String(process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '').trim()
    : '';

export const rawSupabaseUrl = viteSupabaseUrl || nodeSupabaseUrl;
export const rawSupabaseAnonKey = viteSupabaseAnonKey || nodeSupabaseAnonKey;

const isPlaceholderValue = (val: string): boolean => {
  const lower = val.toLowerCase();
  return (
    !val ||
    lower.includes('your-project') ||
    lower.includes('placeholder') ||
    lower.includes('unconfigured.invalid')
  );
};

export const SUPABASE_NOT_CONFIGURED_MESSAGE =
  'Supabase সংযোগ কনফিগার করা নেই। পরিবেশ ভ্যারিয়েবল (VITE_SUPABASE_URL এবং VITE_SUPABASE_ANON_KEY) সেট না থাকায় ডাটাবেজে ডাটা পড়া বা সংরক্ষণ করা যাচ্ছে না।';

export const isSupabaseConfigured = (): boolean => {
  const effectiveUrl =
    viteSupabaseUrl ||
    (typeof process !== 'undefined' && process.env
      ? String(process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim()
      : '');
  const effectiveKey =
    viteSupabaseAnonKey ||
    (typeof process !== 'undefined' && process.env
      ? String(process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '').trim()
      : '');

  return Boolean(
    effectiveUrl &&
      effectiveKey &&
      effectiveUrl.startsWith('https://') &&
      !isPlaceholderValue(effectiveUrl) &&
      !isPlaceholderValue(effectiveKey)
  );
};

export const getSupabaseConfigError = (): string | null => {
  return isSupabaseConfigured() ? null : SUPABASE_NOT_CONFIGURED_MESSAGE;
};
