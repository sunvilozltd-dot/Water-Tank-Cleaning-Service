import {
  HeroSlideItem,
  HeroSlideObjectPosition,
  SiteImagesConfig
} from '../types/siteConfig';

export interface HeroCarouselSlide {
  id: string;
  url: string;
  mobileUrl?: string;
  altBn: string;
  altEn: string;
  objectPosition?: HeroSlideObjectPosition;
  published?: boolean;
  order?: number;
}

export const MAX_HERO_SLIDES = 6;

export const HERO_SLIDE_KEYS = [
  'heroSlide1',
  'heroSlide2',
  'heroSlide3',
  'heroSlide4',
  'heroSlide5',
  'heroSlide6'
] as const;

export type HeroSlideKey = (typeof HERO_SLIDE_KEYS)[number];

export const DEFAULT_HERO_SLIDES: HeroCarouselSlide[] = [
  {
    id: 'default-hero-1',
    url: '/assets/aistudio/Water_Tank_Cleaning_Service_in_Dhaka_4bffae4d.png',
    altBn: 'সানভিলোজ ক্লিন কেয়ার টেকনিশিয়ান হাই-প্রেশার জেট দিয়ে আন্ডারগ্রাউন্ড পানির ট্যাংক পরিষ্কার করছেন',
    altEn: 'Sunviloz Clean Care technician high-pressure jet washing an underground water tank'
  },
  {
    id: 'default-hero-2',
    url: '/assets/aistudio/Water_Tank_Cleaning_Service_5abc395e.png',
    altBn: 'সানভিলোজ ক্লিন কেয়ার টিম সুরক্ষা সরঞ্জামসহ পানির ট্যাংকের দেয়াল ঘষে জীবাণুমুক্ত করছেন',
    altEn: 'Sunviloz Clean Care technician scrubbing and disinfecting water tank walls with safety gear'
  },
  {
    id: 'default-hero-3',
    url: '/assets/aistudio/Cleaned_concrete_water_tank_interior_a20ef0f9.png',
    altBn: 'কংক্রিট পানির ট্যাংকের ভেতরে সানভিলোজ টিমের গভীর পরিষ্কার ও ময়লা অপসারণ কাজ',
    altEn: 'Sunviloz Clean Care technician manually deep cleaning concrete water tank interior'
  },
  {
    id: 'default-hero-4',
    url: '/assets/aistudio/Water_Overhead_Tank__Cleaning_Service_2_99ebb877.jpg',
    altBn: 'ছাদের প্লাস্টিক ওভারহেড পানির ট্যাংক পরিষ্কারের পরের ঝকঝকে দৃশ্য',
    altEn: 'Clean plastic overhead water tank interior after professional cleaning'
  },
  {
    id: 'default-hero-5',
    url: '/assets/aistudio/WhatsApp_Image_2026-12-07_at_4.23.46_PM_03cb6470.jpeg',
    altBn: 'সানভিলোজ ক্লিন কেয়ার টেকনিশিয়ান হাই-প্রেশার জেট দিয়ে আন্ডারগ্রাউন্ড ট্যাংক পরিষ্কার করছেন',
    altEn: 'Sunviloz Clean Care technician high-pressure jet washing concrete water tank walls'
  },
  {
    id: 'default-hero-6',
    url: '/assets/aistudio/WhatsApp_Image_2026-12-07_at_4.23.17_PM_158f07c0.jpeg',
    altBn: 'পানির পাইপলাইন ক্লিনিংয়ে জমে থাকা কালো ময়লা ও আয়রন বের হচ্ছে',
    altEn: 'Dark sediment and iron sludge flushing from household tap during water pipeline cleaning'
  }
];

export const HERO_OBJECT_POSITION_OPTIONS: {
  value: HeroSlideObjectPosition;
  labelBn: string;
  labelEn: string;
  className: string;
}[] = [
  { value: 'center', labelBn: 'মাঝখান (Center)', labelEn: 'Center', className: 'object-center' },
  { value: 'top', labelBn: 'উপরের অংশ (Top)', labelEn: 'Top', className: 'object-top' },
  { value: 'bottom', labelBn: 'নিচের অংশ (Bottom)', labelEn: 'Bottom', className: 'object-bottom' },
  { value: 'left', labelBn: 'বাম দিক (Left)', labelEn: 'Left', className: 'object-left' },
  { value: 'right', labelBn: 'ডান দিক (Right)', labelEn: 'Right', className: 'object-right' },
  { value: 'top-left', labelBn: 'উপর-বাম (Top Left)', labelEn: 'Top Left', className: 'object-left-top' },
  { value: 'top-right', labelBn: 'উপর-ডান (Top Right)', labelEn: 'Top Right', className: 'object-right-top' },
  { value: 'bottom-left', labelBn: 'নিচ-বাম (Bottom Left)', labelEn: 'Bottom Left', className: 'object-left-bottom' },
  { value: 'bottom-right', labelBn: 'নিচ-ডান (Bottom Right)', labelEn: 'Bottom Right', className: 'object-right-bottom' }
];

