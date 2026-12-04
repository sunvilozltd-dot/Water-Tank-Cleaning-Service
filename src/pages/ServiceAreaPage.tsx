import React from 'react';
import { SeoHead } from '../components/SeoHead';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { ServiceAreaSection } from '../components/ServiceAreaSection';
import { useLanguage } from '../context/LanguageContext';

interface ServiceAreaPageProps {
  onNavigate?: (path: string) => void;
  onOpenQuoteModal?: (area?: string) => void;
}

export const ServiceAreaPage: React.FC<ServiceAreaPageProps> = ({ 
  onNavigate,
  onOpenQuoteModal 
}) => {
  const { lang } = useLanguage();

  return (
    <main className="min-h-screen bg-transparent text-[#172B3A] py-6 sm:py-8 px-4 sm:px-6 max-w-7xl mx-auto space-y-8 overflow-x-clip">
      <SeoHead
        canonicalPath="/service-areas"
        canonicalUrl="https://sunvilozcleancare.com/service-areas"
        breadcrumbs={[
          { name: lang === 'bn' ? 'হোম' : 'Home', path: '/' },
          { name: lang === 'bn' ? 'সার্ভিস এরিয়া' : 'Service Areas', path: '/service-areas' }
        ]}
      />
      <Breadcrumbs items={[{ label: lang === 'bn' ? 'সার্ভিস এরিয়া' : 'Service Areas', href: '/service-areas' }]} />
      <header className="text-center max-w-3xl mx-auto space-y-2 pt-2">
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#123047] tracking-tight">
          {lang === 'bn'
            ? 'ঢাকা, গাজীপুর, সাভার ও নারায়ণগঞ্জে পানির ট্যাংক পরিষ্কার সার্ভিস এরিয়া'
            : 'Water Tank Cleaning Service Areas — Dhaka, Gazipur, Savar & Narayanganj'}
        </h1>
        <p className="text-sm sm:text-base text-[#475569]">
          {lang === 'bn'
            ? 'আপনার এলাকার স্থানীয় সার্ভিস পেজ দেখে ওভারহেড ট্যাংক, রিজার্ভ ট্যাংক ও পানির পাইপলাইন পরিষ্কারের কোটেশন নিন।'
            : 'Explore our local service pages across Dhaka, Gazipur, Savar, and Narayanganj to request a quotation.'}
        </p>
      </header>
      <ServiceAreaSection 
        onNavigate={onNavigate} 
        onAreaSelected={(area) => {
          if (onOpenQuoteModal) onOpenQuoteModal(area);
        }} 
      />
    </main>
  );
};

export default ServiceAreaPage;
