import { AreaInfo, FaqItem, ProcessStep, ReviewItem } from './index';

export interface SectionConfig {
  id: string;
  name: string;
  nameBn: string;
  enabled: boolean;
  order: number;
  isCustom?: boolean;
  customData?: {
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
  };
}

export type HeroSlideObjectPosition =
  | 'center'
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right';

export interface HeroSlideItem {
  id: string;
  url: string;
  mobileUrl?: string;
  altBn: string;
  altEn: string;
  objectPosition?: HeroSlideObjectPosition;
  published: boolean;
  order: number;
}

export interface HeroConfig {
  headingEn: string;
  headingBn: string;
  subheadingEn?: string;
  subheadingBn?: string;
  subheadlineEn?: string;
  subheadlineBn?: string;
  servingAreaBadgeEn: string;
  servingAreaBadgeBn: string;
  ctaQuoteTextEn: string;
  ctaQuoteTextBn: string;
  ctaCallTextEn: string;
  ctaCallTextBn: string;
  bgImageUrl?: string;
  bgVideoUrl?: string;
  slides?: HeroSlideItem[];
  slidesManaged?: boolean;
  // Hero Dual-Video Customization
  videoEnabled?: boolean;
  videoUrl?: string; // Video 1: Desktop video URL or local path
  video2Url?: string; // Video 2: Secondary video URL or local path
  video3Url?: string; // Video 3: Third video URL or local path
  video1TitleEn?: string;
  video1TitleBn?: string;
  video2TitleEn?: string;
  video2TitleBn?: string;
  video3TitleEn?: string;
  video3TitleBn?: string;
  video1SubtitleEn?: string;
  video1SubtitleBn?: string;
  video2SubtitleEn?: string;
  video2SubtitleBn?: string;
  video3SubtitleEn?: string;
  video3SubtitleBn?: string;
  mobileVideoUrl?: string; // Video 1 mobile-friendly source
  mobileVideo2Url?: string; // Video 2 mobile-friendly source
  mobileVideo3Url?: string; // Video 3 mobile-friendly source
  posterImageUrl?: string; // Video 1 fallback poster
  posterImage2Url?: string; // Video 2 fallback poster
  posterImage3Url?: string; // Video 3 fallback poster
  overlayOpacity?: number; // Subtle dark overlay opacity e.g. 0.70 (70%)
  overlayColor?: 'navy' | 'black' | 'darkBlue';
  visualHeadingEn?: string;
  visualHeadingBn?: string;
  visualSubtitleEn?: string;
  visualSubtitleBn?: string;
}

export interface AnnouncementConfig {
  enabled: boolean;
  badgeEn: string;
  badgeBn: string;
  textEn: string;
  textBn: string;
}

export interface BusinessConfig {
  name: string;
  tagline: string;
  taglineBn: string;
  phone: string;
  displayPhone: string;
  callHref?: string;
  whatsappNumber: string;
  whatsappUrl: string;
  footerHotline?: string;
  footerHotlineDisplay?: string;
  footerHotlineHref?: string;
  messengerUrl: string;
  email: string;
  officeAddress?: string;
  officeAddressBn?: string;
  address: string;
  serviceCoverageEn?: string;
  serviceCoverageBn?: string;
  operatingSinceEn?: string;
  operatingSinceBn?: string;
  operatingHours: string;
  operatingHoursBn: string;
  completedJobsCount?: string;
  tradeLicenseNumber?: string;
  googleSiteVerification?: string;
  bingSiteVerification?: string;
  googleAnalyticsId?: string;
  metaPixelId?: string;
  gbpVerified?: boolean;
  googleBusinessProfileUrl?: string;
  googleReviewsUrl?: string;
  googleWriteReviewUrl?: string;
  googleMapsDirectionsUrl?: string;
  canonicalBaseUrl: string;
  owner?: {
    name?: string;
    nameBn?: string;
    roleEn?: string;
    roleBn?: string;
    promiseEn?: string;
    promiseBn?: string;
    photoUrl?: string;
  };
  startingPrices?: {
    rooftop?: string;
    underground?: string;
    pipeline?: string;
  };
  trustBadges: { en: string; bn: string }[];
  pricing: {
    rooftopStartingPrice: number;
    rooftopPvcStartingPrice?: number;
    rooftopRccStartingPrice?: number;
    undergroundStartingPrice: number;
    bothStartingPrice?: number;
    pipelineStartingPrice: number;
    maintenanceAnnualPrice: number;
    buildingBulkStartingPrice?: number;
    disclaimerEn: string;
    disclaimerBn: string;
  };
}

export interface WhyChooseUsItem {
  id: number;
  title: string;
  titleBn: string;
  desc: string;
  descBn: string;
  icon: string;
}

export interface PageSeoOverride {
  title?: string;
  description?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  ogImageAlt?: string;
  noIndex?: boolean;
}

export interface SeoConfig {
  defaultMetaTitle?: string;
  defaultMetaDescription?: string;
  canonicalBaseUrl?: string;
  indexingAllowed?: boolean;
  socialOgImage?: string;
  ogImageAlt?: string;
  indexNowEnabled?: boolean;
  indexNowKey?: string;
  llmsSummary?: string;
  pageSeoOverrides?: Record<string, PageSeoOverride>;
}

export interface SiteImagesConfig {
  logo?: string;
  heroPoster?: string;
  heroBg?: string;
  heroTeamPhoto?: string;
  heroSlide1?: string;
  heroSlide2?: string;
  heroSlide3?: string;
  heroSlide4?: string;
  heroSlide5?: string;
  heroSlide6?: string;
  aboutStoryImage?: string;
  ownerPhoto?: string;
  teamUniformPhoto?: string;
  teamIdCardPhoto?: string;
  teamSafetyGearPhoto?: string;
  sampleCertificateImage?: string;
  popularTankImage?: string;
  popularUndergroundImage?: string;
  popularPipelineImage?: string;
  beforeAfterCase1Before?: string;
  beforeAfterCase1After?: string;
  beforeAfterCase2Before?: string;
  beforeAfterCase2After?: string;
  beforeAfterCase3Before?: string;
  beforeAfterCase3After?: string;
  beforeAfterCase4Before?: string;
  beforeAfterCase4After?: string;
  cleaningStep1Image?: string;
  cleaningStep2Image?: string;
  cleaningStep3Image?: string;
  cleaningStep4Image?: string;
  cleaningStep5Image?: string;
  cleaningStep6Image?: string;
  cleaningStep7Image?: string;
  cleaningStep8Image?: string;
}

export interface FullSiteConfig {
  business: BusinessConfig;
  announcement: AnnouncementConfig;
  hero: HeroConfig;
  sections: SectionConfig[];
  whyChooseUs: WhyChooseUsItem[];
  cleaningSteps: ProcessStep[];
  faqs: FaqItem[];
  reviews: ReviewItem[];
  areas: AreaInfo[];
  seo?: SeoConfig;
  images?: SiteImagesConfig;
}
