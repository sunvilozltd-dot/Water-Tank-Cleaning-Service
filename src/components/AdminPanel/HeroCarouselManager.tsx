import React, { useState, useRef, useMemo } from 'react';
import {
  Upload,
  Trash2,
  ArrowUp,
  ArrowDown,
  GripVertical,
  Image as ImageIcon,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Link as LinkIcon
} from 'lucide-react';
import { useSiteConfig } from '../../context/SiteConfigContext';
import {
  DEFAULT_HERO_SLIDES,
  HERO_SLIDE_KEYS,
  MAX_HERO_SLIDES,
  getConfiguredHeroSlideUrls,
  isUsableHeroSlideUrl
} from '../../config/heroSlides';
import {
  uploadImageToSupabase,
  persistHeroSlidesBatch
} from '../../services/imageSyncService';

interface HeroCarouselManagerProps {
  onNotify?: (message: string) => void;
}

export const HeroCarouselManager: React.FC<HeroCarouselManagerProps> = ({ onNotify }) => {
  const { images, updateSiteImages, refreshConfig } = useSiteConfig();
  const addInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);

  const configuredUrls = useMemo(
    () => getConfiguredHeroSlideUrls(images),
    [
      images?.heroSlide1,
      images?.heroSlide2,
      images?.heroSlide3,
      images?.heroSlide4,
      images?.heroSlide5,
      images?.heroSlide6
    ]
  );

  const [busy, setBusy] = useState(false);
  const [replacingIndex, setReplacingIndex] = useState<number | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const persistUrls = async (nextUrls: string[]) => {
    const clean = nextUrls.filter((u) => isUsableHeroSlideUrl(u)).slice(0, MAX_HERO_SLIDES);
    const result = await persistHeroSlidesBatch(clean);
    if (!result.success) {
      throw new Error(result.error || 'হিরো ছবি সংরক্ষণ ব্যর্থ হয়েছে।');
    }

    const batch: Record<string, string> = {};
    HERO_SLIDE_KEYS.forEach((key, idx) => {
      batch[key] = clean[idx] || '';
    });

    updateSiteImages(batch);
    refreshConfig();
  };

  const handleAddFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const remainingSlots = MAX_HERO_SLIDES - configuredUrls.length;
    if (remainingSlots <= 0) {
      setStatusMessage({
        type: 'error',
        text: `সর্বোচ্চ ${MAX_HERO_SLIDES}টি ছবি যোগ করা যাবে। নতুন ছবি যোগ করতে আগে একটি মুছে ফেলুন বা রিপ্লেস করুন।`
      });
      return;
    }

    const toUpload = files.slice(0, remainingSlots);
    setBusy(true);
    setStatusMessage(null);
    try {
      const uploaded: string[] = [];
      for (let i = 0; i < toUpload.length; i++) {
        const res = await uploadImageToSupabase(toUpload[i], 'hero', `hero-slide-${Date.now()}-${i + 1}`);
        if (!res.success || !res.publicUrl) {
          throw new Error(res.error || 'ছবি আপলোড ব্যর্থ হয়েছে।');
        }
        uploaded.push(res.publicUrl);
      }

      await persistUrls([...configuredUrls, ...uploaded]);
      const msg = `${uploaded.length}টি হিরো ছবি সফলভাবে যোগ করা হয়েছে।`;
      setStatusMessage({ type: 'success', text: msg });
      onNotify?.(msg);
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'ছবি আপলোড করা যায়নি।'
      });
    } finally {
      setBusy(false);
    }
  };

  const handleReplaceFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || replacingIndex === null) return;

    const idx = replacingIndex;
    setBusy(true);
    setStatusMessage(null);
    try {
      const res = await uploadImageToSupabase(file, 'hero', `hero-slide-${idx + 1}`);
      if (!res.success || !res.publicUrl) {
        throw new Error(res.error || 'ছবি রিপ্লেস ব্যর্থ হয়েছে।');
      }
      const next = [...configuredUrls];
      next[idx] = res.publicUrl;
      await persistUrls(next);
      const msg = `ছবি #${idx + 1} সফলভাবে পরিবর্তন করা হয়েছে।`;
      setStatusMessage({ type: 'success', text: msg });
      onNotify?.(msg);
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'ছবি পরিবর্তন করা যায়নি।'
      });
    } finally {
      setBusy(false);
      setReplacingIndex(null);
    }
  };

  const handleAddUrl = async () => {
    const trimmed = urlInput.trim();
    if (!isUsableHeroSlideUrl(trimmed)) {
      setStatusMessage({ type: 'error', text: 'সঠিক https:// ইমেজ URL দিন।' });
      return;
    }
    if (configuredUrls.length >= MAX_HERO_SLIDES) {
      setStatusMessage({ type: 'error', text: `সর্বোচ্চ ${MAX_HERO_SLIDES}টি ছবি রাখা যাবে।` });
      return;
    }
    setBusy(true);
    setStatusMessage(null);
    try {
      await persistUrls([...configuredUrls, trimmed]);
      setUrlInput('');
      setStatusMessage({ type: 'success', text: 'হিরো ছবি URL থেকে যোগ করা হয়েছে।' });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'সংরক্ষণ ব্যর্থ হয়েছে।' });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (idx: number) => {
    const next = configuredUrls.filter((_, i) => i !== idx);
    setBusy(true);
    setStatusMessage(null);
    try {
      await persistUrls(next);
      const msg = 'ছবিটি মুছে ফেলা হয়েছে।';
      setStatusMessage({ type: 'success', text: msg });
      onNotify?.(msg);
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'মুছতে সমস্যা হয়েছে।' });
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (fromIdx: number, toIdx: number) => {
    if (
      toIdx < 0 ||
      toIdx >= configuredUrls.length ||
      fromIdx === toIdx ||
      busy
    ) {
      return;
    }
    const next = [...configuredUrls];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setBusy(true);
    setStatusMessage(null);
    try {
      await persistUrls(next);
      setStatusMessage({ type: 'success', text: 'ছবির ক্রম আপডেট করা হয়েছে।' });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'ক্রম সংরক্ষণ ব্যর্থ হয়েছে।' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 sm:p-6 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base sm:text-lg font-extrabold text-[#123047] flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-[#0D9488]" />
            <span>হিরো ক্যারোসেল ছবি ম্যানেজার (Hero Carousel Photos)</span>
          </h3>
          <p className="text-xs sm:text-sm text-[#64748B] mt-1">
            হোমপেজ হিরো স্লাইডারের জন্য সর্বোচ্চ {MAX_HERO_SLIDES}টি ছবি আপলোড, রিপ্লেস, ডিলিট এবং ড্র্যাগ বা বাটন দিয়ে অর্ডার ঠিক করুন। প্রতি ৫ সেকেন্ডে ছবি স্বয়ংক্রিয়ভাবে পরিবর্তন হবে।
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={busy || configuredUrls.length >= MAX_HERO_SLIDES}
            onClick={() => addInputRef.current?.click()}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            <span>ছবি আপলোড করুন ({configuredUrls.length}/{MAX_HERO_SLIDES})</span>
          </button>
        </div>
      </div>

      <input
        ref={addInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleAddFiles}
        className="hidden"
      />
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/*"
        onChange={handleReplaceFile}
        className="hidden"
      />

      {/* Add via Direct URL */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <LinkIcon className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="অথবা সরাসরি ছবির URL পেস্ট করুন (https://...)"
            disabled={busy || configuredUrls.length >= MAX_HERO_SLIDES}
            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#CBD5E1] text-xs sm:text-sm text-[#123047] focus:outline-none focus:border-[#0D9488]"
          />
        </div>
        <button
          type="button"
          onClick={handleAddUrl}
          disabled={busy || !urlInput.trim() || configuredUrls.length >= MAX_HERO_SLIDES}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#123047] hover:bg-[#0D2436] disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>URL যোগ করুন</span>
        </button>
      </div>

      {statusMessage && (
        <div
          className={`p-3 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Uploaded Custom Slides */}
      {configuredUrls.length > 0 ? (
        <div className="space-y-2.5">
          {configuredUrls.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              draggable={!busy}
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverIndex(idx);
              }}
              onDragLeave={() => setDragOverIndex(null)}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIndex !== null && dragIndex !== idx) {
                  handleMove(dragIndex, idx);
                }
                setDragIndex(null);
                setDragOverIndex(null);
              }}
              className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${
                dragOverIndex === idx
                  ? 'border-[#0D9488] bg-[#E8F5F3]/50'
                  : 'border-[#E2E8F0] bg-[#F8FAFC]'
              }`}
            >
              <div className="text-[#94A3B8] cursor-grab shrink-0" title="ড্র্যাগ করে ক্রম পরিবর্তন করুন">
                <GripVertical className="w-4 h-4" />
              </div>

              <div className="w-24 h-14 rounded-lg overflow-hidden bg-[#123047] border border-[#E2E8F0] shrink-0">
                <img
                  src={url}
                  alt={`Hero slide ${idx + 1}`}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="text-xs sm:text-sm font-bold text-[#123047]">
                  স্লাইড #{idx + 1}
                </div>
                <div className="text-[11px] text-[#64748B] truncate">{url}</div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={busy || idx === 0}
                  onClick={() => handleMove(idx, idx - 1)}
                  className="p-2 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#F1F5F9] disabled:opacity-40 text-[#123047] cursor-pointer"
                  title="উপরে নিন"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={busy || idx === configuredUrls.length - 1}
                  onClick={() => handleMove(idx, idx + 1)}
                  className="p-2 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#F1F5F9] disabled:opacity-40 text-[#123047] cursor-pointer"
                  title="নিচে নিন"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setReplacingIndex(idx);
                    replaceInputRef.current?.click();
                  }}
                  className="px-2.5 py-2 rounded-lg bg-white border border-[#CBD5E1] hover:bg-[#E8F5F3] text-[#0F766E] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  title="ছবি পরিবর্তন করুন"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">রিপ্লেস</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDelete(idx)}
                  className="p-2 rounded-lg bg-white border border-rose-200 hover:bg-rose-50 text-rose-600 cursor-pointer"
                  title="মুছে ফেলুন"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 space-y-3">
          <div className="text-xs sm:text-sm font-semibold text-[#123047]">
            এখনো কাস্টম হিরো ছবি আপলোড করা হয়নি — বর্তমানে নিচের ৬টি ডিফল্ট ছবি প্রদর্শিত হচ্ছে:
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {DEFAULT_HERO_SLIDES.map((s, idx) => (
              <div
                key={s.id}
                className="aspect-[16/10] rounded-lg overflow-hidden border border-[#E2E8F0] bg-[#123047]"
              >
                <img
                  src={s.url}
                  alt={`Default slide ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default HeroCarouselManager;
