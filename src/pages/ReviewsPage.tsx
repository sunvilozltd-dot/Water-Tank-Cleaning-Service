import React, { useState, useEffect, useMemo } from 'react';
import {
  Star,
  PenSquare,
  ExternalLink,
  Search,
  Filter,
  ArrowUpDown,
  ShieldCheck,
  MessageSquare
} from 'lucide-react';
import {
  AVAILABLE_REVIEW_SERVICE_OPTIONS,
  PublicCustomerReview
} from '../types/review';
import {
  calculateReviewStats,
  getInitialSsrPublicReviews,
  getPublicApprovedReviews,
  REVIEWS_CHANGED_EVENT
} from '../services/reviewService';
import { useLanguage } from '../context/LanguageContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { DEFAULT_GOOGLE_CONFIG } from '../config/siteDomain';
import { SeoHead } from '../components/SeoHead';
import { ReviewCard } from '../components/ReviewCard';
import { ReviewsWhatsAppCta } from '../components/ReviewsWhatsAppCta';
import { trackGoogleMapsClick } from '../utils/tracking';

const CustomerReviewModal = React.lazy(() =>
  import('../components/CustomerReviewModal').then(m => ({ default: m.CustomerReviewModal }))
);

interface ReviewsPageProps {
  onNavigate?: (path: string) => void;
  onOpenQuoteModal?: (serviceName?: string) => void;
}

const PAGE_SIZE = 12;

