import React from 'react';
import { ExternalLink } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { DEFAULT_GOOGLE_CONFIG } from '../config/siteDomain';
import { trackGoogleMapsClick } from '../utils/tracking';
import type { BusinessConfig } from '../types/siteConfig';

interface ReviewsSectionProps {
  onNavigate?: (path: string) => void;
}

function sanitizeHttpUrl(raw?: string | null): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return '';
}

export function isDirectWriteReviewUrl(url?: string): boolean {
  if (!url) return false;
  const clean = url.trim().toLowerCase();
  return (
    clean.includes('g.page/r/') ||
    clean.includes('/writereview') ||
    /\/review(?:[/?#]|$)/.test(clean)
  );
}

export interface ResolvedGoogleReviewLinks {
  readGoogleReviewsUrl: string;
  writeGoogleReviewUrl: string;
  hasDirectWriteLink: boolean;
  writeButtonLabelBn: string;
  writeButtonLabelEn: string;
}

export function resolveGoogleReviewLinks(
  business?: Partial<BusinessConfig> | null
): ResolvedGoogleReviewLinks {
  const configuredReviewsUrl = sanitizeHttpUrl(business?.googleReviewsUrl);
  const configuredProfileUrl = sanitizeHttpUrl(business?.googleBusinessProfileUrl);
  const configuredWriteReviewUrl = sanitizeHttpUrl(
    business?.googleWriteReviewUrl || DEFAULT_GOOGLE_CONFIG.writeReviewUrl
  );

  // Official Sunviloz Clean Care Google Maps listing (Reviews tab)
  const readGoogleReviewsUrl =
    (configuredReviewsUrl && !isDirectWriteReviewUrl(configuredReviewsUrl)
      ? configuredReviewsUrl
      : '') ||
    configuredProfileUrl ||
    DEFAULT_GOOGLE_CONFIG.reviewsUrl;

  const directWriteUrl =
    configuredWriteReviewUrl ||
    (isDirectWriteReviewUrl(configuredReviewsUrl) ? configuredReviewsUrl : '');

  const hasDirectWriteLink = Boolean(directWriteUrl);
  const writeGoogleReviewUrl =
    directWriteUrl || configuredProfileUrl || readGoogleReviewsUrl;

  return {
    readGoogleReviewsUrl,
    writeGoogleReviewUrl,
    hasDirectWriteLink,
    writeButtonLabelBn: hasDirectWriteLink
      ? 'আপনার মতামত দিন'
      : 'Google প্রোফাইলে মতামত দিন',
    writeButtonLabelEn: hasDirectWriteLink
      ? 'Write a Google Review'
      : 'Review on Google Profile'
  };
}

export const ReviewsSection: React.FC<ReviewsSectionProps> = () => {
  const { lang } = useLanguage();
  const { business } = useSiteConfig();

  const {
    readGoogleReviewsUrl,
    writeGoogleReviewUrl,
    writeButtonLabelBn,
    writeButtonLabelEn
  } = resolveGoogleReviewLinks(business);

  return (
    <section
      className="py-12 sm:py-16 bg-[#F5FAFC] border-b border-[#E2E8F0] overflow-x-clip"
      id="reviews-section"
      aria-labelledby="reviews-heading"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-3xl p-6 sm:p-8 lg:p-10 border border-[#E2E8F0] shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 lg:gap-8">
            {/* Heading & Description */}
            <div className="min-w-0 max-w-2xl space-y-2.5">
              <h2
                id="reviews-heading"
                className="text-2xl sm:text-3xl font-black text-[#123047] tracking-tight leading-snug"
              >
                {lang === 'bn'
                  ? 'আমাদের সেবা সম্পর্কে গ্রাহকদের মতামত'
                  : 'What Our Customers Say'}
              </h2>

              {lang === 'bn' ? (
                <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
                  সানভিলোজ ক্লিন কেয়ারের সেবা নিয়ে গ্রাহকদের অভিজ্ঞতা পড়ুন।
                  <br className="hidden sm:inline" />{' '}
                  আমাদের সেবা নিয়ে থাকলে Google-এ আপনার মতামত জানান।
                </p>
              ) : (
                <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
                  Read what customers say about Sunviloz Clean Care. If you’ve used our service,
                  share your experience on Google.
                </p>
              )}
            </div>

            {/* Action Buttons (Side-by-side on desktop, stacked full-width on mobile) */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <a
                href={readGoogleReviewsUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackGoogleMapsClick({ source: 'homepage_google_reviews_read' })}
                className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0D9488] hover:bg-[#0f766e] text-white text-sm font-bold shadow-xs transition-colors text-center leading-snug whitespace-normal sm:whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#0D9488]"
              >
                <span>
                  {lang === 'bn' ? 'Google-এ রিভিউ দেখুন' : 'Read Google Reviews'}
                </span>
                <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>

              <a
                href={writeGoogleReviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackGoogleMapsClick({ source: 'homepage_google_reviews_write' })}
                className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-[#F0FDFA] text-[#0D9488] border-2 border-[#0D9488] text-sm font-bold transition-colors text-center leading-snug whitespace-normal sm:whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#0D9488]"
              >
                <span>
                  {lang === 'bn' ? writeButtonLabelBn : writeButtonLabelEn}
                </span>
                <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ReviewsSection;
