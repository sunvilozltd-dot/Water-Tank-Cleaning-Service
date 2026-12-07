import React, { useState } from 'react';
import {
  Wind,
  ArrowDownToLine,
  ShieldCheck,
  Brush,
  Waves,
  Droplets,
  Sparkles,
  ClipboardCheck,
  Info
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { isDemoOrStockUrl } from '../services/imageSyncService';
import { SiteImagesConfig } from '../types/siteConfig';

type CleaningStepImageKey =
  | 'cleaningStep1Image'
  | 'cleaningStep2Image'
  | 'cleaningStep3Image'
  | 'cleaningStep4Image'
  | 'cleaningStep5Image'
  | 'cleaningStep6Image'
  | 'cleaningStep7Image'
  | 'cleaningStep8Image';

const CLEANING_STEPS: Array<{
  stepBn: string;
  stepEn: string;
  imageKey: CleaningStepImageKey;
  icon: React.ComponentType<{ className?: string }>;
  titleBn: string;
  titleEn: string;
  descBn: string;
  descEn: string;
}> = [
  {
    stepBn: '০১',
    stepEn: '01',
    imageKey: 'cleaningStep1Image',
    icon: Wind,
    titleBn: 'এক্সহস্ট ফ্যান দিয়ে বায়ু চলাচল',
    titleEn: 'Ventilation with Exhaust Fan',
    descBn: 'ভেতরে নামার আগে নিরাপদ বায়ু চলাচল নিশ্চিত করতে এক্সহস্ট ফ্যান চালু করা হয়।',
    descEn: 'An exhaust fan ventilates the tank interior before technicians enter.'
  },
  {
    stepBn: '০২',
    stepEn: '02',
    imageKey: 'cleaningStep2Image',
    icon: ArrowDownToLine,
    titleBn: 'সাবমার্সিবল পাম্পে অবশিষ্ট পানি অপসারণ',
    titleEn: 'Draining Remaining Water with Submersible Pump',
    descBn: 'সাবমার্সিবল পাম্প ব্যবহার করে ট্যাংকের তলদেশের অবশিষ্ট পানি দ্রুত নিষ্কাশন করা হয়।',
    descEn: 'Remaining water at the base of the tank is drained quickly with a submersible pump.'
  },
  {
    stepBn: '০৩',
    stepEn: '03',
    imageKey: 'cleaningStep3Image',
    icon: ShieldCheck,
    titleBn: 'প্রয়োজন অনুযায়ী নির্ধারিত মাত্রায় জীবাণুনাশক',
    titleEn: 'Measured Disinfection as Needed',
    descBn: 'ট্যাংকের অবস্থা অনুযায়ী নির্ধারিত মাত্রায় নিরাপদ জীবাণুনাশক ব্যবহার করা হয়।',
    descEn: 'Where required, a measured food-grade disinfectant is applied appropriately.'
  },
  {
    stepBn: '০৪',
    stepEn: '04',
    imageKey: 'cleaningStep4Image',
    icon: Brush,
    titleBn: 'দেয়াল ও মেঝে ঘষে ময়লা ও শ্যাওলা পরিষ্কার',
    titleEn: 'Scrubbing Walls & Floor for Dirt and Algae',
    descBn: 'ট্যাংকের চারপাশের দেয়াল, কোণা ও মেঝে ঘষে জমে থাকা ময়লা, আয়রণ ও শ্যাওলা তোলা হয়।',
    descEn: 'Interior walls, corners, and the tank floor are scrubbed to loosen algae, iron, and film.'
  },
  {
    stepBn: '০৫',
    stepEn: '05',
    imageKey: 'cleaningStep5Image',
    icon: Waves,
    titleBn: 'হাই-প্রেশার ওয়াটার জেট',
    titleEn: 'High-Pressure Water Jet Wash',
    descBn: 'হাই-প্রেশার ওয়াটার জেট দিয়ে দেয়াল ও মেঝের জমে থাকা স্তর ভালোভাবে ধুয়ে ফেলা হয়।',
    descEn: 'High-pressure water jets wash away loosened buildup across walls and floor surfaces.'
  },
  {
    stepBn: '০৬',
    stepEn: '06',
    imageKey: 'cleaningStep6Image',
    icon: Droplets,
    titleBn: 'নোংরা পানি ও স্লাজ বের করা',
    titleEn: 'Extracting Dirty Water and Sludge',
    descBn: 'ধোয়ার পর তলদেশে জমা নোংরা পানি, কাদা ও স্লাজ সম্পূর্ণরূপে বের করে ফেলা হয়।',
    descEn: 'All dirty wash water, sediment, and sludge are extracted completely from the tank.'
  },
  {
    stepBn: '০৭',
    stepEn: '07',
    imageKey: 'cleaningStep7Image',
    icon: Sparkles,
    titleBn: 'সম্পূর্ণ ট্যাংক ডিপ ক্লিন করা',
    titleEn: 'Complete Deep Tank Cleaning',
    descBn: 'পুরো ট্যাংকের ভেতরের প্রতিটি অংশ, কোণা ও তলদেশ পরিষ্কার পানি দিয়ে ধুয়ে ডিপ ক্লিন সম্পন্ন করা হয়।',
    descEn: 'Every interior surface, corner, and tank floor is thoroughly deep cleaned and rinsed.'
  },
  {
    stepBn: '০৮',
    stepEn: '08',
    imageKey: 'cleaningStep8Image',
    icon: ClipboardCheck,
    titleBn: 'কোয়ালিটি চেক ও হস্তান্তর',
    titleEn: 'Quality Check & Handover',
    descBn: 'কাজ শেষে পরিচ্ছন্নতার মান যাচাই করে গ্রাহককে বুঝিয়ে দেওয়া হয়।',
    descEn: 'A thorough final quality check is completed before handing the tank back to the client.'
  }
];

const resolveAdminStepImage = (
  images: SiteImagesConfig | undefined,
  key: CleaningStepImageKey
): string => {
  const custom = images?.[key];
  if (custom && typeof custom === 'string') {
    const trimmed = custom.trim();
    if (
      trimmed &&
      !isDemoOrStockUrl(trimmed) &&
      (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/'))
    ) {
      return trimmed;
    }
  }
  return '';
};

export const CleaningProcessSection: React.FC = () => {
  const { lang } = useLanguage();
  const { images } = useSiteConfig();
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  return (
    <section
      id="process"
      aria-labelledby="cleaning-process-heading"
      className="py-12 sm:py-20 bg-[#F5FAFC] border-b border-[#E2E8F0]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto text-center mb-10 sm:mb-12">
          <h2
            id="cleaning-process-heading"
            className="text-2xl sm:text-3xl font-extrabold text-[#123047] tracking-tight"
          >
            {lang === 'bn' ? 'আমাদের ৮ ধাপের ক্লিনিং পদ্ধতি' : 'Our 8-Step Cleaning Process'}
          </h2>
          <p className="text-sm sm:text-base text-[#64748B] mt-2.5 leading-relaxed">
            {lang === 'bn'
              ? 'প্রতিটি ছাদের ট্যাংক ও আন্ডারগ্রাউন্ড রিজার্ভ ট্যাংক পরিষ্কারে আমরা নিচের ৮টি ধাপ অনুসরণ করি।'
              : 'Every rooftop and underground water tank cleaning job follows these eight structured steps.'}
          </p>
        </div>

        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {CLEANING_STEPS.map((item) => {
            const IconComp = item.icon;
            const photoUrl = resolveAdminStepImage(images, item.imageKey);
            const showPhoto = Boolean(photoUrl && !failedImages[photoUrl]);
            const stepTitle = lang === 'bn' ? item.titleBn : item.titleEn;

            return (
              <li
                key={item.imageKey}
                className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden shadow-xs flex flex-col"
              >
                {/* Admin-uploaded Step Photo (No demo photos; renders cleanly when uploaded in Admin) */}
                {showPhoto && (
                  <div className="w-full aspect-[4/3] bg-[#F5FAFC] border-b border-[#E2E8F0] overflow-hidden">
                    <img
                      src={photoUrl}
                      alt={
                        lang === 'bn'
                          ? `ধাপ ${item.stepBn}: ${item.titleBn}`
                          : `Step ${item.stepEn}: ${item.titleEn}`
                      }
                      width={480}
                      height={360}
                      loading="lazy"
                      decoding="async"
                      sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 25vw"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({
                          ...prev,
                          [photoUrl]: true
                        }))
                      }
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                {/* Step Copy */}
                <div className="p-4 sm:p-5 flex-1 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className="w-9 h-9 rounded-lg bg-[#E8F5F3] text-[#0F766E] flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      <IconComp className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-bold text-[#0F766E] tabular-nums">
                      {lang === 'bn' ? `ধাপ ${item.stepBn}` : `Step ${item.stepEn}`}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-[#123047] leading-snug">
                    {stepTitle}
                  </h3>

                  <p className="text-sm text-[#475569] leading-[1.68]">
                    {lang === 'bn' ? item.descBn : item.descEn}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>

        {/* Pipeline method condition note */}
        <div className="mt-8 bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5 flex items-start gap-3 max-w-3xl mx-auto">
          <Info className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-sm text-[#475569] leading-[1.7]">
            {lang === 'bn'
              ? 'দ্রষ্টব্য: পাইপলাইন পরিষ্কারের পদ্ধতি পাইপের ধরন, বয়স এবং জ্যাম বা মরিচার অবস্থার উপর নির্ভর করে নির্ধারণ করা হয়।'
              : 'Note: The pipeline cleaning method depends on the pipeline material, age, and buildup condition.'}
          </p>
        </div>
      </div>
    </section>
  );
};

export default CleaningProcessSection;
