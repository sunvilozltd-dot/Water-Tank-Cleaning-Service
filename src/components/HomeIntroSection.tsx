import React from 'react';
import { Phone, MessageCircle, FileText, MapPin, ArrowRight } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import {
  resolveAuthoritativeHotline,
  resolveAuthoritativeHotlineDisplay
} from '../seo/seoResolver';
import { trackEvent, trackPhoneClick, trackWhatsAppClick } from '../utils/tracking';
import { buildWhatsAppDirectUrl } from '../utils/whatsapp';

interface HomeIntroSectionProps {
  onOpenQuoteModal: (serviceName?: string) => void;
  onNavigate?: (path: string) => void;
}

const CORE_SERVICE_LINKS = [
  {
    href: '/services/water-tank-cleaning',
    labelBn: 'পানির ট্যাংক পরিষ্কার সার্ভিস',
    labelEn: 'Water Tank Cleaning'
  },
  {
    href: '/services/overhead-tank-cleaning',
    labelBn: 'ওভারহেড ট্যাংক পরিষ্কার',
    labelEn: 'Overhead Tank Cleaning'
  },
  {
    href: '/services/underground-water-tank-cleaning',
    labelBn: 'আন্ডারগ্রাউন্ড রিজার্ভ ট্যাংক পরিষ্কার',
    labelEn: 'Underground Reserve Tank Cleaning'
  },
  {
    href: '/services/pipeline-cleaning',
    labelBn: 'পানির পাইপলাইন পরিষ্কার',
    labelEn: 'Water Pipeline Cleaning'
  }
];

const CONFIRMED_AREA_LINKS = [
  { href: '/service-areas/dhaka', labelBn: 'ঢাকা সার্ভিস এরিয়া', labelEn: 'Dhaka Areas' },
  { href: '/service-areas/gazipur', labelBn: 'গাজীপুর', labelEn: 'Gazipur' },
  { href: '/service-areas/narayanganj', labelBn: 'নারায়ণগঞ্জ', labelEn: 'Narayanganj' },
  { href: '/service-areas/savar', labelBn: 'সাভার', labelEn: 'Savar' }
];

