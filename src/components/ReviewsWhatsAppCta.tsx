import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { BUSINESS_CONFIG } from '../data/config';
import { trackWhatsAppClick } from '../utils/tracking';

interface ReviewsWhatsAppCtaProps {
  trackingSource: string;
}

/**
 * Formats the business WhatsApp number from site settings cleanly for display
 * (e.g. "8801609999612" -> "01609-999612") and resolves the official wa.me link.
 */
export function resolveBusinessWhatsAppContact(business?: {
  whatsappNumber?: string;
  whatsappUrl?: string;
}): { displayNumber: string; href: string } {
  const configuredNumber = (business?.whatsappNumber || '').trim();
  const configuredUrl = (business?.whatsappUrl || '').trim();
  const urlDigitsMatch = configuredUrl.match(/^https:\/\/wa\.me\/(\d{10,15})/i);

  const rawSource =
    configuredNumber ||
    (urlDigitsMatch ? urlDigitsMatch[1] : '') ||
    BUSINESS_CONFIG.whatsappNumber ||
    '8801609999612';

  const digitsOnly = rawSource.replace(/\D/g, '');

  let waDigits = '';
  let displayNumber = '';

  if (digitsOnly.length === 13 && digitsOnly.startsWith('880')) {
    waDigits = digitsOnly;
    const local = digitsOnly.slice(2); // e.g. 01609999612
    displayNumber = `${local.slice(0, 5)}-${local.slice(5)}`; // e.g. 01609-999612
  } else if (digitsOnly.length === 11 && digitsOnly.startsWith('01')) {
    waDigits = `88${digitsOnly}`;
    displayNumber = `${digitsOnly.slice(0, 5)}-${digitsOnly.slice(5)}`;
  } else if (digitsOnly.length >= 10) {
    waDigits = digitsOnly;
    displayNumber = rawSource;
  } else {
    waDigits = '8801609999612';
    displayNumber = '01609-999612';
  }

  return {
    displayNumber,
    href: `https://wa.me/${waDigits}`
  };
}

export const ReviewsWhatsAppCta: React.FC<ReviewsWhatsAppCtaProps> = ({ trackingSource }) => {
  const { lang } = useLanguage();
  const { business } = useSiteConfig();

  const { displayNumber, href } = resolveBusinessWhatsAppContact(business);
  const labelText =
    lang === 'bn'
      ? `WhatsApp-এ যোগাযোগ করুন · ${displayNumber}`
      : `Chat on WhatsApp · ${displayNumber}`;

  return (
    <div className="pt-2 flex justify-center">
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackWhatsAppClick({ source: trackingSource })}
        className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm sm:text-base font-bold shadow-xs transition-colors"
      >
        <svg
          viewBox="0 0 24 24"
          className="w-5 h-5 shrink-0 fill-current"
          aria-hidden="true"
        >
          <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.6 5.95L0 24l6.33-1.66a11.86 11.86 0 0 0 5.73 1.46h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42Zm-8.46 18.3h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.76.99 1-3.66-.24-.38a9.86 9.86 0 0 1-1.51-5.24c0-5.45 4.44-9.89 9.91-9.89 2.65 0 5.13 1.03 7 2.9a9.82 9.82 0 0 1 2.9 7c0 5.45-4.44 9.87-9.9 9.87Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.48-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
        </svg>
        <span className="tabular-nums text-center">{labelText}</span>
      </a>
    </div>
  );
};

export default ReviewsWhatsAppCta;
