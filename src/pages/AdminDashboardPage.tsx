import React, { useState, useEffect } from 'react';
import { AdminHeader } from '../components/AdminPanel/AdminHeader';
import { AdminSidebar, AdminTab } from '../components/AdminPanel/AdminSidebar';
import { LeadsTab } from '../components/AdminPanel/LeadsTab';
import { LeadDetailModal } from '../components/AdminPanel/LeadDetailModal';
import { ExportCsvModal } from '../components/AdminPanel/ExportCsvModal';
import { HomepageCmsTab } from '../components/AdminPanel/HomepageCmsTab';
import { ServicesTab } from '../components/AdminPanel/ServicesTab';
import { ServicesFaqTab } from '../components/AdminPanel/ServicesFaqTab';
import { ServiceFormBuilderTab } from '../components/AdminPanel/ServiceFormBuilderTab';
import { PortfolioTab } from '../components/AdminPanel/PortfolioTab';
import { ProjectVideosTab } from '../components/AdminPanel/ProjectVideosTab';
import { VideosTab } from '../components/AdminPanel/VideosTab';
import { BlogTab } from '../components/AdminPanel/BlogTab';
import { MediaLibraryTab } from '../components/AdminPanel/MediaLibraryTab';
import { WebsiteImagesTab } from '../components/AdminPanel/WebsiteImagesTab';
import { HeaderNavTab } from '../components/AdminPanel/HeaderNavTab';
import { TrackingTab } from '../components/AdminPanel/TrackingTab';
import { SettingsTab } from '../components/AdminPanel/SettingsTab';
import { AuditLogsTab } from '../components/AdminPanel/AuditLogsTab';
import { AdminUsersTab } from '../components/AdminPanel/AdminUsersTab';
import { ReviewsTab } from '../components/AdminPanel/ReviewsTab';
import { FreeUsageMonitoringTab } from '../components/AdminPanel/FreeUsageMonitoringTab';
import { ServiceZoneManagerTab } from '../components/AdminPanel/ServiceZoneManagerTab';

import { QuoteLead, LeadStatus, ServiceItem, ProjectItem, VideoItem } from '../types';
import { BlogPost } from '../types/blog';
import { getAllReviewsForAdmin, REVIEWS_CHANGED_EVENT } from '../services/reviewService';
import { getLeads, updateLeadStatus, updateLeadDetails, deleteLead } from '../services/leadService';
import {
  fetchServicesWithStatus,
  saveServiceWithResult,
  deleteServiceWithResult
} from '../utils/servicesStore';
import {
  fetchProjectsFromSupabase,
  saveProjectWithResult,
  deleteProjectWithResult
} from '../utils/portfolioStore';
import { fetchVideosFromSupabase } from '../utils/videosStore';
import {
  fetchBlogPostsWithStatus,
  saveBlogPostWithResult,
  deleteBlogPostWithResult,
  seedDefaultBlogPosts
} from '../utils/blogStore';
import { isSupabaseConfigured, SUPABASE_NOT_CONFIGURED_MESSAGE } from '../utils/supabaseConfig';
import { SeoHead } from '../components/SeoHead';
import {
  CACHE_INVALIDATION_EVENT,
  CacheInvalidationResult,
  invalidateServerSeoCache
} from '../services/indexnowService';

export interface AdminActionResult {
  success: boolean;
  error?: string;
}

