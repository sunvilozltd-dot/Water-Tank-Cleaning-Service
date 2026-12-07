import React, { useState } from 'react';
import { Camera } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { useHomepageCms } from '../context/HomepageCmsContext';
import { DEFAULT_BEFORE_AFTER_ENTRIES } from '../config/businessConfig';
import { isDemoOrStockUrl } from '../services/imageSyncService';

const cleanPhotoUrl = (url?: string | null): string => {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed || isDemoOrStockUrl(trimmed)) return '';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/')) {
    return trimmed;
  }
  return '';
};

export const BeforeAfterSection: React.FC = () => {
  const { lang } = useLanguage();
  const { images } = useSiteConfig();
  const { sections: cmsSections } = useHomepageCms();
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const cmsBeforeAfter = cmsSections.find(
    (s) => s.sectionKey === 'beforeAfter' || s.id === 'sec-beforeAfter'
  );
  const isSectionVisible =
    cmsBeforeAfter?.settings?.visibilityManaged === true &&
    cmsBeforeAfter.isEnabled === true;

  if (!isSectionVisible || DEFAULT_BEFORE_AFTER_ENTRIES.length === 0) {
    return null;
  }

  const slotOverrides = [
    { before: images?.beforeAfterCase1Before, after: images?.beforeAfterCase1After },
    { before: images?.beforeAfterCase2Before, after: images?.beforeAfterCase2After },
    { before: images?.beforeAfterCase3Before, after: images?.beforeAfterCase3After },
    { before: images?.beforeAfterCase4Before, after: images?.beforeAfterCase4After }
  ];

  const cards = DEFAULT_BEFORE_AFTER_ENTRIES.map((entry, idx) => {
    const beforeUrl = cleanPhotoUrl(slotOverrides[idx]?.before || entry.beforeImageUrl);
    const afterUrl = cleanPhotoUrl(slotOverrides[idx]?.after || entry.afterImageUrl);
    return {
      ...entry,
      beforeUrl,
      afterUrl
    };
  });

  return (
    <section
      id="before-after"
      aria-labelledby="before-after-heading"
      className="py-12 sm:py-20 bg-white border-b border-[#E2E8F0]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto text-center mb-10 sm:mb-12">
          <h2
            id="before-after-heading"
            className="text-2xl sm:text-3xl font-extrabold text-[#123047] tracking-tight"
          >
            {lang === 'bn' ? 'পরিষ্কারের আগে ও পরের দৃশ্য' : 'Before & After Cleaning'}
          </h2>
          <p className="text-sm sm:text-base text-[#64748B] mt-2.5 leading-relaxed">
            {lang === 'bn'
              ? 'আমাদের মাঠপর্যায়ের কাজের বাস্তব তুলনা — পরিষ্কারের আগে ও পরের স্পষ্ট পার্থক্য।'
              : 'Real before-and-after results from our field water tank and pipeline cleaning jobs.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {cards.map((card) => {
            const beforeKey = `${card.id}-before`;
            const afterKey = `${card.id}-after`;
            const showBefore = Boolean(card.beforeUrl && !failedImages[beforeKey]);
            const showAfter = Boolean(card.afterUrl && !failedImages[afterKey]);

            return (
              <article
                key={card.id}
                className="bg-[#F5FAFC] rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 shadow-xs space-y-4"
              >
                <h3 className="text-base sm:text-lg font-bold text-[#123047]">
                  {lang === 'bn' ? card.tankTypeBn : card.tankTypeEn}
                </h3>

                <div className="grid grid-cols-2 gap-3">
                  {/* Before Photo */}
                  <div className="space-y-1.5">
                    <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-white border border-[#E2E8F0]">
                      {showBefore ? (
                        <img
                          src={card.beforeUrl}
                          alt={
                            lang === 'bn'
                              ? card.beforeAltBn || `${card.tankTypeBn} — আগে`
                              : card.beforeAltEn || `${card.tankTypeEn} — before`
                          }
                          width={480}
                          height={360}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [beforeKey]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-center p-3 text-[#64748B]">
                          <Camera className="w-6 h-6 mb-1.5 opacity-60" aria-hidden="true" />
                          <span className="text-[11px] font-semibold">
                            {lang === 'bn' ? 'আগের ছবি যুক্ত হবে' : 'Before Photo'}
                          </span>
                        </div>
                      )}
                      <span className="absolute top-2 left-2 px-2.5 py-0.5 rounded-md bg-[#123047]/85 text-white text-[11px] font-bold">
                        {lang === 'bn' ? 'আগে' : 'Before'}
                      </span>
                    </div>
                  </div>

                  {/* After Photo */}
                  <div className="space-y-1.5">
                    <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-white border border-[#E2E8F0]">
                      {showAfter ? (
                        <img
                          src={card.afterUrl}
                          alt={
                            lang === 'bn'
                              ? card.afterAltBn || `${card.tankTypeBn} — পরে`
                              : card.afterAltEn || `${card.tankTypeEn} — after`
                          }
                          width={480}
                          height={360}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [afterKey]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-center p-3 text-[#64748B]">
                          <Camera className="w-6 h-6 mb-1.5 opacity-60" aria-hidden="true" />
                          <span className="text-[11px] font-semibold">
                            {lang === 'bn' ? 'পরের ছবি যুক্ত হবে' : 'After Photo'}
                          </span>
                        </div>
                      )}
                      <span className="absolute top-2 left-2 px-2.5 py-0.5 rounded-md bg-[#0D9488] text-white text-[11px] font-bold">
                        {lang === 'bn' ? 'পরে' : 'After'}
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default BeforeAfterSection;