export const HomeIntroSection: React.FC<HomeIntroSectionProps> = ({
  onOpenQuoteModal,
  onNavigate
}) => {
  const { lang } = useLanguage();
  const { business } = useSiteConfig();

  const hotlineE164 = resolveAuthoritativeHotline(business.phone);
  const hotlineDisplay = resolveAuthoritativeHotlineDisplay(business.displayPhone, business.phone);
  const prefilledWhatsappMessage =
    'আসসালামু আলাইকুম। আমি ঢাকায় পানির ট্যাংক / পাইপলাইন পরিষ্কার সার্ভিস নিতে আগ্রহী। অনুগ্রহ করে কোটেশন ও বুকিং প্রক্রিয়া জানাবেন।';
  const whatsappUrl = buildWhatsAppDirectUrl(business.whatsappNumber, prefilledWhatsappMessage);

  const handleLinkClick = (path: string, e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    if (onNavigate) {
      e.preventDefault();
      onNavigate(path);
    }
  };

  return (
    <section
      aria-labelledby="homepage-main-heading"
      className="bg-gradient-to-b from-[#F5FAFC] to-white border-b border-[#E2E8F0] text-[#172B3A] overflow-x-clip"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          {/* Primary H1 & Supporting Coverage Line */}
          <div className="max-w-3xl">
            <h1
              id="homepage-main-heading"
              className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#123047] tracking-tight leading-tight"
            >
              {lang === 'bn'
                ? 'ঢাকায় পানির ট্যাংক পরিষ্কার সার্ভিস'
                : 'Water Tank Cleaning Service in Dhaka'}
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-[#475569] font-medium leading-relaxed">
              {lang === 'bn'
                ? 'ঢাকা, গাজীপুর, নারায়ণগঞ্জ ও সাভারে ওভারহেড ট্যাংক, রিজার্ভ ট্যাংক ও পানির পাইপলাইন পরিষ্কারের সেবা।'
                : 'Overhead tank, underground reserve tank, and water pipeline cleaning service across Dhaka, Gazipur, Narayanganj, and Savar.'}
            </p>
          </div>

          {/* Mobile & Desktop Direct Contact CTAs */}
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 shrink-0">
            <a
              href={`tel:${hotlineE164}`}
              onClick={() => trackPhoneClick({ source: 'home_intro_h1' })}
              aria-label={lang === 'bn' ? `সরাসরি কল করুন ${hotlineDisplay}` : `Call ${hotlineDisplay}`}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-3.5 sm:px-4 py-2.5 rounded-xl bg-[#123047] hover:bg-[#0f2638] text-white font-bold text-xs sm:text-sm shadow-xs transition-colors active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#123047]"
            >
              <Phone className="w-4 h-4 text-[#38BDF8] shrink-0" aria-hidden="true" />
              <span className="truncate">{lang === 'bn' ? `কল: ${hotlineDisplay}` : `Call ${hotlineDisplay}`}</span>
            </a>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackWhatsAppClick({ source: 'home_intro_h1', service: 'Water Tank Cleaning' })}
              aria-label={lang === 'bn' ? 'WhatsApp-এ কোটেশন নিন' : 'Get a quote on WhatsApp'}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-3.5 sm:px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#20ba5a] text-white font-bold text-xs sm:text-sm shadow-xs transition-colors active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#25D366]"
            >
              <MessageCircle className="w-4 h-4 text-white shrink-0" aria-hidden="true" />
              <span className="truncate">{lang === 'bn' ? 'WhatsApp মেসেজ' : 'WhatsApp Quote'}</span>
            </a>

            <button
              type="button"
              onClick={() => {
                trackEvent('quote_click', { source: 'home_intro_h1' });
                onOpenQuoteModal();
              }}
              className="min-[360px]:col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-2 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold text-xs sm:text-sm shadow-xs transition-colors cursor-pointer active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#0D9488]"
            >
              <FileText className="w-4 h-4 text-white shrink-0" aria-hidden="true" />
              <span>{lang === 'bn' ? 'ফ্রি কোটেশন নিন' : 'Get Free Quote'}</span>
            </button>
          </div>
        </div>

        {/* Semantic Internal Links to Core Services & Confirmed Coverage Areas */}
        <div className="mt-5 pt-4 border-t border-[#E2E8F0]/80 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <nav
            aria-label={lang === 'bn' ? 'প্রধান সার্ভিসসমূহ' : 'Core Cleaning Services'}
            className="flex flex-wrap items-center gap-2"
          >
            {CORE_SERVICE_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => handleLinkClick(item.href, e)}
                className="inline-flex items-center gap-1 min-h-[38px] text-xs font-semibold text-[#123047] bg-white hover:bg-[#E8F5F3] hover:text-[#0F766E] border border-[#CBD5E1] hover:border-[#0D9488]/50 px-3 py-1.5 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-[#0D9488]"
              >
                <span>{lang === 'bn' ? item.labelBn : item.labelEn}</span>
                <ArrowRight className="w-3 h-3 opacity-70 shrink-0" aria-hidden="true" />
              </a>
            ))}
          </nav>

          <nav
            aria-label={lang === 'bn' ? 'সার্ভিস এরিয়া' : 'Confirmed Service Areas'}
            className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs"
          >
            <span className="inline-flex items-center gap-1 font-bold text-[#64748B]">
              <MapPin className="w-3.5 h-3.5 text-[#0D9488] shrink-0" aria-hidden="true" />
              {lang === 'bn' ? 'এলাকা:' : 'Areas:'}
            </span>
            {CONFIRMED_AREA_LINKS.map((area, idx) => (
              <React.Fragment key={area.href}>
                <a
                  href={area.href}
                  onClick={(e) => handleLinkClick(area.href, e)}
                  className="py-1 font-semibold text-[#0F766E] hover:text-[#123047] underline underline-offset-2 decoration-[#0D9488]/40 hover:decoration-[#123047] transition-colors focus-visible:outline-2 focus-visible:outline-[#0D9488]"
                >
                  {lang === 'bn' ? area.labelBn : area.labelEn}
                </a>
                {idx < CONFIRMED_AREA_LINKS.length - 1 && (
                  <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                )}
              </React.Fragment>
            ))}
          </nav>
        </div>
      </div>
    </section>
  );
};

export default HomeIntroSection;
