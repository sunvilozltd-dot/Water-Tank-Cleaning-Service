import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Phone,
  User,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Send,
  MessageCircle,
  Clock,
  Sparkles,
  ShieldCheck,
  Check,
  ChevronDown,
  ArrowRight,
  ArrowLeft,
  Droplets,
  Home
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { useHeaderNav } from '../context/HeaderNavContext';
import { useServices } from '../utils/servicesStore';
import { getServiceBookingForm } from '../data/defaultServiceBookingForms';
import { isValidBangladeshiPhone, normalizeBangladeshiPhone } from '../utils/validation';
import { createLead, getLeadDraft, saveLeadDraft, clearLeadDraft, generateIdempotencyKey } from '../services/leadService';
import { buildWhatsAppDirectUrl } from '../utils/whatsapp';
import { resolveAuthoritativeHotline, resolveAuthoritativeHotlineDisplay } from '../seo/seoResolver';
import { trackFormStarted, trackFormStepCompleted, trackLeadSaved, trackPhoneClick, trackWhatsAppClick } from '../utils/tracking';

export interface FastMobileQuoteFormProps {
  initialService?: string;
  initialArea?: string;
  sourceContext?: string;
  onSuccess?: () => void;
  onClose?: () => void;
}

const POPULAR_AREAS = [
  'মিরপুর (Mirpur)',
  'উত্তরা (Uttara)',
  'ধানমন্ডি (Dhanmondi)',
  'মোহাম্মদপুর (Mohammadpur)',
  'গুলশান (Gulshan)',
  'বনানী (Banani)',
  'বসুন্ধরা (Bashundhara)',
  'বাড্ডা (Badda)',
  'মালিবাগ/মৌচাক (Malibagh)',
  'যাত্রাবাড়ী (Jatrabari)',
  'সাভার (Savar)',
  'গাজীপুর (Gazipur)',
  'নারায়ণগঞ্জ (Narayanganj)',
  'অন্যান্য এলাকা'
];

const CORE_SERVICE_OPTIONS = [
  { id: 'overhead', slugMatch: 'overhead', titleBn: 'ছাদের ট্যাংক (Overhead)', titleEn: 'Overhead Water Tank', isTank: true },
  { id: 'underground', slugMatch: 'underground', titleBn: 'রিজার্ভ ট্যাংক (Underground)', titleEn: 'Underground Reserve Tank', isTank: true },
  { id: 'both', slugMatch: 'water-tank-cleaning', titleBn: 'উভয় ট্যাংক (ছাদ + রিজার্ভ)', titleEn: 'Both Tanks (Package)', isTank: true },
  { id: 'pipeline', slugMatch: 'pipeline', titleBn: 'পাইপলাইন পরিষ্কার', titleEn: 'Water Pipeline Cleaning', isTank: false }
];

const CAPACITY_OPTIONS = [
  { value: "I Don't Know", labelBn: 'জানি না', labelEn: "I Don't Know" },
  { value: '500L - 1,000L', labelBn: '৫০০ - ১,০০০ লিটার', labelEn: '500L – 1,000L' },
  { value: '1,500L - 3,000L', labelBn: '১,৫০০ - ৩,০০০ লিটার', labelEn: '1,500L – 3,000L' },
  { value: '5,000L+', labelBn: '৫,০০০+ লিটার / বড় ট্যাংক', labelEn: '5,000L+ / Large Tank' }
];

