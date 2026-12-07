import React from 'react';
import { Wrench, ShieldCheck, MessageCircle, Building2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export const WhyChooseUsSection: React.FC = () => {
  const { lang } = useLanguage();

  const benefits = [
    {
      icon: Wrench,
      titleBn: 'উপযুক্ত আধুনিক যন্ত্রপাতি',
      titleEn: 'Dedicated Cleaning Equipment',
      descBn: 'সাবমার্সিবল পাম্প, হাই-প্রেশার ওয়াটার জেট ও নিরাপদ ব্রাশ ব্যবহার করে ট্যাংক পরিষ্কার করা হয়।',
      descEn: 'We clean tanks with submersible pumps, high-pressure water jets, and surface-safe scrubbing tools.'
    },
    {
      icon: ShieldCheck,
      titleBn: 'ধাপে ধাপে পরিষ্কার পদ্ধতি',
      titleEn: 'Structured Cleaning Process',
      descBn: 'বায়ু চলাচল নিশ্চিত করা থেকে শুরু করে স্লাজ অপসারণ, ধোয়া ও কোয়ালিটি চেক প্রতিটি ধাপ মানা হয়।',
      descEn: 'Every job follows a clear sequence from ventilation and sludge removal to final rinse and inspection.'
    },
    {
      icon: MessageCircle,
      titleBn: 'সহজ WhatsApp বুকিং',
      titleEn: 'Convenient WhatsApp Booking',
      descBn: 'ট্যাংকের বিবরণ বা ছবি পাঠালেই দ্রুত লিখিত কোটেশন ও সুবিধাজনক সময় নির্ধারণ করা যায়।',
      descEn: 'Share tank details or photos on WhatsApp for a written quotation and quick scheduling.'
    },
    {
      icon: Building2,
      titleBn: 'আবাসিক ও বাণিজ্যিক সেবা',
      titleEn: 'Residential & Commercial Service',
      descBn: 'বাসাবাড়ি, অ্যাপার্টমেন্ট ভবন, অফিস, হাসপাতাল ও শিক্ষা প্রতিষ্ঠানের ট্যাংকের জন্য উপযোগী সেবা।',
      descEn: 'Suitable for homes, apartment buildings, offices, hospitals, and educational institutions.'
    }
  ];

  return (
    <section
      className="py-12 sm:py-20 bg-[#F5FAFC] border-b border-[#E2E8F0]"
      id="why-us"
      aria-labelledby="why-heading"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto text-center mb-10 sm:mb-12">
          <h2
            id="why-heading"
            className="text-2xl sm:text-3xl font-extrabold text-[#123047] tracking-tight"
          >
            {lang === 'bn' ? 'কেন সানভিলোজ ক্লিন কেয়ার?' : 'Why Sunviloz Clean Care?'}
          </h2>
          <p className="text-sm sm:text-base text-[#64748B] mt-2.5 leading-relaxed">
            {lang === 'bn'
              ? 'প্রয়োজনীয় যন্ত্রপাতি, সুশৃঙ্খল পদ্ধতি এবং স্পষ্ট যোগাযোগের মাধ্যমে নির্ভরযোগ্য ট্যাংক পরিষ্কার সেবা।'
              : 'Dependable tank cleaning delivered with proper equipment, a structured method, and clear communication.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {benefits.map((item, idx) => {
            const IconComp = item.icon;
            return (
              <div
                key={idx}
                className="bg-white rounded-xl p-6 border border-[#E2E8F0] shadow-xs flex flex-col gap-3"
              >
                <div
                  className="w-11 h-11 rounded-xl bg-[#E8F5F3] text-[#0F766E] flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  <IconComp className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-[#123047] leading-snug">
                  {lang === 'bn' ? item.titleBn : item.titleEn}
                </h3>
                <p className="text-sm text-[#475569] leading-[1.7]">
                  {lang === 'bn' ? item.descBn : item.descEn}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default WhyChooseUsSection;
