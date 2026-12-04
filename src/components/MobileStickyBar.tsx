import React, { useEffect, useState } from 'react';
import { Phone, MessageCircle, FileText } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { useHeaderNav } from '../context/HeaderNavContext';
import {
  resolveAuthoritativeHotline,
  resolveAuthoritativeHotlineDisplay
} from '../seo/seoResolver';
import { buildWhatsAppDirectUrl } from '../utils/whatsapp';
import { trackEvent, trackPhoneClick, trackWhatsAppClick } from '../utils/tracking';

interface MobileStickyBarProps {
  onOpenQuoteModal: () => void;
  isHidden?: boolean;
}

export const MobileStickyBar: React.FC<MobileStickyBarProps> = ({
  onOpenQuoteModal,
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
      // When virtual keyboard opens on iOS/Android, visualViewport height shrinks noticeably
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

    const observer = typeof MutationObserver !== 'undefined'
      ? new MutationObserver(checkModalDialogs)
      : null;
    if (observer && document.body) {
      observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-modal', 'role'] });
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

  const hotlineE164 = resolveAuthoritativeHotline(business.phone || headerConfig.phone);
  const hotlineDisplay = resolveAuthoritativeHotlineDisplay(
    business.displayPhone || headerConfig.phoneDisplay,
    business.phone || headerConfig.phone
  );
  const configuredWhatsapp = headerConfig.whatsappNumber || business.whatsappNumber;
  const inquiryMsg =
    headerConfig.whatsappMessage ||
    'আসসালামু আলাইকুম। আমি Water Tank Cleaning Service নিতে আগ্রহী। আমার এলাকা: ঢাকা। অনুগ্রহ করে সার্ভিসের মূল্য ও বুকিং প্রক্রিয়া জানাবেন।';
  const whatsappUrl = buildWhatsAppDirectUrl(configuredWhatsapp, inquiryMsg);

  return (
    <nav
      aria-label={lang === 'bn' ? 'মোবাইল দ্রুত যোগাযোগ বার' : 'Mobile Sticky Action Bar'}
      className="fixed bottom-0 left-0 right-0 z-40 bg-white/98 backdrop-blur-md border-t border-[#E2E8F0] px-2.5 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] sm:hidden shadow-[0_-6px_20px_-6px_rgba(18,48,71,0.16)]"
    >
      <div className="grid grid-cols-[1.35fr_1fr_1fr] gap-2 max-w-md mx-auto">

        {/* 1. Primary Action: WhatsApp (strongest visual emphasis) */}
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackWhatsAppClick({ source: 'mobile_sticky_bar' })}
          className="flex items-center justify-center gap-1.5 min-h-[46px] min-w-[44px] py-2 px-2.5 rounded-xl bg-[#25D366] hover:bg-[#1EBD5A] text-white font-extrabold text-[13px] transition-all shadow-md shadow-[#25D366]/30 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16A34A]"
          aria-label={lang === 'bn' ? 'WhatsApp-এ মেসেজ করুন' : 'Chat on WhatsApp'}
        >
          <MessageCircle className="w-4 h-4 text-white shrink-0" aria-hidden="true" />
          <span className="truncate">WhatsApp</span>
        </a>

        {/* 2. Direct Phone Call */}
        <a
          href={`tel:${hotlineE164}`}
          onClick={() => trackPhoneClick({ source: 'mobile_sticky_bar' })}
          className="flex items-center justify-center gap-1.5 min-h-[46px] min-w-[44px] py-2 px-2 rounded-xl bg-[#123047] hover:bg-[#0f2638] text-white font-bold text-xs transition-colors active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123047]"
          aria-label={lang === 'bn' ? `কল করুন ${hotlineDisplay}` : `Call ${hotlineDisplay}`}
        >
          <Phone className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
          <span className="truncate">{lang === 'bn' ? 'কল করুন' : 'Call'}</span>
        </a>

        {/* 3. Open Quote Modal */}
        <button
          type="button"
          onClick={() => {
            trackEvent('quote_click', { source: 'mobile_sticky_bar' });
            onOpenQuoteModal();
          }}
          className="flex items-center justify-center gap-1.5 min-h-[46px] min-w-[44px] py-2 px-2 rounded-xl bg-[#E8F5F3] hover:bg-[#d6eeea] border border-[#0D9488]/30 text-[#0F766E] font-bold text-xs transition-colors active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488]"
          aria-label={lang === 'bn' ? 'কোটেশন ফর্ম খুলুন' : 'Open quote form'}
        >
          <FileText className="w-3.5 h-3.5 text-[#0D9488] shrink-0" aria-hidden="true" />
          <span className="truncate">{lang === 'bn' ? 'কোটেশন' : 'Quote'}</span>
        </button>

      </div>
    </nav>
  );
};