export const ReviewsPage: React.FC<ReviewsPageProps> = ({ onNavigate }) => {
  const { lang } = useLanguage();
  const { business } = useSiteConfig();

  const initialSsr = getInitialSsrPublicReviews();
  const [reviews, setReviews] = useState<PublicCustomerReview[]>(initialSsr);
  const [loading, setLoading] = useState(initialSsr.length === 0);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);

  // Filters & Pagination
  const [ratingFilter, setRatingFilter] = useState<'all' | number>('all');
  const [serviceFilter, setServiceFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'highest' | 'lowest'>('newest');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const googleMapsListingUrl =
    (business?.googleReviewsUrl || business?.googleBusinessProfileUrl || DEFAULT_GOOGLE_CONFIG.reviewsUrl).trim();

  const fetchReviews = async () => {
    try {
      const data = await getPublicApprovedReviews();
      setReviews(data || []);
    } catch (err) {
      console.warn('ReviewsPage notice:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('writeReview') === '1') {
        setIsReviewModalOpen(true);
        params.delete('writeReview');
        const nextSearch = params.toString();
        const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
      }
    }

    const handleChanged = () => {
      fetchReviews();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener(REVIEWS_CHANGED_EVENT, handleChanged);
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener(REVIEWS_CHANGED_EVENT, handleChanged);
      }
    };
  }, []);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [ratingFilter, serviceFilter, searchQuery, sortBy]);

  const stats = useMemo(() => calculateReviewStats(reviews), [reviews]);

  const availableServiceFilters = useMemo(() => {
    const map = new Map<string, { value: string; labelBn: string; labelEn: string }>();
    for (const opt of AVAILABLE_REVIEW_SERVICE_OPTIONS) {
      map.set(opt.value.toLowerCase(), opt);
    }
    for (const r of reviews) {
      const clean = (r.serviceType || '').trim();
      if (clean && !map.has(clean.toLowerCase())) {
        map.set(clean.toLowerCase(), { value: clean, labelBn: clean, labelEn: clean });
      }
    }
    return Array.from(map.values());
  }, [reviews]);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = reviews.filter((r) => {
      if (ratingFilter !== 'all' && Math.round(r.rating) !== ratingFilter) {
        return false;
      }
      if (serviceFilter !== 'all' && r.serviceType.toLowerCase() !== serviceFilter.toLowerCase()) {
        return false;
      }
      if (q) {
        const hay = [
          r.customerName,
          r.serviceType,
          r.area || '',
          r.description,
          r.translatedTextBn || '',
          r.translatedTextEn || ''
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortBy === 'highest') {
        return b.rating - a.rating || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy === 'lowest') {
        return a.rating - b.rating || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [reviews, ratingFilter, serviceFilter, searchQuery, sortBy]);

  const paginatedReviews = filteredAndSorted.slice(0, visibleCount);
  const hasMore = visibleCount < filteredAndSorted.length;

  return (
    <main className="min-h-screen bg-[#F5FAFC] pt-6 pb-20 sm:pt-10 sm:pb-24 overflow-x-clip">
      <SeoHead
        canonicalPath="/reviews"
        canonicalUrl="https://sunvilozcleancare.com/reviews"
        title={
          lang === 'bn'
            ? 'গ্রাহকদের মতামত ও রেটিং | SUNVILOZ CLEAN CARE'
            : 'Customer Reviews & Ratings | SUNVILOZ CLEAN CARE'
        }
        description={
          lang === 'bn'
            ? 'ঢাকা, গাজীপুর, নারায়ণগঞ্জ ও সাভারে সানভিলোজ ক্লিন কেয়ারের পানির ট্যাংক ও পাইপলাইন পরিষ্কার সার্ভিস সম্পর্কে প্রকৃত গ্রাহকদের রেটিং ও মতামত।'
            : 'Read genuine customer ratings and reviews for SUNVILOZ CLEAN CARE water tank and pipeline cleaning services across Dhaka, Gazipur, Narayanganj, and Savar.'
        }
        breadcrumbs={[
          { name: 'Home', path: '/' },
          { name: 'Customer Reviews', path: '/reviews' }
        ]}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs text-[#64748B] flex items-center gap-2">
          <a
            href="/"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              if (onNavigate) {
                e.preventDefault();
                onNavigate('/');
              }
            }}
            className="hover:text-[#0D9488] font-medium"
          >
            {lang === 'bn' ? 'হোম' : 'Home'}
          </a>
          <span aria-hidden="true">/</span>
          <span className="text-[#123047] font-semibold">
            {lang === 'bn' ? 'গ্রাহকদের মতামত' : 'Customer Reviews'}
          </span>
        </nav>

        {/* Page Hero & Live Rating Breakdown */}
        <section className="bg-white rounded-3xl p-5 sm:p-8 lg:p-10 border border-[#E2E8F0] shadow-xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Heading + CTAs */}
            <div className="lg:col-span-7 space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#0D9488]">
                {lang === 'bn' ? 'সানভিলোজ ক্লিন কেয়ার — গ্রাহক অভিজ্ঞতা' : 'SUNVILOZ CLEAN CARE — VERIFIED FEEDBACK'}
              </div>

              <h1 className="text-2xl sm:text-4xl font-black text-[#123047] tracking-tight">
                {lang === 'bn' ? 'গ্রাহকদের মতামত' : 'Customer Reviews'}
              </h1>

              <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
                {lang === 'bn'
                  ? 'আমাদের ওয়েবসাইটে জমা দেওয়া এবং গ্রাহকদের অনুমতিসহ সংরক্ষিত সকল প্রকৃত রিভিউ এখানে প্রকাশিত হয়। প্রতিটি বৈধ রিভিউ (১ থেকে ৫ স্টার) একই নিয়মে সাথে সাথে প্রকাশিত হয় এবং প্রতিটি রিভিউ একবারই গণনা করা হয়।'
                  : 'Browse every published customer review from SUNVILOZ CLEAN CARE. Valid website submissions across all 1–5 star ratings publish immediately under the same moderation rules, and each review is counted once.'}
              </p>

              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setIsReviewModalOpen(true)}
                  className="min-h-[46px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#0D9488] hover:bg-[#0f766e] text-white text-sm font-bold shadow-xs transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0D9488]"
                >
                  <PenSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'রিভিউ লিখুন' : 'Write a Review'}</span>
                </button>

                <a
                  href={googleMapsListingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackGoogleMapsClick({ source: 'reviews_page_google_maps' })}
                  className="min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 text-[#123047] border border-[#CBD5E1] text-sm font-bold transition-colors text-center focus-visible:outline-2 focus-visible:outline-[#0D9488]"
                >
                  <span>
                    {lang === 'bn'
                      ? 'Google Maps-এ রিভিউ দেখুন'
                      : 'See Reviews on Google Maps'}
                  </span>
                  <ExternalLink className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
                </a>
              </div>

              <div className="flex items-start gap-2 text-xs text-[#64748B] pt-1">
                <ShieldCheck className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {lang === 'bn'
                    ? 'ওয়েবসাইটের মাধ্যমে জমা দেওয়া প্রতিটি রিভিউ "ওয়েবসাইটের রিভিউ" হিসেবে চিহ্নিত থাকে। স্প্যাম বা অশালীন কনটেন্ট কেবল অ্যাডমিন লুকিয়ে রাখতে পারেন।'
                    : 'Reviews submitted on this site are clearly labeled as Website Reviews. Admins may hide spam or inappropriate content under the same policy for all ratings.'}
                </span>
              </div>
            </div>

            {/* Right: Rating Summary & Star Distribution */}
            <div className="lg:col-span-5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 space-y-4">
              {stats.totalApproved > 0 ? (
                <>
                  <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
                    <div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-4xl font-black text-[#123047] tabular-nums">
                          {stats.averageRating.toFixed(1)}
                        </span>
                        <span className="text-sm font-semibold text-[#64748B]">/ 5.0</span>
                      </div>
                      <p className="text-xs font-semibold text-[#475569] mt-1">
                        {lang === 'bn'
                          ? `মোট ${stats.totalApproved}টি প্রকাশিত রিভিউ`
                          : `${stats.totalApproved} published ${stats.totalApproved === 1 ? 'review' : 'reviews'}`}
                      </p>
                    </div>

                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-5 h-5 ${
                            Math.round(stats.averageRating) >= s
                              ? 'fill-[#F59E0B] text-[#F59E0B]'
                              : 'text-slate-300'
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                  </div>

                  {/* 5★ to 1★ Breakdown */}
                  <div className="space-y-2">
                    {([5, 4, 3, 2, 1] as const).map((star) => {
                      const count = stats.countsByRating[star];
                      const pct = stats.percentagesByRating[star];
                      const isActive = ratingFilter === star;

                      return (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRatingFilter(prev => (prev === star ? 'all' : star))}
                          className={`w-full flex items-center gap-2.5 text-xs rounded-lg px-2 py-1 transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-[#0D9488]/10 text-[#123047] font-bold'
                              : 'hover:bg-slate-100 text-[#475569]'
                          }`}
                        >
                          <span className="w-10 text-left font-semibold shrink-0">
                            {star} ★
                          </span>
                          <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#F59E0B] rounded-full transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="w-10 text-right tabular-nums text-[#64748B] shrink-0">
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="py-4 text-center space-y-2">
                  <Star className="w-8 h-8 text-[#F59E0B] mx-auto" aria-hidden="true" />
                  <div className="text-sm font-bold text-[#123047]">
                    {lang === 'bn' ? 'এখনো কোনো রিভিউ প্রকাশিত হয়নি' : 'No Published Reviews Yet'}
                  </div>
                  <p className="text-xs text-[#64748B]">
                    {lang === 'bn'
                      ? 'প্রকৃত গ্রাহকদের রিভিউ জমা হলে এখানে গড় রেটিং ও মোট সংখ্যা স্বয়ংক্রিয়ভাবে প্রদর্শিত হবে।'
                      : 'Average rating and star distribution will appear here automatically once genuine reviews are published.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Filter & Search Bar */}
        {reviews.length > 0 && (
          <section
            aria-label={lang === 'bn' ? 'রিভিউ ফিল্টার' : 'Filter reviews'}
            className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] shadow-xs space-y-4"
          >
            {/* Star Quick Filters */}
            <div className="flex items-center flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setRatingFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                  ratingFilter === 'all'
                    ? 'bg-[#123047] text-white border-[#123047]'
                    : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:border-[#94A3B8]'
                }`}
              >
                {lang === 'bn' ? `সব (${stats.totalApproved})` : `All (${stats.totalApproved})`}
              </button>

              {([5, 4, 3, 2, 1] as const).map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRatingFilter(star)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer inline-flex items-center gap-1 ${
                    ratingFilter === star
                      ? 'bg-[#0D9488] text-white border-[#0D9488]'
                      : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:border-[#94A3B8]'
                  }`}
                >
                  <span>{star} ★</span>
                  <span className="opacity-80">({stats.countsByRating[star]})</span>
                </button>
              ))}
            </div>

            {/* Search + Service + Sort */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-5 flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] focus-within:border-[#0D9488]">
                <Search className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'নাম, এলাকা বা রিভিউ খুঁজুন...'
                      : 'Search by name, area, or feedback...'
                  }
                  className="w-full bg-transparent text-xs sm:text-sm text-[#123047] placeholder-[#64748B] focus:outline-none"
                />
              </div>

              <div className="md:col-span-4 flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1]">
                <Filter className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
                <select
                  aria-label={lang === 'bn' ? 'সার্ভিস অনুযায়ী ফিল্টার' : 'Filter by service'}
                  value={serviceFilter}
                  onChange={(e) => setServiceFilter(e.target.value)}
                  className="w-full bg-transparent text-xs sm:text-sm text-[#123047] focus:outline-none"
                >
                  <option value="all">
                    {lang === 'bn' ? 'সকল সার্ভিস' : 'All Services'}
                  </option>
                  {availableServiceFilters.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {lang === 'bn' ? opt.labelBn : opt.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3 flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1]">
                <ArrowUpDown className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
                <select
                  aria-label={lang === 'bn' ? 'সর্টিং' : 'Sort reviews'}
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="w-full bg-transparent text-xs sm:text-sm text-[#123047] focus:outline-none"
                >
                  <option value="newest">
                    {lang === 'bn' ? 'সর্বশেষ আগে' : 'Newest First'}
                  </option>
                  <option value="oldest">
                    {lang === 'bn' ? 'পুরোনো আগে' : 'Oldest First'}
                  </option>
                  <option value="highest">
                    {lang === 'bn' ? 'সর্বোচ্চ রেটিং' : 'Highest Rating'}
                  </option>
                  <option value="lowest">
                    {lang === 'bn' ? 'সর্বনিম্ন রেটিং' : 'Lowest Rating'}
                  </option>
                </select>
              </div>
            </div>
          </section>
        )}

        {/* Reviews Collection Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" aria-busy="true">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="bg-white rounded-2xl p-6 border border-[#E2E8F0] h-48 animate-pulse space-y-3"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-slate-200" />
                  <div className="space-y-1.5 flex-1">
                    <div className="h-3.5 bg-slate-200 rounded w-1/2" />
                    <div className="h-3 bg-slate-100 rounded w-1/3" />
                  </div>
                </div>
                <div className="h-3 bg-slate-200 rounded w-24" />
                <div className="h-3 bg-slate-100 rounded w-full" />
                <div className="h-3 bg-slate-100 rounded w-3/4" />
              </div>
            ))}
          </div>
        ) : filteredAndSorted.length === 0 ? (
          <div className="bg-white rounded-3xl p-8 sm:p-12 border border-[#E2E8F0] text-center space-y-4 max-w-xl mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-[#F0FDFA] text-[#0D9488] border border-[#0D9488]/20 flex items-center justify-center mx-auto">
              <MessageSquare className="w-6 h-6" aria-hidden="true" />
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[#123047]">
              {reviews.length === 0
                ? lang === 'bn'
                  ? 'এখনো কোনো রিভিউ প্রকাশিত হয়নি'
                  : 'No Customer Reviews Yet'
                : lang === 'bn'
                ? 'এই ফিল্টারে কোনো রিভিউ পাওয়া যায়নি'
                : 'No Reviews Match Your Filter'}
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
              {reviews.length === 0
                ? lang === 'bn'
                  ? 'আমাদের সার্ভিস গ্রহণ করে থাকলে কোনো অ্যাকাউন্ট ছাড়াই সরাসরি আপনার অভিজ্ঞতা শেয়ার করুন।'
                  : 'If you have used SUNVILOZ CLEAN CARE, share your experience directly — no account required.'
                : lang === 'bn'
                ? 'সব রিভিউ দেখতে ফিল্টার বা সার্চ পরিষ্কার করুন।'
                : 'Clear your filters or search term to view all published customer reviews.'}
            </p>
            <div className="pt-1 flex items-center justify-center gap-3 flex-wrap">
              {reviews.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setRatingFilter('all');
                    setServiceFilter('all');
                    setSearchQuery('');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#123047] hover:bg-[#0e273a] text-white text-xs sm:text-sm font-bold cursor-pointer"
                >
                  {lang === 'bn' ? 'ফিল্টার রিসেট করুন' : 'Reset Filters'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsReviewModalOpen(true)}
                  className="px-6 py-3 rounded-xl bg-[#0D9488] hover:bg-[#0f766e] text-white text-sm font-bold cursor-pointer inline-flex items-center gap-2"
                >
                  <PenSquare className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'রিভিউ লিখুন' : 'Write a Review'}</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between text-xs text-[#64748B]">
              <span>
                {lang === 'bn'
                  ? `মোট ${filteredAndSorted.length}টি রিভিউর মধ্যে ${paginatedReviews.length}টি প্রদর্শিত হচ্ছে`
                  : `Showing ${paginatedReviews.length} of ${filteredAndSorted.length} ${filteredAndSorted.length === 1 ? 'review' : 'reviews'}`}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {paginatedReviews.map((review) => (
                <ReviewCard key={review.id} review={review} lang={lang} />
              ))}
            </div>

            {hasMore && (
              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleCount(prev => prev + PAGE_SIZE)}
                  className="px-6 py-3 rounded-xl bg-white hover:bg-[#F8FAFC] text-[#123047] border border-[#CBD5E1] text-sm font-bold shadow-xs transition-colors cursor-pointer"
                >
                  {lang === 'bn'
                    ? `আরও রিভিউ লোড করুন (${filteredAndSorted.length - paginatedReviews.length}টি বাকি)`
                    : `Load More Reviews (${filteredAndSorted.length - paginatedReviews.length} remaining)`}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Business WhatsApp Contact Link below review list (outside individual review cards) */}
        <ReviewsWhatsAppCta trackingSource="reviews_page_whatsapp" />
      </div>

      {/* Review Submission Modal */}
      {isReviewModalOpen && (
        <React.Suspense fallback={null}>
          <CustomerReviewModal
            isOpen={isReviewModalOpen}
            onClose={() => setIsReviewModalOpen(false)}
            onReviewSubmitted={fetchReviews}
          />
        </React.Suspense>
      )}
    </main>
  );
};

export default ReviewsPage;
