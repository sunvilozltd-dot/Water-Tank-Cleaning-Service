export type ReviewStatus = 'published' | 'approved' | 'pending' | 'hidden' | 'rejected';

export type ReviewSource = 'website' | 'imported';

export type ReviewLanguage = 'bn' | 'en';

export interface CustomerReview {
  id: string;
  customerName: string;
  customerEmail?: string; // Optional & strictly private (legacy Google reviews only; omitted for guest reviews)
  googleUserId?: string;
  serviceType: string;
  area?: string; // Optional customer area / neighborhood
  rating: number; // 1 to 5
  description: string; // Original customer wording (always preserved verbatim)
  originalLanguage?: ReviewLanguage;
  translatedTextBn?: string; // Optional accurate Bengali translation (when original is English)
  translatedTextEn?: string; // Optional accurate English translation (when original is Bengali)
  source: ReviewSource; // 'website' for submissions on this site, 'imported' for owner-supplied genuine reviews
  externalSourceLabel?: string; // Optional label for imported reviews
  importFingerprint?: string; // Deterministic normalized hash for duplicate detection
  ownerPermissionConfirmed?: boolean;
  status: ReviewStatus;
  rejectionReason?: string;
  hiddenReason?: string;
  isVerifiedGoogle: boolean;
  isSpam?: boolean;
  createdAt: string;
  updatedAt?: string;
  approvedAt?: string;
}

export interface PublicCustomerReview {
  id: string;
  customerName: string;
  serviceType: string;
  area?: string;
  rating: number;
  description: string;
  originalLanguage?: ReviewLanguage;
  translatedTextBn?: string;
  translatedTextEn?: string;
  source: ReviewSource;
  externalSourceLabel?: string;
  isVerifiedGoogle: boolean;
  createdAt: string;
  approvedAt?: string;
}

export interface ReviewSubmissionPayload {
  customerName: string;
  serviceType: string;
  area?: string;
  rating: number;
  description: string;
  originalLanguage?: ReviewLanguage;
  clientRequestId?: string;
  honeypot?: string;
}

export interface ReviewImportInputRow {
  customerName: string;
  rating: number;
  date: string;
  serviceType: string;
  area?: string;
  description: string;
  originalLanguage?: ReviewLanguage;
  translatedTextBn?: string;
  translatedTextEn?: string;
  externalSourceLabel?: string;
}

export interface ReviewImportPreviewItem {
  rowIndex: number; // 1-based row number
  raw: Partial<ReviewImportInputRow>;
  normalized?: ReviewImportInputRow & {
    createdAtIso: string;
    originalLanguage: ReviewLanguage;
    fingerprint: string;
  };
  status: 'valid' | 'duplicate_in_db' | 'duplicate_in_file' | 'invalid';
  reason?: string;
}

export interface ReviewImportSummary {
  totalParsed: number;
  validCount: number;
  duplicateInDbCount: number;
  duplicateInFileCount: number;
  invalidCount: number;
  exceededMaxLimit: boolean;
  maxAllowed: number;
  items: ReviewImportPreviewItem[];
}

export interface ReviewImportCommitResult {
  success: boolean;
  importedCount: number;
  skippedDuplicateCount: number;
  skippedInvalidCount: number;
  message: string;
  importedIds: string[];
}

export interface GoogleReviewUser {
  email: string;
  name: string;
  googleId: string;
}

export interface ReviewStats {
  totalApproved: number;
  averageRating: number;
  countsByRating: {
    5: number;
    4: number;
    3: number;
    2: number;
    1: number;
  };
  percentagesByRating: {
    5: number;
    4: number;
    3: number;
    2: number;
    1: number;
  };
}

export interface ReviewServiceOption {
  value: string;
  labelBn: string;
  labelEn: string;
}

export const AVAILABLE_REVIEW_SERVICE_OPTIONS: ReviewServiceOption[] = [
  {
    value: 'Rooftop Water Tank Cleaning (ছাদের ট্যাংক ক্লিনিং)',
    labelBn: 'ছাদের / ওভারহেড পানির ট্যাংক পরিষ্কার',
    labelEn: 'Overhead / Rooftop Water Tank Cleaning'
  },
  {
    value: 'Underground Reserve Tank Cleaning (ভূগর্ভস্থ রিজার্ভার ক্লিনিং)',
    labelBn: 'আন্ডারগ্রাউন্ড / রিজার্ভ পানির ট্যাংক পরিষ্কার',
    labelEn: 'Underground / Reserve Water Tank Cleaning'
  },
  {
    value: 'Water Pipeline Descaling (পানির পাইপলাইন ফ্লাশিং)',
    labelBn: 'পানির পাইপলাইন পরিষ্কার ও ফ্লাশিং',
    labelEn: 'Water Pipeline Cleaning & Flushing'
  },
  {
    value: 'Both Tanks Deep Wash (উভয় ট্যাংক কম্বো সার্ভিস)',
    labelBn: 'ওভারহেড ও রিজার্ভ উভয় ট্যাংক পরিষ্কার',
    labelEn: 'Both Overhead & Reserve Tank Cleaning'
  },
  {
    value: 'Whole House / Apartment Water Sanitization (সম্পূর্ণ ভবনের পানি সুরক্ষা)',
    labelBn: 'সম্পূর্ণ বাড়ি / অ্যাপার্টমেন্ট ট্যাংক ও লাইন পরিষ্কার',
    labelEn: 'Whole House / Apartment Water System Cleaning'
  },
  {
    value: 'Commercial / Factory Tank Cleaning (বাণিজ্যিক ও কারখানা ট্যাংক)',
    labelBn: 'বাণিজ্যিক ভবন / অফিস / কারখানার ট্যাংক পরিষ্কার',
    labelEn: 'Commercial / Building Tank Cleaning'
  }
];

export const AVAILABLE_REVIEW_SERVICES = AVAILABLE_REVIEW_SERVICE_OPTIONS.map(o => o.value);
