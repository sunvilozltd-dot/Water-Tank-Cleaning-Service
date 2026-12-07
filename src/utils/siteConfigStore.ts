import { FullSiteConfig, SectionConfig, HeroConfig, AnnouncementConfig, WhyChooseUsItem } from '../types/siteConfig';
import { 
  BUSINESS_CONFIG, 
  DHAKA_AREAS, 
  CLEANING_STEPS, 
  WHY_CHOOSE_US, 
  FAQS_DATA, 
  REVIEWS_DATA 
} from '../data/config';
import { safeGetItem, safeSetItem } from './safeLocalStorage';
import { isSupabaseConfigured, SUPABASE_NOT_CONFIGURED_MESSAGE } from './supabaseConfig';
const getSupabaseClient = async () => (await import('./supabaseClient')).supabase;
import { 
  getStoredImageRegistry, 
  fetchCentralImageRegistry, 
  CENTRAL_IMAGES_EVENT,
  isDemoOrStockUrl 
} from '../services/imageSyncService';
import { sanitizeHeroSlides } from '../config/heroSlides';
import {
  DEFAULT_HOME_SEO_DESCRIPTION,
  DEFAULT_HOME_SEO_TITLE,
  resolveAuthoritativeHotline,
  resolveAuthoritativeHotlineDisplay
} from '../seo/seoResolver';

const SITE_CONFIG_STORAGE_KEY = 'sunviloz_site_master_config_v6';
export const SITE_CONFIG_EVENT = 'sunviloz_site_config_changed';

export const DEFAULT_HOMEPAGE_SECTIONS: SectionConfig[] = [
  { id: 'hero', name: 'Hero Banner & Video Cover', nameBn: 'হিরো কভার ও ব্যাকগ্রাউন্ড ভিডিও', enabled: true, order: 1 },
  { id: 'trust', name: 'Verified Standards & Trust Facts', nameBn: 'প্রমাণিত স্ট্যান্ডার্ড ও সেবা নীতি', enabled: true, order: 2 },
  { id: 'services', name: 'Services Grid & Cards', nameBn: 'সেবাসমূহের তালিকা', enabled: true, order: 3 },
  { id: 'instantEstimation', name: 'Instant Price Estimator', nameBn: 'কোটেশন রিকোয়েস্ট ফর্ম', enabled: true, order: 4 },
  { id: 'beforeAfter', name: 'Before & After Video & Gallery', nameBn: 'বিফোর/আফটার ফলাফল ও ভিডিও', enabled: false, order: 5 },
  { id: 'process', name: 'Cleaning Process Steps', nameBn: 'ক্লিনিংয়ের বিজ্ঞানসম্মত ধাপ', enabled: true, order: 6 },
  { id: 'serviceArea', name: 'Dhaka Service Areas & Coverage', nameBn: 'ঢাকা শহরের কভারেজ এলাকা', enabled: true, order: 7 },
  { id: 'reviews', name: 'Customer Reviews & Feedback', nameBn: 'গ্রাহকদের বাস্তব রিভিউ', enabled: true, order: 9 },
  { id: 'blog', name: 'Cleaning Tips & Guides (Blog)', nameBn: 'পানি সুরক্ষা গাইড (ব্লগ)', enabled: true, order: 10 },
  { id: 'faq', name: 'Frequently Asked Questions (FAQ)', nameBn: 'সাধারণ প্রশ্নোত্তর (FAQ)', enabled: true, order: 11 },
  { id: 'finalCta', name: 'Final Booking CTA Banner', nameBn: 'চূড়ান্ত বুকিং ও হটলাইন ব্যানার', enabled: true, order: 12 },
  { id: 'whyChoose', name: 'Why Choose Us Benefits', nameBn: 'কেন আমাদের বেছে নেবেন', enabled: false, order: 13 },
  { id: 'problem', name: 'Tank Contamination & Warning Signs', nameBn: 'ট্যাংক অপরিচ্ছন্নতার লক্ষণ', enabled: false, order: 14 },
  { id: 'howItWorks', name: 'How It Works (3 Steps)', nameBn: 'সহজ ৩ ধাপে সার্ভিস', enabled: false, order: 15 },
];

