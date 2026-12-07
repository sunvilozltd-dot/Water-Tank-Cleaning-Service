import React, { useEffect, useRef } from 'react';
import { X, Sparkles } from 'lucide-react';
import { QuoteForm } from './QuoteForm';
import { FastMobileQuoteForm } from './FastMobileQuoteForm';
import { useLanguage } from '../context/LanguageContext';

interface QuoteModalProps {
  isOpen?: boolean;
  onClose: () => void;
  serviceName?: string;
}

export const QuoteModal: React.FC<QuoteModalProps> = ({
  isOpen = true,
  onClose,
  serviceName
}) => {
  const { lang } = useLanguage();
  const modalRef = useRef<HTMLDivElement>(null);
  const [formMode, setFormMode] = React.useState<'fast' | 'detailed'>('fast');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    if (isOpen) {
      setFormMode('fast');
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 bg-[#123047]/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 md:p-6 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-modal="true"
      role="dialog"
      aria-labelledby="quote-modal-title"
    >
      {/* Modal Dialog Card */}
      <div 
        ref={modalRef}
        className="relative w-full max-w-xl bg-white text-[#172B3A] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh] sm:my-auto animate-fadeIn border border-[#E2E8F0] border-t-4 border-t-[#0D9488]"
      >
        {/* Sticky Header with Mode Toggle & Close Button */}
        <div className="sticky top-0 z-40 bg-white/98 backdrop-blur-md px-4 sm:px-6 py-3 border-b border-[#E2E8F0] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0 flex items-center gap-2">
            <h3 id="quote-modal-title" className="font-extrabold text-sm sm:text-base text-[#123047] flex items-center gap-1.5 truncate">
              <Sparkles className="w-4 h-4 text-[#0D9488] shrink-0" aria-hidden="true" />
              <span className="truncate">{lang === 'bn' ? 'ফ্রি কোটেশন রিকোয়েস্ট' : 'Free Quotation Request'}</span>
            </h3>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Mode switch buttons (accessible on all screens) */}
            <div className="flex bg-[#F5FAFC] p-0.5 rounded-xl border border-[#E2E8F0] text-[11px] font-bold" role="tablist" aria-label="Quote form mode">
              <button
                type="button"
                role="tab"
                aria-selected={formMode === 'fast'}
                onClick={() => setFormMode('fast')}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                  formMode === 'fast' ? 'bg-[#0D9488] text-white shadow-xs' : 'text-[#64748B] hover:text-[#123047]'
                }`}
              >
                {lang === 'bn' ? 'দ্রুত ফর্ম' : 'Quick'}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={formMode === 'detailed'}
                onClick={() => setFormMode('detailed')}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                  formMode === 'detailed' ? 'bg-[#0D9488] text-white shadow-xs' : 'text-[#64748B] hover:text-[#123047]'
                }`}
              >
                {lang === 'bn' ? 'উইজার্ড' : 'Wizard'}
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full bg-[#F5FAFC] hover:bg-[#E8F5F3] text-[#64748B] hover:text-[#172B3A] border border-[#E2E8F0] flex items-center justify-center transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0D9488]"
              aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close modal'}
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Form Body */}
        <div className="p-4 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] overflow-y-auto overscroll-contain flex-1 bg-white">
          {formMode === 'fast' ? (
            <FastMobileQuoteForm
              initialService={serviceName}
              sourceContext={serviceName ? `Modal Fast Booking - ${serviceName}` : 'Modal Fast Quote'}
              onClose={onClose}
            />
          ) : (
            <QuoteForm
              initialService={serviceName}
              sourceContext={serviceName ? `Modal Booking - ${serviceName}` : 'Modal Quote Request'}
              compact={true}
              onCloseModal={onClose}
            />
          )}
        </div>
      </div>
    </div>
  );
};
