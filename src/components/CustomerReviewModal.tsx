import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Star,
  CheckCircle2,
  AlertCircle,
  Loader2,
  MapPin,
  Globe,
  RotateCcw
} from 'lucide-react';
import {
  AVAILABLE_REVIEW_SERVICE_OPTIONS,
  PublicCustomerReview
} from '../types/review';
import {
  generateUUID,
  submitCustomerReview
} from '../services/reviewService';
import { useLanguage } from '../context/LanguageContext';

interface CustomerReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onReviewSubmitted?: (review?: PublicCustomerReview) => void;
  preselectedService?: string;
}

export const CustomerReviewModal: React.FC<CustomerReviewModalProps> = ({
  isOpen,
  onClose,
  onReviewSubmitted,
  preselectedService
}) => {
  const { lang } = useLanguage();

  // Guest review form state (text-only: no account, email, phone, photo, or attachment)
  const [customerName, setCustomerName] = useState('');
  const [serviceType, setServiceType] = useState(
    preselectedService || AVAILABLE_REVIEW_SERVICE_OPTIONS[0].value
  );
  const [area, setArea] = useState('');
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [description, setDescription] = useState('');
  const [honeypot, setHoneypot] = useState('');

  // Stable idempotency key per draft so retrying after transient failure never duplicates
  const clientRequestIdRef = useRef<string>(generateUUID());

  // Submission status
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [canRetry, setCanRetry] = useState(false);
  const [submittedReview, setSubmittedReview] = useState<PublicCustomerReview | null>(null);

  useEffect(() => {
    if (isOpen && preselectedService) {
      setServiceType(preselectedService);
    }
  }, [isOpen, preselectedService]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting]);

  if (!isOpen) return null;

  const resetDraft = () => {
    setCustomerName('');
    setServiceType(preselectedService || AVAILABLE_REVIEW_SERVICE_OPTIONS[0].value);
    setArea('');
    setRating(5);
    setHoverRating(0);
    setDescription('');
    setHoneypot('');
    setErrorMsg('');
    setCanRetry(false);
    setSubmittedReview(null);
    clientRequestIdRef.current = generateUUID();
  };

  const handleClose = () => {
    if (isSubmitting) return;
    if (submittedReview) {
      resetDraft();
    } else {
      setErrorMsg('');
      setCanRetry(false);
    }
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg('');
    setCanRetry(false);

    const trimmedName = customerName.trim();
    const trimmedDesc = description.trim();
    const trimmedArea = area.trim();

    if (trimmedName.length < 2 || trimmedName.length > 120) {
      setErrorMsg(
        lang === 'bn'
          ? 'অনুগ্রহ করে ২ থেকে ১২০ অক্ষরের মধ্যে আপনার নাম লিখুন।'
          : 'Please enter a display name between 2 and 120 characters.'
      );
      return;
    }

    if (!serviceType) {
      setErrorMsg(
        lang === 'bn'
          ? 'অনুগ্রহ করে সার্ভিসের ধরন নির্বাচন করুন।'
          : 'Please select a service type.'
      );
      return;
    }

    if (trimmedArea.length > 80) {
      setErrorMsg(
        lang === 'bn'
          ? 'এলাকার নাম সর্বোচ্চ ৮০ অক্ষরের মধ্যে হতে হবে।'
          : 'Area must be 80 characters or fewer.'
      );
      return;
    }

    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      setErrorMsg(
        lang === 'bn'
          ? 'অনুগ্রহ করে ১ থেকে ৫ স্টারের মধ্যে রেটিং নির্বাচন করুন।'
          : 'Please select a rating between 1 and 5 stars.'
      );
      return;
    }

    if (trimmedDesc.length < 10) {
      setErrorMsg(
        lang === 'bn'
          ? 'অনুগ্রহ করে কমপক্ষে ১০ অক্ষরের মধ্যে আপনার অভিজ্ঞতা লিখুন।'
          : 'Please write at least 10 characters about your service experience.'
      );
      return;
    }

    if (trimmedDesc.length > 1000) {
      setErrorMsg(
        lang === 'bn'
          ? 'রিভিউ সর্বোচ্চ ১০০০ অক্ষরের মধ্যে হতে হবে।'
          : 'Review text must be 1000 characters or fewer.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await submitCustomerReview({
        customerName: trimmedName,
        serviceType,
        area: trimmedArea || undefined,
        rating,
        description: trimmedDesc,
        clientRequestId: clientRequestIdRef.current,
        honeypot
      });

      if (res.success && res.review) {
        setSubmittedReview(res.review);
        clientRequestIdRef.current = generateUUID();
        onReviewSubmitted?.(res.review);
      } else {
        setErrorMsg(
          res.message ||
            (lang === 'bn'
              ? 'রিভিউ সংরক্ষণ করা যায়নি। আপনার লেখাটি অক্ষত আছে — অনুগ্রহ করে আবার চেষ্টা করুন।'
              : 'Could not save your review. Your draft is preserved — please retry.')
        );
        setCanRetry(true);
      }
    } catch {
      setErrorMsg(
        lang === 'bn'
          ? 'সংযোগ ত্রুটির কারণে রিভিউ সংরক্ষণ করা যায়নি। আপনার লেখাটি অক্ষত আছে — অনুগ্রহ করে আবার চেষ্টা করুন।'
          : 'A connection error prevented saving your review. Your draft is preserved — please retry.'
      );
      setCanRetry(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeStar = hoverRating || rating;
  const ratingLabelsBn: Record<number, string> = {
    5: 'চমৎকার সার্ভিস (৫/৫)',
    4: 'খুব ভালো সার্ভিস (৪/৫)',
    3: 'মোটামুটি ভালো (৩/৫)',
    2: 'আরও ভালো হতে পারত (২/৫)',
    1: 'অসন্তুষ্ট (১/৫)'
  };
  const ratingLabelsEn: Record<number, string> = {
    5: 'Excellent Service (5/5)',
    4: 'Very Good Service (4/5)',
    3: 'Satisfactory (3/5)',
    2: 'Needs Improvement (2/5)',
    1: 'Poor Experience (1/5)'
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="bg-white border border-[#E2E8F0] rounded-3xl w-full max-w-xl shadow-2xl overflow-hidden relative my-auto max-h-[92vh] flex flex-col">
        {/* Modal Header */}
        <div className="px-5 py-4 sm:px-6 sm:py-5 bg-[#123047] text-white flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2
              id="review-modal-title"
              className="text-lg sm:text-xl font-black tracking-tight"
            >
              {lang === 'bn' ? 'আপনার রিভিউ লিখুন' : 'Write a Customer Review'}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              {lang === 'bn'
                ? 'কোনো অ্যাকাউন্ট বা লগইন ছাড়াই সরাসরি আপনার অভিজ্ঞতা শেয়ার করুন।'
                : 'Share your service experience directly — no account or login required.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 overflow-y-auto">
          {submittedReview ? (
            /* Confirmed Database-Published State */
            <div className="py-5 text-center space-y-5">
              <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9 text-emerald-600" />
              </div>

              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F0FDFA] border border-[#0D9488]/25 text-xs font-bold text-[#0D9488]">
                  <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'ওয়েবসাইটের রিভিউ' : 'Website Review'}</span>
                </span>

                <h3 className="text-xl font-black text-[#123047]">
                  {lang === 'bn'
                    ? 'আপনার রিভিউটি প্রকাশিত হয়েছে!'
                    : 'Your Review Is Now Live!'}
                </h3>
                <p className="text-xs sm:text-sm text-[#475569] max-w-md mx-auto leading-relaxed">
                  {lang === 'bn'
                    ? 'সানভিলোজ ক্লিন কেয়ার সম্পর্কে আপনার মূল্যবান মতামত দেওয়ার জন্য ধন্যবাদ। আপনার রিভিউটি সফলভাবে ডাটাবেজে সংরক্ষিত ও প্রকাশিত হয়েছে।'
                    : 'Thank you for sharing your feedback with SUNVILOZ CLEAN CARE. Your review has been confirmed and published on our website.'}
                </p>
              </div>

              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-4 text-left space-y-2 max-w-md mx-auto">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#123047]">
                    {submittedReview.customerName}
                  </span>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`w-3.5 h-3.5 ${
                          submittedReview.rating >= s
                            ? 'fill-[#F59E0B] text-[#F59E0B]'
                            : 'text-slate-300'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <p className="text-xs text-[#334155] leading-relaxed whitespace-pre-line break-words">
                  {submittedReview.description}
                </p>
              </div>

              <button
                type="button"
                onClick={handleClose}
                className="w-full sm:w-auto px-8 py-3 rounded-xl bg-[#0D9488] hover:bg-[#0f766e] text-white text-sm font-bold transition-colors cursor-pointer"
              >
                {lang === 'bn' ? 'রিভিউ তালিকা দেখুন' : 'Back to Reviews'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* Website Review Info Strip */}
              <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#475569] leading-relaxed">
                <Globe className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <span className="font-bold text-[#123047]">
                    {lang === 'bn' ? 'ওয়েবসাইটের রিভিউ (টেক্সট-অনলি): ' : 'Website Review (Text-Only): '}
                  </span>
                  {lang === 'bn'
                    ? 'কোনো ইমেইল, ফোন নম্বর বা ছবির প্রয়োজন নেই। ১ থেকে ৫ স্টারের যেকোনো বৈধ রিভিউ সংরক্ষণের পরপরই প্রকাশিত হবে।'
                    : 'No email, phone number, or photo needed. Valid reviews across all 1–5 star ratings publish immediately once saved.'}
                </div>
              </div>

              {/* Hidden Honeypot Field (traps basic automated bots; ignored by human visitors) */}
              <div
                className="sr-only"
                aria-hidden="true"
                style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px', overflow: 'hidden' }}
              >
                <label htmlFor="review-company-website">Website</label>
                <input
                  id="review-company-website"
                  name="company_website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              {/* Error & Retry Alert (preserves draft text) */}
              {errorMsg && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5 leading-relaxed"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-1 flex-1">
                    <p>{errorMsg}</p>
                    {canRetry && (
                      <p className="font-semibold text-rose-700 inline-flex items-center gap-1">
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        <span>
                          {lang === 'bn'
                            ? 'আপনার লেখা মুছে যায়নি — নিচের বাটনে ক্লিক করে আবার চেষ্টা করুন।'
                            : 'Your draft is intact — click submit below to retry.'}
                        </span>
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Display Name + Optional Area */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="review-customer-name"
                    className="block text-xs font-bold text-[#123047] mb-1.5"
                  >
                    {lang === 'bn' ? 'আপনার নাম' : 'Display Name'}{' '}
                    <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="review-customer-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    autoComplete="name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder={
                      lang === 'bn' ? 'যেমন: মো. তানভীর আহমেদ' : 'e.g., Tanvir Ahmed'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-sm text-[#123047] placeholder-[#94A3B8] focus:outline-none focus:border-[#0D9488] focus:bg-white transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="review-area"
                    className="block text-xs font-bold text-[#123047] mb-1.5"
                  >
                    {lang === 'bn' ? 'এলাকা (ঐচ্ছিক)' : 'Area (Optional)'}
                  </label>
                  <div className="relative">
                    <MapPin
                      className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="review-area"
                      type="text"
                      maxLength={80}
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      placeholder={
                        lang === 'bn' ? 'যেমন: উত্তরা, মিরপুর, গাজীপুর' : 'e.g., Uttara, Mirpur, Gazipur'
                      }
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-sm text-[#123047] placeholder-[#94A3B8] focus:outline-none focus:border-[#0D9488] focus:bg-white transition-colors"
                    />
                  </div>
                </div>
              </div>

              {/* Service Type */}
              <div>
                <label
                  htmlFor="review-service-type"
                  className="block text-xs font-bold text-[#123047] mb-1.5"
                >
                  {lang === 'bn' ? 'সার্ভিসের ধরন' : 'Service Type'}{' '}
                  <span className="text-rose-600">*</span>
                </label>
                <select
                  id="review-service-type"
                  required
                  value={serviceType}
                  onChange={(e) => setServiceType(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-sm text-[#123047] focus:outline-none focus:border-[#0D9488] focus:bg-white transition-colors"
                >
                  {AVAILABLE_REVIEW_SERVICE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {lang === 'bn' ? opt.labelBn : opt.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              {/* 1–5 Star Rating */}
              <div>
                <span className="block text-xs font-bold text-[#123047] mb-1.5">
                  {lang === 'bn' ? 'রেটিং (১–৫ স্টার)' : 'Star Rating (1–5 Stars)'}{' '}
                  <span className="text-rose-600">*</span>
                </span>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  <div
                    className="flex items-center gap-1.5"
                    role="radiogroup"
                    aria-label={lang === 'bn' ? 'স্টার রেটিং নির্বাচন করুন' : 'Select star rating'}
                  >
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        role="radio"
                        aria-checked={rating === star}
                        aria-label={`${star} ${lang === 'bn' ? 'স্টার' : star === 1 ? 'star' : 'stars'}`}
                        onClick={() => setRating(star)}
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(0)}
                        className="p-1 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] rounded cursor-pointer"
                      >
                        <Star
                          className={`w-7 h-7 transition-colors ${
                            activeStar >= star
                              ? 'fill-[#F59E0B] text-[#F59E0B]'
                              : 'text-slate-300'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <span className="text-xs font-bold text-[#123047]">
                    {lang === 'bn' ? ratingLabelsBn[activeStar] : ratingLabelsEn[activeStar]}
                  </span>
                </div>
              </div>

              {/* Written Feedback */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="review-description"
                    className="block text-xs font-bold text-[#123047]"
                  >
                    {lang === 'bn' ? 'আপনার মতামত' : 'Written Feedback'}{' '}
                    <span className="text-rose-600">*</span>
                  </label>
                  <span className="text-[11px] text-[#64748B] tabular-nums">
                    {description.trim().length} / 1000
                  </span>
                </div>
                <textarea
                  id="review-description"
                  required
                  rows={4}
                  minLength={10}
                  maxLength={1000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'কাজের মান, টিমের ব্যবহার, সময়ানুবর্তিতা বা সার্ভিস নিয়ে আপনার প্রকৃত অভিজ্ঞতা লিখুন...'
                      : 'Share your experience with our cleaning quality, team behavior, punctuality, or overall service...'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-sm text-[#123047] placeholder-[#94A3B8] focus:outline-none focus:border-[#0D9488] focus:bg-white transition-colors resize-none leading-relaxed"
                />
              </div>

              {/* Submit Button */}
              <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={isSubmitting}
                  className="px-5 py-3 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 text-[#475569] border border-[#CBD5E1] text-sm font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {lang === 'bn' ? 'বাতিল করুন' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-3 rounded-xl bg-[#0D9488] hover:bg-[#0f766e] disabled:opacity-60 text-white text-sm font-bold shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>
                        {lang === 'bn' ? 'সংরক্ষণ হচ্ছে...' : 'Publishing Review...'}
                      </span>
                    </>
                  ) : (
                    <span>
                      {canRetry
                        ? lang === 'bn'
                          ? 'পুনরায় জমা দিন'
                          : 'Retry Submission'
                        : lang === 'bn'
                        ? 'রিভিউ প্রকাশ করুন'
                        : 'Publish Review'}
                    </span>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default CustomerReviewModal;
