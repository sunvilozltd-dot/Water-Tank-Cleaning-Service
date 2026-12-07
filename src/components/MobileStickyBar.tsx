import React, { useEffect, useState } from 'react';
import { Phone, MessageCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { useHeaderNav } from '../context/HeaderNavContext';
import {
  resolveAuthoritativeHotline,
  resolveAuthoritativeHotlineDisplay
} from '../seo/seoResolver';
import { buildWhatsAppDirectUrl } from '../utils/whatsapp';
import { trackPhoneClick, trackWhatsAppClick } from '../utils/tracking';

interface MobileStickyBarProps {
  onOpenQuoteModal?: () => void;
  isHidden?: boolean;
}

export const MobileStickyBar: React.FC<MobileStickyBarProps> = ({
  isHidden = false
}) => {
  const { lang } = useLanguage();
  const { business } = useSiteConfig();
  const { headerConfig } = useHeaderNav();
  const [isFormFieldFocused, setIsFormFieldFocused] = useState(false);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [hasActiveModalDialog, setHasActiveModalDialog] = useState(false);

  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;

    const isEditable = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };

    const handleFocusIn = (e: FocusEvent) => {
      if (isEditable(e.target)) setIsFormFieldFocused(true);
    };

    const handleFocusOut = () => {
      setTimeout(() => {
        if (!isEditable(document.activeElement)) {
          setIsFormFieldFocused(false);
        }
      }, 140);
    };

    const handleMobileMenuChange = (e: Event) => {
      const detail = (e as CustomEvent<{ isOpen?: boolean }>).detail;
      setIsMobileMenuOpen(Boolean(detail?.isOpen));
    };

    const checkViewportKeyboard = () => {
      const vv = window.visualViewport;
      if (!vv) return;
      setIsKeyboardOpen(vv.height < window.innerHeight * 0.78);
    };

    const checkModalDialogs = () => {
      const activeModal = document.querySelector('[role="dialog"][aria-modal="true"]');
      setHasActiveModalDialog(Boolean(activeModal));
    };

    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    window.addEventListener('sunviloz_mobile_menu_change', handleMobileMenuChange);
    window.visualViewport?.addEventListener('resize', checkViewportKeyboard);

    const observer =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver(checkModalDialogs)
        : null;
    if (observer && document.body) {
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['aria-modal', 'role']
      });
    }
    checkModalDialogs();

    return () => {
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      window.removeEventListener('sunviloz_mobile_menu_change', handleMobileMenuChange);
      window.visualViewport?.removeEventListener('resize', checkViewportKeyboard);
      observer?.disconnect();
    };
  }, []);

  if (isHidden || isFormFieldFocused || isKeyboardOpen || isMobileMenuOpen || hasActiveModalDialog) {
    return null;
  }

  const primaryPhoneE164 = resolveAuthoritativeHotline(business.phone || headerConfig.phone);
  const primaryPhoneDisplay = resolveAuthoritativeHotlineDisplay(
    business.displayPhone || headerConfig.phoneDisplay,
    business.phone || headerConfig.phone
  );
  const configuredWhatsapp = headerConfig.whatsappNumber || business.whatsappNumber;
  const inquiryMsg =
    headerConfig.whatsappMessage ||
    (lang === 'bn'
      ? 'আসসালামু আলাইকুম। আমি পানির ট্যাংক পরিষ্কারের ফ্রি কোটেশন নিতে চাই।'
      : 'Hello Sunviloz Clean Care, I would like a free quotation for water tank cleaning.');
  const whatsappUrl = buildWhatsAppDirectUrl(configuredWhatsapp, inquiryMsg);

  return (
    <nav
      aria-label={lang === 'bn' ? 'মোবাইল দ্রুত যোগাযোগ বার' : 'Mobile Sticky Contact Bar'}
      className="fixed bottom-0 left-0 right-0 z-40 bg-white/98 backdrop-blur-md border-t border-[#E2E8F0] px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] sm:hidden shadow-[0_-6px_20px_-6px_rgba(18,48,71,0.14)]"
    >
      <div className="grid grid-cols-2 gap-2.5 max-w-md mx-auto">
        {/* 1. Call Action (01609-999612) */}
        <a
          href={`tel:${primaryPhoneE164}`}
          onClick={() => trackPhoneClick({ source: 'mobile_sticky_bar' })}
          className="flex items-center justify-center gap-2 min-h-[46px] py-2.5 px-3 rounded-xl bg-[#123047] hover:bg-[#0D2436] text-white font-bold text-sm transition-colors active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123047]"
          aria-label={lang === 'bn' ? `কল করুন ${primaryPhoneDisplay}` : `Call ${primaryPhoneDisplay}`}
        >
          <Phone className="w-4 h-4 text-[#99F6E4] shrink-0" aria-hidden="true" />
          <span>{lang === 'bn' ? 'কল করুন' : 'Call Us'}</span>
        </a>

        {/* 2. WhatsApp Action (01609-999612) */}
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackWhatsAppClick({ source: 'mobile_sticky_bar' })}
          className="flex items-center justify-center gap-2 min-h-[46px] py-2.5 px-3 rounded-xl bg-[#25D366] hover:bg-[#1EBD5A] text-white font-bold text-sm transition-colors active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366]"
          aria-label={lang === 'bn' ? 'WhatsApp-এ মেসেজ করুন' : 'Chat on WhatsApp'}
        >
          <MessageCircle className="w-4 h-4 text-white shrink-0" aria-hidden="true" />
          <span>WhatsApp</span>
        </a>
      </div>
    </nav>
  );
};