export const DEFAULT_HERO_CONFIG: HeroConfig = {
  headingEn: 'Professional Water Tank Cleaning Service in Dhaka',
  headingBn: 'ঢাকায় প্রফেশনাল ওয়াটার ট্যাংক ক্লিনিং সার্ভিস',
  subheadingEn: 'Deep cleaning for rooftop and underground water tanks with a professional, hygienic and customer-focused cleaning process.',
  subheadingBn: 'নিয়মিত পানির ট্যাংক পরিষ্কার রাখা আপনার ও পরিবারের সুস্থতার জন্য জরুরি। আপনার ট্যাংকের তথ্য জানিয়ে রিকোয়েস্ট করুন, আমাদের টিম সঠিক কোটেশন প্রদান করবে।',
  subheadlineEn: 'Deep cleaning for rooftop and underground water tanks with a professional, hygienic and customer-focused cleaning process.',
  subheadlineBn: 'নিয়মিত পানির ট্যাংক পরিষ্কার রাখা আপনার ও পরিবারের সুস্থতার জন্য জরুরি। আপনার ট্যাংকের তথ্য জানিয়ে রিকোয়েস্ট করুন, আমাদের টিম সঠিক কোটেশন প্রদান করবে।',
  servingAreaBadgeEn: 'Serving All Areas Across Dhaka',
  servingAreaBadgeBn: 'ঢাকা শহরের সকল এলাকায় সার্ভিস প্রদান',
  ctaQuoteTextEn: 'Get a Free Quote',
  ctaQuoteTextBn: 'ফ্রি কোটেশন নিন',
  ctaCallTextEn: 'Call 01609-999612',
  ctaCallTextBn: 'কল করুন 01609-999612',
  bgImageUrl: '',
  // Hero Tri-Video Settings (Responsive Side-by-Side on Desktop, Stacked on Mobile)
  // Configured via Admin Panel and persisted authoritatively in homepage_sections (sec-hero)
  videoEnabled: true,
  videoUrl: '',
  video2Url: '',
  video3Url: '',
  video1TitleEn: 'Rooftop Tank Cleaning (150-Bar Rotary Jet)',
  video1TitleBn: '১. ছাদের ট্যাংক ক্লিনিং (১৫০ বার রোটারি জেট)',
  video2TitleEn: 'Underground Reserve Tank & Sludge Extraction',
  video2TitleBn: '২. আন্ডারগ্রাউন্ড রিজার্ভার ও স্লাজ উত্তোলন',
  video3TitleEn: 'Water Supply Pipeline Descaling & Sanitization',
  video3TitleBn: '৩. পানির পাইপলাইন ফ্লাশিং ও জীবাণুমুক্তকরণ',
  video1SubtitleEn: '150-bar rotary water jet removing algae & sediment without surface erosion',
  video1SubtitleBn: 'উচ্চচাপের রোটারি জেটে প্লাস্টিক বা কংক্রিট অক্ষত রেখে শ্যাওলা পরিষ্কার',
  video2SubtitleEn: 'Submersible mud slurry extraction pump clearing thick WASA line silt',
  video2SubtitleBn: 'সাবমারসিবল পাম্পে মাটির নিচের গভীর কাদা ও ভারী স্লাজ উত্তোলন',
  video3SubtitleEn: 'Hydrodynamic pipe descaling flushing iron, rust & biofilms without wall damage',
  video3SubtitleBn: 'দেয়াল না ভেঙে হাইড্রো-পালস পদ্ধতিতে পাইপলাইনের ভেতরের মরিচা ও শ্যাওলা পরিষ্কার',
  mobileVideoUrl: '',
  mobileVideo2Url: '',
  mobileVideo3Url: '',
  posterImageUrl: '',
  posterImage2Url: '',
  posterImage3Url: '',
  overlayOpacity: 0.72,
  overlayColor: 'navy',
  visualHeadingBn: 'অত্যাধুনিক মেকানাইজড ওয়াটার ট্যাংক ক্লিনিং',
  visualHeadingEn: 'Advanced Hygienic Water Tank Cleaning Technology',
  visualSubtitleBn: '১৫০ বার রোটারি জেট ও ফুড-গ্রেড স্যানিটাইজেশনে স্বাস্থ্যসম্মত ট্যাংক পরিচ্ছন্নতা',
  visualSubtitleEn: 'High-pressure rotary jet washing with food-grade disinfectant for hygienic water storage'
};

