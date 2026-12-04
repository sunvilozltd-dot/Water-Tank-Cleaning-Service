import React, { useState, useEffect } from 'react';
import { 
  Video, 
  Upload, 
  Trash2, 
  RefreshCw, 
  Sliders, 
  Check, 
  Play, 
  Eye, 
  EyeOff, 
  ExternalLink, 
  AlertCircle, 
  FileVideo, 
  ImageIcon, 
  Sparkles, 
  Layers, 
  Save, 
  Smartphone, 
  Monitor, 
  HelpCircle,
  FolderOpen,
  Camera,
  CheckCircle2,
  X
} from 'lucide-react';
import { useHomepageCms } from '../../context/HomepageCmsContext';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { HomepageSection } from '../../types/homepageCms';
import { updateHeroVideoConfig } from '../../utils/siteConfigStore';
import { uploadMediaItem, extractYouTubeId, validateVideoUrl } from '../../services/mediaService';
import { persistHeroVideosToCentralRegistry } from '../../services/imageSyncService';
import { invalidateServerSeoCache } from '../../services/indexnowService';
import {
  resolvePublishedCoverMedia,
  buildVersionedCoverStoragePath,
  sanitizePublishedMediaUrl
} from '../../utils/coverMedia';
import { recordAuditLog } from '../../services/auditService';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { WebsiteImagesTab } from './WebsiteImagesTab';
import { 
  getSpecialOffers, 
  fetchSpecialOffersFromSupabase,
  saveSpecialOffers, 
  SpecialOfferItem, 
  DEFAULT_SPECIAL_OFFERS 
} from '../../utils/specialOffersStore';

