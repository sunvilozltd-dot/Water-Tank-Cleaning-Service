import React, { useState, useRef } from 'react';
import { 
  Camera, 
  Upload, 
  Sparkles, 
  RefreshCw, 
  Eye, 
  EyeOff,
  Check, 
  Layers, 
  Droplets, 
  Wrench, 
  ShieldCheck, 
  AlertTriangle,
  FolderOpen,
  Image as ImageIcon,
  ExternalLink,
  Info
} from 'lucide-react';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { useHomepageCms } from '../../context/HomepageCmsContext';
import { useHeaderNav } from '../../context/HeaderNavContext';
import { useServices, updateService } from '../../utils/servicesStore';
import { usePortfolioProjects, updateProject } from '../../utils/portfolioStore';
import { UniversalImageChangeModal } from '../UniversalImageChangeModal';
import { recordAuditLog } from '../../services/auditService';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { compressImageFile } from '../../utils/imageCompressor';
import { uploadImageToSupabase, persistImageChange } from '../../services/imageSyncService';
import { invalidateServerSeoCache } from '../../services/indexnowService';
import { isSupabaseConfigured, SUPABASE_NOT_CONFIGURED_MESSAGE } from '../../utils/supabaseConfig';
import { HeroCarouselManager } from './HeroCarouselManager';

export interface ImageSlotItem {
  id: string;
  category: 'homepage' | 'beforeAfter' | 'services';
  title: string;
  titleBn: string;
  locationLabel: string;
  currentUrl: string;
  defaultUrl: string;
  aspectRatio: string;
  badge: string;
  targetType: 'siteConfig' | 'service' | 'project';
  targetKey: string;
  targetId?: string;
  subTarget?: 'before' | 'after';
}