export const DEFAULT_ANNOUNCEMENT_CONFIG: AnnouncementConfig = {
  enabled: true,
  badgeEn: 'Dhaka Water Tank Cleaning Team On Standby',
  badgeBn: 'ঢাকা শহরের প্রতিটি এলাকায় আমাদের টিম প্রস্তুত',
  textEn: 'Professional Rooftop & Underground Tank Cleaning • Transparent Quotations',
  textBn: 'ছাদ ও মাটির নিচের ট্যাংকের গভীর মেকানাইজড ক্লিনিং • স্বচ্ছ ও সাশ্রয়ী কোটেশন'
};

export const INITIAL_FULL_SITE_CONFIG: FullSiteConfig = {
  business: {
    ...BUSINESS_CONFIG,
    trustBadges: [...BUSINESS_CONFIG.trustBadges],
    pricing: { ...BUSINESS_CONFIG.pricing }
  },
  announcement: { ...DEFAULT_ANNOUNCEMENT_CONFIG },
  hero: { ...DEFAULT_HERO_CONFIG },
  sections: [...DEFAULT_HOMEPAGE_SECTIONS],
  whyChooseUs: [...WHY_CHOOSE_US],
  cleaningSteps: [...CLEANING_STEPS],
  faqs: [...FAQS_DATA],
  reviews: [...REVIEWS_DATA],
  areas: [...DHAKA_AREAS],
  seo: {
    defaultMetaTitle: DEFAULT_HOME_SEO_TITLE,
    defaultMetaDescription: DEFAULT_HOME_SEO_DESCRIPTION,
    canonicalBaseUrl: 'https://sunvilozcleancare.com',
    indexingAllowed: true,
    socialOgImage: 'https://ldzhzeyeuthdkobzxzlm.supabase.co/storage/v1/object/public/site-media/branding/sunviloz-logo-official.png',
    ogImageAlt: 'Sunviloz Clean Care — Water Tank & Pipeline Cleaning Service',
    indexNowEnabled: true,
    indexNowKey: '',
    llmsSummary: '',
    pageSeoOverrides: {}
  },
  images: {
    heroPoster: '',
    heroTeamPhoto: '',
    heroSlide1: '',
    heroSlide2: '',
    heroSlide3: '',
    heroSlide4: '',
    heroSlide5: '',
    heroSlide6: '',
    aboutStoryImage: '',
    ownerPhoto: '',
    teamUniformPhoto: '',
    teamIdCardPhoto: '',
    teamSafetyGearPhoto: '',
    sampleCertificateImage: '',
    popularTankImage: '',
    popularUndergroundImage: '',
    popularPipelineImage: '',
    beforeAfterCase1Before: '',
    beforeAfterCase1After: '',
    beforeAfterCase2Before: '',
    beforeAfterCase2After: '',
    beforeAfterCase3Before: '',
    beforeAfterCase3After: '',
    beforeAfterCase4Before: '',
    beforeAfterCase4After: '',
    cleaningStep1Image: '',
    cleaningStep2Image: '',
    cleaningStep3Image: '',
    cleaningStep4Image: '',
    cleaningStep5Image: '',
    cleaningStep6Image: '',
    cleaningStep7Image: '',
    cleaningStep8Image: ''
  }
};

