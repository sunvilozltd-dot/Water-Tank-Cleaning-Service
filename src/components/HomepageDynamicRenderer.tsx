import React from 'react';
import { useSsrHomepageSections } from '../context/SsrHomepageSectionsContext';
import { Hero } from './Hero';
import { TrustStripSection } from './TrustStripSection';
import { PopularServicesSection } from './PopularServicesSection';

const LazyWorkVideoSection = React.lazy(() =>
  import('./WorkVideoSection').then((m) => ({ default: m.WorkVideoSection }))
);
const LazyBeforeAfterSection = React.lazy(() =>
  import('./BeforeAfterSection').then((m) => ({ default: m.BeforeAfterSection }))
);
const LazyCleaningProcessSection = React.lazy(() =>
  import('./CleaningProcessSection').then((m) => ({ default: m.CleaningProcessSection }))
);
const LazyAboutPreviewSection = React.lazy(() =>
  import('./AboutPreviewSection').then((m) => ({ default: m.AboutPreviewSection }))
);
const LazyWhyChooseUsSection = React.lazy(() =>
  import('./WhyChooseUsSection').then((m) => ({ default: m.WhyChooseUsSection }))
);
const LazyTrustSection = React.lazy(() =>
  import('./TrustSection').then((m) => ({ default: m.TrustSection }))
);
const LazyReviewsSection = React.lazy(() =>
  import('./ReviewsSection').then((m) => ({ default: m.ReviewsSection }))
);
const LazySmartQuoteWizard = React.lazy(() =>
  import('./SmartQuoteWizard').then((m) => ({ default: m.SmartQuoteWizard }))
);
const LazyServiceAreaSection = React.lazy(() =>
  import('./ServiceAreaSection').then((m) => ({ default: m.ServiceAreaSection }))
);
const LazyAllServicesFaqSection = React.lazy(() =>
  import('./AllServicesFaqSection').then((m) => ({ default: m.AllServicesFaqSection }))
);
const LazyBlogSection = React.lazy(() =>
  import('./BlogSection').then((m) => ({ default: m.BlogSection }))
);
const LazyFinalCtaSection = React.lazy(() =>
  import('./FinalCtaSection').then((m) => ({ default: m.FinalCtaSection }))
);

interface HomepageDynamicRendererProps {
  onOpenQuoteModal: (serviceName?: string) => void;
  onOpenBlogModal?: (post: any) => void;
  onNavigate?: (path: string) => void;
  onVisibleFaqsChange?: (visibleFaqs: { question: string; answer: string }[]) => void;
}

export const HomepageDynamicRenderer: React.FC<HomepageDynamicRendererProps> = ({
  onOpenQuoteModal,
  onOpenBlogModal,
  onNavigate,
  onVisibleFaqsChange
}) => {
  const ssr = useSsrHomepageSections();

  const WorkVideo = ssr?.WorkVideoSection || LazyWorkVideoSection;
  const BeforeAfter = ssr?.BeforeAfterSection || LazyBeforeAfterSection;
  const CleaningProcess = ssr?.CleaningProcessSection || LazyCleaningProcessSection;
  const AboutPreview = ssr?.AboutPreviewSection || LazyAboutPreviewSection;
  const WhyChooseUs = ssr?.WhyChooseUsSection || LazyWhyChooseUsSection;
  const Trust = ssr?.TrustSection || LazyTrustSection;
  const Reviews = ssr?.ReviewsSection || LazyReviewsSection;
  const QuoteWizard = ssr?.SmartQuoteWizard || LazySmartQuoteWizard;
  const ServiceArea = ssr?.ServiceAreaSection || LazyServiceAreaSection;
  const AllServicesFaq = ssr?.AllServicesFaqSection || LazyAllServicesFaqSection;
  const Blog = ssr?.BlogSection || LazyBlogSection;
  const FinalCta = ssr?.FinalCtaSection || LazyFinalCtaSection;

  const wrapLazy = (node: React.ReactNode) =>
    ssr ? <>{node}</> : <React.Suspense fallback={null}>{node}</React.Suspense>;

  return (
    <>
      {/* 1. Hero Section */}
      <Hero onOpenQuoteModal={onOpenQuoteModal} />

      {/* 2. Field Work Videos right after Hero */}
      {wrapLazy(<WorkVideo />)}

      {/* 3. Trust Strip & Popular Services */}
      <TrustStripSection />
      <PopularServicesSection
        onOpenQuoteModal={onOpenQuoteModal}
        onNavigate={onNavigate}
      />

      {/* 4. Remaining Homepage Sections */}
      {wrapLazy(
        <>
          <BeforeAfter />
          <CleaningProcess />
          <AboutPreview
            onOpenQuoteModal={onOpenQuoteModal}
            onNavigate={onNavigate}
          />
          <WhyChooseUs />
          <Trust onOpenQuoteModal={onOpenQuoteModal} />
          <Reviews onNavigate={onNavigate} />

          <section
            id="quote"
            className="py-12 sm:py-20 bg-[#F5FAFC] border-b border-[#E2E8F0]"
          >
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
              <QuoteWizard sourceContext="Homepage Embedded Quote Form" />
            </div>
          </section>

          <ServiceArea
            onNavigate={onNavigate}
            onAreaSelected={() => onOpenQuoteModal()}
          />

          <AllServicesFaq
            onNavigate={onNavigate}
            onVisibleFaqsChange={onVisibleFaqsChange}
          />

          <Blog
            onSelectPost={onOpenBlogModal}
            onNavigate={onNavigate}
          />

          <FinalCta onOpenQuoteModal={onOpenQuoteModal} />
        </>
      )}
    </>
  );
};

export default HomepageDynamicRenderer;
