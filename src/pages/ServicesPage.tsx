import React from 'react';
import { ArrowRight } from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { ServicesSection } from '../components/ServicesSection';
import { SolutionProcessSection } from '../components/SolutionProcessSection';
import { FinalCtaSection } from '../components/FinalCtaSection';
import { useLanguage } from '../context/LanguageContext';
import { useServices } from '../utils/servicesStore';

interface ServicesPageProps {
  onOpenQuoteModal: () => void;
  onNavigate?: (path: string) => void;
}

const CORE_HIGHLIGHT_SLUGS = new Set([
  'overhead-water-tank-cleaning',
  'overhead-tank-cleaning',
  'underground-water-tank-cleaning',
  'water-pipeline-cleaning',
  'pipeline-cleaning',
  'water-tank-cleaning'
]);

export const ServicesPage: React.FC<ServicesPageProps> = ({ onOpenQuoteModal, onNavigate }) => {
  const { lang } = useLanguage();
  const { services } = useServices();

  const activeServices = services.filter(s => s.is_active !== false);
  const additionalServices = activeServices.filter(s => !CORE_HIGHLIGHT_SLUGS.has(s.slug.toLowerCase()));

  const handleServiceLink = (path: string, e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  return (
    <main className="min-h-screen bg-transparent text-[#172B3A] py-6 sm:py-8 px-4 sm:px-6 max-w-7xl mx-auto space-y-10 sm:space-y-12 overflow-x-clip">
      <SeoHead
        canonicalPath="/services"
        canonicalUrl="https://sunvilozcleancare.com/services"
        breadcrumbs={[
          { name: lang === 'bn' ? 'হোম' : 'Home', path: '/' },
          { name: lang === 'bn' ? 'সার্ভিসসমূহ' : 'Services', path: '/services' }
        ]}
      />
      <Breadcrumbs items={[{ label: lang === 'bn' ? 'সার্ভিসসমূহ' : 'Services', href: '/services' }]} />

      <ServicesSection
        onOpenQuoteModal={onOpenQuoteModal}
        onNavigate={onNavigate}
        headingAs="h1"
        hideDirectoryLink
      />

      <section
        aria-labelledby="complete-water-tank-service-heading"
        className="bg-white rounded-2xl border border-[#E2E8F0] p-6 sm:p-8 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-6"
      >
        <div className="space-y-2 max-w-2xl">
          <span className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">
            {lang === 'bn' ? 'পূর্ণাঙ্গ গাইড ও সার্ভিস' : 'Complete Service Pillar'}
          </span>
          <h2
            id="complete-water-tank-service-heading"
            className="text-xl sm:text-2xl font-extrabold text-[#123047] leading-snug"
          >
            {lang === 'bn'
              ? 'ঢাকায় সম্পূর্ণ পানির ট্যাংক পরিষ্কার সার্ভিস (ওভারহেড ও আন্ডারগ্রাউন্ড)'
              : 'Complete Water Tank Cleaning Service in Dhaka (Overhead & Underground)'}
          </h2>
          <p className="text-sm text-[#475569] leading-relaxed">
            {lang === 'bn'
              ? 'বাসা, অ্যাপার্টমেন্ট ও বাণিজ্যিক ভবনের পানির ট্যাংক পরিষ্কারের ৮-ধাপের প্রফেশনাল পদ্ধতি, স্বাস্থ্যসম্মত জীবাণুমুক্তকরণ এবং ঢাকার সার্ভিস এরিয়া সম্পর্কে বিস্তারিত জানুন।'
              : 'Explore our complete 8-step hygienic water tank cleaning process for residential and commercial buildings, safe sanitization standards, and Dhaka service coverage.'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
          <a
            href="/services/water-tank-cleaning"
            onClick={(e) => handleServiceLink('/services/water-tank-cleaning', e)}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-xs sm:text-sm font-bold transition-colors no-underline"
          >
            <span>
              {lang === 'bn' ? 'পানির ট্যাংক ক্লিনিং বিস্তারিত' : 'Water Tank Cleaning Guide'}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </a>

          <a
            href="/service-areas/dhaka"
            onClick={(e) => handleServiceLink('/service-areas/dhaka', e)}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#F5FAFC] hover:bg-[#E8F5F3] text-[#123047] border border-[#CBD5E1] text-xs sm:text-sm font-bold transition-colors no-underline"
          >
            <span>
              {lang === 'bn' ? 'ঢাকার সার্ভিস এরিয়া দেখুন' : 'Dhaka Service Areas'}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </a>
        </div>
      </section>

      {additionalServices.length > 0 && (
        <section className="space-y-6" aria-labelledby="more-services-heading">
          <div className="space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-[#0D9488]">
              {lang === 'bn' ? 'অন্যান্য বিশেষায়িত সেবা' : 'Additional Specialized Services'}
            </span>
            <h2 id="more-services-heading" className="text-2xl sm:text-3xl font-extrabold text-[#123047]">
              {lang === 'bn' ? 'সম্পূর্ণ সার্ভিস ডিরেক্টরি' : 'More Water Hygiene Services'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {additionalServices.map((srv) => {
              const title = lang === 'bn' && srv.titleBn ? srv.titleBn : srv.title;
              const desc = lang === 'bn' && srv.shortDescBn ? srv.shortDescBn : srv.shortDesc;
              const targetPath = `/services/${srv.slug}`;
              return (
                <a
                  key={srv.id}
                  href={targetPath}
                  onClick={(e) => handleServiceLink(targetPath, e)}
                  className="group bg-white rounded-2xl border border-[#E2E8F0] hover:border-[#0D9488]/40 p-5 sm:p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between no-underline text-inherit focus-visible:outline-2 focus-visible:outline-[#0D9488]"
                >
                  <div className="space-y-2">
                    <h3 className="text-lg sm:text-xl font-bold text-[#123047] group-hover:text-[#0D9488] transition-colors leading-snug">
                      {title}
                    </h3>
                    {desc && (
                      <p className="text-xs sm:text-sm text-[#475569] line-clamp-3 leading-relaxed">
                        {desc}
                      </p>
                    )}
                  </div>
                  <div className="pt-3 mt-4 border-t border-[#E2E8F0] min-h-[44px] flex items-center justify-between text-xs font-bold text-[#0D9488]">
                    <span>{lang === 'bn' ? 'বিস্তারিত দেখুন' : 'View Details'}</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform shrink-0" aria-hidden="true" />
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      )}

      <SolutionProcessSection onBookService={onOpenQuoteModal} />
      <FinalCtaSection onOpenQuoteModal={onOpenQuoteModal} />
    </main>
  );
};

export default ServicesPage;