export const sanitizeAndMergeConfig = (parsed: Partial<FullSiteConfig>): FullSiteConfig => {
  // Merge with defaults to ensure full backwards compatibility
  const mergedSections = [...DEFAULT_HOMEPAGE_SECTIONS].map(defSec => {
    const existing = parsed.sections?.find(s => s.id === defSec.id);
    return existing ? { ...defSec, ...existing } : defSec;
  });

  // Add custom sections
  if (parsed.sections) {
    parsed.sections.forEach(s => {
      if (s.isCustom && !mergedSections.some(m => m.id === s.id)) {
        mergedSections.push(s);
      }
    });
  }

  mergedSections.sort((a, b) => a.order - b.order);

  const mergedBusinessInput = {
    ...INITIAL_FULL_SITE_CONFIG.business,
    ...(parsed.business || {})
  };

  const sanitizedBusiness = {
    ...mergedBusinessInput,
    phone: resolveAuthoritativeHotline(mergedBusinessInput.phone),
    displayPhone: resolveAuthoritativeHotlineDisplay(
      mergedBusinessInput.displayPhone,
      mergedBusinessInput.phone
    ),
    canonicalBaseUrl: (!parsed.business?.canonicalBaseUrl || parsed.business.canonicalBaseUrl.includes('water-tank-cleaning-service.vercel.app'))
      ? 'https://sunvilozcleancare.com'
      : parsed.business.canonicalBaseUrl,
    pricing: {
      ...INITIAL_FULL_SITE_CONFIG.business.pricing,
      ...(parsed.business?.pricing || {})
    }
  };

  const sanitizedSeo = {
    ...INITIAL_FULL_SITE_CONFIG.seo,
    ...(parsed.seo || {}),
    indexNowKey: '',
    canonicalBaseUrl: (!parsed.seo?.canonicalBaseUrl || parsed.seo.canonicalBaseUrl.includes('water-tank-cleaning-service.vercel.app'))
      ? 'https://sunvilozcleancare.com'
      : parsed.seo.canonicalBaseUrl
  };

  const cleanCoverUrl = (url?: string): string => {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (!trimmed) return '';
    const lower = trimmed.toLowerCase();
    if (
      lower.includes('/videos/tank-cleaning') ||
      lower.includes('placeholder') ||
      lower.includes('pexels.com') ||
      lower.includes('unsplash.com') ||
      lower.startsWith('blob:') ||
      lower.startsWith('data:')
    ) {
      return '';
    }
    return trimmed;
  };

  const rawHero: Partial<HeroConfig> = parsed.hero || {};
  const sanitizedHero: HeroConfig = {
    ...INITIAL_FULL_SITE_CONFIG.hero,
    ...rawHero,
    videoUrl: cleanCoverUrl(rawHero.videoUrl),
    video2Url: cleanCoverUrl(rawHero.video2Url),
    video3Url: cleanCoverUrl(rawHero.video3Url),
    mobileVideoUrl: cleanCoverUrl(rawHero.mobileVideoUrl),
    mobileVideo2Url: cleanCoverUrl(rawHero.mobileVideo2Url),
    mobileVideo3Url: cleanCoverUrl(rawHero.mobileVideo3Url),
    posterImageUrl: cleanCoverUrl(rawHero.posterImageUrl),
    posterImage2Url: cleanCoverUrl(rawHero.posterImage2Url),
    posterImage3Url: cleanCoverUrl(rawHero.posterImage3Url),
  };

  const imageReg = getStoredImageRegistry();
  const rawMerged = {
    ...INITIAL_FULL_SITE_CONFIG.images,
    ...(parsed.images || {}),
    ...(imageReg?.siteImages || {})
  };

  const getCleanImg = (val?: string) => {
    if (val === '') return '';
    if (val && typeof val === 'string' && val.trim() && !isDemoOrStockUrl(val)) {
      return val.trim();
    }
    return '';
  };

  const mergedImages = {
    logo: getCleanImg(rawMerged.logo),
    heroPoster: getCleanImg(rawMerged.heroPoster),
    heroBg: getCleanImg(rawMerged.heroBg),
    heroTeamPhoto: getCleanImg(rawMerged.heroTeamPhoto),
    heroSlide1: getCleanImg(rawMerged.heroSlide1),
    heroSlide2: getCleanImg(rawMerged.heroSlide2),
    heroSlide3: getCleanImg(rawMerged.heroSlide3),
    heroSlide4: getCleanImg(rawMerged.heroSlide4),
    heroSlide5: getCleanImg(rawMerged.heroSlide5),
    heroSlide6: getCleanImg(rawMerged.heroSlide6),
    aboutStoryImage: getCleanImg(rawMerged.aboutStoryImage),
    ownerPhoto: getCleanImg(rawMerged.ownerPhoto),
    teamUniformPhoto: getCleanImg(rawMerged.teamUniformPhoto),
    teamIdCardPhoto: getCleanImg(rawMerged.teamIdCardPhoto),
    teamSafetyGearPhoto: getCleanImg(rawMerged.teamSafetyGearPhoto),
    sampleCertificateImage: getCleanImg(rawMerged.sampleCertificateImage),
    popularTankImage: getCleanImg(rawMerged.popularTankImage),
    popularUndergroundImage: getCleanImg(rawMerged.popularUndergroundImage),
    popularPipelineImage: getCleanImg(rawMerged.popularPipelineImage),
    beforeAfterCase1Before: getCleanImg(rawMerged.beforeAfterCase1Before),
    beforeAfterCase1After: getCleanImg(rawMerged.beforeAfterCase1After),
    beforeAfterCase2Before: getCleanImg(rawMerged.beforeAfterCase2Before),
    beforeAfterCase2After: getCleanImg(rawMerged.beforeAfterCase2After),
    beforeAfterCase3Before: getCleanImg(rawMerged.beforeAfterCase3Before),
    beforeAfterCase3After: getCleanImg(rawMerged.beforeAfterCase3After),
    beforeAfterCase4Before: getCleanImg(rawMerged.beforeAfterCase4Before),
    beforeAfterCase4After: getCleanImg(rawMerged.beforeAfterCase4After),
    cleaningStep1Image: getCleanImg(rawMerged.cleaningStep1Image),
    cleaningStep2Image: getCleanImg(rawMerged.cleaningStep2Image),
    cleaningStep3Image: getCleanImg(rawMerged.cleaningStep3Image),
    cleaningStep4Image: getCleanImg(rawMerged.cleaningStep4Image),
    cleaningStep5Image: getCleanImg(rawMerged.cleaningStep5Image),
    cleaningStep6Image: getCleanImg(rawMerged.cleaningStep6Image),
    cleaningStep7Image: getCleanImg(rawMerged.cleaningStep7Image),
    cleaningStep8Image: getCleanImg(rawMerged.cleaningStep8Image)
  };

  const resolvedHeroSlides = Array.isArray(imageReg?.heroSlides)
    ? sanitizeHeroSlides(imageReg.heroSlides)
    : Array.isArray(rawHero.slides)
    ? sanitizeHeroSlides(rawHero.slides)
    : undefined;
  const resolvedSlidesManaged =
    typeof imageReg?.heroSlidesManaged === 'boolean'
      ? imageReg.heroSlidesManaged
      : typeof rawHero.slidesManaged === 'boolean'
      ? rawHero.slidesManaged
      : undefined;

  return {
    business: sanitizedBusiness,
    announcement: { ...INITIAL_FULL_SITE_CONFIG.announcement, ...(parsed.announcement || {}) },
    hero: {
      ...sanitizedHero,
      ...(resolvedHeroSlides ? { slides: resolvedHeroSlides } : {}),
      ...(typeof resolvedSlidesManaged === 'boolean' ? { slidesManaged: resolvedSlidesManaged } : {}),
      ...(imageReg?.siteImages?.heroBg && !isDemoOrStockUrl(imageReg.siteImages.heroBg) ? { bgImageUrl: imageReg.siteImages.heroBg } : {})
    },
    sections: mergedSections,
    whyChooseUs: parsed.whyChooseUs || INITIAL_FULL_SITE_CONFIG.whyChooseUs,
    cleaningSteps: parsed.cleaningSteps || INITIAL_FULL_SITE_CONFIG.cleaningSteps,
    faqs: parsed.faqs || INITIAL_FULL_SITE_CONFIG.faqs,
    reviews: parsed.reviews || INITIAL_FULL_SITE_CONFIG.reviews,
    areas: parsed.areas || INITIAL_FULL_SITE_CONFIG.areas,
    seo: sanitizedSeo,
    images: mergedImages
  };
};

