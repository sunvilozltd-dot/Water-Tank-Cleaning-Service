import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  HelpCircle,
  ArrowRight,
  Droplets,
  Wrench,
  ChevronDown,
  Search,
  CheckCircle2,
  Phone,
  BookOpen
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useServicesFaqs } from '../utils/servicesFaqStore';
import { useSiteConfig } from '../context/SiteConfigContext';

interface AllServicesFaqSectionProps {
  onNavigate?: (path: string) => void;
  onVisibleFaqsChange?: (visibleFaqs: { question: string; answer: string }[]) => void;
  compactHomepage?: boolean;
}

export const AllServicesFaqSection: React.FC<AllServicesFaqSectionProps> = ({
  onNavigate,
  onVisibleFaqsChange,
  compactHomepage = false
}) => {
  const { lang } = useLanguage();
  const { business } = useSiteConfig();
  const { faqs, tankFaqs, pipelineFaqs } = useServicesFaqs();

  const [activeCategory, setActiveCategory] = useState<'all' | 'water-tank-cleaning' | 'pipeline-cleaning'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [openIds, setOpenIds] = useState<string[]>(['faq-tank-1']);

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

  const toggleAccordion = (id: string) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const relevantFaqs = useMemo(
    () =>
      faqs.filter(
        (f) =>
          (f.category === 'water-tank-cleaning' || f.category === 'pipeline-cleaning') &&
          f.isActive !== false
      ),
    [faqs]
  );

  const filteredFaqs = useMemo(() => {
    if (compactHomepage) {
      const topTank = relevantFaqs
        .filter((f) => f.category === 'water-tank-cleaning')
        .slice(0, 3);
      const topPipe = relevantFaqs
        .filter((f) => f.category === 'pipeline-cleaning')
        .slice(0, 2);
      const combined = [...topTank, ...topPipe];
      return combined.length > 0 ? combined.slice(0, 5) : relevantFaqs.slice(0, 5);
    }

    return relevantFaqs.filter((faq) => {
      if (activeCategory !== 'all' && faq.category !== activeCategory) {
        return false;
      }
      if (!searchQuery.trim()) return true;

      const query = searchQuery.toLowerCase();
      const qBn = faq.questionBn.toLowerCase();
      const qEn = faq.questionEn.toLowerCase();
      const aBn = faq.answerBn.toLowerCase();
      const aEn = faq.answerEn.toLowerCase();

      return (
        qBn.includes(query) ||
        qEn.includes(query) ||
        aBn.includes(query) ||
        aEn.includes(query)
      );
    });
  }, [compactHomepage, relevantFaqs, activeCategory, searchQuery]);

  const visibleFaqSchemaItems = useMemo(
    () =>
      filteredFaqs
        .map((faq) => ({
          question:
            lang === 'bn' ? faq.questionBn || faq.questionEn : faq.questionEn || faq.questionBn,
          answer:
            lang === 'bn' ? faq.answerBn || faq.answerEn : faq.answerEn || faq.answerBn
        }))
        .filter((item) => Boolean(item.question && item.answer)),
    [filteredFaqs, lang]
  );

  const onVisibleFaqsChangeRef = useRef(onVisibleFaqsChange);
  onVisibleFaqsChangeRef.current = onVisibleFaqsChange;
  const lastEmittedFaqsKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const serialized = JSON.stringify(visibleFaqSchemaItems);
    if (lastEmittedFaqsKeyRef.current === serialized) {
      return;
    }
    lastEmittedFaqsKeyRef.current = serialized;
    onVisibleFaqsChangeRef.current?.(visibleFaqSchemaItems);
  }, [visibleFaqSchemaItems]);

  const tankCount = tankFaqs.length;
  const pipeCount = pipelineFaqs.length;

  return (
    <section
      id="homepage-all-faq"
      aria-labelledby="homepage-faq-heading"
      className="py-12 sm:py-20 bg-white border-b border-[#E2E8F0]"
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Centered Heading */}
        <div className="max-w-2xl mx-auto text-center mb-8 sm:mb-10">
          <h2
            id="homepage-faq-heading"
            className="text-2xl sm:text-3xl font-extrabold text-[#123047] tracking-tight"
          >
            {lang === 'bn'
              ? 'সচরাচর জিজ্ঞাসিত প্রশ্নোত্তর'
              : 'Frequently Asked Questions'}
          </h2>

          <p className="text-sm sm:text-base text-[#64748B] mt-2.5 leading-relaxed">
            {lang === 'bn'
              ? 'পানির ট্যাংক ও পাইপলাইন পরিষ্কারের পদ্ধতি, সময় ও প্রস্তুতি সম্পর্কে সাধারণ প্রশ্নগুলোর সংক্ষিপ্ত উত্তর।'
              : 'Quick answers about our water tank and pipeline cleaning methods, timing, and preparation.'}
          </p>
        </div>

        {/* Full Filter & Search Controls only on dedicated FAQ views (omitted on compact homepage) */}
        {!compactHomepage && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-8">
            <div className="flex items-center gap-1.5 p-1 bg-[#F5FAFC] border border-[#E2E8F0] rounded-xl w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setActiveCategory('all')}
                className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  activeCategory === 'all'
                    ? 'bg-[#0D9488] text-white shadow-xs'
                    : 'text-[#172B3A] hover:bg-[#E8F5F3]'
                }`}
              >
                {lang === 'bn' ? 'সকল প্রশ্নোত্তর' : 'All FAQs'} ({tankCount + pipeCount})
              </button>

              <button
                type="button"
                onClick={() => setActiveCategory('water-tank-cleaning')}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  activeCategory === 'water-tank-cleaning'
                    ? 'bg-[#0D9488] text-white shadow-xs'
                    : 'text-[#172B3A] hover:bg-[#E8F5F3]'
                }`}
              >
                <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'bn' ? 'পানির ট্যাংক' : 'Water Tank'}</span>
                <span className="text-[11px] opacity-80">({tankCount})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveCategory('pipeline-cleaning')}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  activeCategory === 'pipeline-cleaning'
                    ? 'bg-[#0D9488] text-white shadow-xs'
                    : 'text-[#172B3A] hover:bg-[#E8F5F3]'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'bn' ? 'পাইপলাইন' : 'Pipeline'}</span>
                <span className="text-[11px] opacity-80">({pipeCount})</span>
              </button>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={lang === 'bn' ? 'প্রশ্ন বা বিষয় খুঁজুন...' : 'Search question...'}
                className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs sm:text-sm text-[#172B3A] placeholder-[#94A3B8] focus:outline-none focus:border-[#0D9488]"
              />
            </div>
          </div>
        )}

        {/* Questions and Answers Accordion List */}
        <div className="space-y-3 mb-8">
          {filteredFaqs.length === 0 ? (
            <div className="p-8 text-center bg-[#F5FAFC] rounded-2xl border border-[#E2E8F0]">
              <HelpCircle className="w-8 h-8 text-[#94A3B8] mx-auto mb-2" />
              <p className="text-sm font-semibold text-[#172B3A]">
                {lang === 'bn' ? 'কোনো প্রশ্ন পাওয়া যায়নি' : 'No matching questions found'}
              </p>
            </div>
          ) : (
            filteredFaqs.map((faq) => {
              const isOpen = openIds.includes(faq.id);
              const isTank = faq.category === 'water-tank-cleaning';
              const question = lang === 'bn' ? faq.questionBn : faq.questionEn;
              const answer = lang === 'bn' ? faq.answerBn : faq.answerEn;

              return (
                <div
                  key={faq.id}
                  className={`rounded-xl transition-all duration-200 border ${
                    isOpen
                      ? 'bg-[#F5FAFC] border-[#0D9488]/40 shadow-xs'
                      : 'bg-white border-[#E2E8F0] hover:border-[#0D9488]/30'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleAccordion(faq.id)}
                    className="w-full p-4 sm:p-5 text-left flex items-start justify-between gap-4 cursor-pointer"
                    aria-expanded={isOpen}
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex-shrink-0 w-7 h-7 rounded-lg flex items-center justify-center mt-0.5 bg-[#E8F5F3] text-[#0D9488]">
                        {isTank ? (
                          <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </span>
                      <h3
                        className={`text-sm sm:text-base font-bold transition-colors leading-snug ${
                          isOpen ? 'text-[#0D9488]' : 'text-[#123047]'
                        }`}
                      >
                        {question}
                      </h3>
                    </div>

                    <div
                      className={`p-1.5 rounded-full border border-[#E2E8F0] transition-transform duration-200 mt-0.5 flex-shrink-0 ${
                        isOpen
                          ? 'rotate-180 bg-[#0D9488] border-[#0D9488] text-white'
                          : 'text-[#64748B] bg-white'
                      }`}
                    >
                      <ChevronDown className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </button>

                  {isOpen && (
                    <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-1 text-xs sm:text-sm leading-relaxed border-t border-[#E2E8F0]">
                      <div className="pl-10 pr-2 pt-2">
                        <p className="text-[#172B3A] leading-[1.7]">{answer}</p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Helpful Internal Links Bar (FAQ, Blog Guides, Service Details) */}
        <div className="p-5 sm:p-6 rounded-xl bg-[#F5FAFC] border border-[#E2E8F0] flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-center sm:text-left">
            <h4 className="text-sm sm:text-base font-bold text-[#123047] flex items-center justify-center sm:justify-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#0D9488]" aria-hidden="true" />
              <span>
                {lang === 'bn'
                  ? 'আরও বিস্তারিত তথ্য ও গাইড পড়ুন'
                  : 'Read More Guides & Detailed FAQs'}
              </span>
            </h4>
            <p className="text-xs text-[#64748B] mt-1">
              {lang === 'bn'
                ? 'ট্যাংক ও পাইপলাইন পরিষ্কারের পূর্ণাঙ্গ প্রশ্নোত্তর ও রক্ষণাবেক্ষণ গাইড দেখুন।'
                : 'Explore our complete FAQ directory and water hygiene maintenance guides.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <a
              href="/faq"
              onClick={(e) => {
                if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  handleNavigate('/faq');
                }
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-[#E8F5F3] text-[#123047] border border-[#CBD5E1] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <HelpCircle className="w-4 h-4 text-[#0D9488]" aria-hidden="true" />
              <span>{lang === 'bn' ? 'সব প্রশ্নোত্তর' : 'All FAQs'}</span>
            </a>

            <a
              href="/blog"
              onClick={(e) => {
                if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  handleNavigate('/blog');
                }
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-[#E8F5F3] text-[#123047] border border-[#CBD5E1] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <BookOpen className="w-4 h-4 text-[#0D9488]" aria-hidden="true" />
              <span>{lang === 'bn' ? 'রক্ষণাবেক্ষণ গাইড' : 'Maintenance Guides'}</span>
            </a>

            {!compactHomepage && (
              <a
                href={`tel:${business?.phone || '+8801609999612'}`}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#123047] hover:bg-[#0D2436] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <Phone className="w-4 h-4 text-[#5EEAD4]" aria-hidden="true" />
                <span>{lang === 'bn' ? 'সরাসরি কল করুন' : 'Call Now'}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default AllServicesFaqSection;
