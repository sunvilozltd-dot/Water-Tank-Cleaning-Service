import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, Volume2, VolumeX, Video } from 'lucide-react';
import { useHomepageCms } from '../context/HomepageCmsContext';
import { useLanguage } from '../context/LanguageContext';
import { resolvePublishedCoverMedia, PublishedCoverSlot } from '../utils/coverMedia';

const SLOT_LABELS: Record<
  1 | 2 | 3,
  {
    titleBn: string;
    titleEn: string;
    altBn: string;
    altEn: string;
    playBn: string;
    playEn: string;
  }
> = {
  1: {
    titleBn: 'পানির ট্যাংক পরিষ্কারের কাজের ভিডিও ১',
    titleEn: 'Water tank cleaning work video 1',
    altBn: 'সানভিলোজ ক্লিন কেয়ারের পানির ট্যাংক পরিষ্কারের কাজের প্রিভিউ ১',
    altEn: 'Sunviloz Clean Care water tank cleaning work preview 1',
    playBn: 'কাজের ভিডিও ১ চালু করুন',
    playEn: 'Play work video 1'
  },
  2: {
    titleBn: 'পানির ট্যাংক পরিষ্কারের কাজের ভিডিও ২',
    titleEn: 'Water tank cleaning work video 2',
    altBn: 'ওভারহেড ও রিজার্ভ ট্যাংক পরিষ্কারের কাজের প্রিভিউ ২',
    altEn: 'Overhead and reserve tank cleaning work preview 2',
    playBn: 'কাজের ভিডিও ২ চালু করুন',
    playEn: 'Play work video 2'
  },
  3: {
    titleBn: 'পাইপলাইন ও ট্যাংক পরিষ্কারের কাজের ভিডিও ৩',
    titleEn: 'Pipeline and tank cleaning work video 3',
    altBn: 'রিজার্ভ ট্যাংক ও পাইপলাইন পরিষ্কারের কাজের প্রিভিউ ৩',
    altEn: 'Reserve tank and pipeline cleaning work preview 3',
    playBn: 'কাজের ভিডিও ৩ চালু করুন',
    playEn: 'Play work video 3'
  }
};

const COVER_IMAGE_SIZES = '(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 33vw';

interface WorkVideoCardProps {
  slotData: PublishedCoverSlot;
  lang: 'bn' | 'en';
  activeYtSlot: 1 | 2 | 3 | null;
  onActivateYt: (slot: 1 | 2 | 3) => void;
}