export const getStoredSiteConfig = (): FullSiteConfig => {
  const globalSnap = (globalThis as any).__INITIAL_SITE_CONFIG__;
  if (globalSnap && typeof globalSnap === 'object') {
    return sanitizeAndMergeConfig(globalSnap as Partial<FullSiteConfig>);
  }
  if (typeof window !== 'undefined' && (window as any).__INITIAL_SITE_CONFIG__) {
    return sanitizeAndMergeConfig((window as any).__INITIAL_SITE_CONFIG__ as Partial<FullSiteConfig>);
  }
  if (typeof window === 'undefined') return sanitizeAndMergeConfig({});
  try {
    const raw = safeGetItem(SITE_CONFIG_STORAGE_KEY);
    if (!raw) {
      const mergedDefault = sanitizeAndMergeConfig({});
      safeSetItem(SITE_CONFIG_STORAGE_KEY, JSON.stringify(mergedDefault));
      return mergedDefault;
    }
    const parsed = JSON.parse(raw) as Partial<FullSiteConfig>;
    return sanitizeAndMergeConfig(parsed);
  } catch (err) {
    console.error('Failed to parse stored site config:', err);
    return sanitizeAndMergeConfig({});
  }
};

/**
 * Authoritative Supabase Fetch for Central Source of Truth.
 * Used on app launch and background refresh to ensure all devices see the latest admin changes.
 */