export const HomepageCmsTab: React.FC = () => {
  const { sections, updateSection, saveAllSections, loading: cmsLoading } = useHomepageCms();
  const { hero, refreshConfig } = useSiteConfig();
  const { adminUser } = useAdminAuth();

  // Active subpath: Hero Video, Running Special Offers, Website Images, Preview
  const [activeSubSection, setActiveSubSection] = useState<'hero' | 'offers' | 'images' | 'preview'>('hero');
  const [offersList, setOffersList] = useState<SpecialOfferItem[]>(() => getSpecialOffers());

  useEffect(() => {
    fetchSpecialOffersFromSupabase().then(latest => {
      if (latest && latest.length > 0) {
        setOffersList(latest);
      }
    });
  }, [activeSubSection]);

  const [newOfferBn, setNewOfferBn] = useState('');
  const [newOfferEn, setNewOfferEn] = useState('');
  const [newOfferBadgeBn, setNewOfferBadgeBn] = useState('');
  const [newOfferBadgeEn, setNewOfferBadgeEn] = useState('');
  const [newOfferLink, setNewOfferLink] = useState('/water-tank-cleaning-service');
  const [offersSaved, setOffersSaved] = useState(false);

  // Find existing hero section from CMS or construct a clean empty sec-hero record
  const heroSection = sections.find(s => s.sectionKey === 'hero' || s.id === 'sec-hero') || ({
    id: 'sec-hero',
    sectionKey: 'hero',
    sectionType: 'hero',
    title: 'Professional Water Tank Cleaning Service in Dhaka',
    titleBn: 'ঢাকায় প্রফেশনাল ওয়াটার ট্যাংক ক্লিনিং সার্ভিস',
    subtitle: 'Regular water tank and pipeline cleaning is essential for hygienic, safe water. Share your tank details — our team will review and provide a tailored quotation.',
    subtitleBn: 'নিয়মিত পানির ট্যাংক পরিষ্কার রাখা আপনার ও পরিবারের সুস্থতার জন্য জরুরি। আপনার ট্যাংকের তথ্য জানিয়ে রিকোয়েস্ট করুন, আমাদের টিম সঠিক কোটেশন প্রদান করবে।',
    mediaType: 'none',
    isEnabled: true,
    sortOrder: 1,
    status: 'published',
    videoUrl: '',
    video2Url: '',
    mobileVideoUrl: '',
    video3Url: '',
    posterImageUrl: '',
    posterImage2Url: '',
    posterImage3Url: '',
    settings: {
      videoEnabled: true,
      coverMediaManaged: false,
      overlayOpacity: 0.72,
      overlayColor: 'navy'
    }
  } as HomepageSection);

  const initialResolvedCover = resolvePublishedCoverMedia(heroSection, hero);

  // Local state for All 3 Cover Videos (strictly from published DB record; 0 hardcoded starter URLs)
  const [videoEnabled, setVideoEnabled] = useState<boolean>(initialResolvedCover.videoEnabled);
  const [video1Url, setVideo1Url] = useState<string>(initialResolvedCover.slots[0].videoUrl);
  const [poster1Url, setPoster1Url] = useState<string>(initialResolvedCover.slots[0].posterUrl);
  const [video2Url, setVideo2Url] = useState<string>(initialResolvedCover.slots[1].videoUrl);
  const [poster2Url, setPoster2Url] = useState<string>(initialResolvedCover.slots[1].posterUrl);
  const [video3Url, setVideo3Url] = useState<string>(initialResolvedCover.slots[2].videoUrl);
  const [poster3Url, setPoster3Url] = useState<string>(initialResolvedCover.slots[2].posterUrl);

  const [overlayOpacity, setOverlayOpacity] = useState<number>(
    heroSection.settings?.overlayOpacity ?? hero.overlayOpacity ?? 0.72
  );
  const [overlayColor, setOverlayColor] = useState<'navy' | 'black' | 'darkBlue'>(
    (heroSection.settings?.overlayColor as any) ?? hero.overlayColor ?? 'navy'
  );

  // Status and feedback
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [uploadingVideo1, setUploadingVideo1] = useState(false);
  const [uploadingPoster1, setUploadingPoster1] = useState(false);
  const [uploadingVideo2, setUploadingVideo2] = useState(false);
  const [uploadingPoster2, setUploadingPoster2] = useState(false);
  const [uploadingVideo3, setUploadingVideo3] = useState(false);
  const [uploadingPoster3, setUploadingPoster3] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [uploadFeedback, setUploadFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(null);

  // Bengali Validation Messages for URLs
  const [video1ErrorBn, setVideo1ErrorBn] = useState<string | null>(null);
  const [video2ErrorBn, setVideo2ErrorBn] = useState<string | null>(null);
  const [video3ErrorBn, setVideo3ErrorBn] = useState<string | null>(null);

  const handleVideo1Change = (val: string) => {
    setVideo1Url(val);
    if (!val.trim()) {
      setVideo1ErrorBn(null);
      return;
    }
    const check = validateVideoUrl(val);
    if (!check.isValid) {
      setVideo1ErrorBn(check.errorBn || 'সঠিক ইউটিউব লিঙ্ক বা ভিডিও পাথ দিন।');
    } else {
      setVideo1ErrorBn(null);
    }
  };

  const handleVideo2Change = (val: string) => {
    setVideo2Url(val);
    if (!val.trim()) {
      setVideo2ErrorBn(null);
      return;
    }
    const check = validateVideoUrl(val);
    if (!check.isValid) {
      setVideo2ErrorBn(check.errorBn || 'সঠিক ইউটিউব লিঙ্ক বা ভিডিও পাথ দিন।');
    } else {
      setVideo2ErrorBn(null);
    }
  };

  const handleVideo3Change = (val: string) => {
    setVideo3Url(val);
    if (!val.trim()) {
      setVideo3ErrorBn(null);
      return;
    }
    const check = validateVideoUrl(val);
    if (!check.isValid) {
      setVideo3ErrorBn(check.errorBn || 'সঠিক ইউটিউব লিঙ্ক বা ভিডিও পাথ দিন।');
    } else {
      setVideo3ErrorBn(null);
    }
  };

  // Sync state whenever the authoritative sec-hero record refreshes from Supabase
  useEffect(() => {
    const resolved = resolvePublishedCoverMedia(heroSection, hero);
    setVideoEnabled(resolved.videoEnabled);
    setVideo1Url(resolved.slots[0].videoUrl);
    setPoster1Url(resolved.slots[0].posterUrl);
    setVideo2Url(resolved.slots[1].videoUrl);
    setPoster2Url(resolved.slots[1].posterUrl);
    setVideo3Url(resolved.slots[2].videoUrl);
    setPoster3Url(resolved.slots[2].posterUrl);
    setOverlayOpacity(heroSection.settings?.overlayOpacity ?? hero.overlayOpacity ?? 0.72);
    setOverlayColor((heroSection.settings?.overlayColor as any) ?? hero.overlayColor ?? 'navy');
  }, [
    heroSection.id,
    heroSection.updatedAt,
    heroSection.videoUrl,
    heroSection.video2Url,
    heroSection.video3Url,
    heroSection.posterImageUrl,
    heroSection.posterImage2Url,
    heroSection.posterImage3Url,
    hero.videoUrl,
    hero.video2Url,
    hero.video3Url
  ]);

  // Video 1 Upload Handler (versioned unique Supabase Storage path, remote upload required)
  const handleVideo1Upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingVideo1(true);
      setUploadFeedback(null);
      const customStoragePath = buildVersionedCoverStoragePath(1, 'video', file.name);
      const media = await uploadMediaItem(file, 'video', { customStoragePath, requireRemote: true });
      setVideo1Url(media.publicUrl || '');
      setVideo1ErrorBn(null);
      setVideoEnabled(true);
      setUploadFeedback({ type: 'success', message: 'Video 1 সফলভাবে Supabase Storage-এ আপলোড হয়েছে। লাইভ করতে নিচের Save বাটনে ক্লিক করুন।' });
      setTimeout(() => setUploadFeedback(null), 6000);
    } catch (err: any) {
      setUploadFeedback({ type: 'error', message: err?.message || 'Video 1 আপলোড করতে সমস্যা হয়েছে।' });
    } finally {
      setUploadingVideo1(false);
      e.target.value = '';
    }
  };

  // Poster 1 Upload Handler
  const handlePoster1Upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingPoster1(true);
      setUploadFeedback(null);
      const customStoragePath = buildVersionedCoverStoragePath(1, 'poster', file.name);
      const media = await uploadMediaItem(file, 'image', { customStoragePath, requireRemote: true });
      setPoster1Url(media.publicUrl || '');
      setUploadFeedback({ type: 'success', message: 'Poster 1 সফলভাবে আপলোড হয়েছে। লাইভ করতে Save বাটনে ক্লিক করুন।' });
      setTimeout(() => setUploadFeedback(null), 6000);
    } catch (err: any) {
      setUploadFeedback({ type: 'error', message: err?.message || 'Poster 1 আপলোড করতে সমস্যা হয়েছে।' });
    } finally {
      setUploadingPoster1(false);
      e.target.value = '';
    }
  };

  // Video 2 Upload Handler
  const handleVideo2Upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingVideo2(true);
      setUploadFeedback(null);
      const customStoragePath = buildVersionedCoverStoragePath(2, 'video', file.name);
      const media = await uploadMediaItem(file, 'video', { customStoragePath, requireRemote: true });
      setVideo2Url(media.publicUrl || '');
      setVideo2ErrorBn(null);
      setVideoEnabled(true);
      setUploadFeedback({ type: 'success', message: 'Video 2 সফলভাবে Supabase Storage-এ আপলোড হয়েছে। লাইভ করতে নিচের Save বাটনে ক্লিক করুন।' });
      setTimeout(() => setUploadFeedback(null), 6000);
    } catch (err: any) {
      setUploadFeedback({ type: 'error', message: err?.message || 'Video 2 আপলোড করতে সমস্যা হয়েছে।' });
    } finally {
      setUploadingVideo2(false);
      e.target.value = '';
    }
  };

  // Poster 2 Upload Handler
  const handlePoster2Upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingPoster2(true);
      setUploadFeedback(null);
      const customStoragePath = buildVersionedCoverStoragePath(2, 'poster', file.name);
      const media = await uploadMediaItem(file, 'image', { customStoragePath, requireRemote: true });
      setPoster2Url(media.publicUrl || '');
      setUploadFeedback({ type: 'success', message: 'Poster 2 সফলভাবে আপলোড হয়েছে। লাইভ করতে Save বাটনে ক্লিক করুন।' });
      setTimeout(() => setUploadFeedback(null), 6000);
    } catch (err: any) {
      setUploadFeedback({ type: 'error', message: err?.message || 'Poster 2 আপলোড করতে সমস্যা হয়েছে।' });
    } finally {
      setUploadingPoster2(false);
      e.target.value = '';
    }
  };

  // Video 3 Upload Handler
  const handleVideo3Upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingVideo3(true);
      setUploadFeedback(null);
      const customStoragePath = buildVersionedCoverStoragePath(3, 'video', file.name);
      const media = await uploadMediaItem(file, 'video', { customStoragePath, requireRemote: true });
      setVideo3Url(media.publicUrl || '');
      setVideo3ErrorBn(null);
      setVideoEnabled(true);
      setUploadFeedback({ type: 'success', message: 'Video 3 সফলভাবে Supabase Storage-এ আপলোড হয়েছে। লাইভ করতে নিচের Save বাটনে ক্লিক করুন।' });
      setTimeout(() => setUploadFeedback(null), 6000);
    } catch (err: any) {
      setUploadFeedback({ type: 'error', message: err?.message || 'Video 3 আপলোড করতে সমস্যা হয়েছে।' });
    } finally {
      setUploadingVideo3(false);
      e.target.value = '';
    }
  };

  // Poster 3 Upload Handler
  const handlePoster3Upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingPoster3(true);
      setUploadFeedback(null);
      const customStoragePath = buildVersionedCoverStoragePath(3, 'poster', file.name);
      const media = await uploadMediaItem(file, 'image', { customStoragePath, requireRemote: true });
      setPoster3Url(media.publicUrl || '');
      setUploadFeedback({ type: 'success', message: 'Poster 3 সফলভাবে আপলোড হয়েছে। লাইভ করতে Save বাটনে ক্লিক করুন।' });
      setTimeout(() => setUploadFeedback(null), 6000);
    } catch (err: any) {
      setUploadFeedback({ type: 'error', message: err?.message || 'Poster 3 আপলোড করতে সমস্যা হয়েছে।' });
    } finally {
      setUploadingPoster3(false);
      e.target.value = '';
    }
  };

  // Save All 3 Cover Slots & Posters authoritatively to Supabase homepage_sections (sec-hero)
  const handleSaveHeroVideo = async () => {
    try {
      setSaving(true);
      setSavedSuccess(false);
      setUploadFeedback(null);

      const cleanV1 = sanitizePublishedMediaUrl(video1Url);
      const cleanV2 = sanitizePublishedMediaUrl(video2Url);
      const cleanV3 = sanitizePublishedMediaUrl(video3Url);
      const cleanP1 = sanitizePublishedMediaUrl(poster1Url);
      const cleanP2 = sanitizePublishedMediaUrl(poster2Url);
      const cleanP3 = sanitizePublishedMediaUrl(poster3Url);

      // Validate each non-empty video URL (empty slots are permitted and omitted on public homepage)
      if (cleanV1) {
        const v1Check = validateVideoUrl(cleanV1);
        if (!v1Check.isValid) {
          setVideo1ErrorBn(v1Check.errorBn || 'কভার কলাম ১ (ভিডিও ১) এর লিঙ্কটি সঠিক নয়।');
          setUploadFeedback({ type: 'error', message: `কভার কলাম ১ (ভিডিও ১): ${v1Check.errorBn}` });
          setSaving(false);
          return;
        }
      }
      setVideo1ErrorBn(null);

      if (cleanV2) {
        const v2Check = validateVideoUrl(cleanV2);
        if (!v2Check.isValid) {
          setVideo2ErrorBn(v2Check.errorBn || 'কভার কলাম ২ (ভিডিও ২) এর লিঙ্কটি সঠিক নয়।');
          setUploadFeedback({ type: 'error', message: `কভার কলাম ২ (ভিডিও ২): ${v2Check.errorBn}` });
          setSaving(false);
          return;
        }
      }
      setVideo2ErrorBn(null);

      if (cleanV3) {
        const v3Check = validateVideoUrl(cleanV3);
        if (!v3Check.isValid) {
          setVideo3ErrorBn(v3Check.errorBn || 'কভার কলাম ৩ (ভিডিও ৩) এর লিঙ্কটি সঠিক নয়।');
          setUploadFeedback({ type: 'error', message: `কভার কলাম ৩ (ভিডিও ৩): ${v3Check.errorBn}` });
          setSaving(false);
          return;
        }
      }
      setVideo3ErrorBn(null);

      // 1. Authoritative write to public.homepage_sections (row id = 'sec-hero')
      const ytId1 = cleanV1 ? extractYouTubeId(cleanV1) : null;

      const updatedHeroSection: HomepageSection = {
        ...heroSection,
        id: 'sec-hero',
        sectionKey: 'hero',
        sectionType: 'hero',
        videoUrl: cleanV1 || undefined,
        video2Url: cleanV2 || undefined,
        mobileVideoUrl: cleanV2 || undefined,
        video3Url: cleanV3 || undefined,
        posterImageUrl: cleanP1 || undefined,
        posterImage2Url: cleanP2 || undefined,
        posterImage3Url: cleanP3 || undefined,
        mediaType: ytId1 ? 'youtube' : (cleanV1 ? 'video' : 'none'),
        youtubeUrl: ytId1 ? cleanV1 : undefined,
        youtubeVideoId: ytId1 || undefined,
        content: {
          ...(heroSection.content || {}),
          coverMediaManaged: true,
          video1Url: cleanV1 || null,
          video2Url: cleanV2 || null,
          video3Url: cleanV3 || null,
          mobileVideoUrl: cleanV2 || null,
          posterImage1Url: cleanP1 || null,
          posterImage2Url: cleanP2 || null,
          posterImage3Url: cleanP3 || null
        },
        settings: {
          ...(heroSection.settings || {}),
          coverMediaManaged: true,
          videoEnabled,
          overlayOpacity: Number(overlayOpacity),
          overlayColor,
          video1Url: cleanV1 || null,
          video2Url: cleanV2 || null,
          video3Url: cleanV3 || null,
          mobileVideoUrl: cleanV2 || null,
          posterImage1Url: cleanP1 || null,
          posterImage2Url: cleanP2 || null,
          posterImage3Url: cleanP3 || null
        }
      };

      const cmsSaved = await updateSection(updatedHeroSection);
      if (!cmsSaved) {
        throw new Error('Supabase ডেটাবেজে (homepage_sections) কভার মিডিয়া সংরক্ষণ নিশ্চিত হয়নি। অনুগ্রহ করে অ্যাডমিন সেশন ও ইন্টারনেট সংযোগ চেক করে পুনরায় চেষ্টা করুন।');
      }

      // 2. Keep legacy site_settings & storage registry mirrored with identical values (including cleared empty slots)
      await updateHeroVideoConfig({
        videoEnabled,
        videoUrl: cleanV1,
        video2Url: cleanV2,
        mobileVideoUrl: cleanV2,
        video3Url: cleanV3,
        posterImageUrl: cleanP1,
        posterImage2Url: cleanP2,
        posterImage3Url: cleanP3,
        overlayOpacity: Number(overlayOpacity),
        overlayColor
      });

      await persistHeroVideosToCentralRegistry({
        video1Url: cleanV1,
        video2Url: cleanV2,
        video3Url: cleanV3,
        poster1Url: cleanP1,
        poster2Url: cleanP2,
        poster3Url: cleanP3
      });

      // 3. Invalidate server SSR/LKG cache so incognito/fresh browsers receive the updated slots immediately
      await invalidateServerSeoCache().catch(() => {});

      // 4. Log audit event
      await recordAuditLog(
        adminUser?.email || 'admin@sunviloz.com',
        'Updated Cover Tri-Videos',
        'HeroSection',
        'sec-hero',
        `Cover Slots Saved: V1=${cleanV1 ? cleanV1.slice(0, 35) : '(cleared)'}, V2=${cleanV2 ? cleanV2.slice(0, 35) : '(cleared)'}, V3=${cleanV3 ? cleanV3.slice(0, 35) : '(cleared)'}`
      );

      // 5. Sync local inputs and global config context
      setVideo1Url(cleanV1);
      setVideo2Url(cleanV2);
      setVideo3Url(cleanV3);
      setPoster1Url(cleanP1);
      setPoster2Url(cleanP2);
      setPoster3Url(cleanP3);
      refreshConfig();

      setSavedSuccess(true);
      setUploadFeedback({ type: 'success', message: '৩টি কভার স্লট ও পোস্টার সফলভাবে Supabase ডেটাবেজে সংরক্ষিত এবং লাইভ ক্যাশ রিফ্রেশ হয়েছে!' });
      setTimeout(() => {
        setSavedSuccess(false);
      }, 5000);
    } catch (error: any) {
      setUploadFeedback({
        type: 'error',
        message: error?.message || 'ভিডিও সংরক্ষণের সময় সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
      });
    } finally {
      setSaving(false);
    }
  };

  // Active slots computed identically to the public Hero.tsx for live Admin previews
  const previewActiveSlots = (videoEnabled
    ? [
        { slot: 1 as const, label: '১. ছাদের পানির ট্যাংক ক্লিনিং', shortLabel: 'V1: ছাদ', borderClass: 'border-cyan-500/40', badgeClass: 'text-cyan-300', videoUrl: sanitizePublishedMediaUrl(video1Url), posterUrl: sanitizePublishedMediaUrl(poster1Url) },
        { slot: 2 as const, label: '২. আন্ডারগ্রাউন্ড রিজার্ভার ও স্লাজ উত্তোলন', shortLabel: 'V2: রিজার্ভার', borderClass: 'border-blue-500/40', badgeClass: 'text-blue-300', videoUrl: sanitizePublishedMediaUrl(video2Url), posterUrl: sanitizePublishedMediaUrl(poster2Url) },
        { slot: 3 as const, label: '৩. পানির পাইপলাইন ফ্লাশিং ও ওয়াশ', shortLabel: 'V3: পাইপলাইন', borderClass: 'border-emerald-500/40', badgeClass: 'text-emerald-300', videoUrl: sanitizePublishedMediaUrl(video3Url), posterUrl: sanitizePublishedMediaUrl(poster3Url) }
      ].filter((s) => Boolean(s.videoUrl || s.posterUrl))
    : []);

  return (
    <div className="space-y-6">
      {/* ------------------------------------------------------------- */}
      {/* BREADCRUMB NAVIGATION: Customize → Homepage → Hero Section */}
      {/* ------------------------------------------------------------- */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div>
          <nav className="flex items-center space-x-2 text-xs text-slate-400 mb-1">
            <span className="hover:text-slate-200">Customize</span>
            <span>&gt;</span>
            <span className="hover:text-slate-200">Homepage</span>
            <span>&gt;</span>
            <span className="text-blue-400 font-semibold">Hero Section</span>
          </nav>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Video className="w-5 h-5 text-blue-400" />
            <span>Customize Homepage &amp; Hero Background Video</span>
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Configure full-width cleaning service background video, poster fallback, dark navy overlay, and mobile responsiveness.
          </p>
        </div>

        {/* Sub-tabs switch */}
        <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
          <button
            onClick={() => setActiveSubSection('hero')}
            className={`px-3 py-1.5 rounded-md font-medium transition-all ${
              activeSubSection === 'hero'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Hero Video Settings
          </button>
          <button
            onClick={() => setActiveSubSection('offers')}
            className={`px-3 py-1.5 rounded-md font-medium transition-all ${
              activeSubSection === 'offers'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Running Special Offers
          </button>
          <button
            onClick={() => setActiveSubSection('images')}
            className={`px-3 py-1.5 rounded-md font-medium transition-all flex items-center gap-1.5 ${
              activeSubSection === 'images'
                ? 'bg-cyan-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Camera className="w-3.5 h-3.5 text-cyan-400" />
            <span>ছবি পরিবর্তন (Images)</span>
          </button>
          <button
            onClick={() => setActiveSubSection('preview')}
            className={`px-3 py-1.5 rounded-md font-medium transition-all ${
              activeSubSection === 'preview'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Live Visual Preview
          </button>
        </div>
      </div>

      {savedSuccess && (
        <div className="bg-emerald-950/80 border border-emerald-600 text-emerald-200 p-4 rounded-xl flex items-center justify-between animate-fadeIn">
          <div className="flex items-center space-x-3">
            <Check className="w-5 h-5 text-emerald-400" />
            <div>
              <p className="font-semibold text-sm">Hero Video Settings Saved Successfully!</p>
              <p className="text-xs text-emerald-300/80">Settings have been loaded into database/storage. Homepage hero is now updated.</p>
            </div>
          </div>
          <button
            onClick={() => window.open('/', '_blank')}
            className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-medium rounded-lg flex items-center gap-1.5"
          >
            <span>View Homepage</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* HERO VIDEO CUSTOMIZE CONTROLS */}
      {/* ------------------------------------------------------------- */}
      {activeSubSection === 'hero' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Main settings form */}
          <div className="lg:col-span-8 space-y-6">
            
            {/* 1. Video Enable / Disable Switch */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-white flex items-center gap-2">
                    <FileVideo className="w-5 h-5 text-blue-400" />
                    <span>Hero Background Video Status</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    When enabled, the full-width cleaning service video plays muted in a loop behind the hero content.
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={videoEnabled}
                    onChange={(e) => setVideoEnabled(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-12 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>

              {uploadFeedback && (
                <div 
                  className={`mt-4 p-3 rounded-lg text-xs flex items-center justify-between gap-2 shadow-md animate-fadeIn ${
                    uploadFeedback.type === 'error'
                      ? 'bg-red-950/80 border border-red-700 text-red-200'
                      : 'bg-emerald-950/80 border border-emerald-600 text-emerald-200'
                  }`}
                  role="alert"
                >
                  <div className="flex items-center gap-2">
                    {uploadFeedback.type === 'error' ? (
                      <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                    )}
                    <span className="font-medium">{uploadFeedback.message}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setUploadFeedback(null)}
                    className="text-slate-400 hover:text-white p-1 rounded hover:bg-white/10"
                    aria-label="Dismiss message"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {!videoEnabled && (
                <div className="mt-4 p-3 bg-amber-950/40 border border-amber-800/60 rounded-lg text-xs text-amber-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>Video is disabled. The Poster / Fallback image will be shown on the homepage hero instead.</span>
                </div>
              )}
            </div>

            {/* ========================================================= */}
            {/* 2. COVER VIDEO 1: ছাদের পানির ট্যাংক ক্লিনিং */}
            {/* ========================================================= */}
            <div className="bg-slate-900 border border-cyan-800/60 rounded-xl p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between border-b border-slate-800 pb-3 gap-2">
                <div className="flex items-center space-x-2">
                  <span className="w-6 h-6 rounded-full bg-cyan-950 border border-cyan-500/60 text-cyan-300 text-xs font-bold flex items-center justify-center">
                    ১
                  </span>
                  <div>
                    <h3 className="text-base font-semibold text-white">ভিডিও ১: ছাদের পানির ট্যাংক ক্লিনিং</h3>
                    <p className="text-[11px] text-cyan-300/80">Video 1: Rooftop Tank Cleaning (150-Bar Rotary Jet)</p>
                  </div>
                </div>
                <span className="text-xs bg-cyan-950 text-cyan-300 border border-cyan-800/80 px-2.5 py-1 rounded-md font-medium">
                  কভার কলাম ১ (বামপাশে)
                </span>
              </div>

              {/* Video 1 URL */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-300">
                    Video 1 URL (YouTube লিঙ্ক অথবা সরাসরি MP4 / WebM লিঙ্ক)
                  </label>
                  {extractYouTubeId(video1Url) && (
                    <span className="text-[11px] text-red-400 font-semibold flex items-center gap-1 bg-red-950/80 px-2 py-0.5 rounded border border-red-800/60">
                      🔴 YouTube Detected ({extractYouTubeId(video1Url)})
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={video1Url}
                    onChange={(e) => handleVideo1Change(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=... বা Supabase Storage MP4 লিঙ্ক"
                    className={`flex-1 bg-slate-950 border rounded-lg px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none font-mono ${
                      video1ErrorBn ? 'border-red-500 focus:border-red-400' : 'border-slate-700 focus:border-cyan-500'
                    }`}
                  />
                  {video1Url && (
                    <button
                      type="button"
                      onClick={() => {
                        setVideo1Url('');
                        setVideo1ErrorBn(null);
                      }}
                      className="p-2 text-red-400 hover:text-red-300 hover:bg-slate-800 rounded-lg border border-slate-700 transition-colors"
                      title="Clear Video 1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Video 1 Bengali Validation Error */}
                {video1ErrorBn && (
                  <div className="mt-2 p-2 bg-red-950/80 border border-red-700 text-red-200 text-xs rounded-lg flex items-center gap-1.5 animate-fadeIn">
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                    <span>{video1ErrorBn}</span>
                  </div>
                )}

                {/* Instant YouTube Preview Thumbnail */}
                {extractYouTubeId(video1Url) && (
                  <div className="mt-2 p-2.5 rounded-lg bg-slate-950/90 border border-red-900/60 flex items-center gap-3">
                    <img 
                      src={`https://img.youtube.com/vi/${extractYouTubeId(video1Url)}/hqdefault.jpg`} 
                      alt="YouTube preview 1"
                      className="w-16 h-10 object-cover rounded border border-slate-800 shrink-0"
                    />
                    <div className="flex-1 min-w-0 text-xs">
                      <div className="font-semibold text-white truncate">▶ YouTube Video 1 Connected</div>
                      <div className="text-[11px] text-emerald-400">✓ Ready for Hero Column 1</div>
                    </div>
                  </div>
                )}
              </div>

              {/* Video 1 File Upload & Clear Slot */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <label className="cursor-pointer px-3.5 py-2 bg-cyan-700 hover:bg-cyan-600 text-white text-xs font-semibold rounded-lg flex items-center gap-2 shadow-sm transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingVideo1 ? 'ভিডিও আপলোড হচ্ছে...' : 'নতুন ভিডিও ১ আপলোড করুন'}</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/ogg,video/quicktime,video/*"
                    onChange={handleVideo1Upload}
                    disabled={uploadingVideo1}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setVideo1Url('');
                    setPoster1Url('');
                    setVideo1ErrorBn(null);
                  }}
                  className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium rounded-lg flex items-center gap-1.5 border border-slate-700 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>স্লট ১ ফাঁকা করুন</span>
                </button>
              </div>

              {/* Video 1 Poster / Fallback Image */}
              <div className="pt-2 border-t border-slate-800/80">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  ভিডিও ১ পোস্টার ছবি (Cover Poster Image)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={poster1Url}
                    onChange={(e) => setPoster1Url(e.target.value)}
                    placeholder="https://... (আপলোড করা পোস্টার ছবির লিঙ্ক)"
                    className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 font-mono"
                  />
                  {poster1Url && (
                    <button
                      type="button"
                      onClick={() => setPoster1Url('')}
                      className="p-1.5 text-red-400 hover:text-red-300 hover:bg-slate-800 rounded-lg border border-slate-700 transition-colors"
                      title="Clear Poster 1"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <label className="cursor-pointer px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg flex items-center gap-1.5 border border-slate-700 shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingPoster1 ? 'আপলোড...' : 'পোস্টার ১ আপলোড'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePoster1Upload}
                      disabled={uploadingPoster1}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* ========================================================= */}
            {/* 3. COVER VIDEO 2: আন্ডারগ্রাউন্ড রিজার্ভার ও স্লাজ উত্তোলন */}
            {/* ========================================================= */}
            <div className="bg-slate-900 border border-blue-800/60 rounded-xl p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between border-b border-slate-800 pb-3 gap-2">
                <div className="flex items-center space-x-2">
                  <span className="w-6 h-6 rounded-full bg-blue-950 border border-blue-500/60 text-blue-300 text-xs font-bold flex items-center justify-center">
                    ২
                  </span>
                  <div>
                    <h3 className="text-base font-semibold text-white">ভিডিও ২: আন্ডারগ্রাউন্ড রিজার্ভার ও স্লাজ উত্তোলন</h3>
                    <p className="text-[11px] text-blue-300/80">Video 2: Underground Reservoir &amp; Sludge Extraction</p>
                  </div>
                </div>
                <span className="text-xs bg-blue-950 text-blue-300 border border-blue-800/80 px-2.5 py-1 rounded-md font-medium">
                  কভার কলাম ২ (মাঝখানে)
                </span>
              </div>

              {/* Video 2 URL */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-300">
                    Video 2 URL (YouTube লিঙ্ক অথবা সরাসরি MP4 / WebM লিঙ্ক)
                  </label>
                  {extractYouTubeId(video2Url) && (
                    <span className="text-[11px] text-red-400 font-semibold flex items-center gap-1 bg-red-950/80 px-2 py-0.5 rounded border border-red-800/60">
                      🔴 YouTube Detected ({extractYouTubeId(video2Url)})
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={video2Url}
                    onChange={(e) => handleVideo2Change(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=... বা Supabase Storage MP4 লিঙ্ক"
                    className={`flex-1 bg-slate-950 border rounded-lg px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none font-mono ${
                      video2ErrorBn ? 'border-red-500 focus:border-red-400' : 'border-slate-700 focus:border-blue-500'
                    }`}
                  />
                  {video2Url && (
                    <button
                      type="button"
                      onClick={() => {
                        setVideo2Url('');
                        setVideo2ErrorBn(null);
                      }}
                      className="p-2 text-red-400 hover:text-red-300 hover:bg-slate-800 rounded-lg border border-slate-700 transition-colors"
                      title="Clear Video 2"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Video 2 Bengali Validation Error */}
                {video2ErrorBn && (
                  <div className="mt-2 p-2 bg-red-950/80 border border-red-700 text-red-200 text-xs rounded-lg flex items-center gap-1.5 animate-fadeIn">
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                    <span>{video2ErrorBn}</span>
                  </div>
                )}

                {/* Instant YouTube Preview Thumbnail */}
                {extractYouTubeId(video2Url) && (
                  <div className="mt-2 p-2.5 rounded-lg bg-slate-950/90 border border-red-900/60 flex items-center gap-3">
                    <img 
                      src={`https://img.youtube.com/vi/${extractYouTubeId(video2Url)}/hqdefault.jpg`} 
                      alt="YouTube preview 2"
                      className="w-16 h-10 object-cover rounded border border-slate-800 shrink-0"
                    />
                    <div className="flex-1 min-w-0 text-xs">
                      <div className="font-semibold text-white truncate">▶ YouTube Video 2 Connected</div>
                      <div className="text-[11px] text-emerald-400">✓ Ready for Hero Column 2</div>
                    </div>
                  </div>
                )}
              </div>

              {/* Video 2 File Upload & Clear Slot */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <label className="cursor-pointer px-3.5 py-2 bg-blue-700 hover:bg-blue-600 text-white text-xs font-semibold rounded-lg flex items-center gap-2 shadow-sm transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingVideo2 ? 'ভিডিও আপলোড হচ্ছে...' : 'নতুন ভিডিও ২ আপলোড করুন'}</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/ogg,video/quicktime,video/*"
                    onChange={handleVideo2Upload}
                    disabled={uploadingVideo2}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setVideo2Url('');
                    setPoster2Url('');
                    setVideo2ErrorBn(null);
                  }}
                  className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium rounded-lg flex items-center gap-1.5 border border-slate-700 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>স্লট ২ ফাঁকা করুন</span>
                </button>
              </div>

              {/* Video 2 Poster / Fallback Image */}
              <div className="pt-2 border-t border-slate-800/80">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  ভিডিও ২ পোস্টার ছবি (Cover Poster Image)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={poster2Url}
                    onChange={(e) => setPoster2Url(e.target.value)}
                    placeholder="https://... (আপলোড করা পোস্টার ছবির লিঙ্ক)"
                    className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 font-mono"
                  />
                  {poster2Url && (
                    <button
                      type="button"
                      onClick={() => setPoster2Url('')}
                      className="p-1.5 text-red-400 hover:text-red-300 hover:bg-slate-800 rounded-lg border border-slate-700 transition-colors"
                      title="Clear Poster 2"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <label className="cursor-pointer px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg flex items-center gap-1.5 border border-slate-700 shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingPoster2 ? 'আপলোড...' : 'পোস্টার ২ আপলোড'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePoster2Upload}
                      disabled={uploadingPoster2}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* ========================================================= */}
            {/* 4. COVER VIDEO 3: পানির পাইপলাইন ফ্লাশিং ও ওয়াশ */}
            {/* ========================================================= */}
            <div className="bg-slate-900 border border-emerald-800/60 rounded-xl p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between border-b border-slate-800 pb-3 gap-2">
                <div className="flex items-center space-x-2">
                  <span className="w-6 h-6 rounded-full bg-emerald-950 border border-emerald-500/60 text-emerald-300 text-xs font-bold flex items-center justify-center">
                    ৩
                  </span>
                  <div>
                    <h3 className="text-base font-semibold text-white">ভিডিও ৩: পানির পাইপলাইন ফ্লাশিং ও ওয়াশ</h3>
                    <p className="text-[11px] text-emerald-300/80">Video 3: Pipeline Descaling &amp; Hydro-Pulse Wash</p>
                  </div>
                </div>
                <span className="text-xs bg-emerald-950 text-emerald-300 border border-emerald-800/80 px-2.5 py-1 rounded-md font-medium">
                  কভার কলাম ৩ (ডানপাশে)
                </span>
              </div>

              {/* Video 3 URL */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-300">
                    Video 3 URL (YouTube লিঙ্ক অথবা সরাসরি MP4 / WebM লিঙ্ক)
                  </label>
                  {extractYouTubeId(video3Url) && (
                    <span className="text-[11px] text-red-400 font-semibold flex items-center gap-1 bg-red-950/80 px-2 py-0.5 rounded border border-red-800/60">
                      🔴 YouTube Detected ({extractYouTubeId(video3Url)})
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={video3Url}
                    onChange={(e) => handleVideo3Change(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=... বা Supabase Storage MP4 লিঙ্ক"
                    className={`flex-1 bg-slate-950 border rounded-lg px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none font-mono ${
                      video3ErrorBn ? 'border-red-500 focus:border-red-400' : 'border-slate-700 focus:border-emerald-500'
                    }`}
                  />
                  {video3Url && (
                    <button
                      type="button"
                      onClick={() => {
                        setVideo3Url('');
                        setVideo3ErrorBn(null);
                      }}
                      className="p-2 text-red-400 hover:text-red-300 hover:bg-slate-800 rounded-lg border border-slate-700 transition-colors"
                      title="Clear Video 3"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Video 3 Bengali Validation Error */}
                {video3ErrorBn && (
                  <div className="mt-2 p-2 bg-red-950/80 border border-red-700 text-red-200 text-xs rounded-lg flex items-center gap-1.5 animate-fadeIn">
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                    <span>{video3ErrorBn}</span>
                  </div>
                )}

                {/* Instant YouTube Preview Thumbnail */}
                {extractYouTubeId(video3Url) && (
                  <div className="mt-2 p-2.5 rounded-lg bg-slate-950/90 border border-red-900/60 flex items-center gap-3">
                    <img 
                      src={`https://img.youtube.com/vi/${extractYouTubeId(video3Url)}/hqdefault.jpg`} 
                      alt="YouTube preview 3"
                      className="w-16 h-10 object-cover rounded border border-slate-800 shrink-0"
                    />
                    <div className="flex-1 min-w-0 text-xs">
                      <div className="font-semibold text-white truncate">▶ YouTube Video 3 Connected</div>
                      <div className="text-[11px] text-emerald-400">✓ Ready for Hero Column 3</div>
                    </div>
                  </div>
                )}
              </div>

              {/* Video 3 File Upload & Clear Slot */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <label className="cursor-pointer px-3.5 py-2 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold rounded-lg flex items-center gap-2 shadow-sm transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingVideo3 ? 'ভিডিও আপলোড হচ্ছে...' : 'নতুন ভিডিও ৩ আপলোড করুন'}</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/ogg,video/quicktime,video/*"
                    onChange={handleVideo3Upload}
                    disabled={uploadingVideo3}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setVideo3Url('');
                    setPoster3Url('');
                    setVideo3ErrorBn(null);
                  }}
                  className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium rounded-lg flex items-center gap-1.5 border border-slate-700 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>স্লট ৩ ফাঁকা করুন</span>
                </button>
              </div>

              {/* Video 3 Poster / Fallback Image */}
              <div className="pt-2 border-t border-slate-800/80">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  ভিডিও ৩ পোস্টার ছবি (Cover Poster Image)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={poster3Url}
                    onChange={(e) => setPoster3Url(e.target.value)}
                    placeholder="https://... (আপলোড করা পোস্টার ছবির লিঙ্ক)"
                    className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-mono"
                  />
                  {poster3Url && (
                    <button
                      type="button"
                      onClick={() => setPoster3Url('')}
                      className="p-1.5 text-red-400 hover:text-red-300 hover:bg-slate-800 rounded-lg border border-slate-700 transition-colors"
                      title="Clear Poster 3"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <label className="cursor-pointer px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg flex items-center gap-1.5 border border-slate-700 shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingPoster3 ? 'আপলোড...' : 'পোস্টার ৩ আপলোড'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePoster3Upload}
                      disabled={uploadingPoster3}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="text-xs text-slate-400">
                সংরক্ষিত স্লটগুলো সরাসরি Supabase (homepage_sections) থেকে সকল ব্রাউজারে সমানভাবে দেখাবে। ফাঁকা স্লট ওয়েবসাইট থেকে বাদ থাকবে।
              </div>
              <button
                type="button"
                onClick={handleSaveHeroVideo}
                disabled={saving}
                className="px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm rounded-xl shadow-lg shadow-blue-600/30 transition-all flex items-center gap-2 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'ডেটাবেজে সেভ হচ্ছে...' : 'কভার স্লট সংরক্ষণ করুন (Save Cover Slots)'}</span>
              </button>
            </div>
          </div>

          {/* Right column: Live Real-Time Cover Preview */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm sticky top-20">
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-800">
                <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-blue-400" />
                  <span>কভার লাইভ প্রিভিউ ({previewActiveSlots.length}/৩ স্লট)</span>
                </span>
                <div className="flex items-center gap-1 bg-slate-950 p-0.5 rounded border border-slate-800 text-[10px]">
                  <button
                    onClick={() => setPreviewDevice('desktop')}
                    className={`px-2 py-0.5 rounded transition-all ${previewDevice === 'desktop' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}
                  >
                    Desktop
                  </button>
                  <button
                    onClick={() => setPreviewDevice('mobile')}
                    className={`px-2 py-0.5 rounded transition-all ${previewDevice === 'mobile' ? 'bg-blue-600 text-white' : 'text-slate-400'}`}
                  >
                    Mobile
                  </button>
                </div>
              </div>

              {/* Active Cover Slots Container (empty slots are omitted exactly as on live homepage) */}
              <div className="bg-[#123047] p-2 sm:p-2.5 rounded-lg border border-slate-700">
                {previewActiveSlots.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    কোনো কভার ভিডিও/পোস্টার কনফিগার করা নেই। পাবলিক হোমপেজে কভার স্ট্রিপ বাদ থাকবে।
                  </div>
                ) : (
                  <div
                    className={
                      previewDevice === 'desktop'
                        ? previewActiveSlots.length === 3
                          ? 'grid grid-cols-3 gap-1.5'
                          : previewActiveSlots.length === 2
                            ? 'grid grid-cols-2 gap-1.5'
                            : 'grid grid-cols-1 gap-1.5'
                        : 'grid grid-cols-1 gap-1.5'
                    }
                  >
                    {previewActiveSlots.map((item) => {
                      const ytId = extractYouTubeId(item.videoUrl);
                      return (
                        <div key={item.slot} className={`w-full aspect-video rounded overflow-hidden bg-black relative border ${item.borderClass}`}>
                          {ytId ? (
                            <img
                              src={item.posterUrl || `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`}
                              alt={item.shortLabel}
                              className="w-full h-full object-contain bg-black"
                            />
                          ) : item.videoUrl ? (
                            <video
                              key={item.videoUrl}
                              src={item.videoUrl}
                              poster={item.posterUrl || undefined}
                              muted
                              loop
                              playsInline
                              preload="metadata"
                              className="w-full h-full object-contain bg-black pointer-events-none"
                            />
                          ) : (
                            <img
                              src={item.posterUrl}
                              alt={item.shortLabel}
                              className="w-full h-full object-contain bg-black"
                            />
                          )}
                          <div className={`absolute top-1 left-1 bg-black/75 text-[9px] ${item.badgeClass} px-1 py-0.5 rounded font-mono`}>
                            {item.shortLabel}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Status details */}
              <div className="mt-3 pt-3 border-t border-slate-800 text-[11px] space-y-1.5 text-slate-400">
                <div className="flex justify-between">
                  <span>কভার ভিডিও স্ট্যাটাস:</span>
                  <span className={videoEnabled ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
                    {videoEnabled ? `Active (${previewActiveSlots.length} configured)` : 'Disabled'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>লেআউট মোড:</span>
                  <span className="text-white font-medium">{previewActiveSlots.length} কলাম (ডেস্কটপ) / ১ কলাম (মোবাইল)</span>
                </div>
                <div className="flex justify-between items-center text-[10px]">
                  <span className="truncate max-w-[120px]">স্লট ১:</span>
                  <span className="text-cyan-300 font-mono truncate max-w-[180px]">{video1Url ? video1Url.split('/').pop() : (poster1Url ? 'Poster only' : 'Empty (omitted)')}</span>
                </div>
                <div className="flex justify-between items-center text-[10px]">
                  <span className="truncate max-w-[120px]">স্লট ২:</span>
                  <span className="text-blue-300 font-mono truncate max-w-[180px]">{video2Url ? video2Url.split('/').pop() : (poster2Url ? 'Poster only' : 'Empty (omitted)')}</span>
                </div>
                <div className="flex justify-between items-center text-[10px]">
                  <span className="truncate max-w-[120px]">স্লট ৩:</span>
                  <span className="text-emerald-300 font-mono truncate max-w-[180px]">{video3Url ? video3Url.split('/').pop() : (poster3Url ? 'Poster only' : 'Empty (omitted)')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* RUNNING SPECIAL OFFERS MANAGEMENT TAB */}
      {/* ------------------------------------------------------------- */}
      {activeSubSection === 'offers' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <span>Running Special Offers (চলমান বিশেষ অফার ও প্যাকেজ)</span>
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Manage the horizontally running promotional ticker displayed directly beneath the Hero section.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    saveSpecialOffers(DEFAULT_SPECIAL_OFFERS);
                    setOffersList(DEFAULT_SPECIAL_OFFERS);
                    setOffersSaved(true);
                    setTimeout(() => setOffersSaved(false), 3000);
                  }}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded-lg border border-slate-700 transition-colors"
                >
                  Reset to Defaults
                </button>
              </div>
            </div>

            {offersSaved && (
              <div className="p-3 bg-emerald-950/80 border border-emerald-600 text-emerald-200 text-xs rounded-lg flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400" />
                <span>Special Offers updated successfully! The homepage ticker is now live with your changes.</span>
              </div>
            )}

            {/* Existing Offers List */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                Current Ticker Messages ({offersList.length})
              </h3>

              {offersList.map((offer, idx) => (
                <div 
                  key={offer.id} 
                  className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    offer.isActive 
                      ? 'bg-slate-950 border-slate-800 hover:border-slate-700' 
                      : 'bg-slate-950/50 border-slate-900 opacity-60'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-slate-500">#{idx + 1}</span>
                      {offer.badgeBn && (
                        <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 text-[10px] font-bold border border-blue-500/30">
                          {offer.badgeBn}
                        </span>
                      )}
                      <span className="text-sm font-semibold text-white">{offer.titleBn}</span>
                    </div>
                    <div className="text-xs text-slate-400 pl-6">
                      <span>{offer.titleEn}</span>
                      <span className="mx-2">•</span>
                      <span className="text-blue-400 font-mono">{offer.linkUrl}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    {/* Toggle Active Button */}
                    <button
                      type="button"
                      onClick={() => {
                        const updated = offersList.map(o => o.id === offer.id ? { ...o, isActive: !o.isActive } : o);
                        setOffersList(updated);
                        saveSpecialOffers(updated);
                        setOffersSaved(true);
                        setTimeout(() => setOffersSaved(false), 3000);
                      }}
                      className={`px-2.5 py-1 text-xs rounded-md font-medium border transition-colors ${
                        offer.isActive 
                          ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300 hover:bg-emerald-900/60' 
                          : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {offer.isActive ? 'Active' : 'Inactive'}
                    </button>

                    {/* Move Up */}
                    {idx > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const copy = [...offersList];
                          const temp = copy[idx - 1];
                          copy[idx - 1] = copy[idx];
                          copy[idx] = temp;
                          const reindexed = copy.map((o, i) => ({ ...o, sortOrder: i + 1 }));
                          setOffersList(reindexed);
                          saveSpecialOffers(reindexed);
                        }}
                        className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded border border-slate-700"
                        title="Move Up"
                      >
                        ↑
                      </button>
                    )}

                    {/* Move Down */}
                    {idx < offersList.length - 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          const copy = [...offersList];
                          const temp = copy[idx + 1];
                          copy[idx + 1] = copy[idx];
                          copy[idx] = temp;
                          const reindexed = copy.map((o, i) => ({ ...o, sortOrder: i + 1 }));
                          setOffersList(reindexed);
                          saveSpecialOffers(reindexed);
                        }}
                        className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded border border-slate-700"
                        title="Move Down"
                      >
                        ↓
                      </button>
                    )}

                    {/* Delete */}
                    <button
                      type="button"
                      onClick={() => {
                        const updated = offersList.filter(o => o.id !== offer.id);
                        setOffersList(updated);
                        saveSpecialOffers(updated);
                        setOffersSaved(true);
                        setTimeout(() => setOffersSaved(false), 3000);
                      }}
                      className="p-1.5 bg-red-950/50 hover:bg-red-900/60 text-red-300 text-xs rounded border border-red-800 transition-colors"
                      title="Delete Offer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Add New Offer Form */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 space-y-4 mt-6">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <span>Add New Promotional Message / Offer</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">Message in Bengali (বাংলা বার্তা) *</label>
                  <input
                    type="text"
                    value={newOfferBn}
                    onChange={(e) => setNewOfferBn(e.target.value)}
                    placeholder="উদাঃ পানির ট্যাংক পরিষ্কার সার্ভিসের জন্য বিশেষ প্যাকেজ সুবিধা"
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">Message in English *</label>
                  <input
                    type="text"
                    value={newOfferEn}
                    onChange={(e) => setNewOfferEn(e.target.value)}
                    placeholder="e.g. Special Package Offers on Water Tank Cleaning Service"
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">Badge Label (Bangla)</label>
                  <input
                    type="text"
                    value={newOfferBadgeBn}
                    onChange={(e) => setNewOfferBadgeBn(e.target.value)}
                    placeholder="উদাঃ বিশেষ অফার"
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300">Target Landing Page URL *</label>
                  <select
                    value={newOfferLink}
                    onChange={(e) => setNewOfferLink(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="/water-tank-cleaning-service">/water-tank-cleaning-service (Water Tank Page)</option>
                    <option value="/pipeline-cleaning-service">/pipeline-cleaning-service (Pipeline Cleaning Page)</option>
                    <option value="/services/home-deep-cleaning">/services/home-deep-cleaning (Deep Cleaning)</option>
                    <option value="/services/sofa-cleaning">/services/sofa-cleaning (Sofa Cleaning)</option>
                    <option value="/get-quote">/get-quote (Free Quote & Booking)</option>
                    <option value="/pricing">/pricing (Pricing Page)</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  disabled={!newOfferBn.trim()}
                  onClick={() => {
                    if (!newOfferBn.trim()) return;
                    const newOffer: SpecialOfferItem = {
                      id: `offer-${Date.now()}`,
                      titleBn: newOfferBn.trim(),
                      titleEn: newOfferEn.trim() || newOfferBn.trim(),
                      badgeBn: newOfferBadgeBn.trim() || 'অফার',
                      badgeEn: newOfferBadgeEn.trim() || 'Offer',
                      linkUrl: newOfferLink,
                      isActive: true,
                      sortOrder: offersList.length + 1
                    };
                    const updated = [...offersList, newOffer];
                    setOffersList(updated);
                    saveSpecialOffers(updated);
                    setNewOfferBn('');
                    setNewOfferEn('');
                    setNewOfferBadgeBn('');
                    setNewOfferBadgeEn('');
                    setOffersSaved(true);
                    setTimeout(() => setOffersSaved(false), 3000);
                  }}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
                >
                  Add Offer to Ticker
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* FULL PREVIEW TAB */}
      {/* ------------------------------------------------------------- */}
      {activeSubSection === 'preview' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between pb-3 border-b border-slate-800 gap-3">
            <div>
              <h3 className="text-base font-semibold text-white">কভার ৩টি ভিডিও ফুল প্রিভিউ (Tri-Video Live Layout)</h3>
              <p className="text-xs text-slate-400">ডেস্কটপ এবং মোবাইল ভিউতে ৩টি ভিডিও পাশাপাশি ও ওপর-নিচে কীভাবে প্রদর্শিত হচ্ছে তা দেখুন।</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPreviewDevice('desktop')}
                className={`px-3 py-1.5 text-xs rounded-lg font-medium border ${
                  previewDevice === 'desktop' ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                Desktop View (৩টি পাশাপাশি)
              </button>
              <button
                onClick={() => setPreviewDevice('mobile')}
                className={`px-3 py-1.5 text-xs rounded-lg font-medium border ${
                  previewDevice === 'mobile' ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                Mobile View (৩টি ওপর-নিচে)
              </button>
            </div>
          </div>

          <div className="w-full bg-[#123047] p-3 sm:p-5 rounded-xl border border-slate-700">
            {previewActiveSlots.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-300">
                কোনো কভার ভিডিও বা পোস্টার যুক্ত নেই। পাবলিক হোমপেজে কভার সেকশন প্রদর্শিত হবে না।
              </div>
            ) : (
              <div
                className={
                  previewDevice === 'desktop'
                    ? previewActiveSlots.length === 3
                      ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4'
                      : previewActiveSlots.length === 2
                        ? 'grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4'
                        : 'grid grid-cols-1 max-w-4xl mx-auto gap-3 sm:gap-4'
                    : 'max-w-md mx-auto grid grid-cols-1 gap-3'
                }
              >
                {previewActiveSlots.map((item) => {
                  const ytId = extractYouTubeId(item.videoUrl);
                  return (
                    <div key={item.slot} className={`w-full aspect-video rounded-xl overflow-hidden bg-black relative shadow-lg border ${item.borderClass}`}>
                      {ytId ? (
                        <iframe
                          src={`https://www.youtube-nocookie.com/embed/${ytId}?autoplay=0&mute=1&controls=1&rel=0`}
                          className="w-full h-full object-contain bg-black"
                          title={`Preview Video ${item.slot}`}
                        />
                      ) : item.videoUrl ? (
                        <video
                          key={item.videoUrl}
                          src={item.videoUrl}
                          poster={item.posterUrl || undefined}
                          controls
                          muted
                          loop
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-contain bg-black"
                        />
                      ) : (
                        <img
                          src={item.posterUrl}
                          alt={item.label}
                          className="w-full h-full object-contain bg-black"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* WEBSITE IMAGES MANAGEMENT SUB-SECTION */}
      {/* ------------------------------------------------------------- */}
      {activeSubSection === 'images' && (
        <WebsiteImagesTab />
      )}
    </div>
  );
};
