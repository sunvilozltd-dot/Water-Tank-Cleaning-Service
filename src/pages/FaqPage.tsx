import React from 'react';
import { SeoHead } from '../components/SeoHead';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { FaqSection } from '../components/FaqSection';
import { useLanguage } from '../context/LanguageContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { PROBLEM_QA_ITEMS } from '../data/problemQaData';

export const FaqPage: React.FC = () => {
  const { lang } = useLanguage();
  const { faqs } = useSiteConfig();

  const structuredFaqs = [
    ...PROBLEM_QA_ITEMS.map(item => ({
      question: lang === 'bn' ? item.questionBn : item.questionEn,
      answer: lang === 'bn' ? item.directAnswerBn : (item.directAnswerEn || item.directAnswerBn)
    })),
    ...faqs.map(f => ({
      question: lang === 'bn' ? f.questionBn : f.question,
      answer: lang === 'bn' ? f.answerBn : f.answer
    }))
  ];

  return (
    <main className="min-h-screen bg-transparent text-[#172B3A] py-8 px-4 sm:px-6 max-w-7xl mx-auto space-y-8">
      <SeoHead
        canonicalPath="/faq"
        canonicalUrl="https://sunvilozcleancare.com/faq"
        breadcrumbs={[
          { name: lang === 'bn' ? 'হোম' : 'Home', path: '/' },
          { name: lang === 'bn' ? 'সাধারণ জিজ্ঞাসা' : 'FAQ', path: '/faq' }
        ]}
        faqSchema={structuredFaqs}
      />
      <Breadcrumbs items={[{ label: lang === 'bn' ? 'সাধারণ জিজ্ঞাসা' : 'FAQ', href: '/faq' }]} />
      <header className="text-center max-w-3xl mx-auto space-y-2 pt-2">
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#123047] tracking-tight">
          {lang === 'bn'
            ? 'পানির ট্যাংক ও পাইপলাইন পরিষ্কার সম্পর্কিত সাধারণ জিজ্ঞাসা (FAQ)'
            : 'Water Tank & Pipeline Cleaning Frequently Asked Questions'}
        </h1>
        <p className="text-sm sm:text-base text-[#475569]">
          {lang === 'bn'
            ? 'ঢাকা, গাজীপুর, নারায়ণগঞ্জ ও সাভারে ওভারহেড ট্যাংক, রিজার্ভ ট্যাংক এবং পাইপলাইন পরিষ্কারের সময়, প্রক্রিয়া ও কোটেশন সম্পর্কে জরুরি প্রশ্নের উত্তর।'
            : 'Practical answers about overhead tank, underground reserve tank, and water pipeline cleaning across Dhaka, Gazipur, Narayanganj, and Savar.'}
        </p>
      </header>
      <FaqSection />
    </main>
  );
};

export default FaqPage;