export const fetchSiteConfigFromSupabase = async (): Promise<FullSiteConfig> => {
  let baseConfig = getStoredSiteConfig();

  // 1. Authoritative hydration from Supabase Central Image Registry (site-media/config/registry_*.json)
  try {
    const registry = await fetchCentralImageRegistry();
    const hasRegistrySiteImages = Boolean(registry?.siteImages && Object.keys(registry.siteImages).length > 0);
    const hasRegistryHeroSlides = Boolean(Array.isArray(registry?.heroSlides) || typeof registry?.heroSlidesManaged === 'boolean');
    if (hasRegistrySiteImages || hasRegistryHeroSlides) {
      baseConfig = {
        ...baseConfig,
        images: {
          ...baseConfig.images,
          ...(registry?.siteImages || {})
        },
        hero: {
          ...baseConfig.hero,
          ...(Array.isArray(registry?.heroSlides) ? { slides: sanitizeHeroSlides(registry.heroSlides) } : {}),
          ...(typeof registry?.heroSlidesManaged === 'boolean' ? { slidesManaged: registry.heroSlidesManaged } : {}),
          ...(registry?.siteImages?.heroPoster ? { posterImageUrl: registry.siteImages.heroPoster } : {}),
          ...(registry?.siteImages?.heroBg ? { bgImageUrl: registry.siteImages.heroBg } : {})
        }
      };
      if (typeof window !== 'undefined') {
        safeSetItem(SITE_CONFIG_STORAGE_KEY, JSON.stringify(baseConfig));
        window.dispatchEvent(new CustomEvent(SITE_CONFIG_EVENT, { detail: baseConfig }));
      }
    }
  } catch (regErr) {
    console.warn('[SiteConfigStore] Central image registry hydration notice:', regErr);
  }

  if (!isSupabaseConfigured()) {
    return baseConfig;
  }

  // 2. Query site_settings if exists
  try {
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase
      .from('site_settings')
      .select('config')
      .eq('id', 'primary')
      .maybeSingle();

    if (!error && data && data.config) {
      const merged = sanitizeAndMergeConfig(data.config);
      safeSetItem(SITE_CONFIG_STORAGE_KEY, JSON.stringify(merged));
      if (typeof window !== 'undefined') {
        (window as any).__INITIAL_SITE_CONFIG__ = merged;
        window.dispatchEvent(new CustomEvent(SITE_CONFIG_EVENT, { detail: merged }));
      }
      return merged;
    }
  } catch (err) {
    console.warn('Supabase site_settings fetch notice:', err);
  }

  return baseConfig;
};

/**
 * Saves Site Config to Local Cache AND persists directly to Supabase Database.
 * Guarantees cross-browser, incognito, and multi-device persistence.
 */
export const saveSiteConfig = async (config: FullSiteConfig): Promise<{ success: boolean; error?: string }> => {
  if (!isSupabaseConfigured()) {
    return { success: false, error: SUPABASE_NOT_CONFIGURED_MESSAGE };
  }

  try {
    const supabase = await getSupabaseClient();
    const { error: setErr } = await supabase
      .from('site_settings')
      .upsert(
        {
          id: 'primary',
          config: config,
          updated_at: new Date().toISOString()
        },
        { onConflict: 'id' }
      );

    if (setErr) {
      console.warn('Supabase site_settings save error:', setErr.message);
      return { success: false, error: `Supabase-এ সেটিংস সংরক্ষণ করা যায়নি: ${setErr.message}` };
    }
    // Note: Cover videos/posters are persisted authoritatively in homepage_sections (sec-hero)
    // exclusively via saveHomepageSection(), so saving general site settings never overwrites cover media.
  } catch (err: any) {
    console.warn('Supabase site config save notice:', err);
    return { success: false, error: err?.message || 'Supabase সংযোগে সমস্যা হয়েছে।' };
  }

  if (typeof window !== 'undefined') {
    (window as any).__INITIAL_SITE_CONFIG__ = config;
    safeSetItem(SITE_CONFIG_STORAGE_KEY, JSON.stringify(config));
    window.dispatchEvent(new CustomEvent(SITE_CONFIG_EVENT, { detail: config }));
  }

  import('../services/indexnowService')
    .then(({ invalidateServerSeoCache }) => invalidateServerSeoCache())
    .catch(() => {});

  return { success: true };
};

