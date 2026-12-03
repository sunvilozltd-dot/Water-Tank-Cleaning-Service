import React from 'react';
import { 
  ArrowRight, 
  MessageCircle, 
  CalendarCheck
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { useServices } from '../utils/servicesStore';
import { trackWhatsAppClick, trackEvent } from '../utils/tracking';
import { OptimizedImage } from './OptimizedImage';
import { isDemoOrStockUrl } from '../services/imageSyncService';

interface PopularServicesSectionProps {
  onOpenQuoteModal: (serviceName?: string) => void;
  onNavigate?: (path: string) => void;
}

export const PopularServicesSection: React.FC<PopularServicesSectionProps> = ({
  onOpenQuoteModal,
  onNavigate
}) => {
  const { lang } = useLanguage();
  const { business, images } = useSiteConfig();
  const { homepageServices } = useServices();

  const getWhatsAppUrl = (serviceName: string) => {
    const rawNumber = (business.whatsappNumber || '8801609999612').replace(/[^0-9]/g, '');
    const message = `আসসালামু আলাইকুম। আমি ${serviceName} নিতে আগ্রহী। আমার এলাকা: ঢাকা। অনুগ্রহ করে সার্ভিসের মূল্য ও বুকিং প্রক্রিয়া জানাবেন।`;
    return `https://wa.me/${rawNumber}?text=${encodeURIComponent(message)}`;
  };

  const handleBooking = (serviceName: string) => {
    trackEvent('service_booking_click', { service: serviceName });
    onOpenQuoteModal(serviceName);
  };

  const handleNavigateDetail = (slug: string) => {
    const path = `/services/${slug}`;
    trackEvent('service_details_click', { path });
    if (onNavigate) {
      onNavigate(path);
    } else if (typeof window !== 'undefined') {
      window.history.pushState({}, '', path);
      window.dispatchEvent(new PopStateEvent('popstate'));
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  };

  // Popular Services: Strictly the 3 specialized water hygiene services
  const primaryServices = homepageServices.filter(service => {
    const slug = service.slug.toLowerCase();
    return (
      slug === 'overhead-water-tank-cleaning' ||
      slug === 'underground-water-tank-cleaning' ||
      slug === 'water-pipeline-cleaning' ||
      slug === 'water-tank-cleaning' ||
      slug === 'pipeline-cleaning' ||
      service.id === 'srv-overhead-water-tank' ||
      service.id === 'srv-underground-water-tank' ||
      service.id === 'srv-water-pipeline'
    );
  }).slice(0, 3);

  const displayedPopular = primaryServices.length > 0 ? primaryServices : homepageServices.slice(0, 3);

  return (
    <section 
      id="popular-services" 
      aria-labelledby="popular-services-heading"
      className="py-14 sm:py-20 bg-[#F5FAFC] border-b border-[#E2E8F0] relative overflow-hidden"
    >
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold tracking-widest text-[#0D9488] uppercase mb-2.5 bg-[#E8F5F3] px-3.5 py-1 rounded-full border border-[#0D9488]/30">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488] animate-pulse" aria-hidden="true" />
            <span>{lang === 'bn' ? 'আমাদের সক্রিয় বিশেষায়িত সেবাসমূহ' : 'Our Specialized Services'}</span>
          </div>
          
          <h2 
            id="popular-services-heading" 
            className="text-2xl sm:text-3xl md:text-4xl font-black text-[#123047] tracking-tight"
          >
            {lang === 'bn' ? 'পেশাদার পানির ট্যাংক ও পাইপলাইন ক্লিনিং' : 'Professional Water Tank & Pipeline Cleaning'}
          </h2>
          
          <div className="w-20 h-1 bg-gradient-to-r from-transparent via-[#0D9488] to-transparent mx-auto my-3.5 rounded-full" />
          
          <p className="text-sm sm:text-base text-[#64748B] leading-relaxed">
            {lang === 'bn'
              ? 'ঢাকা ও আশপাশের বাসাবাড়ি, অ্যাপার্টমেন্ট ও বাণিজ্যিক ভবনের নিরাপদ পানির জন্য আমাদের বিশেষায়িত ওয়াটার ট্যাংক ক্লিনিং ও পাইপলাইন পরিষ্কার সার্ভিস।'
              : 'Our focused water tank cleaning services and pipeline cleaning solutions for residences, apartments, and commercial buildings across Dhaka.'}
          </p>
        </div>

        {/* Dynamic Responsive Grid: 3 columns on desktop, 1 or 2 on tablet/mobile */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 items-stretch">
          {displayedPopular.map((service, index) => {
            const title = lang === 'bn' ? (service.titleBn || service.title) : service.title;
            const titleEn = service.title;

            const isSlugUnderground = service.slug.includes('underground') || service.id.includes('underground');
            const isSlugPipeline = service.slug.includes('pipeline') || service.id.includes('pipeline');
            const isSlugOverhead = service.slug.includes('overhead') || service.id.includes('overhead');

            // Check for intentional removal: if an image is explicitly empty string, respect removal
            const isExplicitlyRemoved = service.image === '' || service.featured_image === '';
            const validServiceImg = (service.image && !isDemoOrStockUrl(service.image)) ? service.image : undefined;
            const validFeaturedImg = (service.featured_image && !isDemoOrStockUrl(service.featured_image)) ? service.featured_image : undefined;

            let cardImage: string | undefined = isExplicitlyRemoved ? '' : (validServiceImg || validFeaturedImg);

            if (!cardImage && !isExplicitlyRemoved) {
              if (isSlugUnderground) {
                cardImage = (images?.popularUndergroundImage && !isDemoOrStockUrl(images.popularUndergroundImage))
                  ? images.popularUndergroundImage
                  : 'https://ldzhzeyeuthdkobzxzlm.supabase.co/storage/v1/object/public/site-media/services/underground-water-tank-cleaning_1794133736994.png';
              } else if (isSlugPipeline) {
                cardImage = (images?.popularPipelineImage && !isDemoOrStockUrl(images.popularPipelineImage))
                  ? images.popularPipelineImage
                  : 'https://ldzhzeyeuthdkobzxzlm.supabase.co/storage/v1/object/public/site-media/services/water-pipeline-cleaning_1794133710278.jpg';
              } else {
                cardImage = (images?.popularTankImage && !isDemoOrStockUrl(images.popularTankImage))
                  ? images.popularTankImage
                  : 'https://ldzhzeyeuthdkobzxzlm.supabase.co/storage/v1/object/public/site-media/services/overhead-water-tank-cleaning_1794133666768.jpg';
              }
            }

            return (
              <article 
                key={service.id}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest('button, a')) return;
                  handleNavigateDetail(service.slug);
                }}
                className="group bg-white rounded-2xl sm:rounded-3xl overflow-hidden flex flex-col justify-between transition-all duration-300 shadow-sm hover:shadow-xl border border-[#E2E8F0] hover:border-[#0D9488]/40 cursor-pointer"
              >
                <a
                  href={`/services/${service.slug}`}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    handleNavigateDetail(service.slug);
                  }}
                  className="block"
                >
                  {/* Service Image matching full width of card box */}
                  <div className="relative w-full aspect-[16/10] sm:aspect-video overflow-hidden bg-[#F5FAFC]">
                    <OptimizedImage
                      src={cardImage}
                      alt={title}
                      width={640}
                      height={400}
                      aspectRatio="16/10"
                      priority={false}
                      className="w-full h-full object-cover group-hover:scale-104 transition-transform duration-500"
                    />
                  </div>

                  {/* Service Titles */}
                  <div className="p-5 sm:p-6 pb-2 space-y-1.5">
                    <h3 className="text-lg sm:text-xl font-bold text-[#123047] group-hover:text-[#0D9488] transition-colors leading-snug">
                      {titleEn}
                    </h3>
                    {service.titleBn && (
                      <p className="text-sm font-semibold text-[#0D9488]">
                        {service.titleBn}
                      </p>
                    )}
                  </div>
                </a>

                {/* CTAs */}
                <div className="p-5 sm:p-6 pt-2 mt-auto">
                  <div className="pt-4 border-t border-[#E2E8F0] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    {/* Primary Booking / Quote CTA: Fresh Teal #0D9488 */}
                    <button
                      type="button"
                      onClick={() => handleBooking(title)}
                      className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] active:scale-95 text-white font-bold text-xs tracking-wide shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CalendarCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{lang === 'bn' ? 'কোটেশন নিন' : 'Get Quote'}</span>
                    </button>

                    {/* Details Link */}
                    <a
                      href={`/services/${service.slug}`}
                      aria-label={lang === 'bn' ? `${title} বিস্তারিত দেখুন` : `View details for ${title}`}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                        e.preventDefault();
                        handleNavigateDetail(service.slug);
                      }}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#F5FAFC] hover:bg-[#E8F5F3] text-[#123047] border border-[#E2E8F0] font-semibold text-xs transition-colors flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <span>{lang === 'bn' ? 'বিস্তারিত দেখুন' : 'View Details'}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>

                    {/* WhatsApp button: #25D366 */}
                    <a
                      href={getWhatsAppUrl(title)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackWhatsAppClick(`Card - ${service.title}`)}
                      className="min-h-[42px] px-3 py-2 rounded-xl bg-[#25D366] hover:bg-[#20ba5a] text-white flex items-center justify-center transition-all shadow-xs shrink-0 cursor-pointer"
                      title="WhatsApp"
                      aria-label={`WhatsApp for ${title}`}
                    >
                      <MessageCircle className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Descriptive Internal Links to Service Hub Pages */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <a
            href="/services/water-tank-cleaning"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              handleNavigateDetail('water-tank-cleaning');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-[#E8F5F3] text-[#123047] hover:text-[#0F766E] border border-[#CBD5E1] text-xs sm:text-sm font-bold transition-colors"
          >
            <span>{lang === 'bn' ? 'সম্পূর্ণ পানির ট্যাংক পরিষ্কার সার্ভিস গাইড' : 'Complete Water Tank Cleaning Service Guide'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </a>
          <a
            href="/services"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              if (onNavigate) {
                onNavigate('/services');
              } else if (typeof window !== 'undefined') {
                window.history.pushState({}, '', '/services');
                window.dispatchEvent(new PopStateEvent('popstate'));
                window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
              }
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#123047] hover:bg-[#0f2638] text-white text-xs sm:text-sm font-bold transition-colors"
          >
            <span>{lang === 'bn' ? 'সকল পরিষ্কার সার্ভিস দেখুন' : 'Explore All Cleaning Services'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
};
