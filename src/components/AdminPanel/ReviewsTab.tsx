import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Star,
  CheckCircle2,
  XCircle,
  Trash2,
  ShieldAlert,
  Search,
  Filter,
  RefreshCw,
  Calendar,
  Mail,
  AlertTriangle,
  Clock,
  ExternalLink,
  ArrowUpDown,
  X,
  Upload,
  EyeOff,
  Eye,
  Languages,
  Download,
  MapPin,
  FileSpreadsheet,
  Check
} from 'lucide-react';
import {
  CustomerReview,
  ReviewImportSummary,
  ReviewLanguage
} from '../../types/review';
import {
  getAllReviewsForAdmin,
  approveReview,
  hideReview,
  deleteReview,
  markReviewAsSpam,
  updateReviewTranslations,
  importOwnerReviews,
  calculateReviewStats,
  getReviewerInitials,
  REVIEWS_CHANGED_EVENT
} from '../../services/reviewService';
import {
  buildReviewImportPreview,
  CSV_IMPORT_TEMPLATE,
  detectReviewLanguage,
  JSON_IMPORT_TEMPLATE,
  MAX_OWNER_IMPORT_REVIEWS,
  parseReviewImportInput
} from '../../utils/reviewImportUtils';
import { logAdminAction } from '../../services/auditService';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { DEFAULT_GOOGLE_CONFIG } from '../../config/siteDomain';
import { supabase, isSupabaseConfigured } from '../../utils/supabaseClient';