export const FastMobileQuoteForm: React.FC<FastMobileQuoteFormProps> = ({
  initialService,
  initialArea = '',
  sourceContext = 'Fast Mobile Quote Form',
  onSuccess,
  onClose
}) => {
  const { lang } = useLanguage();
  const { business } = useSiteConfig();
  const { headerConfig } = useHeaderNav();
  const { services } = useServices();

  // Load existing draft once
  const existingDraft = useMemo(() => getLeadDraft(), []);

  // Build service options combining core services + any extra published Admin services
  const serviceOptions = useMemo(() => {
    const extraServices = services
      .filter((s) => s.is_active !== false)
      .filter((s) => {
        const slugLower = (s.slug || '').toLowerCase();
        return (
          !slugLower.includes('overhead') &&
          !slugLower.includes('underground') &&
          !slugLower.includes('pipeline') &&
          slugLower !== 'water-tank-cleaning' &&
          slugLower !== 'both-water-tank-cleaning'
        );
      })
      .map((s) => ({
        id: `svc:${s.id}`,
        slugMatch: s.slug,
        titleBn: s.titleBn || s.title,
        titleEn: s.title,
        isTank: false,
        serviceItem: s
      }));

    return [
      ...CORE_SERVICE_OPTIONS.map((core) => ({
        ...core,
        serviceItem: services.find(
          (s) =>
            s.slug === core.slugMatch ||
            s.slug?.includes(core.slugMatch) ||
            s.id?.includes(core.slugMatch)
        )
      })),
      ...extraServices
    ];
  }, [services]);

  const [step, setStep] = useState<1 | 2>(1);

  // Step 1 fields: Mobile Number, Service, Area
  const [phone, setPhone] = useState<string>(existingDraft?.phone || '');
  const [selectedService, setSelectedService] = useState<string>(() => {
    if (initialService) {
      const lower = initialService.toLowerCase();
      if (lower.includes('underground') || lower.includes('reserve')) return 'underground';
      if (lower.includes('overhead') || lower.includes('rooftop')) return 'overhead';
      if (lower.includes('pipeline') || lower.includes('pipe')) return 'pipeline';
      if (lower.includes('both') || lower.includes('water tank')) return 'both';
    }
    return 'both';
  });
  const [area, setArea] = useState<string>(existingDraft?.area || initialArea || POPULAR_AREAS[0]);
  const [customArea, setCustomArea] = useState<string>('');

  // Step 2 fields: Tank Details, Admin-configured Service Questions, Full Address, Name & Notes
  const [tankCapacity, setTankCapacity] = useState<string>("I Don't Know");
  const [numberOfTanks, setNumberOfTanks] = useState<number>(() => (selectedService === 'both' ? 2 : 1));
  const [name, setName] = useState<string>(existingDraft?.name || '');
  const [fullAddress, setFullAddress] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [customAnswers, setCustomAnswers] = useState<Record<string, string>>({});

  // Sync extra service match if initialService matches a custom Admin service
  useEffect(() => {
    if (!initialService) return;
    const lower = initialService.toLowerCase();
    const matchedExtra = serviceOptions.find(
      (opt) =>
        opt.id.startsWith('svc:') &&
        (opt.titleEn.toLowerCase() === lower ||
          opt.titleBn.toLowerCase() === lower ||
          opt.slugMatch?.toLowerCase() === lower)
    );
    if (matchedExtra) {
      setSelectedService(matchedExtra.id);
    }
  }, [initialService, serviceOptions]);

  // Keep sensible default tank count when switching between single vs both tanks
  useEffect(() => {
    if (selectedService === 'both' && numberOfTanks < 2) {
      setNumberOfTanks(2);
    } else if ((selectedService === 'overhead' || selectedService === 'underground') && numberOfTanks > 2) {
      setNumberOfTanks(1);
    }
  }, [selectedService]);

  const activeServiceOption = useMemo(
    () => serviceOptions.find((s) => s.id === selectedService) || serviceOptions[0],
    [serviceOptions, selectedService]
  );

  // Resolve Admin-configured service-specific booking fields when enabled
  const serviceSpecificFields = useMemo(() => {
    const item = activeServiceOption?.serviceItem;
    if (!item) return [];
    // Include explicit Admin bookingFormConfig for any service, or built-in specific fields for non-tank services (e.g. pipeline, sofa, home cleaning)
    if (item.bookingFormConfig) {
      return item.bookingFormConfig.enabled !== false ? item.bookingFormConfig.fields || [] : [];
    }
    if (!activeServiceOption.isTank) {
      const resolved = getServiceBookingForm(item);
      return resolved.enabled !== false ? resolved.fields || [] : [];
    }
    return [];
  }, [activeServiceOption]);

  // Validation & submission state
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
  const [confirmedLeadNumber, setConfirmedLeadNumber] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [phoneError, setPhoneError] = useState<string>('');
  const [serviceError, setServiceError] = useState<string>('');
  const [areaError, setAreaError] = useState<string>('');
  const [customFieldErrors, setCustomFieldErrors] = useState<Record<string, string>>({});

  const submittingRef = useRef<boolean>(false);
  const startedTrackingRef = useRef<boolean>(false);
  // Keep the SAME idempotency key across retries until Supabase confirms cloud save
  const idempotencyKeyRef = useRef<string>(existingDraft?.idempotencyKey || generateIdempotencyKey());

  // Auto-save draft when user enters contact details (preserving stable idempotencyKey)
  useEffect(() => {
    if (phone.length >= 6 || name.length >= 2) {
      saveLeadDraft({
        name,
        phone,
        area: area === 'অন্যান্য এলাকা' ? customArea : area,
        idempotencyKey: idempotencyKeyRef.current
      });
    }
  }, [name, phone, area, customArea]);

  const handleFocus = () => {
    if (!startedTrackingRef.current) {
      startedTrackingRef.current = true;
      trackFormStarted(sourceContext);
    }
  };

  const handlePhoneChange = (val: string) => {
    setPhone(val);
    if (phoneError) setPhoneError('');
    if (errorMessage) setErrorMessage('');
  };

  const handleCustomFieldChange = (fieldName: string, value: string) => {
    setCustomAnswers((prev) => ({ ...prev, [fieldName]: value }));
    if (customFieldErrors[fieldName]) {
      setCustomFieldErrors((prev) => {
        const next = { ...prev };
        delete next[fieldName];
        return next;
      });
    }
  };

  const validateStep1 = (): boolean => {
    setPhoneError('');
    setServiceError('');
    setAreaError('');
    setErrorMessage('');

    const rawPhone = phone.trim();
    const finalArea = area === 'অন্যান্য এলাকা' ? customArea.trim() : area.trim();
    let valid = true;

    if (!rawPhone) {
      setPhoneError(lang === 'bn' ? 'আপনার মোবাইল নম্বর লিখুন।' : 'Please enter your mobile number.');
      valid = false;
    } else if (!isValidBangladeshiPhone(rawPhone)) {
      setPhoneError(
        lang === 'bn'
          ? 'সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।'
          : 'Enter a valid 11-digit Bangladeshi mobile number (e.g., 017XXXXXXXX).'
      );
      valid = false;
    }

    if (!selectedService) {
      setServiceError(lang === 'bn' ? 'একটি সার্ভিস নির্বাচন করুন।' : 'Please select a service.');
      valid = false;
    }

    if (!finalArea) {
      setAreaError(lang === 'bn' ? 'আপনার এলাকা নির্বাচন বা লিখুন।' : 'Please select or enter your area.');
      valid = false;
    }

    return valid;
  };

  const handleNextStep = () => {
    handleFocus();
    if (!validateStep1()) return;
    trackFormStepCompleted(1, 'mobile_quote_step1', {
      source: sourceContext,
      service: activeServiceOption?.titleEn || selectedService,
      area: area === 'অন্যান্য এলাকা' ? customArea.trim() : area
    });
    setStep(2);
  };

  const validateStep2 = (): boolean => {
    const nextErrors: Record<string, string> = {};
    serviceSpecificFields.forEach((field) => {
      if (field.required) {
        const val = (customAnswers[field.name] || '').trim();
        if (!val) {
          nextErrors[field.name] =
            lang === 'bn'
              ? `"${field.labelBn}" তথ্যটি পূরণ করুন।`
              : `Please complete "${field.labelEn}".`;
        }
      }
    });
    setCustomFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || isSubmitting) return;

    if (step === 1) {
      handleNextStep();
      return;
    }

    if (!validateStep1()) {
      setStep(1);
      return;
    }

    if (!validateStep2()) {
      return;
    }

    setErrorMessage('');

    const trimmedName = name.trim();
    const normalizedPhone = normalizeBangladeshiPhone(phone.trim());
    const finalArea = area === 'অন্যান্য এলাকা' ? customArea.trim() : area.trim();
    const serviceName = activeServiceOption
      ? lang === 'bn'
        ? activeServiceOption.titleBn
        : activeServiceOption.titleEn
      : 'Water Tank Cleaning';

    // Assemble custom answers & additional notes
    const customSummaryLines: string[] = [];
    const customAnswersPayload: Record<string, string> = {};
    serviceSpecificFields.forEach((field) => {
      const val = (customAnswers[field.name] || '').trim();
      if (val) {
        const label = lang === 'bn' ? field.labelBn : field.labelEn;
        customSummaryLines.push(`${label}: ${val}`);
        customAnswersPayload[field.labelBn || field.name] = val;
      }
    });

    const combinedNotes = [
      fullAddress.trim() ? `ঠিকানা: ${fullAddress.trim()}` : '',
      ...customSummaryLines,
      notes.trim()
    ]
      .filter(Boolean)
      .join(' | ');

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const latestDraft = getLeadDraft();
      const effectiveIdemKey = idempotencyKeyRef.current;

      const createdLead = await createLead(
        {
          name: trimmedName || 'Website Visitor',
          phone: normalizedPhone,
          whatsapp: normalizedPhone,
          serviceType: serviceName,
          tankType:
            selectedService === 'overhead'
              ? 'Rooftop Tank'
              : selectedService === 'underground'
                ? 'Underground Tank'
                : selectedService === 'pipeline'
                  ? 'Pipeline'
                  : selectedService === 'both'
                    ? 'Both'
                    : 'Not Sure',
          tankCapacity: activeServiceOption?.isTank ? tankCapacity : "I Don't Know",
          numberOfTanks: activeServiceOption?.isTank ? numberOfTanks : 1,
          area: finalArea,
          address: fullAddress.trim() || undefined,
          message: combinedNotes || undefined,
          notes: notes.trim() || undefined,
          customAnswers: Object.keys(customAnswersPayload).length > 0 ? customAnswersPayload : undefined,
          idempotencyKey: effectiveIdemKey
        } as any,
        sourceContext,
        latestDraft?.leadId || null,
        latestDraft?.ownershipToken || null
      );

      if (!createdLead.isSyncedToCloud) {
        setErrorMessage(
          lang === 'bn'
            ? 'সার্ভারে রিকোয়েস্ট সংরক্ষণ করা যায়নি। আপনার তথ্য অক্ষুণ্ণ আছে — অনুগ্রহ করে পুনরায় চেষ্টা করুন অথবা সরাসরি WhatsApp বা কল করুন।'
            : 'Could not save your request to the server. Your entered details are preserved — please retry or use WhatsApp / Call directly.'
        );
        return;
      }

      clearLeadDraft();
      idempotencyKeyRef.current = generateIdempotencyKey();

      const leadNum = createdLead.leadNumber || 'SVC-' + Date.now().toString().slice(-6);
      setConfirmedLeadNumber(leadNum);
      setIsSubmitted(true);

      trackLeadSaved(leadNum, {
        source: sourceContext,
        service: serviceName,
        area: finalArea
      });

      if (onSuccess) onSuccess();
    } catch (err: any) {
      console.error('Lead submission error:', err);
      setErrorMessage(
        lang === 'bn'
          ? 'রিকোয়েস্ট পাঠাতে সমস্যা হয়েছে। আপনার দেওয়া তথ্য সংরক্ষিত আছে — আবার চেষ্টা করুন অথবা সরাসরি WhatsApp / কল করুন।'
          : 'Submission failed. Your entered values are preserved — please try again or contact us on WhatsApp / Call.'
      );
    } finally {
      setIsSubmitting(false);
      submittingRef.current = false;
    }
  };

  const hotlineE164 = resolveAuthoritativeHotline(business.phone || headerConfig.phone);
  const hotlineDisplay = resolveAuthoritativeHotlineDisplay(
    business.displayPhone || headerConfig.phoneDisplay,
    business.phone || headerConfig.phone
  );
  const configuredWaNumber = headerConfig.whatsappNumber || business.whatsappNumber;
  const effectiveAreaDisplay = area === 'অন্যান্য এলাকা' ? customArea.trim() || 'ঢাকা' : area;
  const capacityLabelBn =
    CAPACITY_OPTIONS.find((c) => c.value === tankCapacity)?.labelBn || tankCapacity;
  const whatsappPrefillText = [
    'আসসালামু আলাইকুম। আমি সানভিলোজ ক্লিন কেয়ার ওয়েবসাইট থেকে কোটেশন রিকোয়েস্ট পাঠাচ্ছি।',
    name.trim() ? `নাম: ${name.trim()}` : null,
    phone.trim() ? `মোবাইল: ${phone.trim()}` : null,
    `সার্ভিস: ${activeServiceOption?.titleBn || 'ট্যাংক পরিষ্কার'}`,
    `এলাকা: ${effectiveAreaDisplay}`,
    activeServiceOption?.isTank ? `ট্যাংক ধারণক্ষমতা: ${capacityLabelBn} (${numberOfTanks}টি)` : null,
    fullAddress.trim() ? `ঠিকানা: ${fullAddress.trim()}` : null,
    notes.trim() ? `নোট: ${notes.trim()}` : null,
    confirmedLeadNumber ? `রেফারেন্স নং: ${confirmedLeadNumber}` : null
  ]
    .filter(Boolean)
    .join('\n');

  const whatsappDirectUrl = buildWhatsAppDirectUrl(configuredWaNumber, whatsappPrefillText);

  if (isSubmitted) {
    return (
      <div className="bg-white rounded-2xl p-5 sm:p-8 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] text-center space-y-5 animate-fadeIn">
        <div className="w-16 h-16 bg-[#E8F5F3] text-[#0D9488] rounded-full mx-auto flex items-center justify-center shadow-inner">
          <CheckCircle2 className="w-9 h-9" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <span className="inline-block text-xs font-bold uppercase tracking-wider text-[#0D9488] bg-[#E8F5F3] px-3 py-1 rounded-lg">
            {lang === 'bn' ? 'অনুরোধ নিশ্চিত হয়েছে' : 'Request Confirmed'}
          </span>
          <h3 className="text-xl sm:text-2xl font-extrabold text-[#123047]">
            {lang === 'bn' ? 'ধন্যবাদ! আপনার রিকোয়েস্ট পেয়েছি' : 'Thank you! We received your request'}
          </h3>
          <p className="text-xs sm:text-sm text-[#64748B] max-w-md mx-auto leading-relaxed">
            {lang === 'bn'
              ? 'আমাদের কাস্টমার কেয়ার টিম দ্রুত আপনার নম্বরে যোগাযোগ করে সঠিক কোটেশন জানাবে।'
              : 'Our team will contact you shortly with your exact quotation and schedule.'}
          </p>
          {confirmedLeadNumber && (
            <div className="inline-block mt-2 px-3 py-1.5 bg-[#F5FAFC] border border-[#E2E8F0] rounded-lg text-xs font-mono text-[#123047]">
              {lang === 'bn' ? 'ট্র্যাকিং আইডি: ' : 'Tracking ID: '}
              <strong>{confirmedLeadNumber}</strong>
            </div>
          )}
        </div>

        {/* WhatsApp & Call Direct Actions */}
        <div className="pt-2 space-y-3">
          <a
            href={whatsappDirectUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackWhatsAppClick({ source: 'fast_form_success', leadNumber: confirmedLeadNumber })}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#25D366] hover:bg-[#20ba5a] text-white font-extrabold text-sm flex items-center justify-center gap-2.5 shadow-md shadow-[#25D366]/20 transition-all cursor-pointer"
          >
            <MessageCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{lang === 'bn' ? 'WhatsApp-এ কোটেশন নিন' : 'Get Quote on WhatsApp'}</span>
          </a>

          <a
            href={`tel:${hotlineE164}`}
            onClick={() => trackPhoneClick({ source: 'fast_form_success' })}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#123047] hover:bg-[#1b4363] text-white font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <Phone className="w-4 h-4 text-[#38BDF8] shrink-0" aria-hidden="true" />
            <span>{lang === 'bn' ? `সরাসরি কল করুন (${hotlineDisplay})` : `Call ${hotlineDisplay}`}</span>
          </a>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 text-xs font-semibold text-[#64748B] hover:text-[#123047] underline underline-offset-4 cursor-pointer"
          >
            {lang === 'bn' ? 'উইন্ডো বন্ধ করুন' : 'Close window'}
          </button>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-left" noValidate>
      {/* Compact Step Progress Bar */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E2E8F0]">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#0D9488] text-white text-xs font-extrabold">
            {step}
          </span>
          <span className="text-xs sm:text-sm font-bold text-[#123047]">
            {step === 1
              ? lang === 'bn'
                ? 'ধাপ ১/২: ফোন, সার্ভিস ও এলাকা'
                : 'Step 1 of 2: Phone, Service & Area'
              : lang === 'bn'
                ? 'ধাপ ২/২: ট্যাংকের তথ্য ও ঠিকানা'
                : 'Step 2 of 2: Tank Details & Address'}
          </span>
        </div>
        <span className="text-[11px] text-[#64748B] flex items-center gap-1 shrink-0">
          <Clock className="w-3.5 h-3.5 text-[#0D9488]" aria-hidden="true" />
          <span>{lang === 'bn' ? 'দ্রুত রেসপন্স' : 'Fast Reply'}</span>
        </span>
      </div>

      {/* Submission Error Alert with Preserved Data + WhatsApp & Call Fallbacks */}
      {errorMessage && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 space-y-3" role="alert">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span className="leading-relaxed font-medium">{errorMessage}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={whatsappDirectUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackWhatsAppClick({ source: 'fast_form_error_fallback' })}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#25D366] hover:bg-[#1EBD5A] text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-xs"
            >
              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{lang === 'bn' ? 'WhatsApp-এ কোটেশন নিন' : 'Send on WhatsApp'}</span>
            </a>
            <a
              href={`tel:${hotlineE164}`}
              onClick={() => trackPhoneClick({ source: 'fast_form_error_fallback' })}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#123047] hover:bg-[#0f2638] text-white font-bold text-xs inline-flex items-center gap-1.5"
            >
              <Phone className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
              <span>{lang === 'bn' ? `কল করুন (${hotlineDisplay})` : `Call ${hotlineDisplay}`}</span>
            </a>
          </div>
        </div>
      )}

      {/* ==================== STEP 1: PHONE, SERVICE, AREA ==================== */}
      {step === 1 && (
        <div className="space-y-4">
          {/* 1. Mobile Number FIRST */}
          <div>
            <label htmlFor="fast-quote-phone" className="block text-xs sm:text-sm font-bold text-[#123047] mb-1.5">
              {lang === 'bn' ? 'আপনার মোবাইল নম্বর' : 'Your Mobile Number'} <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Phone className="absolute left-3.5 top-3.5 w-4 h-4 text-[#64748B] pointer-events-none" aria-hidden="true" />
              <input
                id="fast-quote-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                value={phone}
                onChange={(e) => handlePhoneChange(e.target.value)}
                onFocus={handleFocus}
                placeholder="01XXXXXXXXX"
                aria-invalid={Boolean(phoneError)}
                aria-describedby={phoneError ? 'fast-quote-phone-error' : undefined}
                className={`w-full min-h-[46px] pl-10 pr-3.5 py-2.5 bg-[#F5FAFC] border rounded-xl text-sm text-[#172B3A] placeholder-[#94A3B8] font-mono focus:bg-white focus:outline-none transition-all ${
                  phoneError
                    ? 'border-red-500 ring-2 ring-red-200'
                    : 'border-[#CBD5E1] focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20'
                }`}
              />
            </div>
            {phoneError && (
              <p id="fast-quote-phone-error" className="mt-1.5 text-xs text-red-600 font-semibold flex items-center gap-1" role="alert">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{phoneError}</span>
              </p>
            )}
          </div>

          {/* 2. Service Selection */}
          <div>
            <label className="block text-xs sm:text-sm font-bold text-[#123047] mb-1.5">
              {lang === 'bn' ? 'কোন সার্ভিসটি প্রয়োজন?' : 'Which service do you need?'} <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 gap-2">
              {serviceOptions.slice(0, 4).map((svc) => {
                const isSelected = selectedService === svc.id;
                return (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => {
                      handleFocus();
                      setSelectedService(svc.id);
                      if (serviceError) setServiceError('');
                    }}
                    aria-pressed={isSelected}
                    className={`min-h-[46px] px-3 py-2.5 rounded-xl text-xs sm:text-[13px] font-semibold text-left transition-all border flex items-center justify-between gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0D9488] ${
                      isSelected
                        ? 'bg-[#E8F5F3] border-[#0D9488] text-[#0F766E] shadow-xs font-bold'
                        : 'bg-white border-[#CBD5E1] text-[#172B3A] hover:bg-[#F5FAFC]'
                    }`}
                  >
                    <span className="leading-snug">{lang === 'bn' ? svc.titleBn : svc.titleEn}</span>
                    {isSelected && <Check className="w-4 h-4 text-[#0D9488] shrink-0" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            {/* Extra Admin-configured services selector if present */}
            {serviceOptions.length > 4 && (
              <div className="mt-2">
                <select
                  aria-label={lang === 'bn' ? 'অন্যান্য সার্ভিস নির্বাচন করুন' : 'Or choose another service'}
                  value={selectedService.startsWith('svc:') ? selectedService : ''}
                  onChange={(e) => {
                    if (e.target.value) {
                      handleFocus();
                      setSelectedService(e.target.value);
                      if (serviceError) setServiceError('');
                    }
                  }}
                  className="w-full min-h-[44px] px-3 py-2 bg-[#F5FAFC] border border-[#CBD5E1] rounded-xl text-xs sm:text-sm text-[#172B3A] focus:bg-white focus:outline-none focus:border-[#0D9488]"
                >
                  <option value="">
                    {lang === 'bn' ? '— অন্যান্য ক্লিনিং সার্ভিস দেখতে ক্লিক করুন —' : '— Or select another cleaning service —'}
                  </option>
                  {serviceOptions.slice(4).map((svc) => (
                    <option key={svc.id} value={svc.id}>
                      {lang === 'bn' ? svc.titleBn : svc.titleEn}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {serviceError && (
              <p className="mt-1.5 text-xs text-red-600 font-semibold" role="alert">
                {serviceError}
              </p>
            )}
          </div>

          {/* 3. Area Selection */}
          <div>
            <label htmlFor="fast-quote-area" className="block text-xs sm:text-sm font-bold text-[#123047] mb-1.5">
              {lang === 'bn' ? 'আপনার এলাকা (ঢাকা, গাজীপুর, নারায়ণগঞ্জ, সাভার)' : 'Your Area (Dhaka, Gazipur, Narayanganj, Savar)'}{' '}
              <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <MapPin className="absolute left-3.5 top-3.5 w-4 h-4 text-[#64748B] pointer-events-none" aria-hidden="true" />
              <select
                id="fast-quote-area"
                value={area}
                onChange={(e) => {
                  handleFocus();
                  setArea(e.target.value);
                  if (areaError) setAreaError('');
                }}
                aria-invalid={Boolean(areaError)}
                className={`w-full min-h-[46px] pl-10 pr-9 py-2.5 bg-[#F5FAFC] border rounded-xl text-sm text-[#172B3A] appearance-none focus:bg-white focus:outline-none transition-all cursor-pointer ${
                  areaError
                    ? 'border-red-500 ring-2 ring-red-200'
                    : 'border-[#CBD5E1] focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20'
                }`}
              >
                {POPULAR_AREAS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-3.5 top-3.5 w-4 h-4 text-[#64748B] pointer-events-none" aria-hidden="true" />
            </div>

            {area === 'অন্যান্য এলাকা' && (
              <input
                type="text"
                value={customArea}
                onChange={(e) => {
                  setCustomArea(e.target.value);
                  if (areaError) setAreaError('');
                }}
                placeholder={lang === 'bn' ? 'আপনার এলাকার নাম লিখুন (যেমন: কেরানীগঞ্জ)' : 'Enter your locality name'}
                className={`mt-2 w-full min-h-[44px] px-3.5 py-2 bg-white border rounded-xl text-sm text-[#172B3A] placeholder-[#94A3B8] focus:outline-none ${
                  areaError ? 'border-red-500 ring-2 ring-red-200' : 'border-[#CBD5E1] focus:border-[#0D9488]'
                }`}
              />
            )}
            {areaError && (
              <p className="mt-1.5 text-xs text-red-600 font-semibold flex items-center gap-1" role="alert">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{areaError}</span>
              </p>
            )}
          </div>

          {/* Privacy Policy Micro-Notice */}
          <p className="text-[11px] text-[#64748B] leading-relaxed">
            {lang === 'bn' ? (
              <>
                আপনার নম্বর শুধু কোটেশন ও সার্ভিস যোগাযোগের জন্য ব্যবহৃত হবে —{' '}
                <a href="/privacy-policy" className="text-[#0D9488] font-semibold underline hover:text-[#0F766E]">
                  গোপনীয়তা নীতি
                </a>
                ।
              </>
            ) : (
              <>
                Your number is used only for quotation and service coordination —{' '}
                <a href="/privacy-policy" className="text-[#0D9488] font-semibold underline hover:text-[#0F766E]">
                  Privacy Policy
                </a>
                .
              </>
            )}
          </p>

          {/* Step 1 Primary Next CTA */}
          <button
            type="button"
            onClick={handleNextStep}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] active:scale-[0.99] text-white font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488]"
          >
            <span>{lang === 'bn' ? 'পরবর্তী ধাপ — ট্যাংক ও ঠিকানা' : 'Next Step — Details & Address'}</span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* ==================== STEP 2: TANK DETAILS, CUSTOM QUESTIONS, ADDRESS & NOTES ==================== */}
      {step === 2 && (
        <div className="space-y-4">
          {/* Step 1 Summary + Back Button */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#F5FAFC] border border-[#E2E8F0] text-xs">
            <div className="min-w-0 space-y-0.5">
              <p className="font-bold text-[#123047] truncate">
                {lang === 'bn' ? activeServiceOption?.titleBn : activeServiceOption?.titleEn}
              </p>
              <p className="text-[#475569] truncate">
                {phone.trim()} • {effectiveAreaDisplay}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setErrorMessage('');
                setStep(1);
              }}
              className="min-h-[44px] px-3 py-1.5 rounded-lg bg-white border border-[#CBD5E1] text-[#123047] font-bold text-xs inline-flex items-center gap-1 hover:bg-[#E8F5F3] hover:border-[#0D9488] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'bn' ? 'পরিবর্তন করুন' : 'Edit'}</span>
            </button>
          </div>

          {/* Tank Capacity Selection (with clearly labeled "জানি না" / "I Don't Know") */}
          {activeServiceOption?.isTank && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs sm:text-sm font-bold text-[#123047] mb-1.5 flex items-center gap-1.5">
                  <Droplets className="w-4 h-4 text-[#0D9488]" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'ট্যাংকের আনুমানিক ধারণক্ষমতা' : 'Approximate Tank Capacity'}</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {CAPACITY_OPTIONS.map((cap) => {
                    const isSelected = tankCapacity === cap.value;
                    return (
                      <button
                        key={cap.value}
                        type="button"
                        onClick={() => setTankCapacity(cap.value)}
                        aria-pressed={isSelected}
                        className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold text-left border flex items-center justify-between gap-1.5 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0D9488] ${
                          isSelected
                            ? 'bg-[#E8F5F3] border-[#0D9488] text-[#0F766E] font-bold shadow-xs'
                            : 'bg-white border-[#CBD5E1] text-[#172B3A] hover:bg-[#F5FAFC]'
                        }`}
                      >
                        <span className="leading-tight">{lang === 'bn' ? cap.labelBn : cap.labelEn}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-[#0D9488] shrink-0" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Number of Tanks */}
              <div>
                <label className="block text-xs font-bold text-[#123047] mb-1.5">
                  {lang === 'bn' ? 'ট্যাংকের সংখ্যা' : 'Number of Tanks'}
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {[1, 2, 3, 4].map((count) => {
                    const active = numberOfTanks === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setNumberOfTanks(count)}
                        aria-pressed={active}
                        className={`min-h-[44px] rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          active
                            ? 'bg-[#123047] border-[#123047] text-white'
                            : 'bg-white border-[#CBD5E1] text-[#172B3A] hover:bg-[#F5FAFC]'
                        }`}
                      >
                        {count === 4 ? (lang === 'bn' ? '৪+' : '4+') : lang === 'bn' ? `${count}টি` : count}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Admin-Configured Service-Specific Questions (when configured for the selected service) */}
          {serviceSpecificFields.length > 0 && (
            <div className="space-y-3 pt-1">
              <p className="text-xs font-bold uppercase tracking-wider text-[#0D9488]">
                {lang === 'bn' ? 'সার্ভিস-নির্দিষ্ট তথ্য' : 'Service-Specific Details'}
              </p>
              {serviceSpecificFields.map((field) => {
                const fieldLabel = lang === 'bn' ? field.labelBn : field.labelEn;
                const fieldVal = customAnswers[field.name] ?? '';
                const fieldErr = customFieldErrors[field.name];
                return (
                  <div key={field.id} className="space-y-1">
                    <label className="block text-xs font-semibold text-[#123047]">
                      {fieldLabel} {field.required && <span className="text-red-500">*</span>}
                    </label>

                    {field.type === 'select' ? (
                      <select
                        value={fieldVal}
                        onChange={(e) => handleCustomFieldChange(field.name, e.target.value)}
                        className={`w-full min-h-[44px] px-3 py-2 bg-[#F5FAFC] border rounded-xl text-xs sm:text-sm text-[#172B3A] focus:bg-white focus:outline-none ${
                          fieldErr ? 'border-red-500 ring-2 ring-red-200' : 'border-[#CBD5E1] focus:border-[#0D9488]'
                        }`}
                      >
                        <option value="">
                          {lang === 'bn'
                            ? field.placeholderBn || '-- নির্বাচন করুন --'
                            : field.placeholderEn || '-- Select --'}
                        </option>
                        {(field.options || []).map((opt, idx) => {
                          const optLabel = lang === 'bn' && field.optionsBn?.[idx] ? field.optionsBn[idx] : opt;
                          return (
                            <option key={idx} value={optLabel}>
                              {optLabel}
                            </option>
                          );
                        })}
                      </select>
                    ) : field.type === 'radio' ? (
                      <div className="grid grid-cols-1 gap-1.5">
                        {(field.options || []).map((opt, idx) => {
                          const optLabel = lang === 'bn' && field.optionsBn?.[idx] ? field.optionsBn[idx] : opt;
                          const checked = fieldVal === optLabel;
                          return (
                            <label
                              key={idx}
                              className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs flex items-center gap-2.5 cursor-pointer transition-all ${
                                checked
                                  ? 'bg-[#E8F5F3] border-[#0D9488] text-[#0F766E] font-bold'
                                  : 'bg-white border-[#CBD5E1] text-[#172B3A]'
                              }`}
                            >
                              <input
                                type="radio"
                                name={`fast-${field.name}`}
                                checked={checked}
                                onChange={() => handleCustomFieldChange(field.name, optLabel)}
                                className="accent-[#0D9488] w-4 h-4 shrink-0"
                              />
                              <span>{optLabel}</span>
                            </label>
                          );
                        })}
                      </div>
                    ) : field.type === 'textarea' ? (
                      <textarea
                        rows={2}
                        value={fieldVal}
                        onChange={(e) => handleCustomFieldChange(field.name, e.target.value)}
                        placeholder={lang === 'bn' ? field.placeholderBn || '' : field.placeholderEn || ''}
                        className={`w-full px-3 py-2.5 bg-[#F5FAFC] border rounded-xl text-xs sm:text-sm text-[#172B3A] focus:bg-white focus:outline-none ${
                          fieldErr ? 'border-red-500 ring-2 ring-red-200' : 'border-[#CBD5E1] focus:border-[#0D9488]'
                        }`}
                      />
                    ) : (
                      <input
                        type={field.type === 'number' ? 'number' : 'text'}
                        inputMode={field.type === 'number' ? 'numeric' : undefined}
                        min={field.type === 'number' ? '0' : undefined}
                        value={fieldVal}
                        onChange={(e) => handleCustomFieldChange(field.name, e.target.value)}
                        placeholder={lang === 'bn' ? field.placeholderBn || '' : field.placeholderEn || ''}
                        className={`w-full min-h-[44px] px-3 py-2 bg-[#F5FAFC] border rounded-xl text-xs sm:text-sm text-[#172B3A] focus:bg-white focus:outline-none ${
                          fieldErr ? 'border-red-500 ring-2 ring-red-200' : 'border-[#CBD5E1] focus:border-[#0D9488]'
                        }`}
                      />
                    )}

                    {fieldErr && (
                      <p className="text-xs text-red-600 font-semibold flex items-center gap-1" role="alert">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{fieldErr}</span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Full Address & Optional Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="fast-quote-address" className="block text-xs font-semibold text-[#172B3A] mb-1">
                {lang === 'bn' ? 'বিস্তারিত ঠিকানা (ঐচ্ছিক)' : 'Full Address (Optional)'}
              </label>
              <div className="relative">
                <Home className="absolute left-3 top-3 w-4 h-4 text-[#64748B] pointer-events-none" aria-hidden="true" />
                <input
                  id="fast-quote-address"
                  type="text"
                  autoComplete="street-address"
                  value={fullAddress}
                  onChange={(e) => setFullAddress(e.target.value)}
                  placeholder={lang === 'bn' ? 'বাড়ি নং, রোড, ব্লক' : 'House, Road, Block'}
                  className="w-full min-h-[44px] pl-9 pr-3 py-2 bg-[#F5FAFC] border border-[#CBD5E1] rounded-xl text-sm text-[#172B3A] placeholder-[#94A3B8] focus:bg-white focus:outline-none focus:border-[#0D9488]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="fast-quote-name" className="block text-xs font-semibold text-[#172B3A] mb-1">
                {lang === 'bn' ? 'আপনার নাম (ঐচ্ছিক)' : 'Your Name (Optional)'}
              </label>
              <div className="relative">
                <User className="absolute left-3 top-3 w-4 h-4 text-[#64748B] pointer-events-none" aria-hidden="true" />
                <input
                  id="fast-quote-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: শফিকুল ইসলাম' : 'e.g. Shafiqul Islam'}
                  className="w-full min-h-[44px] pl-9 pr-3 py-2 bg-[#F5FAFC] border border-[#CBD5E1] rounded-xl text-sm text-[#172B3A] placeholder-[#94A3B8] focus:bg-white focus:outline-none focus:border-[#0D9488]"
                />
              </div>
            </div>
          </div>

          {/* Optional Notes */}
          <div>
            <label htmlFor="fast-quote-notes" className="block text-xs font-semibold text-[#172B3A] mb-1">
              {lang === 'bn' ? 'অতিরিক্ত তথ্য বা পছন্দের সময় (ঐচ্ছিক)' : 'Additional Notes / Preferred Time (Optional)'}
            </label>
            <input
              id="fast-quote-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={lang === 'bn' ? 'যেমন: শুক্রবার সকালে, ৫ তলা ভবন' : 'e.g. Friday morning, 5-story building'}
              className="w-full min-h-[44px] px-3.5 py-2 bg-[#F5FAFC] border border-[#CBD5E1] rounded-xl text-sm text-[#172B3A] placeholder-[#94A3B8] focus:bg-white focus:outline-none focus:border-[#0D9488]"
            />
          </div>

          {/* Step 2 Action Row: Back + Submit */}
          <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setStep(1)}
              disabled={isSubmitting}
              className="sm:w-auto min-h-[46px] px-4 py-2.5 rounded-xl bg-[#F5FAFC] hover:bg-[#E8F5F3] border border-[#CBD5E1] text-[#123047] font-bold text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'bn' ? 'পেছনে যান' : 'Back'}</span>
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] disabled:bg-slate-400 text-white font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488]"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>{lang === 'bn' ? 'কোটেশন পাঠানো হচ্ছে...' : 'Submitting Request...'}</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'ফ্রি কোটেশন রিকোয়েস্ট পাঠান' : 'Submit Free Quote Request'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Trust Guarantee Microcopy */}
      <div className="flex flex-wrap items-center justify-around gap-2 pt-2 text-[11px] text-[#64748B] border-t border-[#E2E8F0]/80">
        <span className="flex items-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5 text-[#0D9488]" aria-hidden="true" />
          <span>{lang === 'bn' ? 'কোনো অগ্রিম চার্জ নেই' : 'No advance payment'}</span>
        </span>
        <span className="flex items-center gap-1">
          <Sparkles className="w-3.5 h-3.5 text-[#0D9488]" aria-hidden="true" />
          <span>{lang === 'bn' ? 'ফুড-গ্রেড ডিসইনফেকশন' : 'Food-grade sanitization'}</span>
        </span>
      </div>
    </form>
  );
};
