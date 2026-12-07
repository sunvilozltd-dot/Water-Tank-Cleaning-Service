import React, { useState, useEffect } from 'react';
import {
  MapPin,
  Phone,
  ArrowRight,
  PhoneCall,
  MessageCircle,
  ExternalLink
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import {
  DEFAULT_SERVICE_ZONES,
  DEFAULT_ZONE_AREAS,
  ServiceZoneRecord,
  ZoneAreaRecord,
  ZONES_CHANGED_EVENT,
  fetchZonesAndAreas,
  readSnapshotZonesAndAreas
} from '../services/zoneContentService';
import { isSupabaseConfigured } from '../utils/supabaseConfig';
import {
  resolveAuthoritativeHotline,
  resolveAuthoritativeHotlineDisplay
} from '../seo/seoResolver';
import { trackPhoneClick, trackWhatsAppClick } from '../utils/tracking';

interface ServiceAreaSectionProps {
  onAreaSelected?: (areaName: string) => void;
  onNavigate?: (path: string) => void;
}


export const ServiceAreaSection: React.FC<ServiceAreaSectionProps> = ({
  onAreaSelected = () => {},
  onNavigate
}) => {
  const { lang } = useLanguage();
  const { business } = useSiteConfig();
  const initialSnapshot = readSnapshotZonesAndAreas();
  const [zones, setZones] = useState<ServiceZoneRecord[]>(() =>
    initialSnapshot && initialSnapshot.zones.length > 0
      ? initialSnapshot.zones
      : DEFAULT_SERVICE_ZONES
  );
  const [zoneAreas, setZoneAreas] = useState<ZoneAreaRecord[]>(() =>
    initialSnapshot && initialSnapshot.areas.length > 0
      ? initialSnapshot.areas
      : DEFAULT_ZONE_AREAS
  );

  useEffect(() => {
    let active = true;
    const loadZones = async () => {
      const bundle = await fetchZonesAndAreas({ includeDrafts: false });
      if (!active) return;
      if (bundle.fromDatabase) {
        setZones(bundle.zones.length > 0 ? bundle.zones : DEFAULT_SERVICE_ZONES);
        setZoneAreas(bundle.areas.length > 0 ? bundle.areas : DEFAULT_ZONE_AREAS);
      } else if (!isSupabaseConfigured() || bundle.zones.length > 0 || bundle.areas.length > 0) {
        setZones(bundle.zones.length > 0 ? bundle.zones : DEFAULT_SERVICE_ZONES);
        setZoneAreas(bundle.areas.length > 0 ? bundle.areas : DEFAULT_ZONE_AREAS);
      }
    };
    loadZones();
    const onChanged = () => loadZones();
    if (typeof window !== 'undefined') {
      window.addEventListener(ZONES_CHANGED_EVENT, onChanged);
    }
    return () => {
      active = false;
      if (typeof window !== 'undefined') {
        window.removeEventListener(ZONES_CHANGED_EVENT, onChanged);
      }
    };
  }, []);

  const visibleZones = zones.filter((z) => z.isVisible);
  const visibleZoneAreas = zoneAreas.filter((a) => a.isVisible);

  const coreCityLinks = [
    { slug: 'dhaka', bn: 'ঢাকা', en: 'Dhaka' },
    { slug: 'gazipur', bn: 'গাজীপুর', en: 'Gazipur' },
    { slug: 'narayanganj', bn: 'নারায়ণগঞ্জ', en: 'Narayanganj' },
    { slug: 'savar', bn: 'সাভার', en: 'Savar' }
  ];

  const primaryPhoneE164 = resolveAuthoritativeHotline(business.phone);
  const primaryPhoneDisplay = resolveAuthoritativeHotlineDisplay(
    business.displayPhone,
    business.phone
  );

  const handleNavigate = (path: string) => {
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

  const rawWhatsapp = (business.whatsappNumber || '8801609999612').replace(/[^0-9]/g, '');

  return (
    <section
      className="py-12 sm:py-20 bg-[#F5FAFC] border-b border-[#E2E8F0] relative overflow-hidden"
      id="service-areas"
      aria-labelledby="areas-heading"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-12 relative z-10">
        {/* Section Header + 4 Core Service Areas */}
        <div className="max-w-3xl mx-auto text-center">
          <h2
            id="areas-heading"
            className="text-2xl sm:text-3xl font-extrabold text-[#123047] tracking-tight"
          >
            {lang === 'bn'
              ? 'ঢাকা, গাজীপুর, নারায়ণগঞ্জ ও সাভারে আমাদের সার্ভিস এলাকা'
              : 'Service Coverage Across Dhaka, Gazipur, Narayanganj & Savar'}
          </h2>
          <p className="text-sm sm:text-base text-[#64748B] leading-relaxed max-w-2xl mx-auto mt-2.5">
            {lang === 'bn'
              ? 'উত্তরা, গুলশান, বনানী, ধানমন্ডি, মিরপুর, মোহাম্মদপুরসহ ঢাকা, গাজীপুর, নারায়ণগঞ্জ ও সাভারের সব প্রধান এলাকায় আমাদের নিয়মিত টিম কাজ করে।'
              : 'Our regular field teams cover Uttara, Gulshan, Banani, Dhanmondi, Mirpur, Mohammadpur, and major zones across Dhaka, Gazipur, Narayanganj & Savar.'}
          </p>

          {/* 4 Confirmed Service Areas Quick Navigation Strip */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            {coreCityLinks.map((city) => (
              <a
                key={city.slug}
                href={`/service-areas/${city.slug}`}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  handleNavigate(`/service-areas/${city.slug}`);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-[#E8F5F3] border border-[#CBD5E1] text-xs sm:text-sm font-bold text-[#123047] hover:text-[#0F766E] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                <span>{lang === 'bn' ? city.bn : city.en}</span>
              </a>
            ))}
            <a
              href="/service-areas"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                handleNavigate('/service-areas');
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#123047] hover:bg-[#0D2436] text-white text-xs sm:text-sm font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>{lang === 'bn' ? 'সকল সার্ভিস এলাকা দেখুন' : 'All Service Areas'}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>


        {/* Primary Zones Overview Cards */}
        {visibleZones.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
            {visibleZones.map((zone) => {
              const zoneData = zone.publishedData;
              const featuredSlug = zoneData?.featuredSlug || zone.featuredSlug;
              const placesText = zoneData?.placesText || zone.placesText;
              const hasFeaturedArea = visibleZoneAreas.some((a) => a.slug === featuredSlug);

              return (
                <div
                  key={zone.slug}
                  className="bg-white rounded-xl p-5 border border-[#E2E8F0] shadow-xs flex flex-col justify-between"
                >
                  <div>
                    <div
                      className="w-10 h-10 rounded-xl bg-[#E8F5F3] text-[#0F766E] flex items-center justify-center mb-3"
                      aria-hidden="true"
                    >
                      <MapPin className="w-5 h-5" />
                    </div>
                    <h3 className="text-base font-bold text-[#123047]">
                      {lang === 'bn' ? zone.nameBn : zone.nameEn}
                    </h3>
                    <p className="text-xs text-[#64748B] mt-2 line-clamp-2 leading-relaxed">
                      {placesText}
                    </p>
                  </div>

                  <div className="mt-5 space-y-2">
                    <button
                      type="button"
                      onClick={() => onAreaSelected(zone.nameBn)}
                      className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-[#123047] hover:bg-[#0D2436] text-white text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>{lang === 'bn' ? 'ফ্রি কোটেশন নিন' : 'Get a Quote'}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>

                    {featuredSlug && hasFeaturedArea && (
                      <a
                        href={`/service-areas/${featuredSlug}`}
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                          e.preventDefault();
                          handleNavigate(`/service-areas/${featuredSlug}`);
                        }}
                        className="w-full text-center text-xs text-[#0F766E] hover:underline flex items-center justify-center gap-1 py-1 font-semibold"
                      >
                        <span>{lang === 'bn' ? 'এরিয়া বিস্তারিত দেখুন' : 'View Area Details'}</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Key Coverage Area Links */}
        {visibleZoneAreas.length > 0 && (
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-4">
              {lang === 'bn' ? 'প্রধান কভারেজ এলাকা সমূহ' : 'Key Coverage Locations'}
            </h3>

            <div className="flex flex-wrap gap-2.5">
              {visibleZoneAreas.map((loc) => (
                <a
                  key={loc.slug}
                  href={`/service-areas/${loc.slug}`}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    handleNavigate(`/service-areas/${loc.slug}`);
                  }}
                  className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[44px] rounded-xl bg-white hover:bg-[#E8F5F3] border border-[#E2E8F0] hover:border-[#0F766E] text-xs font-semibold text-[#123047] transition-colors cursor-pointer"
                >
                  <span>{lang === 'bn' ? loc.areaNameBn : loc.areaName}</span>
                  <ArrowRight className="w-3 h-3 text-[#64748B]" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Direct Contact Card */}
        <div className="bg-[#123047] rounded-xl p-6 sm:p-8 text-white shadow-sm max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-1 text-center sm:text-left">
            <span className="text-xs uppercase font-bold text-[#99F6E4] tracking-wider inline-flex items-center justify-center sm:justify-start gap-1.5">
              <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'bn' ? 'সরাসরি যোগাযোগ' : 'Direct Contact'}</span>
            </span>
            <h3 className="text-xl sm:text-2xl font-extrabold text-white font-mono tabular-nums">
              {primaryPhoneDisplay}
            </h3>
            <p className="text-xs sm:text-sm text-slate-200 max-w-md">
              {lang === 'bn'
                ? 'সরাসরি কল বা WhatsApp-এ আপনার এলাকা ও ট্যাংকের বিবরণ জানিয়ে লিখিত কোটেশন নিন।'
                : 'Call or message us on WhatsApp with your area and tank details for a written quotation.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
            <a
              href={`tel:${primaryPhoneE164}`}
              onClick={() => trackPhoneClick({ source: 'service_area_bottom' })}
              className="min-h-[46px] py-3 px-6 rounded-xl bg-white hover:bg-[#F5FAFC] text-[#123047] font-bold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Phone className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
              <span>{lang === 'bn' ? 'সরাসরি কল করুন' : 'Call Direct'}</span>
            </a>
            <a
              href={`https://wa.me/${rawWhatsapp}?text=${encodeURIComponent('আসসালামু আলাইকুম। আমি পানির ট্যাংক পরিষ্কারের ফ্রি কোটেশন নিতে চাই।')}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackWhatsAppClick({ source: 'service_area_bottom' })}
              className="min-h-[46px] py-3 px-6 rounded-xl bg-[#25D366] hover:bg-[#1EBD5A] text-white font-bold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <MessageCircle className="w-4 h-4 text-white" aria-hidden="true" />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ServiceAreaSection;