const WorkVideoCard: React.FC<WorkVideoCardProps> = ({
  slotData,
  lang,
  activeYtSlot,
  onActivateYt
}) => {
  const { slot, videoUrl, posterUrl, youtubeId } = slotData;
  const labels = SLOT_LABELS[slot];
  const altText = lang === 'bn' ? labels.altBn : labels.altEn;
  const titleText = lang === 'bn' ? labels.titleBn : labels.titleEn;
  const playLabel = lang === 'bn' ? labels.playBn : labels.playEn;

  const videoRef = useRef<HTMLVideoElement>(null);
  const [activatedMp4, setActivatedMp4] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [hasVideoError, setHasVideoError] = useState(false);
  const [posterError, setPosterError] = useState(false);

  useEffect(() => {
    setHasVideoError(false);
    setActivatedMp4(false);
    setIsPlaying(false);
  }, [videoUrl]);

  useEffect(() => {
    setPosterError(false);
  }, [posterUrl]);

  useEffect(() => {
    if (videoRef.current && activatedMp4) {
      videoRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  }, [activatedMp4, videoUrl]);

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

  if (!videoUrl && posterUrl) {
    return (
      <div className="min-w-0 w-full aspect-video rounded-xl overflow-hidden bg-[#123047] border border-[#E2E8F0] relative shadow-xs">
        {!posterError ? (
          <img
            key={posterUrl}
            src={posterUrl}
            alt={altText}
            loading="lazy"
            decoding="async"
            sizes={COVER_IMAGE_SIZES}
            width={560}
            height={315}
            referrerPolicy="no-referrer"
            onError={() => setPosterError(true)}
            className="w-full h-full object-contain bg-[#0F2333]"
          />
        ) : (
          <div className="w-full h-full bg-[#0F2333] flex flex-col items-center justify-center text-slate-300 p-4 text-center">
            <Video className="w-8 h-8 mb-2 opacity-60" aria-hidden="true" />
            <span className="text-xs font-medium">
              {lang === 'bn' ? 'মিডিয়া পাওয়া যায়নি' : 'Media unavailable'}
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-w-0 w-full aspect-video rounded-xl overflow-hidden bg-[#0F2333] border border-[#E2E8F0] relative shadow-xs group">
      {youtubeId ? (
        activeYtSlot === slot ? (
          <iframe
            key={youtubeId}
            src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&mute=0&controls=1&playsinline=1&rel=0`}
            title={titleText}
            width="560"
            height="315"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full h-full border-0 bg-black"
          />
        ) : (
          <button
            type="button"
            onClick={() => onActivateYt(slot)}
            aria-label={playLabel}
            className="relative w-full h-full bg-[#0F2333] flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0D9488]"
          >
            {!posterError && posterUrl ? (
              <img
                key={posterUrl}
                src={posterUrl}
                alt={altText}
                loading="lazy"
                decoding="async"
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
                  alt={altText}
                  loading="lazy"
                  decoding="async"
                  sizes={COVER_IMAGE_SIZES}
                  width={560}
                  height={315}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain bg-black opacity-95 group-hover:opacity-100 transition-opacity"
                />
              </picture>
            )}
            <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <span className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#123047]/90 border border-white/30 text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                <Play className="w-6 h-6 fill-white ml-0.5" aria-hidden="true" />
              </span>
            </span>
          </button>
        )
      ) : !activatedMp4 ? (
        <button
          type="button"
          onClick={() => setActivatedMp4(true)}
          aria-label={playLabel}
          className="relative w-full h-full bg-[#0F2333] flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0D9488]"
        >
          {!posterError && posterUrl ? (
            <img
              key={posterUrl}
              src={posterUrl}
              alt={altText}
              loading="lazy"
              decoding="async"
              sizes={COVER_IMAGE_SIZES}
              width={560}
              height={315}
              referrerPolicy="no-referrer"
              onError={() => setPosterError(true)}
              className="w-full h-full object-contain bg-black"
            />
          ) : (
            <div className="w-full h-full bg-[#0F2333] flex items-center justify-center text-slate-300 text-xs font-medium px-4 text-center">
              {titleText}
            </div>
          )}
          <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#123047]/90 border border-white/30 text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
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
            muted={isMuted}
            playsInline
            controls={false}
            preload="metadata"
            poster={!posterError && posterUrl ? posterUrl : undefined}
            onError={() => setHasVideoError(true)}
            onClick={togglePlay}
            className="w-full h-full object-contain bg-black cursor-pointer"
          >
            <source src={videoUrl} type="video/mp4" />
          </video>

          {hasVideoError && (
            <div className="absolute inset-0 w-full h-full bg-[#0F2333] flex flex-col items-center justify-center text-slate-300 p-4 text-center">
              <Video className="w-8 h-8 mb-2 opacity-60" aria-hidden="true" />
              <span className="text-xs font-medium">
                {lang === 'bn' ? 'ভিডিও বর্তমানে অনুপলব্ধ' : 'Video unavailable'}
              </span>
            </div>
          )}

          <div className="absolute bottom-2 right-2 z-10 flex items-center gap-1.5 bg-black/70 p-1 rounded-xl">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={
                isPlaying
                  ? lang === 'bn'
                    ? 'ভিডিও বিরতি দিন'
                    : 'Pause video'
                  : lang === 'bn'
                    ? 'ভিডিও চালু করুন'
                    : 'Play video'
              }
              className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
              ) : (
                <Play className="w-4 h-4 sm:w-3.5 sm:h-3.5 fill-white" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={
                isMuted
                  ? lang === 'bn'
                    ? 'শব্দ চালু করুন'
                    : 'Unmute video'
                  : lang === 'bn'
                    ? 'শব্দ বন্ধ করুন'
                    : 'Mute video'
              }
              className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors cursor-pointer"
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-white/85" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#99F6E4]" aria-hidden="true" />
              )}
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export const WorkVideoSection: React.FC = () => {
  const { sections } = useHomepageCms();
  const { lang } = useLanguage();
  const [activeYtSlot, setActiveYtSlot] = useState<1 | 2 | 3 | null>(null);

  const cmsHeroSection = sections.find((s) => s.sectionKey === 'hero' || s.id === 'sec-hero');
  const resolvedCover = resolvePublishedCoverMedia(cmsHeroSection);

  // Hide cleared slots completely; omit entire section when 0 active videos/posters are published
  if (resolvedCover.activeSlots.length === 0) {
    return null;
  }

  const gridClassName =
    resolvedCover.activeSlots.length >= 3
      ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6'
      : resolvedCover.activeSlots.length === 2
        ? 'grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 max-w-4xl mx-auto'
        : 'grid grid-cols-1 max-w-2xl mx-auto';

  return (
    <section
      id="work-videos"
      aria-labelledby="work-videos-heading"
      className="py-12 sm:py-20 bg-white border-b border-[#E2E8F0]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto text-center mb-8 sm:mb-12">
          <h1
            id="work-videos-heading"
            className="text-2xl sm:text-3xl font-extrabold text-[#123047] tracking-tight"
          >
            {lang === 'bn' ? 'পানির ট্যাংক ও পাইপলাইন পরিষ্কার' : 'Water Tank & Pipeline Cleaning'}
          </h1>
          <h3 className="text-base sm:text-lg font-semibold text-[#0F766E] mt-2 leading-relaxed">
            {lang === 'bn'
              ? 'মাঠপর্যায়ের কাজের ভিডিও দেখুন'
              : 'Watch Our Field Work Videos'}
          </h3>
        </div>

        <div className={gridClassName}>
          {resolvedCover.activeSlots.map((slotData) => (
            <WorkVideoCard
              key={`work-video-slot-${slotData.slot}`}
              slotData={slotData}
              lang={lang}
              activeYtSlot={activeYtSlot}
              onActivateYt={setActiveYtSlot}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

export default WorkVideoSection;
