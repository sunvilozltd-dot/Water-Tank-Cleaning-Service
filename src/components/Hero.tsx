import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ArrowRight, MessageCircle, Phone } from 'lucide-react';
import { useSiteConfig } from '../context/SiteConfigContext';
import { useLanguage } from '../context/LanguageContext';
import { resolveHeroCarouselSlides } from '../config/heroSlides';
import { trackPhoneClick, trackWhatsAppClick } from '../utils/tracking';

interface HeroProps {
  onOpenQuoteModal?: (serviceName?: string) => void;
}

const AUTOPLAY_INTERVAL_MS = 5000;
const HERO_WHATSAPP_MESSAGE =
  'আসসালামু আলাইকুম। আমি পানির ট্যাংক পরিষ্কারের ফ্রি কোটেশন নিতে চাই।';
const HERO_WHATSAPP_HREF = `https://wa.me/8801609999612?text=${encodeURIComponent(HERO_WHATSAPP_MESSAGE)}`;
const HERO_CALL_HREF = 'tel:+8801609999612';

export const Hero: React.FC<HeroProps> = ({ onOpenQuoteModal }) => {
  const { images, hero } = useSiteConfig();
  const { lang } = useLanguage();

  const slides = useMemo(
    () => resolveHeroCarouselSlides(images, hero?.slides),
    [
      images?.heroSlide1,
      images?.heroSlide2,
      images?.heroSlide3,
      images?.heroSlide4,
      images?.heroSlide5,
      images?.heroSlide6,
      hero?.slides
    ]
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [resetTick, setResetTick] = useState(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (activeIndex >= slides.length) {
      setActiveIndex(0);
    }
  }, [slides.length, activeIndex]);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, AUTOPLAY_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [slides.length, resetTick]);

  const goToSlide = (idx: number) => {
    if (slides.length === 0) return;
    setActiveIndex(((idx % slides.length) + slides.length) % slides.length);
    setResetTick((t) => t + 1);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (slides.length <= 1 || e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY
    };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    if (!touchStartRef.current || slides.length <= 1 || e.changedTouches.length === 0) {
      touchStartRef.current = null;
      return;
    }
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) {
        goToSlide(activeIndex + 1);
      } else {
        goToSlide(activeIndex - 1);
      }
    }
  };

  const handleQuoteClick = () => {
    if (onOpenQuoteModal) {
      onOpenQuoteModal();
    } else if (typeof document !== 'undefined') {
      document.getElementById('quote')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section
      id="hero"
      aria-labelledby="hero-heading"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative w-full overflow-hidden bg-[#0B1E30] border-b border-[#E2E8F0] min-h-[540px] sm:min-h-[580px] lg:min-h-[640px] flex items-center"
    >
      {/* Background Photo Carousel Layer (fade applies to background images ONLY) */}
      <div className="absolute inset-0 z-0 pointer-events-none select-none" aria-hidden="true">
        {slides.map((slide, idx) => {
          const isActive = idx === activeIndex;
          return (
            <img
              key={slide.id}
              src={slide.url}
              alt={lang === 'bn' ? slide.altBn : slide.altEn}
              width={1600}
              height={900}
              loading={idx === 0 ? 'eager' : 'lazy'}
              decoding="async"
              fetchPriority={idx === 0 ? 'high' : 'auto'}
              referrerPolicy="no-referrer"
              className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-700 ease-in-out ${
                isActive ? 'opacity-100' : 'opacity-0'
              }`}
            />
          );
        })}
      </div>

      {/* Subtle Dark Gradient Scrim for Readable White Copy on Every Photo */}
      <div
        className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-r from-[#081624]/90 via-[#0B1E30]/72 to-[#0B1E30]/35"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-t from-[#081624]/80 via-[#091827]/25 to-[#091827]/30"
        aria-hidden="true"
      />

      {/* Single Static Content Overlay Above Entire Carousel */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 sm:pt-20 lg:pt-24 pb-24 sm:pb-24 lg:pb-28">
        <div className="max-w-2xl space-y-5 sm:space-y-6">
          <h1
            id="hero-heading"
            className="text-3xl sm:text-4xl lg:text-[48px] font-extrabold text-white leading-[1.22] tracking-tight text-balance drop-shadow-xs"
          >
            পানির ট্যাংক ও পাইপলাইন পরিষ্কারের প্রফেশনাল সার্ভিস
          </h1>

          <p className="text-base sm:text-lg text-slate-100 leading-[1.7] max-w-xl font-medium">
            বাসা, অ্যাপার্টমেন্ট ও প্রতিষ্ঠানের ছাদের ট্যাংক, আন্ডারগ্রাউন্ড রিজার্ভ ট্যাংক এবং পানির পাইপলাইন পরিষ্কারের জন্য প্রশিক্ষিত টিম ও আধুনিক যন্ত্রপাতি। কাজের আগে লিখিত কোটেশন নিন।
          </p>

          {/* Actions: wrap cleanly on mobile, always visible and clickable */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleQuoteClick}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2 transition-colors shadow-md cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
            >
              <span>ফ্রি কোটেশন নিন</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>

            <a
              href={HERO_WHATSAPP_HREF}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackWhatsAppClick({ source: 'hero_cta' })}
              className="min-h-[48px] px-5 py-3 rounded-xl bg-[#25D366] hover:bg-[#1EBD5A] text-white text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2 transition-colors shadow-md focus-visible:outline-2 focus-visible:outline-white"
            >
              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>WhatsApp</span>
            </a>

            <a
              href={HERO_CALL_HREF}
              onClick={() => trackPhoneClick({ source: 'hero_direct_call' })}
              className="min-h-[48px] px-5 py-3 rounded-xl bg-white/12 hover:bg-white/20 backdrop-blur-xs border border-white/30 text-white text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-white"
            >
              <Phone className="w-4 h-4 shrink-0 text-[#5EEAD4]" aria-hidden="true" />
              <span>সরাসরি কল: 01609-999612</span>
            </a>
          </div>
        </div>
      </div>

      {/* Bottom Navigation Dots */}
      {slides.length > 1 && (
        <div
          className="absolute bottom-5 sm:bottom-6 inset-x-0 z-20 flex items-center justify-center gap-2.5 px-4"
          role="tablist"
          aria-label="হিরো ছবি পরিবর্তন করুন"
        >
          {slides.map((slide, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`ছবি ${idx + 1} দেখুন`}
                onClick={() => goToSlide(idx)}
                className={`h-2.5 rounded-full transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-white ${
                  isActive ? 'w-8 bg-[#5EEAD4]' : 'w-2.5 bg-white/50 hover:bg-white/80'
                }`}
              />
            );
          })}
        </div>
      )}
    </section>
  );
};

export default Hero;
