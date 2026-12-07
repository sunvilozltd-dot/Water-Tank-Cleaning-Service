import React, { useState } from 'react';
import {
  ArrowRight,
  MessageCircle,
  CheckCircle2
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { trackWhatsAppClick, trackEvent } from '../utils/tracking';
import { isDemoOrStockUrl } from '../services/imageSyncService';
import { buildWhatsAppDirectUrl } from '../utils/whatsapp';

interface AboutPreviewSectionProps {
  onLearnMore?: () => void;
  onOpenQuoteModal?: () => void;
  onNavigate?: (path: string) => void;
}

const cleanUrl = (value?: string | null): string => {
  if (!value || typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || isDemoOrStockUrl(trimmed)) return '';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/')) {
    return trimmed;
  }
  return '';
};

const cleanText = (value?: string | null): string => {
  if (!value || typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || (trimmed.startsWith('[') && trimmed.endsWith(']'))) return '';
  return trimmed;
};

export const AboutPreviewSection: React.FC<AboutPreviewSectionProps> = ({
  onNavigate
}) => {
  const { lang } = useLanguage();
  const { business, images } = useSiteConfig();

  const [ownerPhotoFailed, setOwnerPhotoFailed] = useState(false);

  const ownerPhotoUrl = cleanUrl(images?.ownerPhoto || business.owner?.photoUrl);
  const showOwnerPhoto = Boolean(ownerPhotoUrl && !ownerPhotoFailed);

  const ownerName =
    lang === 'bn'
      ? cleanText(business.owner?.nameBn) || cleanText(business.owner?.name)
      : cleanText(business.owner?.name) || cleanText(business.owner?.nameBn);
  const ownerRole =
    lang === 'bn'
      ? cleanText(business.owner?.roleBn)
      : cleanText(business.owner?.roleEn);
  const ownerPromise =
    lang === 'bn'
      ? cleanText(business.owner?.promiseBn)
      : cleanText(business.owner?.promiseEn);
  const hasOwnerCaption = Boolean(ownerName || ownerRole || ownerPromise);

  const handleGoServices = () => {
    trackEvent('about_cta_services_click', { source: 'about_section' });
    if (onNavigate) {
      onNavigate('/services');
    } else if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/services');
      window.dispatchEvent(new PopStateEvent('popstate'));
      window.scrollTo(0, 0);
    }
  };

  const waMessage =
    lang === 'bn'
      ? 'আসসালামু আলাইকুম। আমি SUNVILOZ Clean & Care-এর সেবা সম্পর্কে বিস্তারিত জানতে ও পরামর্শ পেতে চাই।'
      : 'Hello Sunviloz Clean Care, I would like to learn more about your tank cleaning services.';
  const whatsappUrl = buildWhatsAppDirectUrl(business.whatsappNumber, waMessage);

  return (
    <section
      id="about-sunviloz"
      aria-labelledby="about-sunviloz-heading"
      className="py-12 sm:py-20 bg-[#F5FAFC] border-b border-[#E2E8F0]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 sm:space-y-16">
        {/* Part 1: Preserved "Our Story" + Optional Admin-Managed Founder / Team Photo Card */}
        <div
          className={
            showOwnerPhoto
              ? 'grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start'
              : 'max-w-4xl'
          }
        >
          {/* Left Column: Preserved Our Story Copy */}
          <div className={showOwnerPhoto ? 'lg:col-span-7 space-y-5' : 'space-y-5'}>
            <p className="text-xs font-bold tracking-wider text-[#0F766E] uppercase">
              {lang === 'bn' ? 'আমাদের গল্প · ২০২০ থেকে' : 'OUR STORY · EST. 2020'}
            </p>

            <h2
              id="about-sunviloz-heading"
              className="text-2xl sm:text-3xl font-extrabold text-[#123047] tracking-tight leading-[1.3]"
            >
              {lang === 'bn'
                ? 'পরিচ্ছন্নতার প্রতিশ্রুতি, আস্থার সঙ্গে'
                : 'Commitment to Cleanliness, Built on Trust'}
            </h2>

            <div className="space-y-3.5 text-sm sm:text-base text-[#475569] leading-[1.7]">
              <p>
                {lang === 'bn' ? (
                  <>
                    <strong className="text-[#123047] font-semibold">
                      ২০২০ সালে SUNVILOZ Clean &amp; Care-এর যাত্রা
                    </strong>{' '}
                    শুরু হয় একটি বাস্তব সমস্যা থেকে—ঢাকায় নির্ভরযোগ্য, মানসম্মত ও পেশাদার ক্লিনিং সার্ভিস খুঁজে পাওয়া অনেকের জন্যই ছিল কঠিন।
                  </>
                ) : (
                  <>
                    <strong className="text-[#123047] font-semibold">
                      SUNVILOZ Clean &amp; Care began its journey in 2020
                    </strong>{' '}
                    addressing a genuine challenge in Dhaka—finding dependable, professional, and transparent cleaning services.
                  </>
                )}
              </p>
              <p>
                {lang === 'bn'
                  ? 'কাজের মান নিয়ে অনিশ্চয়তা, অস্পষ্ট মূল্য নির্ধারণ, পরিষ্কারের উপকরণ সম্পর্কে পর্যাপ্ত তথ্যের অভাব এবং সেবার পর জবাবদিহিতার ঘাটতি আমাদের নতুনভাবে ভাবতে অনুপ্রাণিত করে।'
                  : 'Uncertainty over quality, ambiguous pricing, lack of proper cleaning specifications, and post-service accountability inspired us to rethink how cleaning services should be delivered.'}
              </p>
              <p className="text-[#123047] font-medium">
                {lang === 'bn'
                  ? 'সেই ভাবনা থেকেই আমাদের লক্ষ্য—ক্লিনিং সার্ভিসকে আরও পেশাদার, স্বচ্ছ, যত্নশীল ও গ্রাহকবান্ধব করে তোলা।'
                  : 'From that conviction came our core mission—to make cleaning services professional, transparent, attentive, and customer-centered.'}
              </p>
            </div>

            <div className="p-5 rounded-xl bg-white border border-[#E2E8F0] space-y-2">
              <h3 className="text-base font-bold text-[#123047]">
                {lang === 'bn'
                  ? 'আপনার বাসা ও কর্মক্ষেত্রের পরিচ্ছন্নতায় পেশাদার যত্ন'
                  : 'Professional Care for Your Home & Workplace'}
              </h3>
              <p className="text-sm text-[#475569] leading-[1.7]">
                {lang === 'bn'
                  ? 'আমরা বাসা, অফিস, অ্যাপার্টমেন্ট ও বাণিজ্যিক স্থাপনার জন্য বিভিন্ন ধরনের ক্লিনিং সমাধান প্রদান করি। প্রতিটি সেবার প্রয়োজন অনুযায়ী উপযুক্ত সরঞ্জাম, পরিষ্কারের পদ্ধতি এবং দায়িত্বশীল কাজের মাধ্যমে পরিচ্ছন্নতার মান উন্নত করতে কাজ করি।'
                  : 'We deliver tailored cleaning solutions for residential homes, corporate offices, apartment complexes, and commercial properties with appropriate machinery and methodical practices.'}
              </p>
              <p className="text-sm text-[#475569] leading-[1.7]">
                {lang === 'bn'
                  ? 'আমাদের লক্ষ্য শুধু একটি জায়গা পরিষ্কার করা নয়; বরং গ্রাহকের জন্য ক্লিনিং সার্ভিস গ্রহণের অভিজ্ঞতাকে আরও সহজ, স্বচ্ছ ও স্বস্তিদায়ক করে তোলা।'
                  : 'Our goal is not merely surface cleaning, but making the entire service journey seamless, transparent, and reassuring for our clients.'}
              </p>
            </div>

            <blockquote className="p-4 rounded-xl bg-white border border-[#CBD5E1] text-sm font-semibold text-[#123047] leading-[1.7]">
              “
              {lang === 'bn'
                ? 'আমাদের কাছে প্রতিটি কাজ একটি দায়িত্ব, আর প্রতিটি গ্রাহকের আস্থা একটি মূল্যবান অর্জন।'
                : 'Every task to us is a responsibility, and every client’s trust is an invaluable milestone.'}
              ”
            </blockquote>

            <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <a
                href="/services"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  handleGoServices();
                }}
                className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#123047] hover:bg-[#0D2436] text-white font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{lang === 'bn' ? 'আমাদের সকল সেবা দেখুন' : 'Explore All Services'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackWhatsAppClick({ source: 'about_story_cta' })}
                className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1EBD5A] text-white font-bold text-sm transition-colors flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>{lang === 'bn' ? 'WhatsApp-এ যোগাযোগ করুন' : 'Contact on WhatsApp'}</span>
              </a>
            </div>
          </div>

          {/* Right Column: Admin-Managed Founder / Team Photo Card (Hidden if no photo published) */}
          {showOwnerPhoto && (
            <div className="lg:col-span-5">
              <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 sm:p-5 shadow-xs space-y-4">
                <div className="w-full aspect-[4/3] rounded-xl overflow-hidden border border-[#E2E8F0] bg-[#F5FAFC]">
                  <img
                    src={ownerPhotoUrl}
                    alt={
                      ownerName
                        ? lang === 'bn'
                          ? `${ownerName} — সানভিলোজ ক্লিন কেয়ার`
                          : `${ownerName} — Sunviloz Clean Care`
                        : lang === 'bn'
                          ? 'সানভিলোজ ক্লিন কেয়ার টিম ছবি'
                          : 'Sunviloz Clean Care founder or team photo'
                    }
                    width={600}
                    height={450}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setOwnerPhotoFailed(true)}
                    className="w-full h-full object-cover"
                  />
                </div>

                {hasOwnerCaption && (
                  <div className="space-y-1.5">
                    {ownerName && (
                      <h3 className="text-base font-bold text-[#123047]">
                        {ownerName}
                      </h3>
                    )}
                    {ownerRole && (
                      <p className="text-xs font-semibold text-[#0F766E]">
                        {ownerRole}
                      </p>
                    )}
                    {ownerPromise && (
                      <p className="text-sm text-[#475569] leading-[1.7] pt-1">
                        {ownerPromise}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Part 2: After-Service Proof ("কাজ শেষে আপনি যা পাবেন") */}
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-6 sm:p-8 shadow-xs">
          <div className="space-y-4">
            <h3 className="text-xl sm:text-2xl font-extrabold text-[#123047]">
              {lang === 'bn'
                ? 'কাজ শেষে আপনি যা পাবেন'
                : 'What You Receive After Service'}
            </h3>
            <p className="text-sm sm:text-base text-[#475569] leading-[1.7] max-w-3xl">
              {lang === 'bn'
                ? 'প্রতিটি ট্যাংক পরিষ্কার শেষ হওয়ার পর স্বচ্ছতা ও নথিপত্রের জন্য গ্রাহককে নিচের তিনটি বিষয় প্রদান করা হয়।'
                : 'For transparency and building maintenance records, every completed tank cleaning includes the following:'}
            </p>

            <ul className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <li className="flex items-start gap-3 p-4 rounded-lg bg-[#F5FAFC] border border-[#E2E8F0] text-sm sm:text-base text-[#123047] font-medium">
                <CheckCircle2 className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {lang === 'bn'
                    ? 'WhatsApp-এ পরিষ্কারের আগের ও পরের ছবি'
                    : 'Before and after cleaning photos sent via WhatsApp'}
                </span>
              </li>
              <li className="flex items-start gap-3 p-4 rounded-lg bg-[#F5FAFC] border border-[#E2E8F0] text-sm sm:text-base text-[#123047] font-medium">
                <CheckCircle2 className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {lang === 'bn'
                    ? 'সানভিলোজের কাজ সম্পন্নের সনদপত্র (সার্ভিস সার্টিফিকেট)'
                    : 'A Sunviloz cleaning completion certificate for your building record'}
                </span>
              </li>
              <li className="flex items-start gap-3 p-4 rounded-lg bg-[#F5FAFC] border border-[#E2E8F0] text-sm sm:text-base text-[#123047] font-medium">
                <CheckCircle2 className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {lang === 'bn'
                    ? 'পরবর্তী পরিষ্কারের সময় ও ট্যাংক রক্ষণাবেক্ষণের পরামর্শ'
                    : 'Advice on your next cleaning interval and tank upkeep'}
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};

export default AboutPreviewSection;