const VALID_OBJECT_POSITIONS = new Set<HeroSlideObjectPosition>(
  HERO_OBJECT_POSITION_OPTIONS.map((opt) => opt.value)
);

export function normalizeHeroObjectPosition(value?: string | null): HeroSlideObjectPosition {
  if (value && VALID_OBJECT_POSITIONS.has(value as HeroSlideObjectPosition)) {
    return value as HeroSlideObjectPosition;
  }
  return 'center';
}

export function getHeroObjectPositionClass(pos?: HeroSlideObjectPosition | null): string {
  const normalized = normalizeHeroObjectPosition(pos);
  return (
    HERO_OBJECT_POSITION_OPTIONS.find((opt) => opt.value === normalized)?.className ||
    'object-center'
  );
}

export const isUsableHeroSlideUrl = (value?: string | null): boolean => {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (
    /unsplash\.com|pexels\.com|placehold\.co|placeholder\.com|blob:http/i.test(
      trimmed
    )
  ) {
    return false;
  }
  return trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/');
};

export function createDefaultHeroSlideAlt(index: number): { altBn: string; altEn: string } {
  return {
    altBn: `সানভিলোজ ক্লিন কেয়ার পানির ট্যাংক ও পাইপলাইন পরিষ্কার সেবা — ছবি ${index + 1}`,
    altEn: `Sunviloz Clean Care water tank and pipeline cleaning service — photo ${index + 1}`
  };
}

export function sanitizeHeroSlides(rawSlides?: unknown): HeroSlideItem[] {
  if (!Array.isArray(rawSlides)) return [];
  const sanitized: HeroSlideItem[] = [];
  rawSlides.forEach((item, idx) => {
    if (typeof item === 'string') {
      if (!isUsableHeroSlideUrl(item)) return;
      const fallbackAlt = createDefaultHeroSlideAlt(sanitized.length);
      sanitized.push({
        id: `hero-slide-${sanitized.length + 1}`,
        url: item.trim(),
        altBn: fallbackAlt.altBn,
        altEn: fallbackAlt.altEn,
        objectPosition: 'center',
        published: true,
        order: sanitized.length
      });
      return;
    }
    if (!item || typeof item !== 'object') return;
    const obj = item as Partial<HeroSlideItem>;
    if (!isUsableHeroSlideUrl(obj.url)) return;
    const fallbackAlt = createDefaultHeroSlideAlt(sanitized.length);
    const cleanMobile = isUsableHeroSlideUrl(obj.mobileUrl) ? obj.mobileUrl!.trim() : undefined;
    sanitized.push({
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `hero-slide-${idx + 1}`,
      url: obj.url!.trim(),
      ...(cleanMobile ? { mobileUrl: cleanMobile } : {}),
      altBn: typeof obj.altBn === 'string' && obj.altBn.trim() ? obj.altBn.trim() : fallbackAlt.altBn,
      altEn: typeof obj.altEn === 'string' && obj.altEn.trim() ? obj.altEn.trim() : fallbackAlt.altEn,
      objectPosition: normalizeHeroObjectPosition(obj.objectPosition),
      published: obj.published !== false,
      order: typeof obj.order === 'number' && Number.isFinite(obj.order) ? obj.order : idx
    });
  });

  return sanitized
    .sort((a, b) => a.order - b.order)
    .slice(0, MAX_HERO_SLIDES)
    .map((slide, idx) => ({ ...slide, order: idx }));
}

export function getConfiguredHeroSlideUrls(images?: SiteImagesConfig | null): string[] {
  if (!images) return [];
  const urls: string[] = [];
  for (const key of HERO_SLIDE_KEYS) {
    const val = images[key];
    if (isUsableHeroSlideUrl(val)) {
      urls.push(val!.trim());
    }
  }
  return urls.slice(0, MAX_HERO_SLIDES);
}

export function resolveHeroCarouselSlides(
  images?: SiteImagesConfig | null,
  managedSlides?: HeroSlideItem[] | null
): HeroCarouselSlide[] {
  if (Array.isArray(managedSlides)) {
    const published = sanitizeHeroSlides(managedSlides).filter((s) => s.published);
    if (published.length > 0) return published;
  }

  const configuredUrls = getConfiguredHeroSlideUrls(images);
  if (configuredUrls.length > 0) {
    return configuredUrls.map((url, idx) => ({
      id: `admin-hero-slide-${idx + 1}`,
      url,
      altBn: DEFAULT_HERO_SLIDES[idx]?.altBn || `সানভিলোজ ক্লিন কেয়ার — ছবি ${idx + 1}`,
      altEn: DEFAULT_HERO_SLIDES[idx]?.altEn || `Sunviloz Clean Care — photo ${idx + 1}`
    }));
  }

  return DEFAULT_HERO_SLIDES;
}
