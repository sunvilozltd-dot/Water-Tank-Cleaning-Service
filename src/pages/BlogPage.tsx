import React from 'react';
import { SeoHead } from '../components/SeoHead';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { BlogSection } from '../components/BlogSection';
import { BlogPost } from '../types/blog';
import { useLanguage } from '../context/LanguageContext';

interface BlogPageProps {
  onOpenPostModal?: (post: BlogPost) => void;
  onNavigate?: (path: string) => void;
}

export const BlogPage: React.FC<BlogPageProps> = ({ onOpenPostModal, onNavigate }) => {
  const { lang } = useLanguage();

  return (
    <main className="min-h-screen bg-transparent text-[#172B3A] py-8 px-4 sm:px-6 max-w-7xl mx-auto space-y-6">
      <SeoHead
        canonicalPath="/blog"
        canonicalUrl="https://sunvilozcleancare.com/blog"
        title={
          lang === 'bn'
            ? 'পানির ট্যাংক ও পাইপলাইন পরিচর্যার গাইড | SUNVILOZ CLEAN CARE'
            : 'Water Tank & Pipeline Care Guides | SUNVILOZ CLEAN CARE'
        }
        description={
          lang === 'bn'
            ? 'ঢাকা ও আশপাশের ভবনমালিকদের জন্য ওভারহেড ট্যাংক, রিজার্ভ ট্যাংক ও পানির পাইপলাইন পরিদর্শন, শ্যাওলা ও দুর্গন্ধ প্রতিরোধ এবং নিরাপদ পরিষ্কারের ব্যবহারিক গাইড।'
            : 'Practical guides for Dhaka building owners on overhead tanks, underground reserve tanks, water odor and sediment checks, cleaning frequency, and hiring standards.'
        }
        breadcrumbs={[
          { name: 'Home', path: '/' },
          { name: lang === 'bn' ? 'টিপস ও গাইড' : 'Tips & Guides', path: '/blog' }
        ]}
      />
      <Breadcrumbs items={[{ label: lang === 'bn' ? 'টিপস ও গাইড' : 'Tips & Guides', href: '/blog' }]} />
      <BlogSection
        onNavigate={onNavigate}
        onOpenPostModal={onOpenPostModal}
        headingAs="h1"
        pageTitleBn="পানির ট্যাংক ও পাইপলাইন পরিচর্যার গাইড"
        pageTitleEn="Water Tank & Pipeline Care Guides"
        pageSubtitleBn="ঢাকা, গাজীপুর, নারায়ণগঞ্জ ও সাভারের বাসাবাড়ি ও অ্যাপার্টমেন্ট ভবনের পানির ট্যাংক পরিদর্শন, নিরাপদ পরিষ্কার, শ্যাওলা ও দুর্গন্ধ নির্ণয় এবং কোটেশন যাচাইয়ের ব্যবহারিক গাইড।"
        pageSubtitleEn="Practical guides for homeowners and building committees in Dhaka, Gazipur, Narayanganj, and Savar covering tank inspection, confined-space safety, algae and odor checks, and hiring standards."
        hideViewAllLink
      />
    </main>
  );
};

export default BlogPage;
