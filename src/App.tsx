import React, { useState, useEffect, useRef } from 'react';
import { LanguageProvider } from './context/LanguageContext';
import { SiteConfigProvider } from './context/SiteConfigContext';
import { HeaderNavProvider } from './context/HeaderNavContext';
import { HomepageCmsProvider } from './context/HomepageCmsContext';
import { TrackingProvider } from './context/TrackingContext';

import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { MobileStickyBar } from './components/MobileStickyBar';
import { FloatingContactButtons } from './components/FloatingContactButtons';
import { PrivacyConsentBanner } from './components/PrivacyConsentBanner';
import { AmbientWaterBackground } from './components/AmbientWaterBackground';
import { initUtmTracking } from './utils/utmTracking';
import { initAnalytics, trackPageView } from './utils/tracking';

// Critical Homepage eagerly loaded for instant FCP / LCP
import { HomePage } from './pages/HomePage';

// Route-based code splitting for secondary pages (prevents downloading heavy pages on homepage)
const AboutPage = React.lazy(() => import('./pages/AboutPage').then(m => ({ default: m.AboutPage })));
const ServicesPage = React.lazy(() => import('./pages/ServicesPage').then(m => ({ default: m.ServicesPage })));
const WaterTankCleaningPage = React.lazy(() => import('./pages/WaterTankCleaningPage').then(m => ({ default: m.WaterTankCleaningPage })));
const PipelineCleaningPage = React.lazy(() => import('./pages/PipelineCleaningPage').then(m => ({ default: m.PipelineCleaningPage })));
const ContactPage = React.lazy(() => import('./pages/ContactPage').then(m => ({ default: m.ContactPage })));
const ServiceAreaPage = React.lazy(() => import('./pages/ServiceAreaPage').then(m => ({ default: m.ServiceAreaPage })));
const LocationDetailPage = React.lazy(() => import('./pages/LocationDetailPage').then(m => ({ default: m.LocationDetailPage })));
const BlogPage = React.lazy(() => import('./pages/BlogPage').then(m => ({ default: m.BlogPage })));
const BlogPostDetailPage = React.lazy(() => import('./pages/BlogPostDetailPage').then(m => ({ default: m.BlogPostDetailPage })));
const PortfolioPage = React.lazy(() => import('./pages/PortfolioPage').then(m => ({ default: m.PortfolioPage })));
const CaseStudyDetailPage = React.lazy(() => import('./pages/CaseStudyDetailPage').then(m => ({ default: m.CaseStudyDetailPage })));
const TermsPage = React.lazy(() => import('./pages/TermsPage').then(m => ({ default: m.TermsPage })));
const PrivacyPolicyPage = React.lazy(() => import('./pages/PrivacyPolicyPage').then(m => ({ default: m.PrivacyPolicyPage })));
const FaqPage = React.lazy(() => import('./pages/FaqPage').then(m => ({ default: m.FaqPage })));
const ServiceDetailPage = React.lazy(() => import('./pages/ServiceDetailPage').then(m => ({ default: m.ServiceDetailPage })));
const GetQuotePage = React.lazy(() => import('./pages/GetQuotePage').then(m => ({ default: m.GetQuotePage })));
const ReviewsPage = React.lazy(() => import('./pages/ReviewsPage').then(m => ({ default: m.ReviewsPage })));
const NotFoundPage = React.lazy(() => import('./pages/NotFoundPage').then(m => ({ default: m.NotFoundPage })));

// Code-split Admin shell (keeps AdminAuthProvider, session checks, and Admin dashboard off all public routes)
const AdminRouteShell = React.lazy(() =>
  import('./components/AdminRouteShell').then(m => ({ default: m.AdminRouteShell }))
);

// Code-split heavy modals
const QuoteModal = React.lazy(() => import('./components/QuoteModal').then(m => ({ default: m.QuoteModal })));
const BlogDetailModal = React.lazy(() => import('./components/BlogDetailModal').then(m => ({ default: m.BlogDetailModal })));

import { BlogPost } from './types/blog';

const PageLoadingFallback: React.FC = () => (
  <div className="min-h-[50vh] flex flex-col items-center justify-center p-8 space-y-3" role="status" aria-label="Loading page">
    <div className="w-9 h-9 rounded-full border-3 border-[#0D9488]/20 border-t-[#0D9488] animate-spin" />
    <span className="text-xs text-[#64748B] font-medium">লোড হচ্ছে...</span>
  </div>
);