export const WebsiteImagesTab: React.FC = () => {
  const { images, updateSiteImages, hero, updateHero, toggleSection } = useSiteConfig();
  const { sections: cmsSections, updateSection: updateCmsSection } = useHomepageCms();
  const { services } = useServices();
  const { projects } = usePortfolioProjects();
  const { adminUser } = useAdminAuth();

  const { headerConfig, saveHeader, lastError: headerLastError } = useHeaderNav();
  const supabaseReady = isSupabaseConfigured();
  const [activeCategory, setActiveCategory] = useState<'all' | 'homepage' | 'beforeAfter' | 'services'>('all');
  const [editingSlot, setEditingSlot] = useState<ImageSlotItem | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [togglingBeforeAfter, setTogglingBeforeAfter] = useState(false);

  const showErrorToast = (message: string) => {
    setSuccessToast(null);
    setErrorToast(message);
  };

  const showSuccessToast = (message: string) => {
    setErrorToast(null);
    setSuccessToast(message);
    setTimeout(() => setSuccessToast(prev => (prev === message ? null : prev)), 4000);
  };

  const cmsBeforeAfter = cmsSections.find(
    (s) => s.sectionKey === 'beforeAfter' || s.id === 'sec-beforeAfter'
  );
  const isBeforeAfterVisible =
    cmsBeforeAfter?.settings?.visibilityManaged === true &&
    cmsBeforeAfter.isEnabled === true;

  const handleToggleBeforeAfterVisibility = async () => {
    const nextEnabled = !isBeforeAfterVisible;
    setTogglingBeforeAfter(true);
    setErrorToast(null);
    try {
      const baseSection = cmsBeforeAfter || {
        id: 'sec-beforeAfter',
        sectionKey: 'beforeAfter',
        sectionType: 'beforeAfter' as const,
        title: 'Before & After Tank Cleaning',
        titleBn: 'পরিষ্কারের আগে ও পরের দৃশ্য',
        subtitle: 'See the visible difference before and after our deep clean',
        subtitleBn: 'কাজের আগে ও পরের বাস্তব তুলনা',
        mediaType: 'none' as const,
        settings: {
          bgStyle: 'slate',
          autoplayVideo: false
        },
        isEnabled: false,
        sortOrder: 8,
        status: 'published' as const
      };
      const ok = await updateCmsSection({
        ...baseSection,
        isEnabled: nextEnabled,
        settings: {
          ...(baseSection.settings || {}),
          visibilityManaged: true
        }
      });
      if (!ok) {
        showErrorToast('Before/After সেকশনের দৃশ্যমানতা ডাটাবেজে সংরক্ষণ করা যায়নি।');
        return;
      }
      toggleSection('beforeAfter', nextEnabled);
      invalidateServerSeoCache().catch(() => {});
      showSuccessToast(
        nextEnabled
          ? 'পরিষ্কারের আগে ও পরের দৃশ্য সেকশনটি হোমপেজে চালু (Show) করা হয়েছে।'
          : 'পরিষ্কারের আগে ও পরের দৃশ্য সেকশনটি হোমপেজ থেকে লুকানো (Hide) হয়েছে।'
      );
    } catch (err: any) {
      console.error('[WebsiteImagesTab] Failed to toggle Before/After section visibility:', err);
      showErrorToast(err?.message || 'Before/After সেকশনের দৃশ্যমানতা পরিবর্তন ব্যর্থ হয়েছে।');
    } finally {
      setTogglingBeforeAfter(false);
    }
  };

  // Logo upload state
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoUrlInput, setLogoUrlInput] = useState('');
  const [isLogoUrlOpen, setIsLogoUrlOpen] = useState(false);
  const logoFileInputRef = useRef<HTMLInputElement>(null);

  const activeLogo = headerConfig.logoUrl || images?.logo || 'https://ldzhzeyeuthdkobzxzlm.supabase.co/storage/v1/object/public/site-media/branding/sunviloz-logo-official.png';

  const handleLogoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showErrorToast('অনুগ্রহ করে একটি ছবি ফাইল আপলোড করুন (PNG, SVG, JPG, WebP)');
      return;
    }

    setUploadingLogo(true);
    setErrorToast(null);
    try {
      const uploadRes = await uploadImageToSupabase(file, 'branding', 'logo');
      let targetLogoUrl = '';

      if (uploadRes.success && uploadRes.publicUrl) {
        targetLogoUrl = uploadRes.publicUrl;
      } else {
        targetLogoUrl = await compressImageFile(file, {
          maxWidth: 400,
          maxHeight: 400,
          quality: 0.9
        });
      }

      const headerOk = await saveHeader({ ...headerConfig, logoUrl: targetLogoUrl, logoEnabled: true });
      if (!headerOk) {
        showErrorToast(headerLastError || 'ব্র্যান্ড লোগো ডাটাবেজে সংরক্ষণ করা যায়নি।');
        return;
      }
      const persistRes = await persistImageChange('siteConfig', 'logo', targetLogoUrl);
      if (!persistRes.success) {
        showErrorToast(persistRes.error || 'ব্র্যান্ড লোগো ইমেজ রেজিস্ট্রিতে সংরক্ষণ করা যায়নি।');
        return;
      }
      updateSiteImages({ logo: targetLogoUrl });

      recordAuditLog(
        adminUser?.email || 'admin@sunviloz.com',
        'Uploaded Brand Logo',
        'Branding',
        'header-logo',
        'Updated brand logo image to Supabase'
      );
      showSuccessToast('ওয়েবসাইট ব্র্যান্ড লোগো স্থায়ীভাবে Supabase-এ আপলোড ও আপডেট হয়েছে!');
    } catch (err: any) {
      console.error('Logo upload error:', err);
      showErrorToast(err?.message || 'লোগো আপলোড করতে সমস্যা হয়েছে।');
    } finally {
      setUploadingLogo(false);
      if (logoFileInputRef.current) logoFileInputRef.current.value = '';
    }
  };

  const handleApplyLogoUrl = async () => {
    if (!logoUrlInput.trim()) return;
    setErrorToast(null);
    const finalUrl = logoUrlInput.trim();
    const headerOk = await saveHeader({ ...headerConfig, logoUrl: finalUrl, logoEnabled: true });
    if (!headerOk) {
      showErrorToast(headerLastError || 'ব্র্যান্ড লোগো URL ডাটাবেজে সংরক্ষণ করা যায়নি। আপনার URL ইনপুটে রাখা হয়েছে।');
      return;
    }
    const persistRes = await persistImageChange('siteConfig', 'logo', finalUrl);
    if (!persistRes.success) {
      showErrorToast(persistRes.error || 'ব্র্যান্ড লোগো URL ইমেজ রেজিস্ট্রিতে সংরক্ষণ করা যায়নি।');
      return;
    }
    updateSiteImages({ logo: finalUrl });
    setIsLogoUrlOpen(false);
    setLogoUrlInput('');
    showSuccessToast('ব্র্যান্ড লোগো URL স্থায়ীভাবে সেভ করা হয়েছে!');
  };

  const handleRemoveLogo = async () => {
    setErrorToast(null);
    const headerOk = await saveHeader({ ...headerConfig, logoUrl: '', logoEnabled: true });
    if (!headerOk) {
      showErrorToast(headerLastError || 'কাস্টম লোগো মুছে ফেলা যায়নি।');
      return;
    }
    const persistRes = await persistImageChange('siteConfig', 'logo', '');
    if (!persistRes.success) {
      showErrorToast(persistRes.error || 'লোগো অপসারণ সিঙ্ক করা যায়নি।');
      return;
    }
    updateSiteImages({ logo: '' });
    showSuccessToast('কাস্টম লোগো মুছে ফেলা হয়েছে (ডিফল্ট ওয়াটারড্রপ আইকন সক্রিয়)');
  };

  // Tank and Pipeline Services
  const tankService = services.find(s => s.slug === 'water-tank-cleaning') || services[0];
  const pipelineService = services.find(s => s.slug === 'pipeline-cleaning') || services[1];

  // Primary image slots across the entire site (no hardcoded content fallbacks so cleared slots stay neutral)
  const imageSlots: ImageSlotItem[] = [
    // 0. Website Brand Logo
    {
      id: 'slot-brand-logo',
      category: 'homepage',
      title: 'Website Brand Logo (হেডার লোগো)',
      titleBn: 'ওয়েবসাইটের মূল ব্র্যান্ড লোগো (Header Brand Logo)',
      locationLabel: 'Website Header > Brand Logo',
      currentUrl: activeLogo,
      defaultUrl: 'https://ldzhzeyeuthdkobzxzlm.supabase.co/storage/v1/object/public/site-media/branding/sunviloz-logo-official.png',
      aspectRatio: 'aspect-square',
      badge: 'Brand Logo',
      targetType: 'siteConfig',
      targetKey: 'logo'
    },
    // 1. Homepage Hero Team Photo
    {
      id: 'slot-hero-team-photo',
      category: 'homepage',
      title: 'Hero Section — Team Cleaning Tank Photo',
      titleBn: 'হিরো সেকশন — ইউনিফর্ম পরা টিমের ট্যাংক পরিষ্কারের ছবি',
      locationLabel: 'Homepage > Hero Right Photo',
      currentUrl: images?.heroTeamPhoto || '',
      defaultUrl: '',
      aspectRatio: 'aspect-[4/3]',
      badge: 'Hero Photo',
      targetType: 'siteConfig',
      targetKey: 'heroTeamPhoto'
    },
    // 2. Homepage Hero Poster (Legacy / Video Fallback)
    {
      id: 'slot-hero-poster',
      category: 'homepage',
      title: 'Homepage Hero Video Poster / Fallback Image',
      titleBn: 'ভিডিও পোস্টার / ব্যাকআপ ছবি',
      locationLabel: 'Homepage > Work Video Cover',
      currentUrl: hero.posterImageUrl || images?.heroPoster || '',
      defaultUrl: '',
      aspectRatio: 'aspect-video',
      badge: 'Video Poster',
      targetType: 'siteConfig',
      targetKey: 'heroPoster'
    },
    // 3. Popular Service 1: Water Tank Cleaning
    {
      id: 'slot-popular-tank',
      category: 'homepage',
      title: 'Water Tank Cleaning Service Card Image',
      titleBn: 'ওয়াটার ট্যাংক ক্লিনিং সার্ভিসের কার্ড ছবি',
      locationLabel: 'Homepage > Services (পানির ট্যাংক পরিষ্কার)',
      currentUrl: images?.popularTankImage || tankService?.image || '',
      defaultUrl: '',
      aspectRatio: 'aspect-video',
      badge: 'Service Card 1',
      targetType: 'service',
      targetKey: 'popularTankImage',
      targetId: tankService?.id || 'water-tank-cleaning'
    },
    // 4. Popular Service 2: Pipeline Cleaning
    {
      id: 'slot-popular-pipeline',
      category: 'homepage',
      title: 'Pipeline Cleaning Service Card Image',
      titleBn: 'পাইপলাইন ক্লিনিং সার্ভিসের কার্ড ছবি',
      locationLabel: 'Homepage > Services (পাইপলাইন পরিষ্কার)',
      currentUrl: images?.popularPipelineImage || pipelineService?.image || '',
      defaultUrl: '',
      aspectRatio: 'aspect-video',
      badge: 'Service Card 2',
      targetType: 'service',
      targetKey: 'popularPipelineImage',
      targetId: pipelineService?.id || 'pipeline-cleaning'
    },
    // 5. About Story Image
    {
      id: 'slot-about-story',
      category: 'homepage',
      title: 'About SUNVILOZ Clean Care Story Image',
      titleBn: 'আমাদের সম্পর্কে সেকশনের টিম ও কাজের ছবি',
      locationLabel: 'Homepage > Our Story',
      currentUrl: images?.aboutStoryImage || '',
      defaultUrl: '',
      aspectRatio: 'aspect-[4/3]',
      badge: 'About Section',
      targetType: 'siteConfig',
      targetKey: 'aboutStoryImage'
    },
    // 6. Owner / Team Lead Photo
    {
      id: 'slot-owner-photo',
      category: 'homepage',
      title: 'Owner / Team Lead Portrait Photo',
      titleBn: 'প্রতিষ্ঠাতা / টিম লিডের ছবি',
      locationLabel: 'Homepage > Story & Team Card',
      currentUrl: images?.ownerPhoto || '',
      defaultUrl: '',
      aspectRatio: 'aspect-square',
      badge: 'Owner / Team',
      targetType: 'siteConfig',
      targetKey: 'ownerPhoto'
    },
    // 7. Team Uniform Photo
    {
      id: 'slot-team-uniform',
      category: 'homepage',
      title: 'Team Uniform Photo',
      titleBn: 'টিমের ইউনিফর্মের ছবি',
      locationLabel: 'Homepage > Team Readiness (Uniform)',
      currentUrl: images?.teamUniformPhoto || '',
      defaultUrl: '',
      aspectRatio: 'aspect-[4/3]',
      badge: 'Team Uniform',
      targetType: 'siteConfig',
      targetKey: 'teamUniformPhoto'
    },
    // 8. Staff ID Card Photo
    {
      id: 'slot-team-id-card',
      category: 'homepage',
      title: 'Staff ID Card Photo',
      titleBn: 'কর্মী ID কার্ডের ছবি',
      locationLabel: 'Homepage > Team Readiness (ID Card)',
      currentUrl: images?.teamIdCardPhoto || '',
      defaultUrl: '',
      aspectRatio: 'aspect-[4/3]',
      badge: 'ID Card',
      targetType: 'siteConfig',
      targetKey: 'teamIdCardPhoto'
    },
    // 9. Team Safety Gear Photo
    {
      id: 'slot-team-safety-gear',
      category: 'homepage',
      title: 'Team Safety Gear Photo',
      titleBn: 'সুরক্ষা সরঞ্জামের ছবি (গ্লাভস, বুট, মাস্ক)',
      locationLabel: 'Homepage > Team Readiness (Safety Gear)',
      currentUrl: images?.teamSafetyGearPhoto || '',
      defaultUrl: '',
      aspectRatio: 'aspect-[4/3]',
      badge: 'Safety Gear',
      targetType: 'siteConfig',
      targetKey: 'teamSafetyGearPhoto'
    },
    // 10. Before & After Case 1
    {
      id: 'slot-proj-1-before',
      category: 'beforeAfter',
      title: 'Case 1: Rooftop PVC Tank — Before Photo',
      titleBn: 'কেস ১: ছাদের প্লাস্টিক ট্যাংক — আগে',
      locationLabel: 'Homepage > Before & After (Case 1)',
      currentUrl: images?.beforeAfterCase1Before || projects[0]?.beforeImage || projects[0]?.beforeImg || '',
      defaultUrl: '',
      aspectRatio: 'aspect-[4/3]',
      badge: 'Before (Case 1)',
      targetType: 'siteConfig',
      targetKey: 'beforeAfterCase1Before',
      targetId: projects[0]?.id,
      subTarget: 'before'
    },
    {
      id: 'slot-proj-1-after',
      category: 'beforeAfter',
      title: 'Case 1: Rooftop PVC Tank — After Photo',
      titleBn: 'কেস ১: ছাদের প্লাস্টিক ট্যাংক — পরে',
      locationLabel: 'Homepage > Before & After (Case 1)',
      currentUrl: images?.beforeAfterCase1After || projects[0]?.afterImage || projects[0]?.afterImg || '',
      defaultUrl: '',
      aspectRatio: 'aspect-[4/3]',
      badge: 'After (Case 1)',
      targetType: 'siteConfig',
      targetKey: 'beforeAfterCase1After',
      targetId: projects[0]?.id,
      subTarget: 'after'
    },
    // 12. Before & After Case 2
    {
      id: 'slot-proj-2-before',
      category: 'beforeAfter',
      title: 'Case 2: Underground RCC Reserve — Before Photo',
      titleBn: 'কেস ২: আন্ডারগ্রাউন্ড আরসিসি রিজার্ভার — আগে',
      locationLabel: 'Homepage > Before & After (Case 2)',
      currentUrl: images?.beforeAfterCase2Before || projects[1]?.beforeImage || projects[1]?.beforeImg || '',
      defaultUrl: '',
      aspectRatio: 'aspect-[4/3]',
      badge: 'Before (Case 2)',
      targetType: 'siteConfig',
      targetKey: 'beforeAfterCase2Before',
      targetId: projects[1]?.id,
      subTarget: 'before'
    },
    {
      id: 'slot-proj-2-after',
      category: 'beforeAfter',
      title: 'Case 2: Underground RCC Reserve — After Photo',
      titleBn: 'কেস ২: আন্ডারগ্রাউন্ড আরসিসি রিজার্ভার — পরে',
      locationLabel: 'Homepage > Before & After (Case 2)',
      currentUrl: images?.beforeAfterCase2After || projects[1]?.afterImage || projects[1]?.afterImg || '',
      defaultUrl: '',
      aspectRatio: 'aspect-[4/3]',
      badge: 'After (Case 2)',
      targetType: 'siteConfig',
      targetKey: 'beforeAfterCase2After',
      targetId: projects[1]?.id,
      subTarget: 'after'
    },
    // 13. Before & After Case 3
    {
      id: 'slot-proj-3-before',
      category: 'beforeAfter',
      title: 'Case 3: Pipeline Cleaning — During Photo',
      titleBn: 'কেস ৩: পাইপলাইন পরিষ্কারের সময়',
      locationLabel: 'Homepage > Before & After (Case 3)',
      currentUrl: images?.beforeAfterCase3Before || projects[2]?.beforeImage || projects[2]?.beforeImg || '',
      defaultUrl: '',
      aspectRatio: 'aspect-[4/3]',
      badge: 'Before (Case 3)',
      targetType: 'siteConfig',
      targetKey: 'beforeAfterCase3Before',
      targetId: projects[2]?.id,
      subTarget: 'before'
    },
    {
      id: 'slot-proj-3-after',
      category: 'beforeAfter',
      title: 'Case 3: Pipeline Cleaning — After Photo',
      titleBn: 'কেস ৩: পাইপলাইন পরিষ্কারের পরে',
      locationLabel: 'Homepage > Before & After (Case 3)',
      currentUrl: images?.beforeAfterCase3After || projects[2]?.afterImage || projects[2]?.afterImg || '',
      defaultUrl: '',
      aspectRatio: 'aspect-[4/3]',
      badge: 'After (Case 3)',
      targetType: 'siteConfig',
      targetKey: 'beforeAfterCase3After',
      targetId: projects[2]?.id,
      subTarget: 'after'
    },
    // 14. Before & After Case 4 (Plastic Tank)
    {
      id: 'slot-proj-4-before',
      category: 'beforeAfter',
      title: 'Case 4: Plastic Tank — Before Photo',
      titleBn: 'কেস ৪: প্লাস্টিকের ট্যাংক পরিষ্কারের আগে',
      locationLabel: 'Homepage > Before & After (Case 4)',
      currentUrl: images?.beforeAfterCase4Before || projects[3]?.beforeImage || projects[3]?.beforeImg || '',
      defaultUrl: '',
      aspectRatio: 'aspect-[4/3]',
      badge: 'Before (Case 4)',
      targetType: 'siteConfig',
      targetKey: 'beforeAfterCase4Before',
      targetId: projects[3]?.id,
      subTarget: 'before'
    },
    {
      id: 'slot-proj-4-after',
      category: 'beforeAfter',
      title: 'Case 4: Plastic Tank — After Photo',
      titleBn: 'কেস ৪: প্লাস্টিকের ট্যাংক পরিষ্কারের পরে',
      locationLabel: 'Homepage > Before & After (Case 4)',
      currentUrl: images?.beforeAfterCase4After || projects[3]?.afterImage || projects[3]?.afterImg || '',
      defaultUrl: '',
      aspectRatio: 'aspect-[4/3]',
      badge: 'After (Case 4)',
      targetType: 'siteConfig',
      targetKey: 'beforeAfterCase4After',
      targetId: projects[3]?.id,
      subTarget: 'after'
    },
    // 15. 8-Step Cleaning Process Photos (Admin uploads only — no demo photos)
    {
      id: 'slot-process-step-1',
      category: 'homepage',
      title: 'Step 01: Exhaust Fan Ventilation',
      titleBn: 'ধাপ ০১: এক্সহস্ট ফ্যান দিয়ে বায়ু চলাচল',
      locationLabel: 'Homepage > 8-Step Process (Step 01)',
      currentUrl: images?.cleaningStep1Image || '',
      defaultUrl: '',
      aspectRatio: 'aspect-[4/3]',
      badge: 'ধাপ ০১',
      targetType: 'siteConfig',
      targetKey: 'cleaningStep1Image'
    },
    {
      id: 'slot-process-step-2',
      category: 'homepage',
      title: 'Step 02: Submersible Pump Draining',
      titleBn: 'ধাপ ০২: সাবমার্সিবল পাম্পে অবশিষ্ট পানি অপসারণ',
      locationLabel: 'Homepage > 8-Step Process (Step 02)',
      currentUrl: images?.cleaningStep2Image || '',
      defaultUrl: '',
      aspectRatio: 'aspect-[4/3]',
      badge: 'ধাপ ০২',
      targetType: 'siteConfig',
      targetKey: 'cleaningStep2Image'
    },
    {
      id: 'slot-process-step-3',
      category: 'homepage',
      title: 'Step 03: Measured Disinfection as Needed',
      titleBn: 'ধাপ ০৩: প্রয়োজন অনুযায়ী নির্ধারিত মাত্রায় জীবাণুনাশক',
      locationLabel: 'Homepage > 8-Step Process (Step 03)',
      currentUrl: images?.cleaningStep3Image || '',
      defaultUrl: '',
      aspectRatio: 'aspect-[4/3]',
      badge: 'ধাপ ০৩',
      targetType: 'siteConfig',
      targetKey: 'cleaningStep3Image'
    },
    {
      id: 'slot-process-step-4',
      category: 'homepage',
      title: 'Step 04: Scrubbing Walls & Floor',
      titleBn: 'ধাপ ০৪: দেয়াল ও মেঝে ঘষে ময়লা ও শ্যাওলা পরিষ্কার',
      locationLabel: 'Homepage > 8-Step Process (Step 04)',
      currentUrl: images?.cleaningStep4Image || '',
      defaultUrl: '',
      aspectRatio: 'aspect-[4/3]',
      badge: 'ধাপ ০৪',
      targetType: 'siteConfig',
      targetKey: 'cleaningStep4Image'
    },
    {
      id: 'slot-process-step-5',
      category: 'homepage',
      title: 'Step 05: High-Pressure Water Jet',
      titleBn: 'ধাপ ০৫: হাই-প্রেশার ওয়াটার জেট',
      locationLabel: 'Homepage > 8-Step Process (Step 05)',
      currentUrl: images?.cleaningStep5Image || '',
      defaultUrl: '',
      aspectRatio: 'aspect-[4/3]',
      badge: 'ধাপ ০৫',
      targetType: 'siteConfig',
      targetKey: 'cleaningStep5Image'
    },
    {
      id: 'slot-process-step-6',
      category: 'homepage',
      title: 'Step 06: Dirty Water & Sludge Extraction',
      titleBn: 'ধাপ ০৬: নোংরা পানি ও স্লাজ বের করা',
      locationLabel: 'Homepage > 8-Step Process (Step 06)',
      currentUrl: images?.cleaningStep6Image || '',
      defaultUrl: '',
      aspectRatio: 'aspect-[4/3]',
      badge: 'ধাপ ০৬',
      targetType: 'siteConfig',
      targetKey: 'cleaningStep6Image'
    },
    {
      id: 'slot-process-step-7',
      category: 'homepage',
      title: 'Step 07: Complete Deep Tank Cleaning',
      titleBn: 'ধাপ ০৭: সম্পূর্ণ ট্যাংক ডিপ ক্লিন করা',
      locationLabel: 'Homepage > 8-Step Process (Step 07)',
      currentUrl: images?.cleaningStep7Image || '',
      defaultUrl: '',
      aspectRatio: 'aspect-[4/3]',
      badge: 'ধাপ ০৭',
      targetType: 'siteConfig',
      targetKey: 'cleaningStep7Image'
    },
    {
      id: 'slot-process-step-8',
      category: 'homepage',
      title: 'Step 08: Quality Check & Handover',
      titleBn: 'ধাপ ০৮: কোয়ালিটি চেক ও হস্তান্তর',
      locationLabel: 'Homepage > 8-Step Process (Step 08)',
      currentUrl: images?.cleaningStep8Image || '',
      defaultUrl: '',
      aspectRatio: 'aspect-[4/3]',
      badge: 'ধাপ ০৮',
      targetType: 'siteConfig',
      targetKey: 'cleaningStep8Image'
    },
    // 16. Other Services Cards
    ...services
      .filter(s => s.slug !== 'water-tank-cleaning' && s.slug !== 'pipeline-cleaning')
      .map(service => ({
        id: `slot-service-${service.id}`,
        category: 'services' as const,
        title: `${service.title} Card Image`,
        titleBn: `${service.titleBn || service.title} সার্ভিসের ছবি`,
        locationLabel: `Services > ${service.title}`,
        currentUrl: service.image || '',
        defaultUrl: '',
        aspectRatio: 'aspect-video',
        badge: 'Service Card',
        targetType: 'service' as const,
        targetKey: 'serviceCard',
        targetId: service.id
      }))
  ];

  const filteredSlots = imageSlots.filter(slot => {
    if (activeCategory === 'all') return true;
    return slot.category === activeCategory;
  });

  const handleApplyNewImage = async (newUrl: string, overrideSlot?: ImageSlotItem) => {
    const slotToUpdate = overrideSlot || editingSlot;
    if (!slotToUpdate) return;

    try {
      if (slotToUpdate.targetType === 'siteConfig') {
        if (slotToUpdate.targetKey === 'logo') {
          await saveHeader({ ...headerConfig, logoUrl: newUrl, logoEnabled: true });
          updateSiteImages({ logo: newUrl });
        } else if (slotToUpdate.targetKey === 'heroPoster') {
          updateHero({ posterImageUrl: newUrl, bgImageUrl: newUrl });
          updateSiteImages({ heroPoster: newUrl, heroBg: newUrl });
        } else {
          updateSiteImages({ [slotToUpdate.targetKey]: newUrl } as any);
          // Also keep matching portfolio project in sync if linked
          if (slotToUpdate.targetId && slotToUpdate.subTarget) {
            if (slotToUpdate.subTarget === 'before') {
              await updateProject(slotToUpdate.targetId, { beforeImg: newUrl, beforeImage: newUrl });
            } else {
              await updateProject(slotToUpdate.targetId, { afterImg: newUrl, afterImage: newUrl });
            }
          }
        }
      } else if (slotToUpdate.targetType === 'service') {
        if (slotToUpdate.targetId) {
          await updateService(slotToUpdate.targetId, { image: newUrl, featured_image: newUrl });
        }
        if (slotToUpdate.targetKey === 'popularTankImage') {
          updateSiteImages({ popularTankImage: newUrl });
        } else if (slotToUpdate.targetKey === 'popularPipelineImage') {
          updateSiteImages({ popularPipelineImage: newUrl });
        }
      } else if (slotToUpdate.targetType === 'project') {
        if (slotToUpdate.targetId) {
          if (slotToUpdate.subTarget === 'before') {
            await updateProject(slotToUpdate.targetId, { beforeImg: newUrl, beforeImage: newUrl });
          } else {
            await updateProject(slotToUpdate.targetId, { afterImg: newUrl, afterImage: newUrl });
          }
        }
      }

      // Persist permanently to Supabase Storage registry and Supabase Database
      const persistRes = await persistImageChange(
        slotToUpdate.targetType,
        slotToUpdate.targetKey,
        newUrl,
        slotToUpdate.targetId
      );

      if (!persistRes.success) {
        throw new Error(persistRes.error || 'Supabase Storage বা Database-এ ছবি সংরক্ষণ ব্যর্থ হয়েছে');
      }

      recordAuditLog(
        adminUser?.email || 'admin@sunviloz.com',
        newUrl ? 'Changed Website Image' : 'Cleared Website Image',
        'MediaManager',
        slotToUpdate.id,
        `${newUrl ? 'Updated' : 'Cleared'} image for ${slotToUpdate.title} in Supabase`
      );

      showSuccessToast(
        newUrl
          ? `"${slotToUpdate.titleBn}" এর ছবি স্থায়ীভাবে Supabase-এ সংরক্ষিত ও প্রকাশিত হয়েছে!`
          : `"${slotToUpdate.titleBn}" এর ছবি সফলভাবে মুছে ফেলা হয়েছে!`
      );
      setEditingSlot(null);
    } catch (err: any) {
      console.error('Failed to apply new image:', err);
      showErrorToast(err?.message || 'ছবি প্রয়োগ করতে সমস্যা হয়েছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-950/80 border border-cyan-800/60 text-cyan-400 text-[11px] font-bold mb-2">
            <Camera className="w-3.5 h-3.5" />
            <span>IMAGE &amp; MEDIA MANAGEMENT CENTER</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
            ওয়েবসাইটের সকল ছবি পরিবর্তন ও ব্যবস্থাপনা
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl leading-relaxed">
            হিরো ব্যানার, পপুলার সার্ভিস কার্ড, বিফোর/আফটার ফলাফল এবং প্রতিটি ক্লিনিং সেবার ছবি এখান থেকেই ১-ক্লিকে আপলোড বা পরিবর্তন করতে পারেন। কোনো সোর্স কোড এডিট করার প্রয়োজন নেই।
          </p>
        </div>

        {/* Quick Summary Pill */}
        <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 p-3 rounded-xl shrink-0">
          <div className="w-10 h-10 rounded-lg bg-cyan-950/60 border border-cyan-800/40 text-cyan-400 flex items-center justify-center font-bold text-lg">
            {imageSlots.length}
          </div>
          <div>
            <span className="text-xs font-bold text-white block">ম্যানেজড ইমেজ স্লট</span>
            <span className="text-[11px] text-emerald-400 font-medium">লাইভ ওয়েবসাইটে যুক্ত</span>
          </div>
        </div>
      </div>

      {!supabaseReady && (
        <div role="alert" className="p-4 bg-amber-950/80 border border-amber-700/70 rounded-xl text-amber-200 text-xs sm:text-sm flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <span>{SUPABASE_NOT_CONFIGURED_MESSAGE}</span>
        </div>
      )}

      {/* Error Notification */}
      {errorToast && (
        <div role="alert" className="p-4 bg-rose-950/80 border border-rose-700 rounded-xl text-rose-200 text-xs sm:text-sm flex items-center justify-between gap-3 shadow-lg animate-fadeIn">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
            <span>{errorToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorToast(null)}
            className="text-xs px-2 py-1 rounded bg-rose-900/60 hover:bg-rose-800 text-white cursor-pointer"
          >
            বন্ধ করুন
          </button>
        </div>
      )}

      {/* Success Notification */}
      {successToast && (
        <div role="status" className="p-4 bg-emerald-950/80 border border-emerald-800 rounded-xl text-emerald-200 text-xs sm:text-sm flex items-center gap-2.5 shadow-lg animate-fadeIn">
          <Check className="w-5 h-5 text-emerald-400 shrink-0 stroke-[3]" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Dedicated Brand Logo Management Box */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-950/80 border border-blue-800 text-blue-400 text-[10px] font-extrabold uppercase tracking-wider mb-1">
              <Droplets className="w-3 h-3 text-blue-400" />
              <span>BRAND IDENTITY</span>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <span>ওয়েবসাইট ব্র্যান্ড লোগো (Website Brand Logo)</span>
            </h3>
            <p className="text-xs text-slate-400">
              হেডার ও নেভিগেশন বারে প্রদর্শিত মূল লোগো আপলোড বা পরিবর্তন করুন। স্বচ্ছ ব্যাকগ্রাউন্ডযুক্ত PNG বা SVG লোগো সবচেয়ে ভালো দেখায়।
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">লোগো প্রদর্শন:</span>
            <button
              type="button"
              onClick={async () => {
                const nextState = !headerConfig.logoEnabled;
                const ok = await saveHeader({ ...headerConfig, logoEnabled: nextState });
                if (!ok) {
                  showErrorToast(headerLastError || 'লোগো প্রদর্শন সেটিং সংরক্ষণ করা যায়নি।');
                  return;
                }
                showSuccessToast(nextState ? 'লোগো প্রদর্শন সক্রিয় করা হয়েছে' : 'লোগো প্রদর্শন নিষ্ক্রিয় করা হয়েছে');
              }}
              className={`px-3 py-1 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                headerConfig.logoEnabled 
                  ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800'
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              {headerConfig.logoEnabled ? '● সক্রিয় (Enabled)' : '○ নিষ্ক্রিয় (Hidden)'}
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row items-center gap-6">
          {/* Logo Visual Preview Box */}
          <div className="shrink-0 flex flex-col items-center gap-2">
            <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl bg-slate-950 border-2 border-slate-700/80 p-3 flex items-center justify-center relative shadow-inner overflow-hidden">
              {activeLogo ? (
                <img
                  src={activeLogo}
                  alt="Brand Logo Preview"
                  className="max-w-full max-h-full object-contain"
                  style={{ width: `${headerConfig.logoWidth || 48}px` }}
                />
              ) : (
                <div className="text-center space-y-1">
                  <div className="w-12 h-12 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center mx-auto text-blue-400">
                    <Droplets className="w-6 h-6" />
                  </div>
                  <span className="text-[10px] text-slate-500 block font-medium">ডিফল্ট আইকন</span>
                </div>
              )}
            </div>
            <span className="text-[11px] text-slate-400 font-mono">
              প্রদর্শন সাইজ: {headerConfig.logoWidth || 40}px
            </span>
          </div>

          {/* Action Buttons & File Uploader */}
          <div className="flex-1 space-y-3 w-full">
            <div className="flex flex-wrap gap-2.5">
              <input
                ref={logoFileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/svg+xml,image/webp"
                onChange={handleLogoFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => logoFileInputRef.current?.click()}
                disabled={uploadingLogo}
                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-md transition-all cursor-pointer active:scale-95"
              >
                <Upload className="w-4 h-4" />
                <span>{uploadingLogo ? 'আপলোড হচ্ছে...' : 'লোগো ফাইল আপলোড করুন (Upload File)'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsLogoUrlOpen(!isLogoUrlOpen)}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl flex items-center gap-2 border border-slate-700 transition-all cursor-pointer"
              >
                <ExternalLink className="w-4 h-4 text-cyan-400" />
                <span>ইমেজ URL থেকে দিন (Image URL)</span>
              </button>

              {activeLogo && (
                <button
                  type="button"
                  onClick={handleRemoveLogo}
                  className="px-3.5 py-2.5 bg-rose-950/40 hover:bg-rose-950/80 text-rose-300 text-xs font-bold rounded-xl flex items-center gap-1.5 border border-rose-900/40 transition-all cursor-pointer"
                  title="Remove custom logo and restore default icon"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>ডিফল্ট আইকনে ফিরুন</span>
                </button>
              )}
            </div>

            {/* Direct URL input accordion */}
            {isLogoUrlOpen && (
              <div className="flex gap-2 p-3 bg-slate-950 border border-slate-800 rounded-xl animate-fadeIn">
                <input
                  type="text"
                  value={logoUrlInput}
                  onChange={(e) => setLogoUrlInput(e.target.value)}
                  placeholder="https://example.com/logo.png"
                  className="flex-1 px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white text-xs"
                />
                <button
                  type="button"
                  onClick={handleApplyLogoUrl}
                  className="px-4 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold rounded-lg shadow cursor-pointer shrink-0"
                >
                  প্রয়োগ করুন
                </button>
              </div>
            )}

            {/* Logo Dimensions Adjuster */}
            <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-slate-300">
              <span className="font-semibold text-slate-400">লোগোর প্রস্থ (Width):</span>
              <div className="flex items-center gap-1.5">
                {[36, 40, 48, 56, 64].map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => {
                      saveHeader({ ...headerConfig, logoWidth: size, logoHeight: size });
                      setSuccessToast(`লোগো সাইজ ${size}px নির্ধারণ করা হয়েছে`);
                      setTimeout(() => setSuccessToast(null), 3000);
                    }}
                    className={`px-2.5 py-1 rounded-lg font-mono text-xs transition-colors cursor-pointer ${
                      (headerConfig.logoWidth || 40) === size
                        ? 'bg-blue-600 text-white font-bold'
                        : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
                    }`}
                  >
                    {size}px
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Hero Carousel 5-6 Photo Upload & Ordering Manager */}
      <HeroCarouselManager
        onNotify={(msg) => {
          setSuccessToast(msg);
          setTimeout(() => setSuccessToast(null), 4000);
        }}
      />

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-slate-900/60 p-2 rounded-xl border border-slate-800">
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            activeCategory === 'all'
              ? 'bg-cyan-600 text-white shadow-md'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          সব ছবি ({imageSlots.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveCategory('homepage')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            activeCategory === 'homepage'
              ? 'bg-cyan-600 text-white shadow-md'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          হোমপেজ প্রধান ছবি ({imageSlots.filter(s => s.category === 'homepage').length})
        </button>
        <button
          type="button"
          onClick={() => setActiveCategory('beforeAfter')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            activeCategory === 'beforeAfter'
              ? 'bg-cyan-600 text-white shadow-md'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          বিফোর / আফটার প্রজেক্ট ছবি ({imageSlots.filter(s => s.category === 'beforeAfter').length})
        </button>
        <button
          type="button"
          onClick={() => setActiveCategory('services')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            activeCategory === 'services'
              ? 'bg-cyan-600 text-white shadow-md'
              : 'text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          অন্যান্য সেবার ছবি ({imageSlots.filter(s => s.category === 'services').length})
        </button>
      </div>

      {/* Before & After Section Public Visibility Toggle */}
      {(activeCategory === 'all' || activeCategory === 'beforeAfter') && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              {isBeforeAfterVisible ? (
                <Eye className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <EyeOff className="w-4 h-4 text-amber-400 shrink-0" />
              )}
              <h4 className="text-sm font-bold text-white">
                পরিষ্কারের আগে ও পরের দৃশ্য — হোমপেজ ভিজিবিলিটি
              </h4>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  isBeforeAfterVisible
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                }`}
              >
                {isBeforeAfterVisible ? 'চালু (Visible)' : 'বন্ধ (Hidden)'}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              ডিফল্টভাবে এই সেকশনটি ওয়েবসাইটে লুকানো থাকবে। ছবি যুক্ত করার পর আপনি চাইলে এখান থেকে হোমপেজে চালু (Show) বা বন্ধ (Hide) করতে পারবেন।
            </p>
          </div>

          <button
            type="button"
            disabled={togglingBeforeAfter}
            onClick={handleToggleBeforeAfterVisibility}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
              isBeforeAfterVisible
                ? 'bg-amber-600 hover:bg-amber-500 text-white'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
          >
            {isBeforeAfterVisible ? (
              <>
                <EyeOff className="w-4 h-4" />
                <span>হোমপেজ থেকে হাইড করুন</span>
              </>
            ) : (
              <>
                <Eye className="w-4 h-4" />
                <span>হোমপেজে শো করুন</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Image Slots Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredSlots.map((slot) => {
          return (
            <div 
              key={slot.id} 
              className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl overflow-hidden flex flex-col justify-between shadow-lg transition-all duration-200 group"
            >
              <div>
                {/* Image Preview with Badge */}
                <div className={`relative ${slot.aspectRatio} bg-slate-950 overflow-hidden border-b border-slate-800`}>
                  {slot.currentUrl ? (
                    <img
                      src={slot.currentUrl}
                      alt={slot.title}
                      className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-slate-500">
                      <ImageIcon className="w-7 h-7 mb-1.5 text-slate-600" />
                      <span className="text-[11px] font-medium">কোনো ছবি যোগ করা হয়নি</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-black/30 pointer-events-none" />
                  
                  {/* Category Badge */}
                  <div className="absolute top-2.5 left-2.5">
                    <span className="px-2.5 py-1 rounded-md bg-slate-950/90 backdrop-blur-md text-cyan-300 text-[10px] font-bold border border-cyan-800/40 shadow">
                      {slot.badge}
                    </span>
                  </div>

                  {/* Quick Action Overlay */}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-4">
                    <button
                      type="button"
                      onClick={() => setEditingSlot(slot)}
                      className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold rounded-xl shadow-xl flex items-center gap-2 transform translate-y-1 group-hover:translate-y-0 transition-transform cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      <span>{slot.currentUrl ? 'এই ছবিটি পরিবর্তন করুন' : 'ছবি যোগ করুন'}</span>
                    </button>
                  </div>
                </div>

                {/* Content Info */}
                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-cyan-400 truncate max-w-[220px]" title={slot.locationLabel}>
                      {slot.locationLabel}
                    </span>
                  </div>
                  
                  <h3 className="font-bold text-white text-sm line-clamp-1" title={slot.titleBn || slot.title}>
                    {slot.titleBn || slot.title}
                  </h3>
                  <p className="text-xs text-slate-400 line-clamp-1" title={slot.title}>
                    {slot.title}
                  </p>

                  <div className="pt-2 text-[11px] text-slate-500 font-mono truncate">
                    <span className="text-slate-400">উৎস: </span>
                    {!slot.currentUrl
                      ? 'খালি (নিরপেক্ষ প্লেসহোল্ডার সক্রিয়)'
                      : slot.currentUrl.startsWith('data:')
                      ? 'আপলোডকৃত ফাইল (Custom Upload)'
                      : slot.currentUrl}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="p-4 pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setEditingSlot(slot)}
                  className="flex-1 min-h-[38px] px-3 py-2 bg-cyan-600 hover:bg-cyan-500 active:scale-95 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow transition-all cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{slot.currentUrl ? 'ছবি পরিবর্তন (Change)' : 'ছবি আপলোড করুন'}</span>
                </button>

                {slot.currentUrl !== slot.defaultUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      handleApplyNewImage(slot.defaultUrl, slot);
                    }}
                    className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl border border-slate-700 transition-colors cursor-pointer"
                    title={slot.defaultUrl ? 'ডিফল্ট ছবি ফিরিয়ে আনুন' : 'ছবি মুছে ফেলুন (Clear)'}
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Universal Image Change Modal */}
      {editingSlot && (
        <UniversalImageChangeModal
          isOpen={!!editingSlot}
          onClose={() => setEditingSlot(null)}
          title={editingSlot.title}
          titleBn={editingSlot.titleBn}
          subtitle={`অবস্থান: ${editingSlot.locationLabel}`}
          currentImageUrl={editingSlot.currentUrl}
          defaultImageUrl={editingSlot.defaultUrl}
          folder={editingSlot.category === 'services' ? 'services' : editingSlot.category === 'homepage' ? 'hero' : 'projects'}
          targetKey={editingSlot.targetKey || editingSlot.id}
          onSave={handleApplyNewImage}
        />
      )}
    </div>
  );
};