export const resetSiteConfigToDefaults = async (): Promise<FullSiteConfig> => {
  await saveSiteConfig(INITIAL_FULL_SITE_CONFIG);
  return INITIAL_FULL_SITE_CONFIG;
};

export const toggleSectionVisibility = (sectionId: string, enabled?: boolean): FullSiteConfig => {
  const current = getStoredSiteConfig();
  const updatedSections = current.sections.map(s => {
    if (s.id === sectionId) {
      return { ...s, enabled: enabled !== undefined ? enabled : !s.enabled };
    }
    return s;
  });
  const updated: FullSiteConfig = { ...current, sections: updatedSections };
  saveSiteConfig(updated);
  return updated;
};

export const moveSectionOrder = (sectionId: string, direction: 'up' | 'down'): FullSiteConfig => {
  const current = getStoredSiteConfig();
  const sorted = [...current.sections].sort((a, b) => a.order - b.order);
  const idx = sorted.findIndex(s => s.id === sectionId);
  if (idx === -1) return current;

  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= sorted.length) return current;

  const tempOrder = sorted[idx].order;
  sorted[idx].order = sorted[targetIdx].order;
  sorted[targetIdx].order = tempOrder;

  sorted.sort((a, b) => a.order - b.order);
  sorted.forEach((item, i) => { item.order = i + 1; });

  const updated: FullSiteConfig = { ...current, sections: sorted };
  saveSiteConfig(updated);
  return updated;
};

export const addCustomSection = (customSection: {
  name: string;
  nameBn: string;
  headingEn: string;
  headingBn: string;
  subheadingEn: string;
  subheadingBn: string;
  bgStyle: 'blue' | 'white' | 'slate' | 'cyan';
  ctaTextEn?: string;
  ctaTextBn?: string;
  ctaLink?: string;
  contentEn?: string;
  contentBn?: string;
  badgeTextEn?: string;
  badgeTextBn?: string;
  imageUrl?: string;
}): SectionConfig => {
  const current = getStoredSiteConfig();
  const id = `custom-sec-${Date.now()}`;
  const maxOrder = Math.max(...current.sections.map(s => s.order), 0);

  const newSection: SectionConfig = {
    id,
    name: customSection.name,
    nameBn: customSection.nameBn,
    enabled: true,
    order: maxOrder + 1,
    isCustom: true,
    customData: {
      headingEn: customSection.headingEn,
      headingBn: customSection.headingBn,
      subheadingEn: customSection.subheadingEn,
      subheadingBn: customSection.subheadingBn,
      bgStyle: customSection.bgStyle,
      ctaTextEn: customSection.ctaTextEn,
      ctaTextBn: customSection.ctaTextBn,
      ctaLink: customSection.ctaLink,
      contentEn: customSection.contentEn,
      contentBn: customSection.contentBn,
      badgeTextEn: customSection.badgeTextEn,
      badgeTextBn: customSection.badgeTextBn,
      imageUrl: customSection.imageUrl
    }
  };

  const updatedSections = [...current.sections, newSection];
  saveSiteConfig({ ...current, sections: updatedSections });
  return newSection;
};

export const deleteCustomSection = (sectionId: string): boolean => {
  const current = getStoredSiteConfig();
  const filtered = current.sections.filter(s => s.id !== sectionId);
  if (filtered.length === current.sections.length) return false;

  filtered.sort((a, b) => a.order - b.order);
  filtered.forEach((s, idx) => { s.order = idx + 1; });

  saveSiteConfig({ ...current, sections: filtered });
  return true;
};

export const updateHeroVideoConfig = (updates: Partial<HeroConfig>): FullSiteConfig => {
  const current = getStoredSiteConfig();
  const updatedHero = { ...current.hero, ...updates };
  const updated = { ...current, hero: updatedHero };
  saveSiteConfig(updated);
  return updated;
};

export const updateSiteImagesConfig = (updates: Partial<NonNullable<FullSiteConfig['images']>>): FullSiteConfig => {
  const current = getStoredSiteConfig();
  const currentImages = current.images || INITIAL_FULL_SITE_CONFIG.images || {};
  const updatedImages = { ...currentImages, ...updates };
  const updated = { ...current, images: updatedImages };
  saveSiteConfig(updated);
  return updated;
};