export interface SsrPageComponents {
  AboutPage?: React.ComponentType<any>;
  ServicesPage?: React.ComponentType<any>;
  WaterTankCleaningPage?: React.ComponentType<any>;
  PipelineCleaningPage?: React.ComponentType<any>;
  ContactPage?: React.ComponentType<any>;
  ServiceAreaPage?: React.ComponentType<any>;
  LocationDetailPage?: React.ComponentType<any>;
  BlogPage?: React.ComponentType<any>;
  BlogPostDetailPage?: React.ComponentType<any>;
  PortfolioPage?: React.ComponentType<any>;
  CaseStudyDetailPage?: React.ComponentType<any>;
  TermsPage?: React.ComponentType<any>;
  PrivacyPolicyPage?: React.ComponentType<any>;
  FaqPage?: React.ComponentType<any>;
  ServiceDetailPage?: React.ComponentType<any>;
  GetQuotePage?: React.ComponentType<any>;
  ReviewsPage?: React.ComponentType<any>;
  NotFoundPage?: React.ComponentType<any>;
}

export interface AppProps {
  initialPath?: string;
  ssrComponents?: SsrPageComponents;
}

export function isAdminRoutePath(raw: string): boolean {
  return (
    raw === '/login' ||
    raw === '/admin' ||
    raw === '/admin/' ||
    raw.startsWith('/admin/')
  );
}

function normalizeRoutePath(raw: string): string {
  if (!raw || raw === '/') return '/';
  if (raw.startsWith('/admin')) return raw;
  const trimmed = raw.replace(/\/+$/, '');
  return trimmed || '/';
}

