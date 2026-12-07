import React from 'react';
import { CalendarCheck, MapPin, Clock, FileCheck2, Building2, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useSiteConfig } from '../context/SiteConfigContext';

export const TrustStripSection: React.FC = () => {
  const { lang } = useLanguage();
  const { business } = useSiteConfig();

  const items: Array<{ icon: React.ComponentType<{ className?: string }>; text: string }> = [
    {
      icon: CalendarCheck,
      text:
        lang === 'bn'
          ? `${business.operatingSinceBn || '২০২০'} থেকে সেবায়`
          : `Serving Since ${business.operatingSinceEn || '2020'}`
    },
    {
      icon: MapPin,
      text:
        lang === 'bn'
          ? business.serviceCoverageBn || 'ঢাকা, গাজীপুর, সাভার, নারায়ণগঞ্জ'
          : business.serviceCoverageEn || 'Dhaka, Gazipur, Savar, Narayanganj'
    },
    {
      icon: Clock,
      text:
        lang === 'bn'
          ? business.operatingHoursBn || 'সপ্তাহে ৭ দিন, সকাল ৮টা–রাত ৮টা'
          : business.operatingHours || '7 Days a Week, 8 AM – 8 PM'
    },
    {
      icon: FileCheck2,
      text:
        lang === 'bn'
          ? 'লিখিত কোটেশন, কাজের আগে'
          : 'Written Quote Before Work'
    }
  ];

  // Conditionally append verified optional facts ONLY when configured (non-empty)
  if (business.completedJobsCount && business.completedJobsCount.trim()) {
    items.push({
      icon: Building2,
      text:
        lang === 'bn'
          ? `সম্পন্ন কাজ: ${business.completedJobsCount.trim()}`
          : `Completed Jobs: ${business.completedJobsCount.trim()}`
    });
  }

  if (business.tradeLicenseNumber && business.tradeLicenseNumber.trim()) {
    items.push({
      icon: ShieldCheck,
      text:
        lang === 'bn'
          ? `ট্রেড লাইসেন্স: ${business.tradeLicenseNumber.trim()}`
          : `Trade License: ${business.tradeLicenseNumber.trim()}`
    });
  }

  return (
    <section
      aria-label={lang === 'bn' ? 'মূল তথ্য' : 'Key Service Facts'}
      className="w-full bg-[#F5FAFC] border-b border-[#E2E8F0] py-5 sm:py-6"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <ul
          className={`grid grid-cols-1 sm:grid-cols-2 ${
            items.length <= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
          } gap-3 sm:gap-4`}
        >
          {items.map((item, idx) => {
            const IconComp = item.icon;
            return (
              <li
                key={idx}
                className="flex items-center gap-3 bg-white border border-[#E2E8F0] rounded-xl px-4 py-3 text-sm font-semibold text-[#123047]"
              >
                <span className="w-8 h-8 rounded-lg bg-[#E8F5F3] text-[#0F766E] flex items-center justify-center shrink-0">
                  <IconComp className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="leading-snug">{item.text}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
};

export default TrustStripSection;
