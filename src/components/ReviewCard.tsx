import React, { useState } from 'react';
import { Star, CheckCircle2, MapPin, Languages, Calendar, Globe } from 'lucide-react';
import { PublicCustomerReview } from '../types/review';
import { getReviewerInitials } from '../services/reviewService';
import {
  getLocalizedReviewServiceLabel,
  resolveReviewDisplayText
} from '../utils/reviewImportUtils';

interface ReviewCardProps {
  review: PublicCustomerReview;
  lang: 'bn' | 'en';
}

export const ReviewCard: React.FC<ReviewCardProps> = ({ review, lang }) => {
  const [showOriginal, setShowOriginal] = useState(false);

  const display = resolveReviewDisplayText(review, lang, showOriginal);
  const serviceLabel = getLocalizedReviewServiceLabel(review.serviceType, lang);
  const initials = getReviewerInitials(review.customerName);

  const formattedDate = (() => {
    try {
      const d = new Date(review.createdAt);
      if (Number.isNaN(d.getTime())) return review.createdAt;
      return d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch {
      return review.createdAt;
    }
  })();

  const isWebsiteReview = review.source !== 'imported';
  const safeRating = Math.max(1, Math.min(5, Math.round(review.rating)));

  return (
    <article
      className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E2E8F0] shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between gap-4 h-full min-w-0"
      aria-label={`${review.customerName} — ${safeRating}/5`}
    >
      <div className="space-y-3.5 min-w-0">
        {/* Top Row: Text Initials Avatar + Author + Date */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] text-[#0D9488] font-bold flex items-center justify-center shrink-0 text-xs tracking-tight select-none"
              aria-hidden="true"
            >
              {initials}
            </div>

            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#123047] truncate">
                {review.customerName}
              </h3>

              <div className="flex items-center flex-wrap gap-1.5 mt-0.5">
                {isWebsiteReview ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0D9488]">
                    {review.isVerifiedGoogle ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" aria-hidden="true" />
                    ) : (
                      <Globe className="w-3 h-3 text-[#0D9488] shrink-0" aria-hidden="true" />
                    )}
                    <span>{lang === 'bn' ? 'ওয়েবসাইটের রিভিউ' : 'Website Review'}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#475569]">
                    <CheckCircle2 className="w-3 h-3 text-[#0D9488] shrink-0" aria-hidden="true" />
                    <span>
                      {review.externalSourceLabel
                        ? review.externalSourceLabel
                        : lang === 'bn'
                        ? 'গ্রাহক মতামত (সংরক্ষিত)'
                        : 'Customer Feedback Archive'}
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <time
            dateTime={review.createdAt}
            className="inline-flex items-center gap-1 text-[11px] text-[#64748B] shrink-0 whitespace-nowrap"
          >
            <Calendar className="w-3 h-3 text-slate-400" aria-hidden="true" />
            <span>{formattedDate}</span>
          </time>
        </div>

        {/* Rating Stars + Optional Area */}
        <div className="flex items-center justify-between gap-2">
          <div
            className="flex items-center gap-0.5"
            aria-label={lang === 'bn' ? `${safeRating} স্টার (৫-এর মধ্যে)` : `${safeRating} out of 5 stars`}
          >
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className={`w-4 h-4 ${
                  safeRating >= star
                    ? 'fill-[#F59E0B] text-[#F59E0B]'
                    : 'text-slate-200 fill-slate-100'
                }`}
                aria-hidden="true"
              />
            ))}
            <span className="ml-1.5 text-xs font-bold text-[#123047]">
              {safeRating}.0
            </span>
          </div>

          {review.area && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] px-2 py-0.5 rounded-md max-w-[55%] truncate">
              <MapPin className="w-3 h-3 text-[#0D9488] shrink-0" aria-hidden="true" />
              <span className="truncate">{review.area}</span>
            </span>
          )}
        </div>

        {/* Text-Only Review Body (Preserving Original Wording + Optional Translation Toggle) */}
        <div className="space-y-2">
          <p className="text-xs sm:text-sm text-[#334155] leading-relaxed whitespace-pre-line break-words">
            {display.text}
          </p>

          {display.hasTranslationForCurrentLang && (
            <div className="flex items-center flex-wrap gap-2 pt-0.5">
              {display.isShowingTranslation ? (
                <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B] bg-[#F8FAFC] border border-[#E2E8F0] px-2 py-0.5 rounded">
                  <Languages className="w-3 h-3 text-[#0D9488]" aria-hidden="true" />
                  <span>
                    {lang === 'bn'
                      ? 'ইংরেজি থেকে অনূদিত'
                      : 'Translated from Bengali'}
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B] bg-[#F8FAFC] border border-[#E2E8F0] px-2 py-0.5 rounded">
                  <Languages className="w-3 h-3 text-slate-400" aria-hidden="true" />
                  <span>
                    {lang === 'bn' ? 'মূল রিভিউ' : 'Original wording'}
                  </span>
                </span>
              )}

              <button
                type="button"
                onClick={() => setShowOriginal(prev => !prev)}
                className="text-[11px] font-semibold text-[#0D9488] hover:text-[#0f766e] underline underline-offset-2 cursor-pointer"
              >
                {display.isShowingTranslation
                  ? lang === 'bn'
                    ? 'মূল রিভিউ দেখুন'
                    : 'View original'
                  : lang === 'bn'
                  ? 'অনুবাদ দেখুন'
                  : 'View translation'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Footer Row: Service Type */}
      <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-2 text-[11px]">
        <span className="font-semibold text-[#0D9488] truncate">
          {serviceLabel}
        </span>
        {isWebsiteReview && review.isVerifiedGoogle && (
          <span className="text-[#64748B] shrink-0">
            {lang === 'bn' ? 'Google সাইন-ইন' : 'Google Sign-In'}
          </span>
        )}
      </div>
    </article>
  );
};

export default ReviewCard;