function AppContent({ initialPath, ssrComponents }: AppProps) {
  const [currentPath, setCurrentPath] = useState<string>(() => {
    if (initialPath) return normalizeRoutePath(initialPath);
    if (typeof window !== 'undefined') {
      return normalizeRoutePath(window.location.pathname || '/');
    }
    return '/';
  });

  // Track in-app SPA navigations so initial page load (already handled by Vercel/SSR 301s) skips redundant redirect queries
  const hasNavigatedInAppRef = useRef(false);

  // Modal & drawer states
  const [isQuoteModalOpen, setIsQuoteModalOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [selectedServiceName, setSelectedServiceName] = useState<string | undefined>(undefined);
  const [selectedBlogPost, setSelectedBlogPost] = useState<BlogPost | null>(null);

  const handleOpenQuoteModal = (serviceName?: string) => {
    setSelectedServiceName(serviceName);
    setIsQuoteModalOpen(true);
  };

  const handleCloseQuoteModal = () => {
    setIsQuoteModalOpen(false);
    setSelectedServiceName(undefined);
  };

  // Sync with browser history and pathname changes
  useEffect(() => {
    initUtmTracking();
    initAnalytics();
    const handlePopState = () => {
      hasNavigatedInAppRef.current = true;
      setCurrentPath(normalizeRoutePath(window.location.pathname || '/'));
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Global route-change scroll reset & page view tracking
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
    trackPageView(currentPath);
  }, [currentPath]);

  const isAdminEntryRoute = isAdminRoutePath(currentPath);

  // Canonical client-side redirects for legacy paths + lightweight cached custom redirects on non-root SPA navigations
  useEffect(() => {
    if (typeof window === 'undefined' || isAdminEntryRoute) return;

    if (currentPath === '/water-tank-cleaning-service') {
      window.history.replaceState(null, '', '/services/water-tank-cleaning');
      setCurrentPath('/services/water-tank-cleaning');
    } else if (
      currentPath === '/pipeline-cleaning-service' ||
      currentPath === '/services/water-pipeline-cleaning' ||
      currentPath === '/services/pipe-line-cleaning' ||
      currentPath === '/services/water-pipeline-cleaning-both-water-tank'
    ) {
      window.history.replaceState(null, '', '/services/pipeline-cleaning');
      setCurrentPath('/services/pipeline-cleaning');
    } else if (
      currentPath === '/services/both-water-tank-cleaning' ||
      currentPath === '/services/both-water-tank-cleaning-with-pipeline'
    ) {
      window.history.replaceState(null, '', '/services/water-tank-cleaning');
      setCurrentPath('/services/water-tank-cleaning');
    } else if (currentPath === '/services/underground-tank-cleaning') {
      window.history.replaceState(null, '', '/services/underground-water-tank-cleaning');
      setCurrentPath('/services/underground-water-tank-cleaning');
    } else if (currentPath === '/services/overhead-water-tank-cleaning') {
      window.history.replaceState(null, '', '/services/overhead-tank-cleaning');
      setCurrentPath('/services/overhead-tank-cleaning');
    } else if (currentPath === '/areas' || currentPath === '/areas/') {
      window.history.replaceState(null, '', '/service-areas');
      setCurrentPath('/service-areas');
    } else if (currentPath.startsWith('/areas/')) {
      const areaSlug = currentPath.replace('/areas/', '').replace(/^water-tank-cleaning-/, '');
      window.history.replaceState(null, '', `/service-areas/${areaSlug}`);
      setCurrentPath(`/service-areas/${areaSlug}`);
    } else if (currentPath === '/projects' || currentPath === '/projects/') {
      window.history.replaceState(null, '', '/portfolio');
      setCurrentPath('/portfolio');
    } else if (currentPath === '/terms-and-conditions') {
      window.history.replaceState(null, '', '/terms');
      setCurrentPath('/terms');
    } else if (currentPath.startsWith('/tips/')) {
      const tipSlug = currentPath.replace('/tips/', '');
      window.history.replaceState(null, '', `/blog/${tipSlug}`);
      setCurrentPath(`/blog/${tipSlug}`);
    } else if (currentPath === '/services-faq' || currentPath === '/services-faq/') {
      window.history.replaceState(null, '', '/faq');
      setCurrentPath('/faq');
    } else if (currentPath === '/pricing' || currentPath === '/pricing/') {
      window.history.replaceState(null, '', '/get-quote');
      setCurrentPath('/get-quote');
    } else if (currentPath !== '/' && hasNavigatedInAppRef.current) {
      // Only run lightweight cached custom-redirect lookup on non-root in-app SPA navigations.
      // Direct URL loads are already handled authoritatively with HTTP 301 via vercel.json & /api/render.
      let cancelled = false;
      import('./services/urlRedirectService')
        .then(({ resolveClientUrlRedirect }) => resolveClientUrlRedirect(currentPath))
        .then((targetPath) => {
          if (!cancelled && targetPath && targetPath !== currentPath) {
            window.history.replaceState(null, '', targetPath);
            setCurrentPath(targetPath);
          }
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }
  }, [currentPath, isAdminEntryRoute]);

  const navigate = (path: string) => {
    hasNavigatedInAppRef.current = true;
    const normalizedTarget = path.includes('#') ? path : normalizeRoutePath(path);
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', normalizedTarget);
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
    setCurrentPath(normalizeRoutePath(normalizedTarget.split('#')[0] || '/'));
  };

  // Intercept normal anchor clicks that point to internal paths
  useEffect(() => {
    const handleGlobalClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = (e.target as HTMLElement).closest('a');
      if (!target || target.target === '_blank') return;

      const href = target.getAttribute('href');
      if (href && href.startsWith('/') && !href.startsWith('//') && !target.hasAttribute('download')) {
        // If it's a hash anchor like /#quote or /#services while on home
        if (href.startsWith('/#')) {
          if (currentPath === '/') {
            e.preventDefault();
            const id = href.replace('/#', '');
            const el = document.getElementById(id);
            if (el) el.scrollIntoView({ behavior: 'smooth' });
            return;
          }
        }

        e.preventDefault();
        navigate(href);
      }
    };

    document.addEventListener('click', handleGlobalClick);
    return () => document.removeEventListener('click', handleGlobalClick);
  }, [currentPath]);

  // Handle Admin & Login Routes (lazy AdminRouteShell isolates AdminAuthProvider off public pages)
  if (isAdminEntryRoute) {
    return (
      <React.Suspense fallback={<PageLoadingFallback />}>
        <AdminRouteShell
          currentPath={currentPath}
          onNavigate={navigate}
          onSyncPath={setCurrentPath}
        />
      </React.Suspense>
    );
  }

  // Render Public Website Page
  const renderPage = () => {
    if (currentPath === '/about') {
      const Page = ssrComponents?.AboutPage || AboutPage;
      return <Page onOpenQuoteModal={() => handleOpenQuoteModal()} />;
    }
    if (currentPath === '/services') {
      const Page = ssrComponents?.ServicesPage || ServicesPage;
      return <Page onOpenQuoteModal={() => handleOpenQuoteModal()} onNavigate={navigate} />;
    }
    if (currentPath === '/get-quote' || currentPath === '/quote') {
      const Page = ssrComponents?.GetQuotePage || GetQuotePage;
      return <Page onNavigate={navigate} />;
    }
    if (currentPath === '/water-tank-cleaning-service' || currentPath === '/services/water-tank-cleaning') {
      const Page = ssrComponents?.WaterTankCleaningPage || WaterTankCleaningPage;
      return (
        <Page 
          onOpenQuoteModal={() => handleOpenQuoteModal('Water Tank Cleaning Service')} 
          onNavigate={navigate}
        />
      );
    }
    if (currentPath === '/pipeline-cleaning-service' || currentPath === '/services/pipeline-cleaning') {
      const Page = ssrComponents?.PipelineCleaningPage || PipelineCleaningPage;
      return (
        <Page 
          onOpenQuoteModal={() => handleOpenQuoteModal('Pipeline Cleaning Service')} 
          onNavigate={navigate}
        />
      );
    }
    if (currentPath.endsWith('-service') && !currentPath.startsWith('/services/')) {
      const slug = currentPath.replace('/', '');
      const Page = ssrComponents?.ServiceDetailPage || ServiceDetailPage;
      return (
        <Page
          slug={slug}
          onOpenQuoteModal={handleOpenQuoteModal}
          onNavigate={navigate}
        />
      );
    }
    if (currentPath.startsWith('/services/')) {
      const slug = currentPath.replace('/services/', '');
      const Page = ssrComponents?.ServiceDetailPage || ServiceDetailPage;
      return (
        <Page
          slug={slug}
          onOpenQuoteModal={handleOpenQuoteModal}
          onNavigate={navigate}
        />
      );
    }
    if (currentPath === '/pricing') {
      const Page = ssrComponents?.GetQuotePage || GetQuotePage;
      return <Page onNavigate={navigate} />;
    }
    if (currentPath === '/contact') {
      const Page = ssrComponents?.ContactPage || ContactPage;
      return <Page />;
    }
    if (currentPath === '/service-areas') {
      const Page = ssrComponents?.ServiceAreaPage || ServiceAreaPage;
      return <Page onNavigate={navigate} onOpenQuoteModal={handleOpenQuoteModal} />;
    }
    if (currentPath.startsWith('/service-areas/')) {
      const slug = currentPath.replace('/service-areas/', '');
      const Page = ssrComponents?.LocationDetailPage || LocationDetailPage;
      return <Page slug={slug} onOpenQuoteModal={() => handleOpenQuoteModal()} onNavigate={navigate} />;
    }
    if (currentPath.startsWith('/blog/') || currentPath.startsWith('/tips/')) {
      const slug = currentPath.replace(/^\/(blog|tips)\//, '').split('?')[0].split('#')[0];
      if (slug) {
        const Page = ssrComponents?.BlogPostDetailPage || BlogPostDetailPage;
        return (
          <Page
            slug={slug}
            onNavigate={navigate}
            onOpenQuoteModal={handleOpenQuoteModal}
          />
        );
      }
    }
    if (currentPath === '/blog' || currentPath === '/tips') {
      const Page = ssrComponents?.BlogPage || BlogPage;
      return (
        <Page
          onNavigate={navigate}
          onOpenPostModal={(post) => setSelectedBlogPost(post)}
        />
      );
    }
    if (currentPath.startsWith('/portfolio/')) {
      const slug = currentPath.replace('/portfolio/', '').split('?')[0].split('#')[0];
      if (slug) {
        const Page = ssrComponents?.CaseStudyDetailPage || CaseStudyDetailPage;
        return (
          <Page
            slug={slug}
            onNavigate={navigate}
            onOpenQuoteModal={handleOpenQuoteModal}
          />
        );
      }
    }
    if (currentPath === '/portfolio') {
      const Page = ssrComponents?.PortfolioPage || PortfolioPage;
      return <Page onNavigate={navigate} onOpenQuoteModal={handleOpenQuoteModal} />;
    }
    if (currentPath === '/terms') {
      const Page = ssrComponents?.TermsPage || TermsPage;
      return <Page onNavigate={navigate} />;
    }
    if (currentPath === '/privacy-policy') {
      const Page = ssrComponents?.PrivacyPolicyPage || PrivacyPolicyPage;
      return <Page onNavigate={navigate} />;
    }
    if (currentPath === '/faq') {
      const Page = ssrComponents?.FaqPage || FaqPage;
      return <Page />;
    }
    if (currentPath === '/reviews') {
      const Page = ssrComponents?.ReviewsPage || ReviewsPage;
      return <Page onNavigate={navigate} onOpenQuoteModal={handleOpenQuoteModal} />;
    }

    // Home Page (Always eagerly loaded for instant FCP and LCP)
    if (currentPath === '/' || currentPath === '') {
      return (
        <HomePage
          onOpenQuoteModal={handleOpenQuoteModal}
          onOpenBlogModal={(post) => setSelectedBlogPost(post)}
          onNavigate={navigate}
        />
      );
    }

    // Explicit 404 Not Found Page for all invalid URLs
    const Page = ssrComponents?.NotFoundPage || NotFoundPage;
    return <Page onNavigate={navigate} />;
  };

  return (
    <div className="relative min-h-screen w-full max-w-full overflow-x-hidden bg-[#F5FAFC] text-[#172B3A] flex flex-col font-sans selection:bg-[#0D9488] selection:text-white">
      {/* Global Ambient Water Atmosphere (Layered fixed behind content) */}
      <AmbientWaterBackground />

      {/* Top Header */}
      <Header
        onOpenQuoteModal={() => handleOpenQuoteModal()}
        onNavigate={navigate}
        onMobileMenuChange={setIsMobileMenuOpen}
      />

      {/* Main Page Content */}
      <div className="relative z-10 flex-1">
        <React.Suspense fallback={<PageLoadingFallback />}>
          {renderPage()}
        </React.Suspense>
      </div>

      {/* Footer (includes safe-area bottom reserve for MobileStickyBar) */}
      <div>
        <Footer onNavigate={navigate} />
      </div>

      {/* Mobile Sticky Bar & Floating Action Buttons */}
      <MobileStickyBar
        onOpenQuoteModal={() => handleOpenQuoteModal()}
        isHidden={
          isQuoteModalOpen ||
          isMobileMenuOpen ||
          Boolean(selectedBlogPost) ||
          currentPath === '/get-quote' ||
          currentPath === '/contact' ||
          isAdminEntryRoute
        }
      />
      <FloatingContactButtons onOpenQuoteModal={() => handleOpenQuoteModal()} />

      {/* GDPR / Privacy Consent Banner */}
      <PrivacyConsentBanner />

      {/* Instant Quote Request Modal */}
      {isQuoteModalOpen && (
        <React.Suspense fallback={null}>
          <QuoteModal 
            serviceName={selectedServiceName}
            onClose={handleCloseQuoteModal} 
          />
        </React.Suspense>
      )}

      {/* Blog Post Detail Modal */}
      {selectedBlogPost && (
        <React.Suspense fallback={null}>
          <BlogDetailModal
            post={selectedBlogPost}
            onClose={() => setSelectedBlogPost(null)}
            onOpenQuoteModal={() => {
              setSelectedBlogPost(null);
              handleOpenQuoteModal();
            }}
          />
        </React.Suspense>
      )}
    </div>
  );
}

export default function App({ initialPath, ssrComponents }: AppProps = {}) {
  return (
    <LanguageProvider>
      <SiteConfigProvider>
        <HeaderNavProvider>
          <HomepageCmsProvider>
            <TrackingProvider>
              <AppContent initialPath={initialPath} ssrComponents={ssrComponents} />
            </TrackingProvider>
          </HomepageCmsProvider>
        </HeaderNavProvider>
      </SiteConfigProvider>
    </LanguageProvider>
  );
}
