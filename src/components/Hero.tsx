import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, Volume2, VolumeX, Video, MessageCircle } from 'lucide-react';
import { useSiteConfig } from '../context/SiteConfigContext';
import { useHomepageCms } from '../context/HomepageCmsContext';
import { useHeaderNav } from '../context/HeaderNavContext';
import { useLanguage } from '../context/LanguageContext';
import { resolvePublishedCoverMedia, PublishedCoverSlot } from '../utils/coverMedia';
import { buildWhatsAppDirectUrl } from '../utils/whatsapp';
import { trackWhatsAppClick } from '../utils/tracking';

interface HeroProps {
  onOpenQuoteModal?: () => void;
}

const SLOT_ACCESSIBLE_LABELS: Record<1 | 2 | 3, { title: string; alt: string; playLabel: string }> = {
  1: {
    title: 'SUNVILOZ mechanized water tank cleaning service demonstration in Dhaka',
    alt: 'SUNVILOZ mechanized water tank cleaning service demonstration in Dhaka',
    playLabel: 'Play SUNVILOZ mechanized water tank cleaning demonstration video'
  },
  2: {
    title: 'Overhead water tank rotary jet scrubbing and sludge extraction demonstration',
    alt: 'Overhead water tank rotary jet scrubbing and sludge extraction demonstration',
    playLabel: 'Play overhead water tank cleaning demonstration video'
  },
  3: {
    title: 'Underground reserve tank deep cleaning and pipeline flushing demonstration',
    alt: 'Underground reserve tank deep cleaning and pipeline flushing demonstration',
    playLabel: 'Play underground reserve tank and pipeline cleaning demonstration video'
  }
};

const COVER_IMAGE_SIZES = '(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 33vw';

interface CoverSlotCardProps {
  slotData: PublishedCoverSlot;
  isPrimary: boolean;
  isDesktop: boolean;
  activeYtSlot: 1 | 2 | 3 | null;
  onActivateYt: (slot: 1 | 2 | 3) => void;
}

