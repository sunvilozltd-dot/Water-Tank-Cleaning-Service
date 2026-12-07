import { getProductionDomain, DEFAULT_GOOGLE_CONFIG } from './siteDomain';

export const PRICE_PLACEHOLDER_TOKEN = '[দাম যোগ করুন]';

export interface OwnerProfileConfig {
  name: string;
  nameBn: string;
  roleEn: string;
  roleBn: string;
  promiseEn: string;
  promiseBn: string;
  photoUrl: string;
}

export interface StartingPricesConfig {
  rooftop: string;
  underground: string;
  pipeline: string;
}

export interface BeforeAfterEntry {
  id: string;
  areaBn: string;
  areaEn: string;
  tankTypeBn: string;
  tankTypeEn: string;
  beforeImageUrl: string;
  afterImageUrl: string;
  beforeAltBn?: string;
  beforeAltEn?: string;
  afterAltBn?: string;
  afterAltEn?: string;
}

export interface AuthoritativeBusinessProfile {
  name: string;
  tagline: string;
  taglineBn: string;
  // Primary public phone & WhatsApp (01609-999612)
  phone: string;
  displayPhone: string;
  callHref: string;
  whatsappNumber: string;
  whatsappUrl: string;
  // Footer-only landline/IP hotline (09649-112288 — strictly rendered only in Footer)
  footerHotline: string;
  footerHotlineDisplay: string;
  footerHotlineHref: string;
  messengerUrl: string;
  email: string;
  // Optional physical office address (hidden on public pages when empty)
  officeAddress: string;
  officeAddressBn: string;
  // Service coverage summary
  address: string;
  serviceCoverageEn: string;
  serviceCoverageBn: string;
  // Operating metadata
  operatingSinceEn: string;
  operatingSinceBn: string;
  operatingHours: string;
  operatingHoursBn: string;
  // Optional business facts (strictly hidden on public pages when empty)
  completedJobsCount: string;
  tradeLicenseNumber: string;
  // Google Maps & GBP URLs
  gbpVerified: boolean;
  googleBusinessProfileUrl: string;
  googleReviewsUrl: string;
  googleWriteReviewUrl: string;
  googleMapsDirectionsUrl: string;
  // Verification & SEO
  googleSiteVerification: string;
  bingSiteVerification: string;
  googleAnalyticsId: string;
  metaPixelId: string;
  canonicalBaseUrl: string;
  // Editable Owner / Team Leader Card
  owner: OwnerProfileConfig;
  // Editable Starting Prices for Pricing Guidance Table
  startingPrices: StartingPricesConfig;
  // Trust badges & legacy pricing structure compatibility
  trustBadges: { en: string; bn: string }[];
  pricing: {
    rooftopStartingPrice: number;
    rooftopPvcStartingPrice: number;
    rooftopRccStartingPrice: number;
    undergroundStartingPrice: number;
    bothStartingPrice: number;
    pipelineStartingPrice: number;
    maintenanceAnnualPrice: number;
    buildingBulkStartingPrice: number;
    disclaimerEn: string;
    disclaimerBn: string;
  };
}

export const SUNVILOZ_BUSINESS_CONFIG: AuthoritativeBusinessProfile = {
  name: 'Sunviloz Clean Care',
  tagline: 'Professional Water Tank & Pipeline Cleaning Service in Dhaka',
  taglineBn: 'ঢাকা ও আশপাশের এলাকায় পেশাদার পানির ট্যাংক ও পাইপলাইন পরিষ্কার সার্ভিস',

  // Primary Public Contact (Call + WhatsApp)
  phone: '+8801609999612',
  displayPhone: '01609-999612',
  callHref: 'tel:+8801609999612',
  whatsappNumber: '8801609999612',
  whatsappUrl: 'https://wa.me/8801609999612',

  // Footer-only Hotline (NEVER display outside visible Footer)
  footerHotline: '+8809649112288',
  footerHotlineDisplay: '09649-112288',
  footerHotlineHref: 'tel:+8809649112288',

  messengerUrl: 'https://m.me/sunvilozcleancare',
  email: 'sunvilozltd@gmail.com',

  // Optional Office Address — fill in real address when ready; hidden while empty
  officeAddress: '',
  officeAddressBn: '',

  // Coverage Summary
  address: 'Dhaka, Gazipur, Savar, Narayanganj',
  serviceCoverageEn: 'Dhaka, Gazipur, Savar, Narayanganj',
  serviceCoverageBn: 'ঢাকা, গাজীপুর, সাভার, নারায়ণগঞ্জ',

  // Service Hours & History
  operatingSinceEn: '2020',
  operatingSinceBn: '২০২০',
  operatingHours: '7 Days a Week, 8 AM – 8 PM',
  operatingHoursBn: 'সপ্তাহে ৭ দিন, সকাল ৮টা–রাত ৮টা',

  // Optional Facts — leave empty until verified; strictly hidden when empty
  completedJobsCount: '',
  tradeLicenseNumber: '',

  // Google Business Profile & Maps
  gbpVerified: false,
  googleBusinessProfileUrl: DEFAULT_GOOGLE_CONFIG.businessProfileUrl,
  googleReviewsUrl: DEFAULT_GOOGLE_CONFIG.reviewsUrl,
  googleWriteReviewUrl: DEFAULT_GOOGLE_CONFIG.writeReviewUrl,
  googleMapsDirectionsUrl: DEFAULT_GOOGLE_CONFIG.directionsUrl,

  // Verification & Analytics
  googleSiteVerification: '',
  bingSiteVerification: '',
  googleAnalyticsId: '',
  metaPixelId: '',
  canonicalBaseUrl: getProductionDomain(),

  // Editable Owner / Team Lead Placeholder (fill in real details in config or Admin)
  owner: {
    name: '',
    nameBn: '',
    roleEn: '',
    roleBn: '',
    promiseEn: '',
    promiseBn: '',
    photoUrl: ''
  },

  startingPrices: {
    rooftop: '',
    underground: '',
    pipeline: ''
  },

  trustBadges: [
    { en: 'Serving Since 2020', bn: '২০২০ থেকে সেবায়' },
    { en: 'Dhaka, Gazipur, Savar, Narayanganj', bn: 'ঢাকা, গাজীপুর, সাভার, নারায়ণগঞ্জ' },
    { en: '7 Days a Week, 8 AM – 8 PM', bn: 'সপ্তাহে ৭ দিন, সকাল ৮টা–রাত ৮টা' },
    { en: 'Written Quote Before Work', bn: 'লিখিত কোটেশন, কাজের আগে' }
  ],

  pricing: {
    rooftopStartingPrice: 0,
    rooftopPvcStartingPrice: 0,
    rooftopRccStartingPrice: 0,
    undergroundStartingPrice: 0,
    bothStartingPrice: 0,
    pipelineStartingPrice: 0,
    maintenanceAnnualPrice: 0,
    buildingBulkStartingPrice: 0,
    disclaimerEn: 'Exact price is confirmed in a written quotation after inspection or reviewing tank photos.',
    disclaimerBn: 'সঠিক দাম পরিদর্শন বা ছবি দেখার পর লিখিত কোটেশনে জানানো হয়।'
  }
};