interface AdminDashboardPageProps {
  onNavigateHome: () => void;
}

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({ onNavigateHome }) => {
  const [currentTab, setCurrentTab] = useState<AdminTab>('homepage-cms'); // Default to Customize Homepage Hero Video so user sees it right away!
  const [leads, setLeads] = useState<QuoteLead[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [pendingReviewsCount, setPendingReviewsCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [cacheAlert, setCacheAlert] = useState<CacheInvalidationResult | null>(null);
  const [retryingCache, setRetryingCache] = useState(false);
  const supabaseReady = isSupabaseConfigured();

  // Modals
  const [selectedLead, setSelectedLead] = useState<QuoteLead | null>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setActionFeedback({ type, message });
    if (type === 'success') {
      setTimeout(() => {
        setActionFeedback(prev => (prev?.message === message ? null : prev));
      }, 4000);
    }
  };

  const loadData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [leadsRes, srvRes, projRes, vidRes, postRes, revRes] = await Promise.allSettled([
        getLeads(),
        fetchServicesWithStatus(),
        fetchProjectsFromSupabase({ includeDrafts: true }),
        fetchVideosFromSupabase(),
        fetchBlogPostsWithStatus({ includeUnpublished: true }),
        getAllReviewsForAdmin()
      ]);

      const readErrors: string[] = [];

      if (leadsRes.status === 'fulfilled') {
        setLeads(leadsRes.value);
      } else {
        readErrors.push(`লিডস: ${leadsRes.reason?.message || 'লোড ব্যর্থ'}`);
      }

      if (srvRes.status === 'fulfilled') {
        setServices(srvRes.value.services);
        if (srvRes.value.error && isSupabaseConfigured()) {
          readErrors.push(`সার্ভিস: ${srvRes.value.error}`);
        }
      } else {
        readErrors.push(`সার্ভিস: ${srvRes.reason?.message || 'লোড ব্যর্থ'}`);
      }

      if (projRes.status === 'fulfilled') {
        setProjects(projRes.value);
      } else {
        readErrors.push(`পোর্টফোলিও: ${projRes.reason?.message || 'লোড ব্যর্থ'}`);
      }

      if (vidRes.status === 'fulfilled') {
        setVideos(vidRes.value);
      } else {
        readErrors.push(`ভিডিও: ${vidRes.reason?.message || 'লোড ব্যর্থ'}`);
      }

      if (postRes.status === 'fulfilled') {
        setPosts(postRes.value.posts);
        if (postRes.value.error && isSupabaseConfigured()) {
          readErrors.push(`ব্লগ: ${postRes.value.error}`);
        }
      } else {
        readErrors.push(`ব্লগ: ${postRes.reason?.message || 'লোড ব্যর্থ'}`);
      }

      if (revRes.status === 'fulfilled') {
        setPendingReviewsCount(revRes.value.filter(r => r.status === 'pending' && !r.isSpam).length);
      } else {
        readErrors.push(`রিভিউ: ${revRes.reason?.message || 'লোড ব্যর্থ'}`);
      }

      if (readErrors.length > 0) {
        setLoadError(`কিছু অ্যাডমিন ডেটা ডাটাবেজ থেকে লোড করতে সমস্যা হয়েছে — ${readErrors.join(' | ')}`);
      }
    } catch (e: any) {
      console.error('Failed to load admin data:', e);
      setLoadError(e?.message || 'অ্যাডমিন ডেটা লোড করতে অপ্রত্যাশিত ত্রুটি হয়েছে।');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();

    const handleDataChanged = () => {
      loadData();
    };
    const handleCacheInvalidationStatus = (evt: Event) => {
      const detail = (evt as CustomEvent<CacheInvalidationResult>).detail;
      if (!detail) return;
      if (detail.success) {
        setCacheAlert(null);
      } else {
        setCacheAlert(detail);
      }
    };
    window.addEventListener('sunviloz_services_changed', handleDataChanged);
    window.addEventListener(REVIEWS_CHANGED_EVENT, handleDataChanged);
    window.addEventListener(CACHE_INVALIDATION_EVENT, handleCacheInvalidationStatus);
    return () => {
      window.removeEventListener('sunviloz_services_changed', handleDataChanged);
      window.removeEventListener(REVIEWS_CHANGED_EVENT, handleDataChanged);
      window.removeEventListener(CACHE_INVALIDATION_EVENT, handleCacheInvalidationStatus);
    };
  }, []);

  const handleRetryCacheInvalidation = async () => {
    setRetryingCache(true);
    try {
      const res = await invalidateServerSeoCache();
      if (res.success) {
        setCacheAlert(null);
      } else {
        setCacheAlert(res);
      }
    } finally {
      setRetryingCache(false);
    }
  };

  const handleUpdateLeadStatus = async (id: string, status: LeadStatus) => {
    try {
      await updateLeadStatus(id, status);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.message || 'লিডের স্ট্যাটাস আপডেট করা যায়নি।');
    }
  };

  const handleSaveLead = async (lead: QuoteLead) => {
    try {
      await updateLeadDetails(lead);
      await loadData();
      showFeedback('success', 'লিডের তথ্য সফলভাবে সংরক্ষিত হয়েছে।');
    } catch (err: any) {
      showFeedback('error', err?.message || 'লিডের তথ্য সংরক্ষণ করা যায়নি।');
    }
  };

  const handleDeleteLead = async (id: string) => {
    try {
      await deleteLead(id);
      await loadData();
      showFeedback('success', 'লিড সফলভাবে মুছে ফেলা হয়েছে।');
    } catch (err: any) {
      showFeedback('error', err?.message || 'লিড মুছে ফেলা যায়নি।');
    }
  };

  const handleSaveService = async (service: ServiceItem): Promise<AdminActionResult> => {
    const res = await saveServiceWithResult(service);
    if (!res.success) {
      const errMsg = res.error || 'সার্ভিস ডাটাবেজে সংরক্ষণ করা যায়নি।';
      showFeedback('error', errMsg);
      return { success: false, error: errMsg };
    }
    await loadData();
    showFeedback('success', 'সার্ভিস সফলভাবে ডাটাবেজে সংরক্ষিত হয়েছে।');
    return { success: true };
  };

  const handleDeleteService = async (id: string): Promise<AdminActionResult> => {
    const res = await deleteServiceWithResult(id);
    if (!res.success) {
      const errMsg = res.error || 'সার্ভিস মুছে ফেলা যায়নি।';
      showFeedback('error', errMsg);
      return { success: false, error: errMsg };
    }
    await loadData();
    showFeedback('success', 'সার্ভিস সফলভাবে মুছে ফেলা হয়েছে।');
    return { success: true };
  };

  const handleSaveProject = async (project: ProjectItem): Promise<AdminActionResult> => {
    const res = await saveProjectWithResult(project);
    if (!res.success) {
      const errMsg = res.error || 'কেস স্টাডি ডাটাবেজে সংরক্ষণ করা যায়নি।';
      showFeedback('error', errMsg);
      return { success: false, error: errMsg };
    }
    await loadData();
    showFeedback('success', 'কেস স্টাডি সফলভাবে ডাটাবেজে সংরক্ষিত হয়েছে।');
    return { success: true };
  };

  const handleDeleteProject = async (id: string): Promise<AdminActionResult> => {
    const res = await deleteProjectWithResult(id);
    if (!res.success) {
      const errMsg = res.error || 'কেস স্টাডি মুছে ফেলা যায়নি।';
      showFeedback('error', errMsg);
      return { success: false, error: errMsg };
    }
    await loadData();
    showFeedback('success', 'কেস স্টাডি সফলভাবে মুছে ফেলা হয়েছে।');
    return { success: true };
  };

  const handleSavePost = async (post: BlogPost): Promise<AdminActionResult> => {
    const res = await saveBlogPostWithResult(post);
    if (!res.success) {
      const errMsg = res.error || 'আর্টিকেল ডাটাবেজে সংরক্ষণ করা যায়নি।';
      showFeedback('error', errMsg);
      return { success: false, error: errMsg };
    }
    await loadData();
    showFeedback('success', 'আর্টিকেল সফলভাবে ডাটাবেজে সংরক্ষিত হয়েছে।');
    return { success: true };
  };

  const handleDeletePost = async (id: string): Promise<AdminActionResult> => {
    const res = await deleteBlogPostWithResult(id);
    if (!res.success) {
      const errMsg = res.error || 'আর্টিকেল মুছে ফেলা যায়নি।';
      showFeedback('error', errMsg);
      return { success: false, error: errMsg };
    }
    await loadData();
    showFeedback('success', 'আর্টিকেল সফলভাবে মুছে ফেলা হয়েছে।');
    return { success: true };
  };

  const handleSeedDefaultPosts = async () => {
    const res = await seedDefaultBlogPosts();
    if (!res.success) {
      showFeedback('error', res.error || 'স্টার্টার আর্টিকেল ডাটাবেজে সংরক্ষণ করা যায়নি।');
      return;
    }
    await loadData();
    showFeedback('success', `${res.count}টি স্টার্টার আর্টিকেল সফলভাবে ডাটাবেজে যুক্ত হয়েছে।`);
  };

  const pendingLeadsCount = leads.filter(l => l.status === 'New' || (l.status as string) === 'new').length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      <SeoHead
        title="Admin Dashboard - Sunviloz Clean Care"
        description="Admin dashboard to manage Customize Homepage Hero Video, quote leads, and services."
        noIndex={true}
      />

      <AdminHeader 
        onNavigateHome={onNavigateHome} 
        onRefresh={loadData}
        isRefreshing={loading}
      />

      {!supabaseReady && (
        <div
          role="alert"
          className="bg-amber-950/90 border-b border-amber-700/70 px-4 sm:px-6 py-3 text-xs text-amber-100"
        >
          <strong className="font-bold text-amber-300">Supabase কনফিগারেশন পাওয়া যায়নি:</strong>{' '}
          <span>{SUPABASE_NOT_CONFIGURED_MESSAGE}</span>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="bg-rose-950/90 border-b border-rose-700/70 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-100"
        >
          <span>{loadError}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold disabled:opacity-50 cursor-pointer"
            >
              পুনরায় লোড করুন
            </button>
            <button
              type="button"
              onClick={() => setLoadError(null)}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              বন্ধ করুন
            </button>
          </div>
        </div>
      )}

      {actionFeedback && (
        <div
          role={actionFeedback.type === 'error' ? 'alert' : 'status'}
          className={`border-b px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 text-xs ${
            actionFeedback.type === 'error'
              ? 'bg-rose-950/90 border-rose-700/70 text-rose-100'
              : 'bg-emerald-950/90 border-emerald-700/70 text-emerald-100'
          }`}
        >
          <span>{actionFeedback.message}</span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="px-2 py-0.5 rounded bg-slate-800/80 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            বন্ধ করুন
          </button>
        </div>
      )}

      {cacheAlert && !cacheAlert.success && (
        <div
          role="alert"
          className="bg-amber-950/90 border-b border-amber-700/60 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-100"
        >
          <div>
            <strong className="font-bold text-amber-300">সতর্কতা: সার্ভার SEO ক্যাশ রিফ্রেশ সম্পূর্ণ হয়নি</strong>{' '}
            <span>— {cacheAlert.message} ({cacheAlert.attempts} বার চেষ্টা করা হয়েছে)</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={retryingCache}
              onClick={handleRetryCacheInvalidation}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {retryingCache ? 'চেষ্টা চলছে...' : 'পুনরায় ক্যাশ রিফ্রেশ করুন'}
            </button>
            <button
              type="button"
              onClick={() => setCacheAlert(null)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              বন্ধ করুন
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col md:flex-row">
        <AdminSidebar
          currentTab={currentTab}
          onTabChange={setCurrentTab}
          pendingLeadsCount={pendingLeadsCount}
          pendingReviewsCount={pendingReviewsCount}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl overflow-y-auto">
          {currentTab === 'homepage-cms' && <HomepageCmsTab />}

          {currentTab === 'service-zones' && <ServiceZoneManagerTab />}

          {currentTab === 'leads' && (
            <LeadsTab
              leads={leads}
              onSelectLead={setSelectedLead}
              onUpdateStatus={handleUpdateLeadStatus}
              onOpenExportModal={() => setIsExportModalOpen(true)}
              onDeleteLead={handleDeleteLead}
            />
          )}

          {currentTab === 'reviews' && (
            <ReviewsTab />
          )}

          {currentTab === 'services' && (
            <ServicesTab
              services={services}
              onSaveService={handleSaveService}
              onDeleteService={handleDeleteService}
            />
          )}

          {currentTab === 'services-faq' && (
            <ServicesFaqTab />
          )}

          {currentTab === 'booking-forms' && (
            <ServiceFormBuilderTab />
          )}

          {currentTab === 'portfolio' && (
            <PortfolioTab
              projects={projects}
              onSaveProject={handleSaveProject}
              onDeleteProject={handleDeleteProject}
            />
          )}

          {currentTab === 'videos' && (
            <ProjectVideosTab />
          )}

          {currentTab === 'blog' && (
            <BlogTab
              posts={posts}
              onSavePost={handleSavePost}
              onDeletePost={handleDeletePost}
              onSeedDefaults={handleSeedDefaultPosts}
            />
          )}

          {currentTab === 'website-images' && <WebsiteImagesTab />}

          {currentTab === 'media' && <MediaLibraryTab />}

          {currentTab === 'headernav' && <HeaderNavTab />}

          {currentTab === 'tracking' && <TrackingTab />}

          {currentTab === 'settings' && (
            <SettingsTab onGoToHeroVideo={() => setCurrentTab('homepage-cms')} />
          )}

          {currentTab === 'admin-users' && <AdminUsersTab />}

          {currentTab === 'audit' && <AuditLogsTab />}

          {currentTab === 'free-usage' && <FreeUsageMonitoringTab />}
        </main>
      </div>

      {selectedLead && (
        <LeadDetailModal
          lead={selectedLead}
          onClose={() => setSelectedLead(null)}
          onSave={handleSaveLead}
          onDelete={handleDeleteLead}
        />
      )}

      {isExportModalOpen && (
        <ExportCsvModal
          leads={leads}
          onClose={() => setIsExportModalOpen(false)}
        />
      )}
    </div>
  );
};