const CoverSlotCard: React.FC<CoverSlotCardProps> = ({
  slotData,
  isPrimary,
  isDesktop,
  activeYtSlot,
  onActivateYt
}) => {
  const { slot, videoUrl, posterUrl, youtubeId } = slotData;
  const labels = SLOT_ACCESSIBLE_LABELS[slot];

  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [inView, setInView] = useState(isPrimary);
  const [activatedMp4, setActivatedMp4] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [hasVideoError, setHasVideoError] = useState(false);
  const [posterError, setPosterError] = useState(false);

  // Reset transient media playback/error states whenever Admin updates a slot URL
  useEffect(() => {
    setHasVideoError(false);
    setActivatedMp4(false);
  }, [videoUrl]);

  useEffect(() => {
    setPosterError(false);
  }, [posterUrl]);

  // Observe container visibility for lazy primary desktop playback
  useEffect(() => {
    if (isPrimary) {
      setInView(true);
      return;
    }
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      setInView(true);
      return;
    }
    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isPrimary]);

  // Mobile loads video only when tapped; 2nd & 3rd slots defer until tapped on all viewports
  const shouldLoadMp4 = Boolean(videoUrl && !youtubeId && (activatedMp4 || (isDesktop && isPrimary && inView)));

  useEffect(() => {
    if (videoRef.current && shouldLoadMp4) {
      videoRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  }, [shouldLoadMp4, videoUrl]);

  const togglePlay = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!videoRef.current) return;
    videoRef.current.muted = !videoRef.current.muted;
    setIsMuted(videoRef.current.muted);
  };

  // Poster-only slot (admin configured a poster image without a video URL)
  if (!videoUrl && posterUrl) {
    return (
      <div
        ref={containerRef}
        className="min-w-0 w-full aspect-video rounded-xl sm:rounded-2xl overflow-hidden bg-[#0F2333] border border-slate-800/80 relative shadow-lg"
      >
        {!posterError ? (
          <img
            key={posterUrl}
            src={posterUrl}
            alt={labels.alt}
            loading={isPrimary ? 'eager' : 'lazy'}
            fetchPriority={isPrimary ? 'high' : 'low'}
            decoding={isPrimary ? 'sync' : 'async'}
            sizes={COVER_IMAGE_SIZES}
            width={560}
            height={315}
            referrerPolicy="no-referrer"
            onError={() => setPosterError(true)}
            className="w-full h-full object-contain bg-black"
          />
        ) : (
          <div className="w-full h-full bg-[#0F2333] flex flex-col items-center justify-center text-slate-400 p-4 text-center">
            <Video className="w-8 h-8 mb-2 text-slate-500 opacity-60" aria-hidden="true" />
            <span className="text-xs font-medium text-slate-300">মিডিয়া অনুপলব্ধ / Media unavailable</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="min-w-0 w-full aspect-video rounded-xl sm:rounded-2xl overflow-hidden bg-[#0F2333] border border-slate-800/80 relative shadow-lg group cursor-pointer"
      onClick={(e) => {
        if (!inView) setInView(true);
        if (youtubeId) {
          onActivateYt(slot);
        } else if (!shouldLoadMp4) {
          setActivatedMp4(true);
        } else {
          togglePlay(e);
        }
      }}
    >
      {youtubeId ? (
        activeYtSlot === slot ? (
          <iframe
            key={youtubeId}
            src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&mute=1&controls=1&loop=1&playlist=${youtubeId}&playsinline=1&rel=0`}
            title={labels.title}
            width="560"
            height="315"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full h-full border-0 object-contain bg-black"
          />
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onActivateYt(slot);
            }}
            aria-label={labels.playLabel}
            className="relative w-full h-full bg-black flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#38BDF8]"
          >
            {(!posterError && posterUrl) ? (
              <img
                key={posterUrl}
                src={posterUrl}
                alt={labels.alt}
                loading={isPrimary ? 'eager' : 'lazy'}
                fetchPriority={isPrimary ? 'high' : 'low'}
                decoding={isPrimary ? 'sync' : 'async'}
                sizes={COVER_IMAGE_SIZES}
                width={560}
                height={315}
                referrerPolicy="no-referrer"
                onError={() => setPosterError(true)}
                className="w-full h-full object-contain bg-black opacity-95 group-hover:opacity-100 transition-opacity"
              />
            ) : (
              <picture className="w-full h-full block">
                <source
                  srcSet={`https://i.ytimg.com/vi_webp/${youtubeId}/hqdefault.webp`}
                  type="image/webp"
                />
                <img
                  key={youtubeId}
                  src={`https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`}
                  alt={labels.alt}
                  loading={isPrimary ? 'eager' : 'lazy'}
                  fetchPriority={isPrimary ? 'high' : 'low'}
                  decoding={isPrimary ? 'sync' : 'async'}
                  sizes={COVER_IMAGE_SIZES}
                  width={560}
                  height={315}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain bg-black opacity-95 group-hover:opacity-100 transition-opacity"
                />
              </picture>
            )}
            <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <span className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-red-600/90 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                <Play className="w-6 h-6 fill-white ml-0.5" aria-hidden="true" />
              </span>
            </span>
          </button>
        )
      ) : !shouldLoadMp4 ? (
        // Mobile & deferred secondary direct videos render lightweight poster-first button before downloading MP4 bytes
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setInView(true);
            setActivatedMp4(true);
          }}
          aria-label={labels.playLabel}
          className="relative w-full h-full bg-black flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#38BDF8]"
        >
          {(!posterError && posterUrl) ? (
            <img
              key={posterUrl}
              src={posterUrl}
              alt={labels.alt}
              loading={isPrimary ? 'eager' : 'lazy'}
              fetchPriority={isPrimary ? 'high' : 'low'}
              decoding={isPrimary ? 'sync' : 'async'}
              sizes={COVER_IMAGE_SIZES}
              width={560}
              height={315}
              referrerPolicy="no-referrer"
              onError={() => setPosterError(true)}
              className="w-full h-full object-contain bg-black"
            />
          ) : (
            <div className="w-full h-full bg-black" />
          )}
          <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-black/75 border border-white/30 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
              <Play className="w-6 h-6 fill-white ml-0.5" aria-hidden="true" />
            </span>
          </span>
        </button>
      ) : (
        <>
          <video
            key={videoUrl}
            ref={videoRef}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            poster={!posterError && posterUrl ? posterUrl : undefined}
            onError={() => setHasVideoError(true)}
            className="w-full h-full object-contain bg-black"
          >
            <source src={videoUrl} type="video/mp4" />
          </video>

          {hasVideoError && (
            !posterError && posterUrl ? (
              <img
                src={posterUrl}
                alt={labels.alt}
                width={560}
                height={315}
                referrerPolicy="no-referrer"
                onError={() => setPosterError(true)}
                className="absolute inset-0 w-full h-full object-contain bg-black"
              />
            ) : (
              <div className="absolute inset-0 w-full h-full bg-[#0F2333] flex flex-col items-center justify-center text-slate-400 p-4 text-center">
                <Video className="w-8 h-8 mb-2 text-slate-500 opacity-60" aria-hidden="true" />
                <span className="text-xs font-medium text-slate-300">ভিডিও বর্তমানে অনুপলব্ধ / Video unavailable</span>
              </div>
            )
          )}

          <div
            className="absolute bottom-2 right-2 z-10 flex items-center gap-1.5 bg-black/65 backdrop-blur-sm p-1 rounded-xl opacity-95 sm:opacity-80 group-hover:opacity-100 transition-opacity"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? `Pause Video ${slot}` : `Play Video ${slot}`}
              className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
            >
              {isPlaying ? <Pause className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" /> : <Play className="w-4 h-4 sm:w-3.5 sm:h-3.5 fill-white" aria-hidden="true" />}
            </button>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? `Unmute Video ${slot}` : `Mute Video ${slot}`}
              className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
            >
              {isMuted ? <VolumeX className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-white/85" aria-hidden="true" /> : <Volume2 className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#38BDF8]" aria-hidden="true" />}
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export const Hero: React.FC<HeroProps> = () => {
  const { hero, business } = useSiteConfig();
  const { sections } = useHomepageCms();
  const { headerConfig } = useHeaderNav();
  const { lang } = useLanguage();

  const cmsHeroSection = sections.find(s => s.sectionKey === 'hero' || s.id === 'sec-hero');
  const resolvedCover = resolvePublishedCoverMedia(cmsHeroSection, hero);

  // Desktop viewport detection (initialized false for SSR/hydration safety & mobile-first lightweight paint)
  const [isDesktop, setIsDesktop] = useState(false);

  // Only allow one active YouTube iframe at a time so heavy players never load simultaneously
  const [activeYtSlot, setActiveYtSlot] = useState<1 | 2 | 3 | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const updateViewport = () => {
      setIsDesktop(window.innerWidth >= 768);
    };
    updateViewport();
    window.addEventListener('resize', updateViewport);
    return () => window.removeEventListener('resize', updateViewport);
  }, []);

  // Omit unconfigured/cleared cover slots completely: if 0 slots are configured, render nothing
  if (resolvedCover.activeSlots.length === 0) {
    return null;
  }

  const configuredWhatsApp = headerConfig.whatsappNumber || business?.whatsappNumber || '';
  const defaultWaMessage =
    headerConfig.whatsappMessage ||
    (lang === 'bn'
      ? 'আসসালামু আলাইকুম, আমি পানির ট্যাংক ও পাইপলাইন পরিষ্কারের কোটেশন নিতে চাই।'
      : 'Hello, I would like a quote for water tank and pipeline cleaning.');
  const mobileWhatsAppHref = buildWhatsAppDirectUrl(configuredWhatsApp, defaultWaMessage);

  const gridClassName =
    resolvedCover.activeSlots.length >= 3
      ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3 lg:gap-4 items-start'
      : resolvedCover.activeSlots.length === 2
        ? 'grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3 lg:gap-4 items-start'
        : 'grid grid-cols-1 max-w-4xl mx-auto gap-2.5 sm:gap-3 lg:gap-4 items-start';

  return (
    <section
      aria-label="Cover Videos"
      className="w-full bg-[#123047] py-2.5 sm:py-3 lg:py-4 px-2.5 sm:px-4 lg:px-6 overflow-x-clip transition-all"
    >
      <div className="max-w-7xl mx-auto">
        <div className={gridClassName}>
          {resolvedCover.activeSlots.map((slotData, index) => (
            <React.Fragment key={`cover-slot-${slotData.slot}`}>
              <CoverSlotCard
                slotData={slotData}
                isPrimary={index === 0}
                isDesktop={isDesktop}
                activeYtSlot={activeYtSlot}
                onActivateYt={setActiveYtSlot}
              />

              {/* Compact mobile-only text & primary WhatsApp CTA directly below the first cover video */}
              {index === 0 && (
                <div className="md:hidden rounded-xl bg-[#0F2333] border border-white/12 px-3.5 py-3 text-center space-y-2.5">
                  <h2 className="text-[19px] leading-snug font-extrabold text-white tracking-tight">
                    {lang === 'bn'
                      ? 'পানির ট্যাংক ও পাইপলাইন পরিষ্কার'
                      : 'Water Tank & Pipeline Cleaning'}
                  </h2>
                  <a
                    href={mobileWhatsAppHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackWhatsAppClick({
                        source: 'hero_mobile_first_cover_cta',
                        service: 'Water Tank & Pipeline Cleaning',
                        label: lang === 'bn' ? 'WhatsApp-এ কোটেশন নিন' : 'Get Quote on WhatsApp'
                      })
                    }
                    className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1EBD5A] active:scale-[0.98] text-white text-sm font-extrabold shadow-md shadow-black/20 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    <MessageCircle className="w-4.5 h-4.5 shrink-0" aria-hidden="true" />
                    <span>
                      {lang === 'bn' ? 'WhatsApp-এ কোটেশন নিন' : 'Get Quote on WhatsApp'}
                    </span>
                  </a>
                </div>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Hero;