/**
 * 3 editable Before/After entries with neutral empty image slots until Admin uploads real photos.
 * If set to an empty array [], the Before/After section hides itself completely.
 */
export const DEFAULT_BEFORE_AFTER_ENTRIES: BeforeAfterEntry[] = [
  {
    id: 'ba-case-1',
    areaBn: '',
    areaEn: '',
    tankTypeBn: 'ছাদের ওভারহেড ট্যাংক',
    tankTypeEn: 'Rooftop Overhead Tank',
    beforeImageUrl: '',
    afterImageUrl: '',
    beforeAltBn: 'ছাদের ওভারহেড পানির ট্যাংক পরিষ্কারের আগের অবস্থা',
    beforeAltEn: 'Rooftop overhead water tank before cleaning',
    afterAltBn: 'ছাদের ওভারহেড পানির ট্যাংক পরিষ্কারের পরের অবস্থা',
    afterAltEn: 'Rooftop overhead water tank after cleaning'
  },
  {
    id: 'ba-case-2',
    areaBn: '',
    areaEn: '',
    tankTypeBn: 'আন্ডারগ্রাউন্ড রিজার্ভ ট্যাংক',
    tankTypeEn: 'Underground Reserve Tank',
    beforeImageUrl: '',
    afterImageUrl: '',
    beforeAltBn: 'আন্ডারগ্রাউন্ড রিজার্ভ ট্যাংক পরিষ্কারের আগের অবস্থা',
    beforeAltEn: 'Underground reserve tank before cleaning',
    afterAltBn: 'আন্ডারগ্রাউন্ড রিজার্ভ ট্যাংক পরিষ্কারের পরের অবস্থা',
    afterAltEn: 'Underground reserve tank after cleaning'
  },
  {
    id: 'ba-case-3',
    areaBn: '',
    areaEn: '',
    tankTypeBn: 'পাইপলাইন পরিষ্কারের সময় ও পরে',
    tankTypeEn: 'Pipeline Cleaning: During & After',
    beforeImageUrl: '',
    afterImageUrl: '',
    beforeAltBn: 'পাইপলাইন পরিষ্কারের সময়ের দৃশ্য',
    beforeAltEn: 'Pipeline cleaning in progress',
    afterAltBn: 'পাইপলাইন পরিষ্কারের পরের দৃশ্য',
    afterAltEn: 'Pipeline after cleaning'
  },
  {
    id: 'ba-case-4',
    areaBn: '',
    areaEn: '',
    tankTypeBn: 'প্লাস্টিকের ট্যাংক পরিষ্কারের আগে ও পরে',
    tankTypeEn: 'Plastic Tank Cleaning: Before & After',
    beforeImageUrl: '',
    afterImageUrl: '',
    beforeAltBn: 'প্লাস্টিকের ট্যাংক পরিষ্কারের আগের অবস্থা',
    beforeAltEn: 'Plastic water tank before cleaning',
    afterAltBn: 'প্লাস্টিকের ট্যাংক পরিষ্কারের পরের অবস্থা',
    afterAltEn: 'Plastic water tank after cleaning'
  }
];

export function isPricePlaceholder(val?: string | number | null): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === 'number') return val <= 0 || !Number.isFinite(val);
  const trimmed = String(val).trim();
  if (!trimmed) return true;
  if (trimmed === PRICE_PLACEHOLDER_TOKEN) return true;
  if (trimmed === '0' || trimmed === '৳0') return true;
  return false;
}

export function formatPublicStartingPrice(
  val?: string | number | null,
  lang: 'bn' | 'en' = 'bn'
): string {
  if (isPricePlaceholder(val)) {
    return lang === 'bn' ? 'কোটেশনে জানানো হবে' : 'Provided in Quote';
  }
  if (typeof val === 'number') {
    return lang === 'bn' ? `৳${val.toLocaleString('en-US')} থেকে` : `From ৳${val.toLocaleString('en-US')}`;
  }
  return String(val).trim();
}
