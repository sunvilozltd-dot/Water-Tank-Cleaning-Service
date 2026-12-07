import React from 'react';
import {
  Phone,
  MessageCircle,
  ArrowRight,
  Clock
} from 'lucide-react';
import { useSiteConfig } from '../context/SiteConfigContext';
import { useLanguage } from '../context/LanguageContext';
import { buildWhatsAppDirectUrl } from '../utils/whatsapp';
import { trackPhoneClick, trackWhatsAppClick } from '../utils/tracking';

interface FinalCtaSectionProps {
  onOpenQuoteModal: () => void;
}

export const FinalCtaSection: React.FC<FinalCtaSectionProps> = ({ onOpenQuoteModal }) => {
  const { lang, t } = useLanguage();
  const { business } = useSiteConfig();

  const whatsappUrl = buildWhatsAppDirectUrl(
    business.whatsappNumber,
    lang === 'bn'
      ? 'আসসালামু আলাইকুম। আমি পানির ট্যাংক পরিষ্কারের ফ্রি কোটেশন নিতে চাই।'
      : 'Hello Sunviloz Clean Care, I would like a free quotation for water tank cleaning.'
  );

  return (
    <section className="py-14 sm:py-20 bg-[#123047] text-white relative overflow-hidden" id="final-cta" aria-labelledby="cta-heading">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
        <p className="text-xs font-bold uppercase tracking-wider text-[#99F6E4] mb-3">
          {lang === 'bn' ? 'ঢাকা, গাজীপুর, সাভার ও নারায়ণগঞ্জ' : 'Dhaka, Gazipur, Savar & Narayanganj'}
        </p>

        <h2 id="cta-heading" className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-white mb-3">
          {t('finalCta.h2')}
        </h2>

        <p className="text-sm sm:text-base text-slate-200 max-w-2xl mx-auto leading-relaxed mb-8">
          {t('finalCta.sub')}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto mb-8">
          <button
            type="button"
            onClick={onOpenQuoteModal}
            className="min-h-[48px] flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-white hover:bg-[#F5FAFC] text-[#123047] font-bold text-sm shadow-sm transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
          >
            <span>{lang === 'bn' ? 'ফ্রি কোটেশন নিন' : 'Get a Free Quote'}</span>
            <ArrowRight className="w-4 h-4 text-[#123047]" aria-hidden="true" />
          </button>

          <a
            href={`tel:${business.phone}`}
            onClick={() => trackPhoneClick({ source: 'final_cta' })}
            className="min-h-[48px] flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm border border-white/20 transition-colors focus-visible:outline-2 focus-visible:outline-white tabular-nums"
          >
            <Phone className="w-4 h-4 text-[#99F6E4]" aria-hidden="true" />
            <span>{business.displayPhone}</span>
          </a>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackWhatsAppClick({ source: 'final_cta', label: 'Final CTA WhatsApp' })}
            className="min-h-[48px] flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-[#25D366] hover:bg-[#20ba5a] text-white font-bold text-sm shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-[#25D366]"
          >
            <MessageCircle className="w-4 h-4 text-white" aria-hidden="true" />
            <span>WhatsApp</span>
          </a>
        </div>

        <div className="flex items-center justify-center gap-2 text-xs text-slate-300">
          <Clock className="w-3.5 h-3.5 text-[#99F6E4]" aria-hidden="true" />
          <span>
            {lang === 'bn' ? business.operatingHoursBn : business.operatingHours}
          </span>
        </div>
      </div>
    </section>
  );
};

