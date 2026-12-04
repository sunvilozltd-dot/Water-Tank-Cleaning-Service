import { supabase, isSupabaseConfigured } from '../utils/supabaseClient';

export interface CachedUrlRedirect {
  fromPath: string;
  toPath: string;
  statusCode: 301 | 302;
  isActive: boolean;
}

const SESSION_CACHE_KEY = 'sunviloz_url_redirects_cache_v1';
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

let memoryCache: { expiresAt: number; items: CachedUrlRedirect[] } | null = null;
let inflightPromise: Promise<CachedUrlRedirect[]> | null = null;

function normalizePath(raw: string): string {
  const withoutQuery = (raw || '/').split('?')[0].split('#')[0].trim();
  if (!withoutQuery || withoutQuery === '/') return '/';
  const cleaned = `/${withoutQuery.replace(/^\/+|\/+$/g, '')}`;
  return cleaned || '/';
}

function readSessionCache(): CachedUrlRedirect[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage?.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.expiresAt === 'number' &&
      Date.now() < parsed.expiresAt &&
      Array.isArray(parsed.items)
    ) {
      return parsed.items;
    }
  } catch {
    // Ignore storage access restrictions
  }
  return null;
}

function writeSessionCache(items: CachedUrlRedirect[]): void {
  const expiresAt = Date.now() + CACHE_TTL_MS;
  memoryCache = { expiresAt, items };
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage?.setItem(
      SESSION_CACHE_KEY,
      JSON.stringify({ expiresAt, items })
    );
  } catch {
    // Ignore quota or privacy mode errors
  }
}

/**
 * Clears in-memory and sessionStorage redirect caches after Admin adds/deletes redirects.
 */
export function invalidateUrlRedirectsCache(): void {
  memoryCache = null;
  inflightPromise = null;
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage?.removeItem(SESSION_CACHE_KEY);
  } catch {
    // Ignore storage access restrictions
  }
}

/**
 * Lightweight, cached lookup of Admin-managed custom URL redirects.
 * Avoids loading the full zoneContentService module on public navigations.
 */
export async function fetchCachedUrlRedirects(
  options?: { force?: boolean }
): Promise<CachedUrlRedirect[]> {
  if (!isSupabaseConfigured()) return [];

  if (!options?.force) {
    if (memoryCache && Date.now() < memoryCache.expiresAt) {
      return memoryCache.items;
    }
    const sessionItems = readSessionCache();
    if (sessionItems) {
      memoryCache = { expiresAt: Date.now() + CACHE_TTL_MS, items: sessionItems };
      return sessionItems;
    }
    if (inflightPromise) {
      return inflightPromise;
    }
  }

  inflightPromise = (async () => {
    try {
      const { data, error } = await supabase
        .from('url_redirects')
        .select('from_path, to_path, status_code, is_active')
        .eq('is_active', true);

      if (error || !Array.isArray(data)) {
        return memoryCache?.items || [];
      }

      const items: CachedUrlRedirect[] = data
        .filter((r: any) => r && r.from_path && r.to_path && r.is_active !== false)
        .map((r: any) => ({
          fromPath: normalizePath(String(r.from_path)),
          toPath: normalizePath(String(r.to_path)),
          statusCode: r.status_code === 302 ? 302 : 301,
          isActive: true
        }));

      writeSessionCache(items);
      return items;
    } catch {
      return memoryCache?.items || [];
    } finally {
      inflightPromise = null;
    }
  })();

  return inflightPromise;
}

/**
 * Resolves a custom Admin-managed redirect for a non-root SPA navigation path.
 * Never queries Supabase for root (`/`) or admin/login routes.
 */
export async function resolveClientUrlRedirect(rawPath: string): Promise<string | null> {
  const cleanCurrent = normalizePath(rawPath);
  if (
    cleanCurrent === '/' ||
    cleanCurrent === '/login' ||
    cleanCurrent === '/admin' ||
    cleanCurrent.startsWith('/admin/')
  ) {
    return null;
  }

  const redirects = await fetchCachedUrlRedirects();
  const match = redirects.find(r => r.isActive && r.fromPath === cleanCurrent);
  if (!match || !match.toPath || match.toPath === cleanCurrent) {
    return null;
  }
  return match.toPath;
}
