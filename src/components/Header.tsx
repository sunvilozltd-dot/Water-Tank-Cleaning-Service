import React, { useState, useEffect, useRef } from 'react';
import { 
  Phone, 
  MessageCircle, 
  Menu, 
  X, 
  Droplets, 
  ShieldCheck, 
  Send,
  ChevronDown,
  ExternalLink
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { useHeaderNav } from '../context/HeaderNavContext';
import { NavItem } from '../types/header';
import { buildWhatsAppDirectUrl } from '../utils/whatsapp';
import { trackPhoneClick, trackWhatsAppClick } from '../utils/tracking';

interface HeaderProps {
  onOpenQuoteModal: (serviceName?: string) => void;
  activeView?: 'home' | 'quote' | 'contact' | 'service' | 'blog';
  setActiveView?: (view: 'home' | 'quote' | 'contact' | 'service' | 'blog') => void;
  onSelectService?: (slug: string) => void;
  onOpenAdmin?: () => void;
  onNavigate?: (path: string) => void;
  onMobileMenuChange?: (isOpen: boolean) => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenQuoteModal,
  activeView = 'home',
  setActiveView,
  onNavigate,
  onMobileMenuChange
}) => {
  const { lang, setLang } = useLanguage();
  const { announcement, images } = useSiteConfig();
  const { headerConfig, navTree } = useHeaderNav();
  const activeLogoUrl = headerConfig.logoUrl || images?.logo || 'https://ldzhzeyeuthdkobzxzlm.supabase.co/storage/v1/object/public/site-media/branding/sunviloz-logo-official.png';
  const [logoError, setLogoError] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeDropdownId, setActiveDropdownId] = useState<string | null>(null);
  const [mobileExpandedIds, setMobileExpandedIds] = useState<Record<string, boolean>>({});
  const dropdownRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const whatsappUrl = buildWhatsAppDirectUrl(
    headerConfig.whatsappNumber,
    headerConfig.whatsappMessage
  );

  const setMenuOpenState = (next: boolean) => {
    setMobileMenuOpen(next);
    if (!next && menuButtonRef.current) {
      menuButtonRef.current.focus();
    }
  };

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 15);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Notify parent & sticky bar whenever mobile menu opens/closes, lock body scroll, and support Escape key
  useEffect(() => {
    onMobileMenuChange?.(mobileMenuOpen);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sunviloz_mobile_menu_change', { detail: { isOpen: mobileMenuOpen } }));
    }
    if (!mobileMenuOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpenState(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen, onMobileMenuChange]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setActiveDropdownId(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const resolveNavHref = (url?: string): string => {
    if (!url) return '/';
    if (url.startsWith('#') && url !== '#quote') return `/${url}`;
    return url;
  };

  const handleNavClick = (item: NavItem, e?: React.MouseEvent<HTMLElement>) => {
    const href = item.url;
    if (!href) return;

    const isExternal = Boolean(item.openNewTab || href.startsWith('http://') || href.startsWith('https://'));
    if (isExternal) {
      setMobileMenuOpen(false);
      setActiveDropdownId(null);
      return;
    }

    if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)) {
      return;
    }

    if (e) e.preventDefault();
    setMobileMenuOpen(false);
    setActiveDropdownId(null);

    if (href === '#quote') {
      onOpenQuoteModal();
      return;
    }

    if (onNavigate && href.startsWith('/')) {
      onNavigate(href);
      return;
    }

    if (href.startsWith('/')) {
      const pageKey = href.replace(/^\//, '');
      if (pageKey === '' || pageKey === 'home') {
        if (setActiveView) setActiveView('home');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (pageKey === 'contact' && setActiveView) {
        setActiveView('contact');
      } else if ((pageKey === 'areas' || pageKey === 'service-areas') && setActiveView) {
        (setActiveView as any)('areas');
      } else if ((pageKey === 'quote' || pageKey === 'get-quote') && setActiveView) {
        setActiveView('quote');
      } else if (pageKey === 'projects' && setActiveView) {
        (setActiveView as any)('projects');
      } else {
        window.location.href = href;
      }
      return;
    }

    if (href.startsWith('#')) {
      const el = document.querySelector(href);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      } else if (onNavigate) {
        onNavigate('/' + href);
      }
    }
  };

  const toggleMobileSubmenu = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setMobileExpandedIds(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // Determine CTA background style (Fresh Teal #0D9488)
  const getCtaBgClass = () => {
    return 'bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold shadow-sm shadow-[#0D9488]/20 active:scale-95';
  };

  // Header height classes (compact on mobile phones, Admin-configured on sm+)
  const getHeaderHeightPadding = () => {
    if (headerConfig.headerHeight === 'compact') {
      return isScrolled ? 'py-1.5' : 'py-2';
    }
    if (headerConfig.headerHeight === 'spacious') {
      return isScrolled ? 'py-2 sm:py-3.5' : 'py-2 sm:py-4.5';
    }
    return isScrolled ? 'py-1.5 sm:py-2.5' : 'py-2 sm:py-3.5';
  };

  // Visible menu items from navTree
  const visibleNavItems = navTree.filter(item => item.isVisible);

  return (
    <>
      {/* Skip to Main Content Link for Accessibility */}
      <a 
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2.5 focus:bg-[#0D9488] focus:text-white focus:rounded-xl focus:shadow-xl focus:font-bold focus:outline-none"
      >
        {lang === 'bn' ? 'মূল বিষয়বস্তুতে যান (Skip to Main Content)' : 'Skip to main content'}
      </a>

      {/* Top Announcement & Hotline strip (tablet & desktop; mobile stays compact above the fold) */}
      {announcement.enabled && (
        <div className="hidden sm:block bg-[#F5FAFC] text-[#172B3A] text-xs py-1.5 px-4 border-b border-[#E2E8F0]" role="region" aria-label="Announcement">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#0D9488]">
                <span className="w-2 h-2 rounded-full bg-[#16A34A]" aria-hidden="true" />
                {lang === 'bn' ? (announcement.badgeBn || announcement.badgeEn) : announcement.badgeEn}
              </span>
              <span className="hidden md:inline text-[#CBD5E1]" aria-hidden="true">|</span>
              <span className="hidden md:inline text-[#64748B]">
                {lang === 'bn' ? announcement.textBn : announcement.textEn}
              </span>
            </div>

            <div className="flex items-center gap-3 sm:gap-4 text-xs">
              {headerConfig.phoneVisible && (
                <a 
                  href={`tel:${headerConfig.phone}`}
                  onClick={() => trackPhoneClick('top_announcement_bar')}
                  className="flex items-center gap-1.5 font-bold text-[#123047] hover:text-[#0D9488] transition-colors py-1 focus-visible:outline-2 focus-visible:outline-[#0D9488]"
                  aria-label={`Call hotline ${headerConfig.phoneDisplay}`}
                >
                  <Phone className="w-3.5 h-3.5 text-[#0D9488]" aria-hidden="true" />
                  <span>{headerConfig.phoneDisplay}</span>
                </a>
              )}
              
              {/* Language Switcher */}
              <div className="flex items-center bg-[#E8F5F3] rounded-md p-0.5 border border-[#E2E8F0]" role="group" aria-label="Language selection">
                <button 
                  type="button"
                  onClick={() => setLang('en')}
                  aria-pressed={lang === 'en'}
                  className={`px-2 py-0.5 rounded text-[11px] font-bold transition-all cursor-pointer ${
                    lang === 'en' ? 'bg-[#0D9488] text-white shadow-2xs' : 'text-[#64748B] hover:text-[#172B3A]'
                  }`}
                >
                  EN
                </button>
                <button 
                  type="button"
                  onClick={() => setLang('bn')}
                  aria-pressed={lang === 'bn'}
                  className={`px-2 py-0.5 rounded text-[11px] font-bold transition-all cursor-pointer ${
                    lang === 'bn' ? 'bg-[#0D9488] text-white shadow-2xs' : 'text-[#64748B] hover:text-[#172B3A]'
                  }`}
                >
                  বাংলা
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Backdrop overlay when mobile menu is open */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#123047]/45 backdrop-blur-[1px] lg:hidden"
          aria-hidden="true"
          onClick={() => setMenuOpenState(false)}
        />
      )}

      {/* Main Dynamic Header - Clean White Background */}
      <header 
        className={`${headerConfig.isSticky ? 'sticky top-0 z-40' : 'relative z-40'} w-full transition-all duration-200 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] ${isScrolled ? 'shadow-sm' : ''} ${getHeaderHeightPadding()}`}
        ref={dropdownRef}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2">
          
          {/* Logo & Brand Display */}
          <a 
            href="/"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              setMobileMenuOpen(false);
              if (onNavigate) {
                onNavigate('/');
              } else if (setActiveView) {
                setActiveView('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              } else {
                window.location.href = '/';
              }
            }}
            className="min-w-0 flex items-center gap-1.5 sm:gap-2 text-left group focus-visible:outline-2 focus-visible:outline-[#0D9488] rounded-xl cursor-pointer"
            aria-label={`${headerConfig.brandName} ${headerConfig.brandSuffix} Home`}
          >
            {/* Custom Logo Image or Default Droplet */}
            {headerConfig.logoEnabled && activeLogoUrl && !logoError ? (
              <img
                src={activeLogoUrl}
                alt={headerConfig.logoAlt || `${headerConfig.brandName} Logo`}
                width={headerConfig.logoWidth || 48}
                height={headerConfig.logoHeight || 38}
                loading="eager"
                fetchPriority="high"
                onError={() => setLogoError(true)}
                style={{
                  height: `${headerConfig.logoHeight || 38}px`,
                  width: 'auto',
                  maxWidth: `${headerConfig.logoWidth || 48}px`
                }}
                className="max-h-8 sm:max-h-none object-contain object-left shrink-0 group-hover:scale-105 transition-transform bg-transparent"
              />
            ) : headerConfig.logoEnabled ? (
              <div 
                style={{
                  width: `${headerConfig.logoWidth || 38}px`,
                  height: `${headerConfig.logoHeight || 38}px`
                }}
                className="flex items-center justify-center text-[#0D9488] group-hover:scale-105 transition-transform shrink-0 bg-transparent" 
                aria-hidden="true"
              >
                <Droplets className="w-7 h-7 sm:w-8 sm:h-8 text-[#0D9488]" />
              </div>
            ) : null}

            {/* Brand Title and Tagline */}
            {headerConfig.brandVisible && (
              <div className="min-w-0 flex flex-col justify-center">
                <div className="flex items-center gap-1 sm:gap-1.5 leading-tight">
                  <span className={`font-black tracking-tight text-[#123047] truncate ${
                    headerConfig.brandFontSize === 'sm' ? 'text-base sm:text-xl' :
                    headerConfig.brandFontSize === 'lg' ? 'text-lg sm:text-3xl' :
                    headerConfig.brandFontSize === 'xl' ? 'text-xl sm:text-4xl' :
                    'text-base sm:text-2xl'
                  }`}>
                    {headerConfig.brandName}
                  </span>
                  {headerConfig.brandSuffix && (
                    <span className="shrink-0 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#0D9488] bg-[#E8F5F3] px-1.5 py-0.5 rounded border border-[#0D9488]/30">
                      {headerConfig.brandSuffix}
                    </span>
                  )}
                </div>
                <p className="hidden sm:block text-[11px] text-[#64748B] font-medium tracking-wide truncate">
                  {lang === 'bn' ? headerConfig.brandTaglineBn : headerConfig.brandTaglineEn}
                </p>
              </div>
            )}
          </a>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Desktop Navigation">
            {visibleNavItems.map((item) => {
              const hasDropdown = item.children && item.children.length > 0;
              const isDropdownOpen = activeDropdownId === item.id;
              const itemLabel = lang === 'bn' ? item.labelBn : (item.labelEn || item.label);

              if (hasDropdown) {
                const parentHref = resolveNavHref(item.url);
                const isParentLink = Boolean(item.url && item.url !== '#' && item.url !== '#quote');
                const isParentExternal = Boolean(item.openNewTab || parentHref.startsWith('http://') || parentHref.startsWith('https://'));

                return (
                  <div
                    key={item.id}
                    className="relative flex items-center"
                    onMouseEnter={() => setActiveDropdownId(item.id)}
                  >
                    {isParentLink ? (
                      <div
                        className={`flex items-center rounded-lg transition-colors ${
                          isDropdownOpen ? 'text-[#0D9488] bg-[#E8F5F3]' : 'text-[#172B3A] hover:text-[#0D9488] hover:bg-[#F5FAFC]'
                        }`}
                      >
                        <a
                          href={parentHref}
                          target={isParentExternal ? '_blank' : undefined}
                          rel={isParentExternal ? 'noopener noreferrer' : undefined}
                          onClick={(e) => handleNavClick(item, e)}
                          className="pl-3 pr-1 py-2 text-sm font-semibold rounded-l-lg transition-colors focus-visible:outline-2 focus-visible:outline-[#0D9488]"
                        >
                          {itemLabel}
                        </a>
                        <button
                          type="button"
                          onClick={() => setActiveDropdownId(isDropdownOpen ? null : item.id)}
                          className="pr-2.5 pl-1 py-2 rounded-r-lg cursor-pointer flex items-center focus-visible:outline-2 focus-visible:outline-[#0D9488]"
                          aria-label={`${itemLabel} submenu`}
                          aria-expanded={isDropdownOpen}
                          aria-haspopup="true"
                        >
                          <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 text-[#64748B] ${isDropdownOpen ? 'rotate-180 text-[#0D9488]' : ''}`} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActiveDropdownId(isDropdownOpen ? null : item.id)}
                        className={`px-3 py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1 ${
                          isDropdownOpen ? 'text-[#0D9488] bg-[#E8F5F3]' : 'text-[#172B3A] hover:text-[#0D9488] hover:bg-[#F5FAFC]'
                        }`}
                        aria-expanded={isDropdownOpen}
                        aria-haspopup="true"
                      >
                        <span>{itemLabel}</span>
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 text-[#64748B] ${isDropdownOpen ? 'rotate-180 text-[#0D9488]' : ''}`} />
                      </button>
                    )}

                    {/* Dropdown Menu Popup */}
                    {isDropdownOpen && (
                      <div 
                        onMouseLeave={() => setActiveDropdownId(null)}
                        className="absolute left-0 top-full mt-1 w-56 bg-white rounded-2xl shadow-xl border border-[#E2E8F0] py-2 z-50 animate-scaleUp"
                      >
                        {item.children!.filter(c => c.isVisible).map(child => {
                          const childHref = resolveNavHref(child.url);
                          const isChildExternal = Boolean(child.openNewTab || childHref.startsWith('http://') || childHref.startsWith('https://'));
                          if (child.url === '#quote') {
                            return (
                              <button
                                key={child.id}
                                type="button"
                                onClick={() => handleNavClick(child)}
                                className="w-full text-left px-4 py-2.5 text-xs font-bold text-[#172B3A] hover:text-[#0D9488] hover:bg-[#F5FAFC] transition-colors flex items-center justify-between cursor-pointer"
                              >
                                <span>{lang === 'bn' ? child.labelBn : (child.labelEn || child.label)}</span>
                              </button>
                            );
                          }
                          return (
                            <a
                              key={child.id}
                              href={childHref}
                              target={isChildExternal ? '_blank' : undefined}
                              rel={isChildExternal ? 'noopener noreferrer' : undefined}
                              onClick={(e) => handleNavClick(child, e)}
                              className="w-full text-left px-4 py-2.5 text-xs font-bold text-[#172B3A] hover:text-[#0D9488] hover:bg-[#F5FAFC] transition-colors flex items-center justify-between cursor-pointer"
                            >
                              <span>{lang === 'bn' ? child.labelBn : (child.labelEn || child.label)}</span>
                              {child.openNewTab && <ExternalLink className="w-3 h-3 text-[#0D9488]" />}
                            </a>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              if (item.url === '#quote') {
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item)}
                    className="px-3 py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer text-[#172B3A] hover:text-[#0D9488] hover:bg-[#F5FAFC] focus-visible:outline-2 focus-visible:outline-[#0D9488]"
                  >
                    {itemLabel}
                  </button>
                );
              }

              const itemHref = resolveNavHref(item.url);
              const isItemExternal = Boolean(item.openNewTab || itemHref.startsWith('http://') || itemHref.startsWith('https://'));
              return (
                <a
                  key={item.id}
                  href={itemHref}
                  target={isItemExternal ? '_blank' : undefined}
                  rel={isItemExternal ? 'noopener noreferrer' : undefined}
                  onClick={(e) => handleNavClick(item, e)}
                  className="px-3 py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer text-[#172B3A] hover:text-[#0D9488] hover:bg-[#F5FAFC] focus-visible:outline-2 focus-visible:outline-[#0D9488]"
                >
                  {itemLabel}
                </a>
              );
            })}
          </nav>

          {/* Desktop Action Buttons (1024px+) */}
          <div className="hidden lg:flex items-center gap-2.5">
            {/* Direct Call Button (Deep Navy #123047) */}
            {headerConfig.phoneVisible && (
              <a
                href={`tel:${headerConfig.phone}`}
                onClick={() => trackPhoneClick('desktop_header')}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 text-xs font-bold text-white bg-[#123047] hover:bg-[#0f2638] rounded-xl transition-all shadow-xs focus-visible:outline-2 focus-visible:outline-[#123047]"
                aria-label={`Call ${headerConfig.phoneDisplay}`}
              >
                <Phone className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                <span>{headerConfig.phoneDisplay}</span>
              </a>
            )}

            {/* Primary WhatsApp CTA (#25D366) */}
            {headerConfig.whatsappVisible && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackWhatsAppClick({ source: 'desktop_header', label: 'Header WhatsApp CTA' })}
                aria-label="Chat on WhatsApp"
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 text-xs font-bold text-white bg-[#25D366] hover:bg-[#20ba5a] rounded-xl shadow-xs transition-all focus-visible:outline-2 focus-visible:outline-[#25D366]"
              >
                <MessageCircle className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                <span>{headerConfig.whatsappLabelBn || 'WhatsApp'}</span>
              </a>
            )}

            {/* Primary Quote / Action CTA (Fresh Teal #0D9488) */}
            {headerConfig.ctaVisible && (
              <button
                type="button"
                onClick={() => onOpenQuoteModal()}
                className={`inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 text-xs font-bold rounded-xl transition-all active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0D9488] ${getCtaBgClass()}`}
              >
                <Send className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                <span>{lang === 'bn' ? headerConfig.ctaTextBn : headerConfig.ctaTextEn}</span>
              </button>
            )}
          </div>

          {/* Mobile & Tablet Action Triggers (<1024px) */}
          <div className="shrink-0 flex items-center gap-1.5 sm:gap-2 lg:hidden">
            {/* Compact Mobile Language Switcher (phones < sm; sm+ uses top announcement strip) */}
            <button
              type="button"
              onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}
              aria-label={lang === 'bn' ? 'Switch language to English' : 'ভাষা বাংলায় পরিবর্তন করুন'}
              className="sm:hidden inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-2.5 rounded-xl bg-[#F5FAFC] border border-[#E2E8F0] text-xs font-bold text-[#123047] hover:bg-[#E8F5F3] active:scale-95 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0D9488]"
            >
              {lang === 'bn' ? 'EN' : 'বাংলা'}
            </button>

            {/* Tablet-only quick triggers (hidden on phones since sticky bottom bar unifies contact actions) */}
            {headerConfig.phoneVisible && (
              <a
                href={`tel:${headerConfig.phone}`}
                onClick={() => trackPhoneClick('tablet_header')}
                className="hidden sm:inline-flex items-center justify-center p-2 min-h-[44px] min-w-[44px] rounded-xl bg-[#123047] text-white hover:bg-[#0f2638] transition-colors focus-visible:outline-2 focus-visible:outline-[#123047]"
                aria-label={`Call ${headerConfig.phoneDisplay}`}
              >
                <Phone className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
              </a>
            )}

            {headerConfig.whatsappVisible && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackWhatsAppClick({ source: 'tablet_header', label: 'Tablet Header WhatsApp CTA' })}
                className="hidden sm:inline-flex items-center justify-center p-2 min-h-[44px] min-w-[44px] rounded-xl bg-[#25D366] text-white hover:bg-[#20ba5a] transition-colors focus-visible:outline-2 focus-visible:outline-[#25D366]"
                aria-label="Chat on WhatsApp"
              >
                <MessageCircle className="w-4 h-4 text-white" aria-hidden="true" />
              </a>
            )}

            {headerConfig.ctaVisible && (
              <button
                type="button"
                onClick={() => onOpenQuoteModal()}
                className="hidden sm:inline-flex px-3 py-2 min-h-[44px] text-xs font-bold rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white items-center justify-center cursor-pointer shadow-xs active:scale-95 focus-visible:outline-2 focus-visible:outline-[#0D9488]"
              >
                {lang === 'bn' ? headerConfig.ctaTextBn : headerConfig.ctaTextEn}
              </button>
            )}

            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setMenuOpenState(!mobileMenuOpen)}
              className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#F5FAFC] border border-[#E2E8F0] text-[#123047] hover:bg-[#E8F5F3] focus-visible:outline-2 focus-visible:outline-[#0D9488] cursor-pointer"
              aria-label={mobileMenuOpen ? (lang === 'bn' ? 'মেনু বন্ধ করুন' : 'Close menu') : (lang === 'bn' ? 'মেনু খুলুন' : 'Open menu')}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation-drawer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5 text-[#123047]" aria-hidden="true" /> : <Menu className="w-5 h-5 text-[#123047]" aria-hidden="true" />}
            </button>
          </div>

        </div>

        {/* Dynamic Mobile Dropdown Menu with safe viewport scroll */}
        {mobileMenuOpen && (
          <div
            id="mobile-navigation-drawer"
            className="lg:hidden border-t border-[#E2E8F0] bg-white px-4 pt-3 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] space-y-3 shadow-2xl animate-fadeIn text-[#172B3A] max-h-[calc(100dvh-60px)] overflow-y-auto overscroll-contain"
            role="dialog"
            aria-modal="true"
            aria-label={lang === 'bn' ? 'মোবাইল নেভিগেশন মেনু' : 'Mobile Navigation Menu'}
          >
            {/* Drawer Header with language switcher & explicit close button */}
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
              <div className="flex items-center bg-[#E8F5F3] rounded-lg p-0.5 border border-[#E2E8F0]" role="group" aria-label="Language selection">
                <button
                  type="button"
                  onClick={() => setLang('bn')}
                  aria-pressed={lang === 'bn'}
                  className={`min-h-[36px] px-3 rounded-md text-xs font-bold transition-all cursor-pointer ${
                    lang === 'bn' ? 'bg-[#0D9488] text-white shadow-2xs' : 'text-[#64748B] hover:text-[#172B3A]'
                  }`}
                >
                  বাংলা
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  aria-pressed={lang === 'en'}
                  className={`min-h-[36px] px-3 rounded-md text-xs font-bold transition-all cursor-pointer ${
                    lang === 'en' ? 'bg-[#0D9488] text-white shadow-2xs' : 'text-[#64748B] hover:text-[#172B3A]'
                  }`}
                >
                  English
                </button>
              </div>

              <button
                type="button"
                onClick={() => setMenuOpenState(false)}
                className="inline-flex items-center gap-1 min-h-[44px] px-3 rounded-xl text-xs font-bold text-[#123047] bg-[#F5FAFC] border border-[#E2E8F0] hover:bg-[#E8F5F3] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0D9488]"
                aria-label={lang === 'bn' ? 'মেনু বন্ধ করুন' : 'Close menu'}
              >
                <X className="w-4 h-4" aria-hidden="true" />
                <span>{lang === 'bn' ? 'বন্ধ করুন' : 'Close'}</span>
              </button>
            </div>

            {/* Quick Contact Row */}
            <div className="grid grid-cols-2 gap-2 pb-2 border-b border-[#E2E8F0]">
              {headerConfig.whatsappVisible && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackWhatsAppClick({ source: 'mobile_menu', label: 'Mobile Menu WhatsApp CTA' })}
                  className="flex items-center justify-center gap-1.5 min-h-[44px] py-2 px-2 text-xs font-bold text-white bg-[#25D366] hover:bg-[#20ba5a] rounded-xl shadow-xs focus-visible:outline-2 focus-visible:outline-[#25D366]"
                >
                  <MessageCircle className="w-4 h-4 text-white shrink-0" aria-hidden="true" />
                  <span className="truncate">{headerConfig.whatsappLabelBn || 'WhatsApp'}</span>
                </a>
              )}

              {headerConfig.phoneVisible && (
                <a
                  href={`tel:${headerConfig.phone}`}
                  onClick={() => trackPhoneClick('mobile_menu')}
                  className="flex items-center justify-center gap-1.5 min-h-[44px] py-2 px-2 text-xs font-bold text-white bg-[#123047] rounded-xl hover:bg-[#0f2638] focus-visible:outline-2 focus-visible:outline-[#123047]"
                >
                  <Phone className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
                  <span className="truncate">{headerConfig.phoneDisplay}</span>
                </a>
              )}
            </div>

            {/* Dynamic Mobile Nav Links & Dropdowns */}
            <nav className="flex flex-col space-y-1" aria-label="Mobile Menu Links">
              {visibleNavItems.map((item) => {
                const hasChildren = item.children && item.children.length > 0;
                const isExpanded = Boolean(mobileExpandedIds[item.id]);
                const itemLabel = lang === 'bn' ? item.labelBn : (item.labelEn || item.label);

                if (hasChildren) {
                  const parentHref = resolveNavHref(item.url);
                  const isParentExternal = Boolean(item.openNewTab || parentHref.startsWith('http://') || parentHref.startsWith('https://'));
                  return (
                    <div key={item.id} className="space-y-1">
                      <div className="flex items-center justify-between rounded-xl hover:bg-[#F5FAFC]">
                        <a
                          href={parentHref}
                          target={isParentExternal ? '_blank' : undefined}
                          rel={isParentExternal ? 'noopener noreferrer' : undefined}
                          onClick={(e) => handleNavClick(item, e)}
                          className="flex-1 text-left py-2.5 px-3 min-h-[44px] flex items-center text-sm font-semibold text-[#172B3A] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0D9488] rounded-xl"
                        >
                          {itemLabel}
                        </a>
                        <button
                          type="button"
                          onClick={(e) => toggleMobileSubmenu(item.id, e)}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#64748B] hover:text-[#172B3A] cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-[#0D9488]"
                          aria-label={`Toggle sub-menu for ${itemLabel}`}
                          aria-expanded={isExpanded}
                        >
                          <ChevronDown className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180 text-[#0D9488]' : ''}`} />
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="pl-5 space-y-1 border-l-2 border-[#E2E8F0] ml-3">
                          {item.children!.filter(c => c.isVisible).map(child => {
                            const childHref = resolveNavHref(child.url);
                            const isChildExternal = Boolean(child.openNewTab || childHref.startsWith('http://') || childHref.startsWith('https://'));
                            if (child.url === '#quote') {
                              return (
                                <button
                                  key={child.id}
                                  type="button"
                                  onClick={() => handleNavClick(child)}
                                  className="w-full min-h-[44px] text-left py-2.5 px-3 rounded-lg text-sm font-semibold text-[#475569] hover:text-[#0D9488] hover:bg-[#F5FAFC] flex items-center justify-between cursor-pointer"
                                >
                                  <span>{lang === 'bn' ? child.labelBn : (child.labelEn || child.label)}</span>
                                </button>
                              );
                            }
                            return (
                              <a
                                key={child.id}
                                href={childHref}
                                target={isChildExternal ? '_blank' : undefined}
                                rel={isChildExternal ? 'noopener noreferrer' : undefined}
                                onClick={(e) => handleNavClick(child, e)}
                                className="w-full min-h-[44px] text-left py-2.5 px-3 rounded-lg text-sm font-semibold text-[#475569] hover:text-[#0D9488] hover:bg-[#F5FAFC] flex items-center justify-between cursor-pointer"
                              >
                                <span>{lang === 'bn' ? child.labelBn : (child.labelEn || child.label)}</span>
                                {child.openNewTab && <ExternalLink className="w-3.5 h-3.5 text-[#0D9488] shrink-0" />}
                              </a>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                }

                if (item.url === '#quote') {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item)}
                      className="text-left py-2.5 px-3 min-h-[44px] flex items-center rounded-xl text-sm font-semibold text-[#172B3A] hover:text-[#0D9488] hover:bg-[#F5FAFC] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0D9488]"
                    >
                      {itemLabel}
                    </button>
                  );
                }

                const itemHref = resolveNavHref(item.url);
                const isItemExternal = Boolean(item.openNewTab || itemHref.startsWith('http://') || itemHref.startsWith('https://'));
                return (
                  <a
                    key={item.id}
                    href={itemHref}
                    target={isItemExternal ? '_blank' : undefined}
                    rel={isItemExternal ? 'noopener noreferrer' : undefined}
                    onClick={(e) => handleNavClick(item, e)}
                    className="text-left py-2.5 px-3 min-h-[44px] flex items-center rounded-xl text-sm font-semibold text-[#172B3A] hover:text-[#0D9488] hover:bg-[#F5FAFC] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0D9488]"
                  >
                    {itemLabel}
                  </a>
                );
              })}
            </nav>

            {/* Bottom Mobile Booking CTA Button */}
            {headerConfig.ctaVisible && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenQuoteModal();
                  }}
                  className="w-full min-h-[48px] flex items-center justify-center gap-2 py-3 text-sm font-bold rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white shadow-sm cursor-pointer active:scale-95 focus-visible:outline-2 focus-visible:outline-[#0D9488]"
                >
                  <ShieldCheck className="w-4 h-4 text-white" aria-hidden="true" />
                  <span>{lang === 'bn' ? headerConfig.ctaTextBn : headerConfig.ctaTextEn}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </header>
    </>
  );
};
