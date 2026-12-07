import React from 'react';
import { ArrowRight, FileText, Droplets, Layers, Wrench } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { useServices } from '../utils/servicesStore';
import { trackEvent } from '../utils/tracking';
import { OptimizedImage } from './OptimizedImage';
import { isDemoOrStockUrl } from '../services/imageSyncService';

interface PopularServicesSectionProps {
  onOpenQuoteModal: (serviceName?: string) => void;
  onNavigate?: (path: string) => void;
  headingAs?: 'h1' | 'h2';
  hideDirectoryLink?: boolean;
}

export const PopularServicesSection: React.FC<PopularServicesSectionProps> = ({
  onOpenQuoteModal,
  onNavigate,
  headingAs = 'h2',
  hideDirectoryLink = false
}) => {
  const HeadingTag = headingAs;
  const { lang } = useLanguage();
  const { images } = useSiteConfig();
  const { homepageServices } = useServices();

  const handleBooking = (serviceName: string) => {
    trackEvent('service_booking_click', { service: serviceName });
    onOpenQuoteModal(serviceName);
  };

  const handleNavigateDetail = (path: string) => {
    trackEvent('service_details_click', { path });
    if (onNavigate) {
      onNavigate(path);
    } else if (typeof window !== 'undefined') {
      window.history.pushState({}, '', path);
      window.dispatchEvent(new PopStateEvent('popstate'));
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  };

  const resolveCardImage = (slug: string, img?: string, featured?: string): string | undefined => {
    if (img === '' || featured === '') return undefined;
    const valid =
      img && !isDemoOrStockUrl(img)
        ? img
        : featured && !isDemoOrStockUrl(featured)
        ? featured
        : undefined;
    if (valid) return valid;

    const lower = slug.toLowerCase();
    if (lower.includes('underground')) {
      return images?.popularUndergroundImage && !isDemoOrStockUrl(images.popularUndergroundImage)
        ? images.popularUndergroundImage
        : undefined;
    }
    if (lower.includes('pipeline')) {
      return images?.popularPipelineImage && !isDemoOrStockUrl(images.popularPipelineImage)
        ? images.popularPipelineImage
        : undefined;
    }
    return images?.popularTankImage && !isDemoOrStockUrl(images.popularTankImage)
      ? images.popularTankImage
      : undefined;
  };

  const getIcon = (slug: string) => {
    const lower = slug.toLowerCase();
    if (lower.includes('pipeline')) return Wrench;
    if (lower.includes('underground')) return Layers;
    return Droplets;
  };

  return (
    <section
      id="popular-services"
      aria-labelledby="popular-services-heading"
      className="py-12 sm:py-20 bg-[#F5FAFC] border-b border-[#E2E8F0] overflow-x-clip"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12">
          <HeadingTag
            id="popular-services-heading"
            className="text-2xl sm:text-3xl font-extrabold text-[#123047] tracking-tight leading-snug"
          >
            {lang === 'bn' ? 'আমাদের জনপ্রিয় সেবাসমূহ' : 'Our Popular Services'}
          </HeadingTag>

          <p className="text-sm sm:text-base text-[#64748B] mt-2.5 leading-relaxed">
            {lang === 'bn'
              ? 'আপনার বাসা, অ্যাপার্টমেন্ট ও ভবনের পানির ট্যাংক এবং পানির পাইপলাইন পরিষ্কারে নির্ভরযোগ্য সার্ভিস।'
              : 'Reliable water tank and pipeline cleaning services for homes, apartments, and commercial buildings.'}
          </p>
        </div>

        {/* Popular Service Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
          {homepageServices.map((service) => {
            const title = lang === 'bn' ? service.titleBn || service.title : service.title;
            const desc = lang === 'bn' ? service.shortDescBn || service.shortDesc : service.shortDesc;
            const detailPath = `/services/${service.slug}`;
            const cardImage = resolveCardImage(service.slug, service.image, service.featured_image);
            const IconComp = getIcon(service.slug);

            return (
              <article
                key={service.id}
                className="bg-white rounded-xl overflow-hidden flex flex-col justify-between border border-[#E2E8F0] shadow-xs hover:border-[#0F766E]/45 transition-colors"
              >
                <a
                  href={detailPath}
                  onClick={(e) => {
                    if (
                      e.metaKey ||
                      e.ctrlKey ||
                      e.shiftKey ||
                      e.altKey ||
                      e.button !== 0
                    )
                      return;
                    e.preventDefault();
                    handleNavigateDetail(detailPath);
                  }}
                  className="block focus-visible:outline-2 focus-visible:outline-[#0D9488]"
                >
                  {cardImage ? (
                    <div className="relative w-full aspect-[16/10] overflow-hidden bg-[#F5FAFC] border-b border-[#E2E8F0]">
                      <OptimizedImage
                        src={cardImage}
                        alt={
                          lang === 'bn'
                            ? `${title} — সানভিলোজ ক্লিন কেয়ার`
                            : `${title} — Sunviloz Clean Care`
                        }
                        width={640}
                        height={400}
                        aspectRatio="16/10"
                        sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 33vw"
                        priority={false}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="p-5 sm:p-6 pb-0">
                      <div className="w-11 h-11 rounded-xl bg-[#E8F5F3] text-[#0F766E] flex items-center justify-center">
                        <IconComp className="w-5 h-5" aria-hidden="true" />
                      </div>
                    </div>
                  )}

                  <div className="p-5 sm:p-6 pb-3 space-y-2.5">
                    <h3 className="text-lg sm:text-xl font-bold text-[#123047] leading-snug">
                      {title}
                    </h3>
                    <p className="text-sm text-[#475569] leading-[1.7]">{desc}</p>
                  </div>
                </a>

                <div className="p-5 sm:p-6 pt-3 mt-auto">
                  <div className="pt-4 border-t border-[#E2E8F0] flex flex-col gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleBooking(title)}
                      className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#123047] hover:bg-[#0D2436] text-white font-bold text-xs sm:text-sm transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{lang === 'bn' ? 'ফ্রি কোটেশন নিন' : 'Get a Free Quote'}</span>
                    </button>

                    <a
                      href={detailPath}
                      onClick={(e) => {
                        if (
                          e.metaKey ||
                          e.ctrlKey ||
                          e.shiftKey ||
                          e.altKey ||
                          e.button !== 0
                        )
                          return;
                        e.preventDefault();
                        handleNavigateDetail(detailPath);
                      }}
                      className="w-full min-h-[40px] inline-flex items-center justify-center gap-1 text-xs font-semibold text-[#0F766E] hover:text-[#123047] py-1 transition-colors"
                    >
                      <span>{lang === 'bn' ? 'বিস্তারিত দেখুন' : 'View Details'}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* All Services Directory Link */}
        {!hideDirectoryLink && (
          <div className="mt-8 flex justify-center">
            <a
              href="/services"
              onClick={(e) => {
                if (
                  e.metaKey ||
                  e.ctrlKey ||
                  e.shiftKey ||
                  e.altKey ||
                  e.button !== 0
                )
                  return;
                e.preventDefault();
                handleNavigateDetail('/services');
              }}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-white hover:bg-[#E8F5F3] text-[#123047] border border-[#CBD5E1] text-xs sm:text-sm font-bold text-center transition-colors"
            >
              <span>
                {lang === 'bn'
                  ? 'সকল পরিষ্কার সার্ভিস ও বিস্তারিত দেখুন'
                  : 'Explore All Cleaning Services'}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>
          </div>
        )}
      </div>
    </section>
  );
};
