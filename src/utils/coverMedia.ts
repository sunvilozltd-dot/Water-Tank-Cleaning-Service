import type { HomepageSection } from '../types/homepageCms';
import type { HeroConfig } from '../types/siteConfig';
import { extractYouTubeId } from './youtube';

export interface PublishedCoverSlot {
  slot: 1 | 2 | 3;
  videoUrl: string;
  posterUrl: string;
  youtubeId: string | null;
}

export interface ResolvedCoverMedia {
  slots: [PublishedCoverSlot, PublishedCoverSlot, PublishedCoverSlot];
  activeSlots: PublishedCoverSlot[];
  videoEnabled: boolean;
  isManagedInHomepageSections: boolean;
}

const LEGACY_DEMO_VIDEO_PATHS = new Set([
  '/videos/tank-cleaning-desktop.mp4',
  '/videos/tank-cleaning-mobile.mp4',
  '/videos/tank-cleaning-pipe.mp4'
]);

export function sanitizePublishedMediaUrl(raw?: string | null): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (
    LEGACY_DEMO_VIDEO_PATHS.has(lower) ||
    lower.includes('/videos/tank-cleaning') ||
    lower.includes('placeholder') ||
    lower.includes('unsplash.com') ||
    lower.includes('pexels.com') ||
    lower.includes('scmzivxbsi4')
  ) {
    return '';
  }
  if (lower.startsWith('blob:') || lower.startsWith('data:')) return '';
  return trimmed;
}

/**
 * Single authoritative cover media resolver shared across SSR, Admin CMS, and Hero.tsx.
 *
 * Source-of-truth priority:
 * 1. Authoritative record: public.homepage_sections row id = 'sec-hero' (section_key = 'hero').
 *    Once coverMediaManaged is true (or sec-hero has any published cover media), empty slots stay empty
 *    and are NEVER resurrected from site_settings, image_registry, or localStorage.
 * 2. Transition fallback ONLY: if sec-hero has never been configured with cover media yet,
 *    fall back to legacy site_settings.config.hero (excluding legacy demo video paths).
 */
export function resolvePublishedCoverMedia(
  cmsHeroSection?: Partial<HomepageSection> | null,
  legacyHeroConfig?: Partial<HeroConfig> | null
): ResolvedCoverMedia {
  const settings = (cmsHeroSection?.settings || {}) as Record<string, any>;
  const content = (cmsHeroSection?.content || {}) as Record<string, any>;

  const explicitlyManaged =
    settings.coverMediaManaged === true || content.coverMediaManaged === true;

  const cmsV1 = sanitizePublishedMediaUrl(cmsHeroSection?.videoUrl ?? settings.video1Url ?? content.video1Url);
  const cmsV2 = sanitizePublishedMediaUrl(
    cmsHeroSection?.video2Url ??
    (explicitlyManaged ? settings.video2Url ?? content.video2Url : (settings.video2Url ?? content.video2Url ?? cmsHeroSection?.mobileVideoUrl))
  );
  const cmsV3 = sanitizePublishedMediaUrl(cmsHeroSection?.video3Url ?? settings.video3Url ?? content.video3Url);
  const cmsP1 = sanitizePublishedMediaUrl(cmsHeroSection?.posterImageUrl ?? settings.posterImage1Url ?? content.posterImage1Url);
  const cmsP2 = sanitizePublishedMediaUrl(cmsHeroSection?.posterImage2Url ?? settings.posterImage2Url ?? content.posterImage2Url);
  const cmsP3 = sanitizePublishedMediaUrl(cmsHeroSection?.posterImage3Url ?? settings.posterImage3Url ?? content.posterImage3Url);

  const cmsHasAnyMedia = Boolean(cmsV1 || cmsV2 || cmsV3 || cmsP1 || cmsP2 || cmsP3);
  const useAuthoritativeCms = Boolean(cmsHeroSection && (explicitlyManaged || cmsHasAnyMedia));

  let v1 = '';
  let v2 = '';
  let v3 = '';
  let p1 = '';
  let p2 = '';
  let p3 = '';

  if (useAuthoritativeCms) {
    v1 = cmsV1;
    v2 = cmsV2;
    v3 = cmsV3;
    p1 = cmsP1;
    p2 = cmsP2;
    p3 = cmsP3;
  } else if (legacyHeroConfig) {
    // Transition read fallback for databases that only stored cover media in site_settings.config.hero
    v1 = sanitizePublishedMediaUrl(legacyHeroConfig.videoUrl);
    v2 = sanitizePublishedMediaUrl(legacyHeroConfig.video2Url);
    v3 = sanitizePublishedMediaUrl(legacyHeroConfig.video3Url);
    p1 = sanitizePublishedMediaUrl(legacyHeroConfig.posterImageUrl);
    p2 = sanitizePublishedMediaUrl(legacyHeroConfig.posterImage2Url);
    p3 = sanitizePublishedMediaUrl(legacyHeroConfig.posterImage3Url);
  }

  const videoEnabled = useAuthoritativeCms
    ? cmsHeroSection?.isEnabled !== false && settings.videoEnabled !== false
    : legacyHeroConfig?.videoEnabled !== false;

  const slots: [PublishedCoverSlot, PublishedCoverSlot, PublishedCoverSlot] = [
    { slot: 1, videoUrl: v1, posterUrl: p1, youtubeId: extractYouTubeId(v1) },
    { slot: 2, videoUrl: v2, posterUrl: p2, youtubeId: extractYouTubeId(v2) },
    { slot: 3, videoUrl: v3, posterUrl: p3, youtubeId: extractYouTubeId(v3) }
  ];

  const activeSlots = videoEnabled
    ? slots.filter((s) => Boolean(s.videoUrl || s.posterUrl))
    : [];

  return {
    slots,
    activeSlots,
    videoEnabled,
    isManagedInHomepageSections: useAuthoritativeCms
  };
}

/**
 * Generates a unique timestamped object filename so replaced videos/posters never collide
 * with long-lived CDN or browser caches.
 */
export function buildVersionedCoverStoragePath(
  slot: 1 | 2 | 3,
  kind: 'video' | 'poster',
  originalFileName: string
): string {
  const safeExt = (originalFileName.split('.').pop() || (kind === 'video' ? 'mp4' : 'jpg'))
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const ext = safeExt || (kind === 'video' ? 'mp4' : 'jpg');
  const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return `hero/cover_slot${slot}_${kind}_${uniqueSuffix}.${ext}`;
}