export const ReviewsTab: React.FC = () => {
  const { adminUser } = useAdminAuth();
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters & Tabs
  const [activeTab, setActiveTab] = useState<'published' | 'all' | 'hidden' | 'pending'>('published');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'website' | 'imported'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [ratingFilter, setRatingFilter] = useState<'all' | number>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'highest' | 'lowest'>('newest');

  // Inline feedback banner (no window.alert/window.confirm)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Moderation Modals
  const [deleteTarget, setDeleteTarget] = useState<CustomerReview | null>(null);
  const [hideTarget, setHideTarget] = useState<CustomerReview | null>(null);
  const [hideReason, setHideReason] = useState('Spam or inappropriate content');
  const [translationTarget, setTranslationTarget] = useState<CustomerReview | null>(null);
  const [editOrigLang, setEditOrigLang] = useState<ReviewLanguage>('bn');
  const [editTransBn, setEditTransBn] = useState('');
  const [editTransEn, setEditTransEn] = useState('');

  // Bulk Owner Import Panel (Text-Only, up to MAX_OWNER_IMPORT_REVIEWS = 98 genuine reviews)
  const [showImportModal, setShowImportModal] = useState(false);
  const [importRawText, setImportRawText] = useState('');
  const [importParseError, setImportParseError] = useState('');
  const [importPreview, setImportPreview] = useState<ReviewImportSummary | null>(null);
  const [ownerPermissionConfirmed, setOwnerPermissionConfirmed] = useState(false);
  const [importing, setImporting] = useState(false);
  const importFileInputRef = useRef<HTMLInputElement>(null);

  const fetchReviews = async () => {
    setLoading(true);
    try {
      const data = await getAllReviewsForAdmin();
      setReviews(data);
    } catch (err) {
      console.error('Failed to load reviews for admin:', err);
      setFeedback({ type: 'error', message: 'রিভিউ তালিকা লোড করতে সমস্যা হয়েছে।' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();

    const handleReviewsChanged = () => {
      fetchReviews();
    };

    window.addEventListener(REVIEWS_CHANGED_EVENT, handleReviewsChanged);

    let channel: any = null;
    if (isSupabaseConfigured()) {
      try {
        channel = supabase
          .channel('admin:customer_reviews')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'customer_reviews' },
            () => {
              fetchReviews();
            }
          )
          .subscribe();
      } catch (err) {
        console.warn('Realtime admin reviews notice:', err);
      }
    }

    return () => {
      window.removeEventListener(REVIEWS_CHANGED_EVENT, handleReviewsChanged);
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, []);

  const stats = useMemo(() => calculateReviewStats(reviews), [reviews]);

  // Live preview recalculation whenever import text changes
  useEffect(() => {
    if (!importRawText.trim()) {
      setImportPreview(null);
      setImportParseError('');
      return;
    }
    const parsed = parseReviewImportInput(importRawText);
    if (parsed.error) {
      setImportParseError(parsed.error);
      setImportPreview(null);
      return;
    }
    setImportParseError('');
    setImportPreview(buildReviewImportPreview(parsed.rows, reviews));
  }, [importRawText, reviews]);

  // Action Handlers
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setActionLoading(target.id);
    setFeedback(null);
    try {
      const success = await deleteReview(target.id);
      if (success) {
        await logAdminAction(
          adminUser?.email || 'admin@sunviloz.com',
          'Deleted Customer Review',
          'Review',
          target.id,
          `Customer: ${target.customerName}, Rating: ${target.rating}★, Service: ${target.serviceType}`
        );
        setDeleteTarget(null);
        setFeedback({ type: 'success', message: `"${target.customerName}"-এর রিভিউ স্থায়ীভাবে মুছে ফেলা হয়েছে।` });
        await fetchReviews();
      } else {
        setFeedback({ type: 'error', message: 'ডাটাবেজ থেকে রিভিউ মুছে ফেলতে ব্যর্থ হয়েছে।' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'রিভিউ মুছে ফেলতে ত্রুটি দেখা দিয়েছে।' });
    } finally {
      setActionLoading(null);
    }
  };

  const handleConfirmHide = async () => {
    if (!hideTarget) return;
    const target = hideTarget;
    setActionLoading(target.id);
    setFeedback(null);
    try {
      const success = await hideReview(target.id, hideReason);
      if (success) {
        await logAdminAction(
          adminUser?.email || 'admin@sunviloz.com',
          'Hid Customer Review',
          'Review',
          target.id,
          `Customer: ${target.customerName}, Reason: ${hideReason}`
        );
        setHideTarget(null);
        setHideReason('Spam or inappropriate content');
        setFeedback({
          type: 'success',
          message: `"${target.customerName}"-এর রিভিউটি ওয়েবসাইট থেকে লুকানো হয়েছে (রেকর্ড ও আইডি সংরক্ষিত আছে)।`
        });
        await fetchReviews();
      } else {
        setFeedback({ type: 'error', message: 'রিভিউটি লুকাতে ব্যর্থ হয়েছে।' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'রিভিউটি লুকাতে ত্রুটি হয়েছে।' });
    } finally {
      setActionLoading(null);
    }
  };

  const handleMarkSpam = async (review: CustomerReview) => {
    setActionLoading(review.id);
    setFeedback(null);
    try {
      const success = await markReviewAsSpam(review.id);
      if (success) {
        await logAdminAction(
          adminUser?.email || 'admin@sunviloz.com',
          'Marked Review as Spam',
          'Review',
          review.id,
          `Customer: ${review.customerName}`
        );
        setFeedback({
          type: 'success',
          message: `"${review.customerName}"-এর রিভিউ স্প্যাম হিসেবে চিহ্নিত করে লুকানো হয়েছে।`
        });
        await fetchReviews();
      } else {
        setFeedback({ type: 'error', message: 'স্প্যাম মার্ক করতে ব্যর্থ হয়েছে।' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'স্প্যাম মার্ক করতে ত্রুটি হয়েছে।' });
    } finally {
      setActionLoading(null);
    }
  };

  const handlePublishOrRestore = async (review: CustomerReview) => {
    setActionLoading(review.id);
    setFeedback(null);
    try {
      const success = await approveReview(review.id);
      if (success) {
        await logAdminAction(
          adminUser?.email || 'admin@sunviloz.com',
          'Published/Restored Customer Review',
          'Review',
          review.id,
          `Customer: ${review.customerName}, Rating: ${review.rating}★`
        );
        setFeedback({
          type: 'success',
          message: `"${review.customerName}"-এর রিভিউ পুনরায় প্রকাশিত হয়েছে।`
        });
        await fetchReviews();
      } else {
        setFeedback({ type: 'error', message: 'রিভিউ প্রকাশ করতে ব্যর্থ হয়েছে।' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'রিভিউ প্রকাশ করতে ত্রুটি হয়েছে।' });
    } finally {
      setActionLoading(null);
    }
  };

  const openTranslationEditor = (review: CustomerReview) => {
    const detected = review.originalLanguage || detectReviewLanguage(review.description);
    setTranslationTarget(review);
    setEditOrigLang(detected);
    setEditTransBn(review.translatedTextBn || '');
    setEditTransEn(review.translatedTextEn || '');
  };

  const handleSaveTranslation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!translationTarget) return;
    setActionLoading(translationTarget.id);
    setFeedback(null);
    try {
      const success = await updateReviewTranslations(translationTarget.id, {
        originalLanguage: editOrigLang,
        translatedTextBn: editOrigLang === 'en' ? editTransBn.trim() || undefined : undefined,
        translatedTextEn: editOrigLang === 'bn' ? editTransEn.trim() || undefined : undefined
      });
      if (success) {
        await logAdminAction(
          adminUser?.email || 'admin@sunviloz.com',
          'Updated Review Translation',
          'Review',
          translationTarget.id,
          `Original language: ${editOrigLang}`
        );
        setTranslationTarget(null);
        setFeedback({
          type: 'success',
          message: 'অনুবাদ সংরক্ষিত হয়েছে (মূল রিভিউ অপরিবর্তিত রাখা হয়েছে)।'
        });
        await fetchReviews();
      } else {
        setFeedback({ type: 'error', message: 'অনুবাদ সংরক্ষণ করতে ব্যর্থ হয়েছে।' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'অনুবাদ সংরক্ষণে ত্রুটি হয়েছে।' });
    } finally {
      setActionLoading(null);
    }
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setImportRawText(String(ev.target?.result || ''));
    };
    reader.readAsText(file, 'UTF-8');
    if (importFileInputRef.current) importFileInputRef.current.value = '';
  };

  const downloadTemplate = (format: 'csv' | 'json') => {
    const content = format === 'csv' ? CSV_IMPORT_TEMPLATE : JSON_IMPORT_TEMPLATE;
    const mime = format === 'csv' ? 'text/csv;charset=utf-8;' : 'application/json;charset=utf-8;';
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sunviloz-reviews-template.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCommitImport = async () => {
    if (!importPreview || importPreview.exceededMaxLimit || importPreview.validCount === 0 || !ownerPermissionConfirmed) return;
    setImporting(true);
    setFeedback(null);
    try {
      const parsed = parseReviewImportInput(importRawText);
      const res = await importOwnerReviews(parsed.rows, {
        ownerPermissionConfirmed
      });
      if (res.success) {
        await logAdminAction(
          adminUser?.email || 'admin@sunviloz.com',
          'Imported Owner-Supplied Customer Reviews',
          'Review',
          'bulk-import',
          `Imported: ${res.importedCount}, Skipped duplicates: ${res.skippedDuplicateCount}, Invalid: ${res.skippedInvalidCount}`
        );
        setFeedback({
          type: 'success',
          message: `${res.message} (ডুপ্লিকেট বাদ: ${res.skippedDuplicateCount}, অবৈধ বাদ: ${res.skippedInvalidCount})`
        });
        setShowImportModal(false);
        setImportRawText('');
        setImportPreview(null);
        setOwnerPermissionConfirmed(false);
        await fetchReviews();
      } else {
        setFeedback({ type: 'error', message: res.message });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'ইমপোর্ট করতে ত্রুটি হয়েছে।' });
    } finally {
      setImporting(false);
    }
  };

  // Counts
  const publishedCount = reviews.filter(
    r => (r.status === 'published' || r.status === 'approved') && !r.isSpam
  ).length;
  const pendingCount = reviews.filter(r => r.status === 'pending' && !r.isSpam).length;
  const hiddenOrSpamCount = reviews.filter(
    r => r.status === 'hidden' || r.status === 'rejected' || r.isSpam
  ).length;

  // Filter & Sort
  const filteredReviews = reviews.filter((r) => {
    const isLive = (r.status === 'published' || r.status === 'approved') && !r.isSpam;
    const isHiddenOrSpam = r.status === 'hidden' || r.status === 'rejected' || r.isSpam;
    const isPending = r.status === 'pending' && !r.isSpam;

    if (activeTab === 'published' && !isLive) return false;
    if (activeTab === 'hidden' && !isHiddenOrSpam) return false;
    if (activeTab === 'pending' && !isPending) return false;

    if (sourceFilter !== 'all' && (r.source || 'website') !== sourceFilter) return false;
    if (ratingFilter !== 'all' && Math.round(r.rating) !== ratingFilter) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const hay = [
        r.customerName,
        r.customerEmail || '',
        r.serviceType,
        r.area || '',
        r.description,
        r.translatedTextBn || '',
        r.translatedTextEn || ''
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    }

    return true;
  });

  const sortedReviews = [...filteredReviews].sort((a, b) => {
    if (sortBy === 'newest') {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    if (sortBy === 'oldest') {
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    }
    if (sortBy === 'highest') {
      return b.rating - a.rating;
    }
    if (sortBy === 'lowest') {
      return a.rating - b.rating;
    }
    return 0;
  });

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return 'N/A';
    try {
      return new Date(dateStr).toLocaleString('bn-BD', {
        dateStyle: 'medium',
        timeStyle: 'short'
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="space-y-6">
      {/* Inline Feedback Banner */}
      {feedback && (
        <div
          className={`p-4 rounded-2xl border flex items-center justify-between gap-3 text-xs sm:text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/60 border-rose-500/40 text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Tab Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-7 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 text-xs font-bold border border-amber-500/20">
              <Star className="w-3.5 h-3.5 fill-amber-400" />
              <span>Text-Only Customer Reviews &amp; Moderation</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white">
              গ্রাহকদের মতামত, মডারেশন ও ইমপোর্ট
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-2xl leading-relaxed">
              বৈধ ওয়েবসাইট রিভিউ (১–৫ স্টার) সাথে সাথে প্রকাশিত হয়। স্প্যাম বা অশালীন রিভিউ লুকিয়ে রাখতে পারবেন, দ্বিভাষিক অনুবাদ যোগ করতে পারবেন এবং সর্বোচ্চ {MAX_OWNER_IMPORT_REVIEWS}টি অনুমতিপ্রাপ্ত রিভিউ ইমপোর্ট করতে পারবেন। (সম্পূর্ণ টেক্সট-অনলি — কোনো ছবি সংরক্ষিত হয় না।)
            </p>
            {stats.totalApproved > 0 && (
              <div className="pt-1 flex items-center gap-3 text-xs text-slate-300">
                <span className="font-bold text-amber-400">
                  গড় রেটিং: {stats.averageRating.toFixed(1)} / 5.0
                </span>
                <span className="text-slate-600">•</span>
                <span>মোট প্রকাশিত: {stats.totalApproved}টি</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowImportModal(true)}
              className="px-4 py-2 bg-[#0D9488] hover:bg-[#0f766e] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-md shadow-[#0D9488]/20 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>রিভিউ ইমপোর্ট (সর্বোচ্চ {MAX_OWNER_IMPORT_REVIEWS})</span>
            </button>

            <a
              href={DEFAULT_GOOGLE_CONFIG.reviewsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <span>Google Maps প্রোফাইল</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <button
              type="button"
              onClick={fetchReviews}
              disabled={loading}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>রিফ্রেশ</span>
            </button>
          </div>
        </div>

        {/* Counter Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-6">
          <button
            type="button"
            onClick={() => setActiveTab('published')}
            className={`p-3.5 rounded-2xl border transition-all text-left cursor-pointer ${
              activeTab === 'published'
                ? 'bg-emerald-500/15 border-emerald-500/50 text-white'
                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">লাইভ / প্রকাশিত</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-black text-emerald-400 mt-1">{publishedCount}</div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`p-3.5 rounded-2xl border transition-all text-left cursor-pointer ${
              activeTab === 'all'
                ? 'bg-cyan-500/15 border-cyan-500/50 text-white'
                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">সকল রিভিউ (All)</span>
              <Filter className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="text-2xl font-black text-cyan-400 mt-1">{reviews.length}</div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('hidden')}
            className={`p-3.5 rounded-2xl border transition-all text-left cursor-pointer ${
              activeTab === 'hidden'
                ? 'bg-rose-500/15 border-rose-500/50 text-white'
                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">লুকানো / স্প্যাম</span>
              <XCircle className="w-4 h-4 text-rose-400" />
            </div>
            <div className="text-2xl font-black text-rose-400 mt-1">{hiddenOrSpamCount}</div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('pending')}
            className={`p-3.5 rounded-2xl border transition-all text-left cursor-pointer ${
              activeTab === 'pending'
                ? 'bg-amber-500/15 border-amber-500/50 text-white'
                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">অপেক্ষমান (Legacy)</span>
              <Clock className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl font-black text-amber-400 mt-1">{pendingCount}</div>
          </button>
        </div>
      </div>

      {/* Control Bar: Search + Source + Star Filter + Sort By */}
      <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex-1 flex items-center gap-2 bg-slate-950 border border-slate-800 px-3 py-2 rounded-xl">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="নাম, ইমেইল, এলাকা, সার্ভিস বা রিভিউ খুঁজুন..."
              className="flex-1 bg-transparent text-white text-xs sm:text-sm focus:outline-none placeholder-slate-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-xs text-slate-400 hover:text-white px-1.5 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as any)}
              className="bg-slate-950 border border-slate-800 text-white text-xs px-3 py-2 rounded-xl focus:outline-none focus:border-blue-500"
            >
              <option value="all">সকল সোর্স (All Sources)</option>
              <option value="website">ওয়েবসাইটের রিভিউ (Website Review)</option>
              <option value="imported">ইমপোর্টকৃত (Imported)</option>
            </select>

            <select
              value={ratingFilter}
              onChange={(e) => setRatingFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              className="bg-slate-950 border border-slate-800 text-white text-xs px-3 py-2 rounded-xl focus:outline-none focus:border-blue-500"
            >
              <option value="all">সব স্টার (All Ratings)</option>
              <option value="5">৫ স্টার</option>
              <option value="4">৪ স্টার</option>
              <option value="3">৩ স্টার</option>
              <option value="2">২ স্টার</option>
              <option value="1">১ স্টার</option>
            </select>

            <div className="flex items-center gap-1.5">
              <ArrowUpDown className="w-3.5 h-3.5 text-blue-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-slate-950 border border-slate-800 text-white text-xs px-3 py-2 rounded-xl focus:outline-none focus:border-blue-500"
              >
                <option value="newest">সর্বশেষ আগে</option>
                <option value="oldest">পুরোনো আগে</option>
                <option value="highest">সর্বোচ্চ রেটিং</option>
                <option value="lowest">সর্বনিম্ন রেটিং</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Review List (Text-Only Cards with Initials Avatars) */}
      {loading ? (
        <div className="py-16 text-center text-slate-400 space-y-3">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto text-[#0D9488]" />
          <p className="text-xs">ডাটাবেজ থেকে রিভিউ লোড হচ্ছে...</p>
        </div>
      ) : sortedReviews.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-800 text-slate-500 flex items-center justify-center mx-auto">
            <Star className="w-6 h-6" />
          </div>
          <h4 className="text-base font-bold text-white">কোনো রিভিউ পাওয়া যায়নি</h4>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            বর্তমান ফিল্টারে কোনো রিভিউ নেই। গ্রাহক রিভিউ এলে অথবা মালিকের অনুমতিপ্রাপ্ত রিভিউ ইমপোর্ট করলে এখানে দেখাবে।
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {sortedReviews.map((review) => {
            const isLoading = actionLoading === review.id;
            const isLive = (review.status === 'published' || review.status === 'approved') && !review.isSpam;
            const isPending = review.status === 'pending' && !review.isSpam;
            const isHiddenOrSpam = review.status === 'hidden' || review.status === 'rejected' || review.isSpam;
            const origLang = review.originalLanguage || detectReviewLanguage(review.description);
            const hasTranslation = Boolean(
              origLang === 'en' ? review.translatedTextBn : review.translatedTextEn
            );

            return (
              <div
                key={review.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4 hover:border-slate-700 transition-colors shadow-lg"
              >
                {/* Header Row */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-slate-800/80">
                  <div className="flex items-start gap-3">
                    <div
                      className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 text-[#38BDF8] font-bold flex items-center justify-center shrink-0 text-xs select-none"
                      aria-hidden="true"
                    >
                      {getReviewerInitials(review.customerName)}
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-bold text-white">{review.customerName}</h4>

                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                          {review.source === 'imported' ? 'Imported Archive' : 'Website Review / ওয়েবসাইটের রিভিউ'}
                        </span>

                        {review.isVerifiedGoogle && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            <span>Google Sign-In</span>
                          </span>
                        )}

                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            isLive
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              : isPending
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                              : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                          }`}
                        >
                          {isLive
                            ? 'লাইভ / প্রকাশিত'
                            : isPending
                            ? 'অপেক্ষমান'
                            : review.isSpam
                            ? 'স্প্যাম'
                            : 'লুকানো (Hidden)'}
                        </span>
                      </div>

                      {review.customerEmail && !review.customerEmail.endsWith('@sunviloz.internal') ? (
                        <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-1 font-mono">
                          <Mail className="w-3.5 h-3.5 text-slate-500" />
                          <span>{review.customerEmail}</span>
                          <span className="text-[10px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded font-sans">
                            Private
                          </span>
                        </div>
                      ) : review.source !== 'imported' ? (
                        <div className="text-[11px] text-slate-500 mt-1">
                          অতিথি রিভিউ (Guest Website Review — ইমেইল সংরক্ষিত নয়)
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {/* Stars + Date */}
                  <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between gap-1">
                    <div className="flex items-center gap-1 text-amber-400 bg-amber-400/10 px-2.5 py-1 rounded-lg border border-amber-400/20">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            s <= review.rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-600'
                          }`}
                        />
                      ))}
                      <span className="text-xs font-bold ml-1 text-white">{review.rating}.0</span>
                    </div>

                    <div className="flex items-center gap-1 text-[11px] text-slate-400 mt-1">
                      <Calendar className="w-3 h-3 text-slate-500" />
                      <span>{formatDate(review.createdAt)}</span>
                    </div>
                  </div>
                </div>

                {/* Service + Area + Language Metadata */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800/80 text-[#38BDF8] text-xs font-medium border border-slate-700/60">
                    সার্ভিস: {review.serviceType}
                  </span>

                  {review.area && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-800/80 text-slate-300 text-xs font-medium border border-slate-700/60">
                      <MapPin className="w-3 h-3 text-[#0D9488]" />
                      <span>{review.area}</span>
                    </span>
                  )}

                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-800/80 text-slate-300 text-xs font-medium border border-slate-700/60">
                    <Languages className="w-3 h-3 text-amber-400" />
                    <span>
                      মূল ভাষা: {origLang === 'bn' ? 'বাংলা' : 'English'}
                      {hasTranslation ? ' • অনুবাদ যুক্ত' : ''}
                    </span>
                  </span>
                </div>

                {/* Original Review Wording (Preserved Verbatim) */}
                <div className="space-y-2">
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80 whitespace-pre-line">
                    {review.description}
                  </p>

                  {hasTranslation && (
                    <div className="text-xs text-slate-400 bg-slate-950/40 p-3 rounded-xl border border-slate-800/60">
                      <span className="font-bold text-[#38BDF8] block mb-1">
                        {origLang === 'en' ? 'বাংলা অনুবাদ:' : 'English Translation:'}
                      </span>
                      <p className="whitespace-pre-line">
                        {origLang === 'en' ? review.translatedTextBn : review.translatedTextEn}
                      </p>
                    </div>
                  )}

                  {isHiddenOrSpam && (review.hiddenReason || review.rejectionReason) && (
                    <div className="text-xs text-rose-300 bg-rose-950/30 p-2.5 rounded-xl border border-rose-800/40">
                      <strong>মডারেশন নোট:</strong> {review.hiddenReason || review.rejectionReason}
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800/80">
                  <div className="text-[11px] text-slate-500 font-mono">ID: {review.id}</div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openTranslationEditor(review)}
                      disabled={isLoading}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Languages className="w-3.5 h-3.5 text-[#38BDF8]" />
                      <span>{hasTranslation ? 'অনুবাদ সম্পাদনা' : 'অনুবাদ যুক্ত করুন'}</span>
                    </button>

                    {!isLive && (
                      <button
                        type="button"
                        onClick={() => handlePublishOrRestore(review)}
                        disabled={isLoading}
                        className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>পুনরায় প্রকাশ করুন</span>
                      </button>
                    )}

                    {isLive && (
                      <button
                        type="button"
                        onClick={() => {
                          setHideTarget(review);
                          setHideReason('Spam or inappropriate content');
                        }}
                        disabled={isLoading}
                        className="px-3 py-1.5 bg-amber-950/50 hover:bg-amber-900/60 text-amber-300 border border-amber-800/60 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>লুকান (Hide)</span>
                      </button>
                    )}

                    {!review.isSpam && (
                      <button
                        type="button"
                        onClick={() => handleMarkSpam(review)}
                        disabled={isLoading}
                        className="px-3 py-1.5 bg-orange-950/40 hover:bg-orange-900/50 text-orange-300 border border-orange-800/60 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>স্প্যাম</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(review)}
                      disabled={isLoading}
                      className="px-3 py-1.5 bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border border-rose-800/60 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>মুছুন</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ================= BULK OWNER IMPORT MODAL (TEXT-ONLY, MAX 98 REVIEWS) ================= */}
      {showImportModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-3xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
            <div className="p-5 sm:p-6 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-white flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-[#0D9488]" />
                  <span>মালিকের অনুমতিপ্রাপ্ত রিভিউ ইমপোর্ট (সর্বোচ্চ {MAX_OWNER_IMPORT_REVIEWS}টি)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  শুধুমাত্র টেক্সট রিভিউ (নাম, ১–৫ রেটিং, মূল তারিখ, সার্ভিস, ঐচ্ছিক এলাকা, মূল মতামত ও ঐচ্ছিক অনুবাদ)। কোনো ছবি বা ফাইল সংযুক্তি ইমপোর্ট করা হয় না।
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="p-2 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-5 overflow-y-auto">
              {/* Template Downloads + File Upload */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950/70 p-4 rounded-2xl border border-slate-800">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={importFileInputRef}
                    type="file"
                    accept=".csv,.json,text/csv,application/json"
                    className="hidden"
                    onChange={handleImportFileChange}
                  />
                  <button
                    type="button"
                    onClick={() => importFileInputRef.current?.click()}
                    className="px-4 py-2 bg-[#0D9488] hover:bg-[#0f766e] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>CSV বা JSON ফাইল নির্বাচন করুন</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadTemplate('csv')}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>CSV টেমপ্লেট</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadTemplate('json')}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>JSON টেমপ্লেট</span>
                  </button>
                </div>
              </div>

              {/* Paste CSV or JSON */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  অথবা সরাসরি CSV / JSON ডেটা পেস্ট করুন (কলাম: customer_name, rating, date, service_type, area, review_text, original_language, translated_text_bn, translated_text_en)
                </label>
                <textarea
                  rows={7}
                  value={importRawText}
                  onChange={(e) => setImportRawText(e.target.value)}
                  placeholder="CSV অথবা JSON ডেটা এখানে পেস্ট করুন..."
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs font-mono text-slate-200 focus:outline-none focus:border-[#0D9488]"
                />
              </div>

              {importParseError && (
                <div className="p-3 bg-rose-950/60 border border-rose-500/40 rounded-xl text-xs text-rose-200">
                  {importParseError}
                </div>
              )}

              {/* Validation & Duplicate Detection Summary */}
              {importPreview && (
                <div className="space-y-3 bg-slate-950/70 p-4 rounded-2xl border border-slate-800">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-[11px] text-slate-400">মোট সারি</div>
                      <div className="text-lg font-black text-white">
                        {importPreview.totalParsed} / {importPreview.maxAllowed}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-emerald-950/40 border border-emerald-800/50">
                      <div className="text-[11px] text-emerald-300">ইমপোর্টযোগ্য</div>
                      <div className="text-lg font-black text-emerald-400">
                        {importPreview.validCount}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-amber-950/40 border border-amber-800/50">
                      <div className="text-[11px] text-amber-300">ডুপ্লিকেট বাদ</div>
                      <div className="text-lg font-black text-amber-400">
                        {importPreview.duplicateInDbCount + importPreview.duplicateInFileCount}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-rose-950/40 border border-rose-800/50">
                      <div className="text-[11px] text-rose-300">অবৈধ বাদ</div>
                      <div className="text-lg font-black text-rose-400">
                        {importPreview.invalidCount}
                      </div>
                    </div>
                  </div>

                  {importPreview.exceededMaxLimit && (
                    <div
                      role="alert"
                      className="p-3 bg-rose-950/60 border border-rose-500/50 rounded-xl text-xs text-rose-200 leading-relaxed"
                    >
                      একটি ব্যাচে সর্বোচ্চ {MAX_OWNER_IMPORT_REVIEWS}টি রিভিউ ইমপোর্ট করা যাবে (পাওয়া গেছে {importPreview.totalParsed}টি সারি)। ইমপোর্ট করার আগে অনুগ্রহ করে তালিকা কমিয়ে সর্বোচ্চ {MAX_OWNER_IMPORT_REVIEWS}টি সারি দিন।
                      <span className="block mt-1 text-rose-300/90">
                        Maximum {MAX_OWNER_IMPORT_REVIEWS} reviews allowed per import batch (received {importPreview.totalParsed} rows). Please reduce the batch to {MAX_OWNER_IMPORT_REVIEWS} or fewer rows.
                      </span>
                    </div>
                  )}

                  {/* Row-level preview list */}
                  <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                    {importPreview.items.map((item) => (
                      <div
                        key={item.rowIndex}
                        className={`text-xs p-2 rounded-lg border flex items-start justify-between gap-2 ${
                          item.status === 'valid'
                            ? 'bg-emerald-950/20 border-emerald-900/40 text-slate-200'
                            : item.status === 'invalid'
                            ? 'bg-rose-950/20 border-rose-900/40 text-rose-200'
                            : 'bg-amber-950/20 border-amber-900/40 text-amber-200'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="font-mono text-[10px] text-slate-400 mr-1.5">
                            #{item.rowIndex}
                          </span>
                          <span className="font-bold">
                            {item.normalized?.customerName || item.raw.customerName || 'Unnamed'}
                          </span>
                          {item.normalized && (
                            <span className="text-slate-400 ml-1.5">
                              ({item.normalized.rating}★ • {item.normalized.createdAtIso.slice(0, 10)})
                            </span>
                          )}
                          {item.reason && (
                            <div className="text-[11px] opacity-90 mt-0.5">{item.reason}</div>
                          )}
                        </div>
                        <span className="text-[10px] font-bold uppercase shrink-0">
                          {item.status === 'valid'
                            ? 'Ready'
                            : item.status === 'duplicate_in_db'
                            ? 'DB Duplicate'
                            : item.status === 'duplicate_in_file'
                            ? 'Batch Duplicate'
                            : 'Invalid'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Mandatory Owner Permission Confirmation */}
              <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={ownerPermissionConfirmed}
                  onChange={(e) => setOwnerPermissionConfirmed(e.target.checked)}
                  className="mt-0.5 accent-[#0D9488]"
                />
                <span>
                  আমি নিশ্চিত করছি যে এই রিভিউগুলো প্রকৃত গ্রাহকদের এবং ওয়েবসাইটে প্রকাশের জন্য মালিকের বৈধ অনুমতি রয়েছে। মূল রেটিং, তারিখ ও বক্তব্য অপরিবর্তিত রাখা হয়েছে।
                </span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="button"
                  disabled={
                    importing ||
                    !ownerPermissionConfirmed ||
                    !importPreview ||
                    importPreview.exceededMaxLimit ||
                    importPreview.validCount === 0
                  }
                  onClick={handleCommitImport}
                  className="px-5 py-2.5 bg-[#0D9488] hover:bg-[#0f766e] disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer"
                >
                  {importing ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {importing
                      ? 'ইমপোর্ট হচ্ছে...'
                      : `${importPreview?.validCount || 0}টি রিভিউ ইমপোর্ট করুন`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= HIDE REVIEW MODAL ================= */}
      {hideTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <EyeOff className="w-5 h-5 text-amber-400" />
              <span>রিভিউটি লুকিয়ে রাখতে চান?</span>
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              &quot;{hideTarget.customerName}&quot;-এর রিভিউটি পাবলিক ওয়েবসাইট থেকে সরানো হবে তবে ডাটাবেজে সংরক্ষিত থাকবে এবং যেকোনো সময় পুনরায় প্রকাশ করা যাবে।
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                কারণ (মডারেশন নোট — শুধুমাত্র অ্যাডমিনের জন্য)
              </label>
              <input
                type="text"
                value={hideReason}
                onChange={(e) => setHideReason(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
              />
            </div>
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setHideTarget(null)}
                className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={handleConfirmHide}
                disabled={actionLoading === hideTarget.id}
                className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                হ্যাঁ, লুকিয়ে রাখুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= BILINGUAL TRANSLATION EDITOR MODAL ================= */}
      {translationTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveTranslation}
            className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-lg w-full space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Languages className="w-5 h-5 text-[#38BDF8]" />
                <span>দ্বিভাষিক অনুবাদ যুক্ত / সম্পাদনা</span>
              </h3>
              <button
                type="button"
                onClick={() => setTranslationTarget(null)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 space-y-1">
              <span className="text-[11px] font-bold text-slate-400">
                গ্রাহকের মূল বক্তব্য (অপরিবর্তনীয় / Read-Only):
              </span>
              <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">
                {translationTarget.description}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                মূল রিভিউর ভাষা
              </label>
              <select
                value={editOrigLang}
                onChange={(e) => setEditOrigLang(e.target.value as ReviewLanguage)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white"
              >
                <option value="bn">বাংলা (Bengali)</option>
                <option value="en">English</option>
              </select>
            </div>

            {editOrigLang === 'bn' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  সঠিক ইংরেজি অনুবাদ (English Translation — Optional)
                </label>
                <textarea
                  rows={4}
                  value={editTransEn}
                  onChange={(e) => setEditTransEn(e.target.value)}
                  placeholder="Accurate English translation preserving the customer's exact meaning..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-[#0D9488]"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  সঠিক বাংলা অনুবাদ (Bengali Translation — Optional)
                </label>
                <textarea
                  rows={4}
                  value={editTransBn}
                  onChange={(e) => setEditTransBn(e.target.value)}
                  placeholder="গ্রাহকের মূল অর্থ অক্ষুণ্ণ রেখে সঠিক বাংলা অনুবাদ লিখুন..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-[#0D9488]"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setTranslationTarget(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={actionLoading === translationTarget.id}
                className="px-5 py-2 bg-[#0D9488] hover:bg-[#0f766e] disabled:opacity-50 text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                অনুবাদ সংরক্ষণ করুন
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================= DELETE CONFIRMATION MODAL ================= */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-full bg-rose-500/10 text-rose-400 flex items-center justify-center mx-auto border border-rose-500/20">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-white">
                রিভিউটি চিরতরে মুছে ফেলতে চান?
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                <span className="font-semibold text-white">&quot;{deleteTarget.customerName}&quot;</span>-এর এই রিভিউটি মুছে ফেললে এটি Supabase ডাটাবেজ থেকে চিরতরে মুছে যাবে। স্প্যাম হলে শুধু &quot;লুকান&quot; ব্যবহার করতে পারেন।
              </p>
            </div>

            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-xs text-slate-400 space-y-1">
              <div><strong className="text-slate-300">সার্ভিস:</strong> {deleteTarget.serviceType}</div>
              <div><strong className="text-slate-300">রেটিং:</strong> {deleteTarget.rating} স্টার</div>
              <div className="line-clamp-2"><strong className="text-slate-300">বিবরণী:</strong> {deleteTarget.description}</div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={actionLoading === deleteTarget.id}
                className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl cursor-pointer flex items-center justify-center gap-1.5"
              >
                {actionLoading === deleteTarget.id ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>হ্যাঁ, মুছে ফেলুন</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
