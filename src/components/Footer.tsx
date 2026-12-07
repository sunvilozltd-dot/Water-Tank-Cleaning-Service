import React, { useState } from 'react';
import {
  Droplets,
  Phone,
  MessageCircle,
  Mail,
  MapPin,
  Clock,
  ExternalLink,
  ShieldCheck
} from 'lucide-react';
import { SUNVILOZ_BUSINESS_CONFIG } from '../config/businessConfig';
import { useLanguage } from '../context/LanguageContext';
import { useHeaderNav } from '../context/HeaderNavContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { buildWhatsAppDirectUrl } from '../utils/whatsapp';
import {
  trackGoogleMapsClick,
  trackGoogleReviewClick,
  trackPhoneClick,
  trackWhatsAppClick
} from '../utils/tracking';

interface FooterProps {
  onSelectService?: (slug: string) => void;
  onOpenLeadsAdmin?: () => void;
  onNavigateHome?: (hash?: string) => void;
  onOpenAdmin?: () => void;
  onNavigate?: (path: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const { lang } = useLanguage();
  const { headerConfig } = useHeaderNav();
  const { images, business } = useSiteConfig();
  const activeLogoUrl =
    headerConfig.logoUrl ||
    images?.logo ||
    'https://ldzhzeyeuthdkobzxzlm.supabase.co/storage/v1/object/public/site-media/branding/sunviloz-logo-official.png';
  const [logoError, setLogoError] = useState(false);
  const currentYear = new Date().getUTCFullYear();

  const primaryPhone = business.phone || SUNVILOZ_BUSINESS_CONFIG.phone;
  const primaryPhoneDisplay = business.displayPhone || SUNVILOZ_BUSINESS_CONFIG.displayPhone;
  const footerHotline = business.footerHotline || SUNVILOZ_BUSINESS_CONFIG.footerHotline;
  const footerHotlineDisplay =
    business.footerHotlineDisplay || SUNVILOZ_BUSINESS_CONFIG.footerHotlineDisplay;
  const whatsappUrl = buildWhatsAppDirectUrl(
    business.whatsappNumber || SUNVILOZ_BUSINESS_CONFIG.whatsappNumber,
    lang === 'bn'
      ? 'আসসালামু আলাইকুম। আমি পানির ট্যাংক পরিষ্কারের ফ্রি কোটেশন নিতে চাই।'
      : 'Hello Sunviloz Clean Care, I would like a free quotation.'
  );
  const mapsUrl =
    business.googleMapsDirectionsUrl ||
    business.googleBusinessProfileUrl ||
    SUNVILOZ_BUSINESS_CONFIG.googleBusinessProfileUrl;
  const officeAddress =
    lang === 'bn'
      ? business.officeAddressBn?.trim() || ''
      : business.officeAddress?.trim() || '';
  const tradeLicenseNumber = business.tradeLicenseNumber?.trim() || '';

  const handleLink = (path: string) => {
    if (onNavigate) {
      onNavigate(path);
    } else if (typeof window !== 'undefined') {
      window.history.pushState({}, '', path);
      window.dispatchEvent(new PopStateEvent('popstate'));
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
  };

  return (
    <footer
      className="bg-[#123047] text-slate-300 pt-14 sm:pt-16 pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))] sm:pb-12 border-t border-[#0e273a] text-xs sm:text-sm relative overflow-hidden"
      aria-label="Site Footer"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-slate-700/60">
          {/* Col 1 & 2: Brand Information */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-2">
              {headerConfig.logoEnabled && activeLogoUrl && !logoError ? (
                <img
                  src={activeLogoUrl}
                  alt={headerConfig.logoAlt || `${headerConfig.brandName || 'Sunviloz'} Logo`}
                  width={headerConfig.logoWidth || 48}
                  height={headerConfig.logoHeight || 38}
                  loading="lazy"
                  decoding="async"
                  onError={() => setLogoError(true)}
                  style={{
                    height: `${headerConfig.logoHeight || 38}px`,
                    width: 'auto',
                    maxWidth: `${headerConfig.logoWidth || 48}px`
                  }}
                  className="object-contain object-left shrink-0 bg-transparent"
                />
              ) : headerConfig.logoEnabled ? (
                <div
                  style={{
                    width: `${headerConfig.logoWidth || 38}px`,
                    height: `${headerConfig.logoHeight || 38}px`
                  }}
                  className="flex items-center justify-center text-[#99F6E4] shrink-0 bg-transparent"
                  aria-hidden="true"
                >
                  <Droplets className="w-8 h-8 text-[#99F6E4]" />
                </div>
              ) : null}
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-2xl text-white tracking-tight">
                    {headerConfig.brandName || 'Sunviloz'}
                  </span>
                  {headerConfig.brandSuffix && (
                    <span className="text-xs font-bold uppercase tracking-wider text-[#99F6E4] bg-white/10 px-1.5 py-0.5 rounded border border-white/15">
                      {headerConfig.brandSuffix}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-300">
                  {lang === 'bn'
                    ? headerConfig.brandTaglineBn || 'পানির ট্যাংক ও পাইপলাইন পরিষ্কার সার্ভিস'
                    : headerConfig.brandTaglineEn || 'Water Tank & Pipeline Cleaning'}
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-sm">
              {lang === 'bn'
                ? 'ঢাকা, গাজীপুর, সাভার ও নারায়ণগঞ্জের বাসাবাড়ি, অ্যাপার্টমেন্ট ও প্রতিষ্ঠানের জন্য ছাদের ট্যাংক, আন্ডারগ্রাউন্ড রিজার্ভ ট্যাংক এবং পানির পাইপলাইন পরিষ্কার সেবা।'
                : 'Professional rooftop tank, underground reserve tank, and water pipeline cleaning service for homes, apartments, and institutions across Dhaka, Gazipur, Savar, and Narayanganj.'}
            </p>

            {/* Primary Phone & WhatsApp Actions */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <a
                href={`tel:${primaryPhone}`}
                onClick={() => trackPhoneClick({ source: 'footer_call' })}
                className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0e273a] hover:bg-[#183c57] text-white border border-slate-600 font-bold text-xs transition-colors tabular-nums"
              >
                <Phone className="w-3.5 h-3.5 text-[#99F6E4] shrink-0" aria-hidden="true" />
                <span>{primaryPhoneDisplay}</span>
              </a>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackWhatsAppClick({ source: 'footer_whatsapp' })}
                className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#25D366] hover:bg-[#1EBD5A] text-white font-bold text-xs transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 text-white shrink-0" aria-hidden="true" />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>

          {/* Col 3: Services (Deduplicated — strictly one Water Pipeline Cleaning link) */}
          <div className="space-y-3">
            <h3 className="font-bold text-sm text-white uppercase tracking-wider">
              {lang === 'bn' ? 'আমাদের সেবাসমূহ' : 'Services'}
            </h3>
            <ul className="space-y-2.5 text-xs">
              <li>
                <a
                  href="/services/water-tank-cleaning"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    handleLink('/services/water-tank-cleaning');
                  }}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? 'পানির ট্যাংক পরিষ্কার সার্ভিস' : 'Water Tank Cleaning Service'}
                </a>
              </li>
              <li>
                <a
                  href="/services/overhead-tank-cleaning"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    handleLink('/services/overhead-tank-cleaning');
                  }}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? 'ছাদের ট্যাংক পরিষ্কার' : 'Overhead Water Tank Cleaning'}
                </a>
              </li>
              <li>
                <a
                  href="/services/underground-water-tank-cleaning"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    handleLink('/services/underground-water-tank-cleaning');
                  }}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? 'আন্ডারগ্রাউন্ড রিজার্ভ ট্যাংক পরিষ্কার' : 'Underground Reserve Tank Cleaning'}
                </a>
              </li>
              <li>
                <a
                  href="/services/pipeline-cleaning"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    handleLink('/services/pipeline-cleaning');
                  }}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? 'ওয়াটার পাইপলাইন ক্লিনিং' : 'Water Pipeline Cleaning'}
                </a>
              </li>
              <li>
                <a
                  href="/services"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    handleLink('/services');
                  }}
                  className="hover:text-[#99F6E4] transition-colors cursor-pointer font-semibold text-white"
                >
                  {lang === 'bn' ? 'সকল সার্ভিস দেখুন →' : 'All Services →'}
                </a>
              </li>
            </ul>
          </div>

          {/* Col 4: Quick Links */}
          <div className="space-y-3">
            <h3 className="font-bold text-sm text-white uppercase tracking-wider">
              {lang === 'bn' ? 'প্রয়োজনীয় লিংক' : 'Quick Links'}
            </h3>
            <ul className="space-y-2.5 text-xs">
              <li>
                <a
                  href="/"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    handleLink('/');
                  }}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? 'হোম পেজ' : 'Home'}
                </a>
              </li>
              <li>
                <a
                  href="/about"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    handleLink('/about');
                  }}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? 'আমাদের সম্পর্কে' : 'About Us'}
                </a>
              </li>
              <li>
                <a
                  href="/get-quote"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    handleLink('/get-quote');
                  }}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? 'ফ্রি কোটেশন নিন' : 'Get a Free Quote'}
                </a>
              </li>
              <li>
                <a
                  href="/service-areas"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    handleLink('/service-areas');
                  }}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? 'সার্ভিস এরিয়া' : 'Service Areas'}
                </a>
              </li>
              <li>
                <a
                  href="/reviews"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    handleLink('/reviews');
                  }}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? 'গ্রাহকদের মতামত' : 'Customer Reviews'}
                </a>
              </li>
              <li>
                <a
                  href="/blog"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    handleLink('/blog');
                  }}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? 'পানি সচেতনতা ব্লগ' : 'Water Hygiene Blog'}
                </a>
              </li>
              <li>
                <a
                  href="/faq"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    handleLink('/faq');
                  }}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? 'সাধারণ প্রশ্নোত্তর' : 'FAQ'}
                </a>
              </li>
              <li>
                <a
                  href="/contact"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    handleLink('/contact');
                  }}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? 'যোগাযোগ' : 'Contact Us'}
                </a>
              </li>
            </ul>
          </div>

          {/* Col 5: Contact Info, Footer-Only Hotline, Hours, Maps & Optional Verified Fields */}
          <div className="space-y-4">
            <div className="space-y-2.5">
              <h3 className="font-bold text-sm text-white uppercase tracking-wider">
                {lang === 'bn' ? 'যোগাযোগের তথ্য' : 'Contact Info'}
              </h3>
              <ul className="space-y-2.5 text-xs">
                <li className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-[#99F6E4] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <span>
                      {lang === 'bn'
                        ? business.serviceCoverageBn || SUNVILOZ_BUSINESS_CONFIG.serviceCoverageBn
                        : business.serviceCoverageEn || SUNVILOZ_BUSINESS_CONFIG.serviceCoverageEn}
                    </span>
                    {officeAddress && (
                      <span className="block text-slate-400 mt-0.5">{officeAddress}</span>
                    )}
                  </div>
                </li>

                <li className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-[#25D366] shrink-0" aria-hidden="true" />
                  <a
                    href={`tel:${primaryPhone}`}
                    onClick={() => trackPhoneClick({ source: 'footer_contact_phone' })}
                    className="hover:text-white transition-colors tabular-nums"
                  >
                    {lang === 'bn'
                      ? `ফোন ও WhatsApp: ${primaryPhoneDisplay}`
                      : `Phone & WhatsApp: ${primaryPhoneDisplay}`}
                  </a>
                </li>

                {/* Footer-only secondary hotline (09649-112288) */}
                <li className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-[#99F6E4] shrink-0" aria-hidden="true" />
                  <a
                    href={`tel:${footerHotline}`}
                    onClick={() => trackPhoneClick({ source: 'footer_hotline' })}
                    className="hover:text-white transition-colors tabular-nums"
                  >
                    {lang === 'bn'
                      ? `হটলাইন: ${footerHotlineDisplay}`
                      : `Hotline: ${footerHotlineDisplay}`}
                  </a>
                </li>

                <li className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#99F6E4] shrink-0" aria-hidden="true" />
                  <a
                    href={`mailto:${business.email || SUNVILOZ_BUSINESS_CONFIG.email}`}
                    className="hover:text-white transition-colors break-all"
                  >
                    {business.email || SUNVILOZ_BUSINESS_CONFIG.email}
                  </a>
                </li>

                <li className="flex items-start gap-2">
                  <Clock className="w-4 h-4 text-slate-300 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    {lang === 'bn'
                      ? business.operatingHoursBn || SUNVILOZ_BUSINESS_CONFIG.operatingHoursBn
                      : business.operatingHours || SUNVILOZ_BUSINESS_CONFIG.operatingHours}
                  </span>
                </li>

                {tradeLicenseNumber && (
                  <li className="flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#99F6E4] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      {lang === 'bn'
                        ? `ট্রেড লাইসেন্স: ${tradeLicenseNumber}`
                        : `Trade License: ${tradeLicenseNumber}`}
                    </span>
                  </li>
                )}
              </ul>
            </div>

            {mapsUrl && (
              <div className="pt-2 border-t border-slate-700/60 space-y-1.5 text-xs">
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackGoogleMapsClick({ source: 'footer_maps' })}
                  className="hover:text-white text-slate-300 inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#99F6E4]" aria-hidden="true" />
                  <span>
                    {lang === 'bn' ? 'Google Maps-এ দেখুন' : 'View on Google Maps'}
                  </span>
                </a>
                {business.googleReviewsUrl && (
                  <div>
                    <a
                      href={business.googleReviewsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackGoogleReviewClick({ source: 'footer_google_reviews' })}
                      className="hover:text-white text-slate-300 inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#99F6E4]" aria-hidden="true" />
                      <span>
                        {lang === 'bn' ? 'Google রিভিউ দেখুন' : 'Read Google Reviews'}
                      </span>
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Bar: Copyright & Policies (Public Admin Panel link removed) */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400 text-center sm:text-left">
          <p>&copy; {currentYear} Sunviloz Clean Care. All rights reserved.</p>

          <div className="flex items-center justify-center sm:justify-end gap-x-3 gap-y-2 flex-wrap">
            <a
              href="/privacy-policy"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                handleLink('/privacy-policy');
              }}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {lang === 'bn' ? 'গোপনীয়তা নীতি' : 'Privacy Policy'}
            </a>
            <span aria-hidden="true">•</span>
            <a
              href="/terms"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                handleLink('/terms');
              }}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {lang === 'bn' ? 'শর্তাবলী' : 'Terms & Conditions'}
            </a>
            <span aria-hidden="true">•</span>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(new CustomEvent('sunviloz_open_consent_preferences'));
                }
              }}
              className="hover:text-white text-slate-300 underline underline-offset-2 transition-colors cursor-pointer"
              title="Manage cookie consent & privacy options"
            >
              {lang === 'bn' ? 'কুকি সেটিংস' : 'Cookie Preferences'}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
