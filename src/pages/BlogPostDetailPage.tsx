import React, { useState, useEffect } from 'react';
import { 
  Clock, 
  Calendar, 
  User, 
  Share2, 
  Check, 
  MessageCircle, 
  Phone, 
  ArrowRight, 
  ArrowLeft, 
  Sparkles, 
  ShieldCheck, 
  Droplets,
  BookOpen,
  Layers
} from 'lucide-react';
import { SeoHead } from '../components/SeoHead';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { useBlogPosts } from '../utils/blogStore';
import { useLanguage } from '../context/LanguageContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { NotFoundPage } from './NotFoundPage';
import { sanitizeRichHtml } from '../utils/htmlSanitizer';

interface BlogPostDetailPageProps {
  slug: string;
  onNavigate?: (path: string) => void;
  onOpenQuoteModal?: (serviceName?: string) => void;
}

export const BlogPostDetailPage: React.FC<BlogPostDetailPageProps> = ({
  slug,
  onNavigate,
  onOpenQuoteModal
}) => {
  const { lang } = useLanguage();
  const { business } = useSiteConfig();
  const { publishedPosts, loading } = useBlogPosts();
  const [copied, setCopied] = useState(false);
  const [pageProgress, setPageProgress] = useState(0);

  // Scroll to top on page mount or slug change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setPageProgress(0);
  }, [slug]);

  // Window scroll listener for reading progress bar
  useEffect(() => {
    const handleScroll = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      if (total <= 0) {
        setPageProgress(100);
      } else {
        const pct = Math.min(100, Math.max(0, (window.scrollY / total) * 100));
        setPageProgress(pct);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Find article by slug or id
  const post = publishedPosts.find(p => p.slug === slug || p.id === slug);

  // Suggested other articles
  const otherPosts = publishedPosts
    .filter(p => p.slug !== slug && p.id !== slug)
    .slice(0, 3);

  const handleNavigate = (path: string) => {
    if (onNavigate) {
      onNavigate(path);
    } else if (typeof window !== 'undefined') {
      window.history.pushState({}, '', path);
      window.dispatchEvent(new PopStateEvent('popstate'));
      window.scrollTo(0, 0);
    }
  };

  const handleCopyLink = async () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      } catch (err) {
        console.error('Failed to copy', err);
      }
    }
  };

  if (loading && !post) {
    return (
      <main className="min-h-[60vh] flex items-center justify-center px-4">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 rounded-full border-2 border-[#0D9488]/30 border-t-[#0D9488] animate-spin mx-auto" />
          <p className="text-xs font-medium text-[#64748B]">আর্টিকেল লোড হচ্ছে...</p>
        </div>
      </main>
    );
  }

  if (!post) {
    return <NotFoundPage onNavigate={handleNavigate} />;
  }

  const title = lang === 'bn' && post.titleBn ? post.titleBn : post.title;
  const content = lang === 'bn' && post.contentBn ? post.contentBn : post.content;
  const category = lang === 'bn' && post.categoryBn ? post.categoryBn : post.category;
  const readTime = lang === 'bn' && post.readTimeBn ? post.readTimeBn : post.readTime;
  const excerpt = lang === 'bn' && post.excerptBn ? post.excerptBn : post.excerpt;

  // Helper to parse bold **text** and markdown links [text](url)
  const renderInlineText = (text: string) => {
    // Regex matching either **bold** or [label](url)
    const tokenRegex = /(\*\*.*?\*\*|\[.*?\]\(.*?\))/g;
    const parts = text.split(tokenRegex);

    return parts.map((part, pIdx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={pIdx} className="font-bold text-[#123047]">{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('[') && part.includes('](') && part.endsWith(')')) {
        const match = part.match(/^\[(.*?)\]\((.*?)\)$/);
        if (match) {
          const [, label, url] = match;
          const isInternal = url.startsWith('/');
          return (
            <a
              key={pIdx}
              href={url}
              onClick={(e) => {
                if (isInternal) {
                  e.preventDefault();
                  handleNavigate(url);
                }
              }}
              className="text-[#0D9488] font-semibold hover:text-[#0F766E] underline decoration-[#0D9488]/40 hover:decoration-[#0D9488] transition-colors"
            >
              {label}
            </a>
          );
        }
      }
      return part;
    });
  };

  // Render paragraphs with HTML (sanitized) or markdown highlights, headings, lists, tables, and images
  const renderFormattedContent = (rawText: string) => {
    const normalized = (rawText || '').replace(/\r\n/g, '\n').trim();
    if (!normalized) return null;

    const looksLikeHtml = /<(?:p|h[1-6]|ul|ol|li|div|blockquote|table|figure|br|strong|em|a)\b[^>]*>/i.test(normalized);
    if (looksLikeHtml) {
      const safeHtml = sanitizeRichHtml(normalized);
      return (
        <div
          className="space-y-4 text-sm sm:text-base text-[#172B3A] leading-relaxed [&_h2]:text-xl [&_h2]:sm:text-2xl [&_h2]:font-extrabold [&_h2]:text-[#123047] [&_h2]:mt-6 [&_h2]:mb-3 [&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-[#123047] [&_h3]:mt-5 [&_h3]:mb-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1.5 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:space-y-1.5 [&_blockquote]:border-l-4 [&_blockquote]:border-[#0D9488] [&_blockquote]:pl-4 [&_blockquote]:italic [&_a]:text-[#0D9488] [&_a]:underline [&_a]:font-semibold [&_strong]:text-[#123047]"
          dangerouslySetInnerHTML={{ __html: safeHtml }}
        />
      );
    }

    const blocks = normalized.split('\n\n');
    return blocks.map((block, idx) => {
      const trimmed = block.trim();

      // Divider / Horizontal rule
      if (trimmed === '---') {
        return <hr key={idx} className="border-t border-[#E2E8F0] my-6" />;
      }

      // Markdown image: ![alt](url)
      if (trimmed.startsWith('![') && trimmed.includes('](') && trimmed.endsWith(')')) {
        const imgMatch = trimmed.match(/^!\[(.*?)\]\((.*?)\)$/);
        if (imgMatch) {
          const [, imgAlt, imgUrl] = imgMatch;
          return (
            <figure key={idx} className="my-6 rounded-2xl overflow-hidden border border-[#E2E8F0] shadow-sm bg-[#F5FAFC]">
              <img
                src={imgUrl}
                alt={imgAlt || 'Article illustration'}
                loading="lazy"
                className="w-full h-auto object-cover max-h-[460px]"
              />
              {imgAlt && (
                <figcaption className="p-3 bg-slate-50 text-xs text-[#64748B] text-center font-medium border-t border-[#E2E8F0]">
                  {imgAlt}
                </figcaption>
              )}
            </figure>
          );
        }
      }

      // Heading 2
      if (trimmed.startsWith('## ')) {
        const cleanHeading = trimmed.replace(/^##\s+/, '');
        return (
          <h2 key={idx} className="text-xl sm:text-2xl font-extrabold text-[#123047] mt-8 mb-4 tracking-tight flex items-center gap-2.5">
            <span className="w-1.5 h-6 bg-[#0D9488] rounded-full shrink-0" aria-hidden="true" />
            <span>{cleanHeading}</span>
          </h2>
        );
      }

      // Heading 3
      if (trimmed.startsWith('### ')) {
        const cleanHeading = trimmed.replace(/^###\s+/, '');
        return (
          <h3 key={idx} className="text-lg sm:text-xl font-bold text-[#123047] mt-6 mb-3 tracking-tight flex items-center gap-2">
            <span className="w-1.5 h-4 bg-[#38BDF8] rounded-full shrink-0" aria-hidden="true" />
            <span>{cleanHeading}</span>
          </h3>
        );
      }

      // Markdown table
      if (trimmed.includes('|') && trimmed.includes('\n')) {
        const lines = trimmed.split('\n').map(l => l.trim()).filter(Boolean);
        if (lines.length >= 2 && lines[0].startsWith('|') && lines[1].includes('---')) {
          const headerCells = lines[0].split('|').map(c => c.trim()).filter(Boolean);
          const bodyRows = lines.slice(2).map(r => r.split('|').map(c => c.trim()).filter(Boolean));

          return (
            <div key={idx} className="my-6 overflow-x-auto rounded-xl border border-[#E2E8F0] shadow-2xs">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">
                <thead className="bg-[#123047] text-white">
                  <tr>
                    {headerCells.map((cell, cIdx) => (
                      <th key={cIdx} className="p-3 sm:p-3.5 font-bold border-b border-slate-700">
                        {cell}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] bg-white">
                  {bodyRows.map((row, rIdx) => (
                    <tr key={rIdx} className={rIdx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]'}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="p-3 sm:p-3.5 text-[#172B3A]">
                          {renderInlineText(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
      }

      // Bullet points
      if (trimmed.startsWith('* ') || trimmed.startsWith('- ')) {
        const items = trimmed.split('\n').filter(Boolean);
        return (
          <ul key={idx} className="space-y-2.5 my-4 pl-4 border-l-2 border-[#0D9488]/30">
            {items.map((item, itemIdx) => {
              const cleanItem = item.replace(/^[\*\-]\s+/, '');
              return (
                <li key={itemIdx} className="text-sm sm:text-base text-[#172B3A] leading-relaxed flex items-start gap-2">
                  <span className="text-[#0D9488] font-bold shrink-0 leading-tight">•</span>
                  <span>{renderInlineText(cleanItem)}</span>
                </li>
              );
            })}
          </ul>
        );
      }

      // Numbered lists
      if (/^\d+\.\s/.test(trimmed)) {
        const items = trimmed.split('\n').filter(Boolean);
        return (
          <ol key={idx} className="space-y-2.5 my-4">
            {items.map((item, itemIdx) => {
              const cleanItem = item.replace(/^\d+\.\s+/, '');
              return (
                <li key={itemIdx} className="text-sm sm:text-base text-[#172B3A] leading-relaxed flex items-start gap-3 bg-[#F5FAFC] p-3.5 rounded-xl border border-[#E2E8F0]">
                  <span className="w-6 h-6 rounded-lg bg-[#E8F5F3] text-[#0D9488] font-bold text-xs flex items-center justify-center shrink-0 border border-[#0D9488]/30">
                    {itemIdx + 1}
                  </span>
                  <span>{renderInlineText(cleanItem)}</span>
                </li>
              );
            })}
          </ol>
        );
      }

      // Standard paragraph
      return (
        <p key={idx} className="text-sm sm:text-base text-[#172B3A] leading-relaxed font-normal">
          {renderInlineText(trimmed)}
        </p>
      );
    });
  };

  return (
    <article className="min-h-screen bg-transparent text-[#172B3A] py-6 sm:py-10 px-4 sm:px-6 relative">
      {/* Top Fixed Reading Progress Bar */}
      <div 
        className="fixed top-0 left-0 right-0 h-1 z-50 bg-slate-200/50 backdrop-blur-xs overflow-hidden"
        role="progressbar"
        aria-valuenow={Math.round(pageProgress)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Article reading progress"
      >
        <div 
          className="h-full bg-gradient-to-r from-[#0D9488] via-[#38BDF8] to-[#0D9488] transition-all duration-100 ease-out shadow-xs"
          style={{ width: `${pageProgress}%` }}
        />
      </div>

      <SeoHead
        title={post.seo?.metaTitle || `${title} | SUNVILOZ CLEAN CARE`}
        description={post.seo?.metaDescription || excerpt}
        canonicalPath={`/blog/${post.slug}`}
        canonicalUrl={`https://sunvilozcleancare.com/blog/${post.slug}`}
        ogType="article"
        ogTitle={post.seo?.metaTitle || title}
        ogDescription={post.seo?.metaDescription || excerpt}
        ogImage={post.imageUrl}
        ogImageAlt={post.imageAlt || post.seo?.imageAlt || title}
        breadcrumbs={[
          { name: 'Home', path: '/' },
          { name: 'Tips & Guides', path: '/blog' },
          { name: title, path: `/blog/${post.slug}` }
        ]}
        articleSchema={{
          headline: title,
          description: post.seo?.metaDescription || excerpt,
          datePublished: post.publishedAt,
          dateModified: post.updatedAt || post.publishedAt,
          image: post.imageUrl,
          url: `https://sunvilozcleancare.com/blog/${post.slug}`
        }}
      />

      <div className="max-w-4xl mx-auto space-y-8">
        
        {/* Navigation & Breadcrumbs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <Breadcrumbs
            items={[
              { label: 'Tips & Guides', href: '/blog' },
              { label: title, href: `/blog/${post.slug}` }
            ]}
          />

          <a
            href="/blog"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              handleNavigate('/blog');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#64748B] hover:text-[#123047] transition-colors cursor-pointer w-fit"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'সকল Tips & Guides' : 'All Tips & Guides'}</span>
          </a>
        </div>

        {/* Article Header */}
        <header className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="px-3 py-1 bg-[#E8F5F3] text-[#0D9488] border border-[#0D9488]/30 text-xs font-extrabold rounded-lg tracking-wide shadow-sm">
              {category}
            </span>
            <span className="text-[#CBD5E1]">•</span>
            <span className="text-xs text-[#64748B] flex items-center gap-1 font-medium">
              <Clock className="w-3.5 h-3.5 text-[#0D9488]" />
              <span>{readTime}</span>
            </span>
            <span className="text-[#CBD5E1]">•</span>
            <span className="text-xs text-[#64748B] flex items-center gap-1 font-medium">
              <Calendar className="w-3.5 h-3.5 text-[#64748B]" />
              <span>{post.publishedAt}</span>
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#123047] tracking-tight leading-snug">
            {title}
          </h1>

          {/* Author info and social actions */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#E2E8F0]">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-[#E8F5F3] border border-[#0D9488]/30 text-[#0D9488] flex items-center justify-center font-bold text-xs">
                <User className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-bold text-[#123047] block">{post.author}</span>
                <span className="text-[10px] text-[#64748B] block">{lang === 'bn' ? 'পানি ও হাইজিন স্পেশালিস্ট' : 'Water Hygiene Specialist'}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`${title}\nhttps://sunvilozcleancare.com/blog/${post.slug}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#20ba5a] text-white text-xs font-bold flex items-center gap-1.5 shadow transition-colors cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={handleCopyLink}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#F5FAFC] text-[#123047] text-xs font-semibold flex items-center gap-1.5 border border-[#E2E8F0] shadow-sm transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Share2 className="w-3.5 h-3.5" />}
                <span>{copied ? (lang === 'bn' ? 'কপি হয়েছে!' : 'Copied!') : (lang === 'bn' ? 'লিংক কপি' : 'Copy Link')}</span>
              </button>
            </div>
          </div>
        </header>

        {/* Hero Cover Image */}
        {post.imageUrl && (
          <figure className="rounded-3xl overflow-hidden bg-[#F5FAFC] border border-[#E2E8F0] shadow-md relative">
            <div className="aspect-video w-full overflow-hidden">
              <img
                src={post.imageUrl}
                alt={post.imageAlt || post.seo?.imageAlt || title}
                className="w-full h-full object-cover"
                loading="eager"
              />
            </div>
            {(post.imageCaption || post.seo?.imageCaption) && (
              <figcaption className="p-3 bg-slate-50 text-xs text-[#64748B] text-center font-medium border-t border-[#E2E8F0]">
                {post.imageCaption || post.seo?.imageCaption}
              </figcaption>
            )}
          </figure>
        )}

        {/* Lead Excerpt Highlight Box */}
        {excerpt && (
          <div className="p-4 sm:p-5 rounded-2xl bg-[#E8F5F3] border border-[#0D9488]/30 text-[#123047] text-sm sm:text-base font-medium leading-relaxed">
            {excerpt}
          </div>
        )}

        {/* Article Body */}
        <section className="space-y-5 bg-white p-6 sm:p-8 rounded-3xl border border-[#E2E8F0] shadow-sm">
          {renderFormattedContent(content)}
        </section>

        {/* Optional Article Image Gallery */}
        {post.images && post.images.length > 0 && (
          <section className="space-y-4 pt-2">
            <h3 className="text-base sm:text-lg font-bold text-[#123047] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#0D9488]" />
              <span>{lang === 'bn' ? 'ক্লিনিং প্রজেক্ট ও কাজের ছবি' : 'Project & Cleaning Photos'}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {post.images.map((img, iIdx) => (
                <figure key={img.id || iIdx} className="rounded-2xl overflow-hidden border border-[#E2E8F0] shadow-2xs bg-white">
                  <div className="aspect-4/3 overflow-hidden bg-slate-100">
                    <img
                      src={img.url}
                      alt={img.alt || title}
                      loading="lazy"
                      className="w-full h-full object-cover hover:scale-102 transition-transform duration-300"
                    />
                  </div>
                  {(img.caption || img.alt) && (
                    <figcaption className="p-3 bg-[#F8FAFC] text-xs text-[#64748B] border-t border-[#E2E8F0]">
                      {img.caption || img.alt}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          </section>
        )}

        {/* Related Services & Confirmed Coverage Areas Internal Links */}
        <section
          aria-label={lang === 'bn' ? 'সম্পর্কিত সার্ভিস ও সার্ভিস এরিয়া' : 'Related Services & Service Areas'}
          className="bg-white rounded-3xl border border-[#E2E8F0] p-5 sm:p-6 shadow-2xs space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <h2 className="text-sm font-extrabold text-[#123047] mb-2.5">
                {lang === 'bn' ? 'সম্পর্কিত ক্লিনিং সার্ভিসসমূহ' : 'Related Cleaning Services'}
              </h2>
              <ul className="flex flex-wrap gap-2">
                {[
                  { href: '/services/water-tank-cleaning', bn: 'পানির ট্যাংক পরিষ্কার সার্ভিস', en: 'Water Tank Cleaning' },
                  { href: '/services/overhead-tank-cleaning', bn: 'ওভারহেড ট্যাংক পরিষ্কার', en: 'Overhead Tank Cleaning' },
                  { href: '/services/underground-water-tank-cleaning', bn: 'রিজার্ভ ট্যাংক পরিষ্কার', en: 'Underground Tank Cleaning' },
                  { href: '/services/pipeline-cleaning', bn: 'পানির পাইপলাইন পরিষ্কার', en: 'Water Pipeline Cleaning' }
                ].map((srv) => (
                  <li key={srv.href}>
                    <a
                      href={srv.href}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                        e.preventDefault();
                        handleNavigate(srv.href);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F5FAFC] hover:bg-[#E8F5F3] border border-[#E2E8F0] hover:border-[#0D9488]/40 text-xs font-semibold text-[#123047] hover:text-[#0F766E] transition-colors"
                    >
                      <span>{lang === 'bn' ? srv.bn : srv.en}</span>
                      <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h2 className="text-sm font-extrabold text-[#123047] mb-2.5">
                {lang === 'bn' ? 'আমাদের সার্ভিস এরিয়া' : 'Confirmed Coverage Areas'}
              </h2>
              <ul className="flex flex-wrap gap-2">
                {[
                  { href: '/service-areas/dhaka', bn: 'ঢাকা সার্ভিস এরিয়া', en: 'Dhaka Service Areas' },
                  { href: '/service-areas/gazipur', bn: 'গাজীপুর ট্যাংক ক্লিনিং', en: 'Gazipur Tank Cleaning' },
                  { href: '/service-areas/narayanganj', bn: 'নারায়ণগঞ্জ ট্যাংক ক্লিনিং', en: 'Narayanganj Tank Cleaning' },
                  { href: '/service-areas/savar', bn: 'সাভার ট্যাংক ক্লিনিং', en: 'Savar Tank Cleaning' },
                  { href: '/service-areas', bn: 'সকল এলাকা দেখুন', en: 'All Service Areas' }
                ].map((area) => (
                  <li key={area.href}>
                    <a
                      href={area.href}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                        e.preventDefault();
                        handleNavigate(area.href);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F5FAFC] hover:bg-[#E8F5F3] border border-[#E2E8F0] hover:border-[#0D9488]/40 text-xs font-semibold text-[#0F766E] hover:text-[#123047] transition-colors"
                    >
                      <span>{lang === 'bn' ? area.bn : area.en}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Service Booking & Inquiry Banner */}
        <div className="bg-[#123047] rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-1.5 text-center md:text-left">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0D9488]/30 text-teal-300 text-xs font-extrabold uppercase tracking-wider mb-1">
              <Sparkles className="w-3.5 h-3.5 text-teal-300" />
              <span>{lang === 'bn' ? 'সানভিলোজ স্পেশালিস্ট কেয়ার' : 'Sunviloz Specialist Care'}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white">
              {lang === 'bn' ? 'আপনার ভবনের পানির ট্যাংকও কি পরিষ্কার করা প্রয়োজন?' : 'Need Safe Water Tank Cleaning in Dhaka?'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
              {lang === 'bn' 
                ? 'মেকানাইজড রোটারি ওয়াটার জেট ওয়াশ ও নিরাপদ খাদ্য-মানসম্পন্ন স্যানিটাইজেশন পদ্ধতিতে সম্পূর্ণ পরিষ্কার সেবা নিন।'
                : 'Experience mechanized rotary pressure washing and food-grade non-toxic sanitization.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 w-full md:w-auto shrink-0">
            {onOpenQuoteModal ? (
              <button
                type="button"
                onClick={() => onOpenQuoteModal('Water Tank Cleaning Service')}
                className="px-5 py-3 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold text-xs sm:text-sm shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95"
              >
                <span>{lang === 'bn' ? 'তাৎক্ষণিক কোটেশন নিন' : 'Get Free Quote'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <a
                href="/get-quote"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  handleNavigate('/get-quote');
                }}
                className="px-5 py-3 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold text-xs sm:text-sm shadow-lg transition-all flex items-center justify-center gap-2"
              >
                <span>{lang === 'bn' ? 'তাৎক্ষণিক কোটেশন নিন' : 'Get Free Quote'}</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            )}
            <a
              href={`tel:${business.phone}`}
              className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 border border-white/20"
            >
              <Phone className="w-4 h-4 text-[#38BDF8]" />
              <span>{business.displayPhone}</span>
            </a>
          </div>
        </div>

        {/* Related Tips & Guides */}
        {otherPosts.length > 0 && (
          <section className="space-y-4 pt-6 border-t border-[#E2E8F0]">
            <div className="flex items-center justify-between">
              <h3 className="text-lg sm:text-xl font-bold text-[#123047] flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#0D9488]" />
                <span>{lang === 'bn' ? 'আরও অন্যান্য Tips & Guides' : 'More Tips & Guides'}</span>
              </h3>
              <a
                href="/blog"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  handleNavigate('/blog');
                }}
                className="text-xs font-bold text-[#0D9488] hover:text-[#0F766E] transition-colors flex items-center gap-1 cursor-pointer"
              >
                <span>{lang === 'bn' ? 'সবগুলো দেখুন' : 'View All'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {otherPosts.map((other) => {
                const otherTitle = lang === 'bn' && other.titleBn ? other.titleBn : other.title;
                const otherCategory = lang === 'bn' && other.categoryBn ? other.categoryBn : other.category;
                return (
                  <a
                    key={other.id}
                    href={`/blog/${other.slug}`}
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                      e.preventDefault();
                      handleNavigate(`/blog/${other.slug}`);
                    }}
                    className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden hover:border-[#0D9488]/50 transition-all flex flex-col justify-between p-4 cursor-pointer group shadow-sm hover:shadow-md"
                  >
                    <div>
                      <span className="text-[10px] font-bold text-[#0D9488] uppercase tracking-wider block mb-1">
                        {otherCategory}
                      </span>
                      <h4 className="text-sm font-bold text-[#123047] group-hover:text-[#0D9488] transition-colors line-clamp-2 leading-snug">
                        {otherTitle}
                      </h4>
                    </div>
                    <div className="pt-3 mt-3 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
                      <span>{lang === 'bn' && other.readTimeBn ? other.readTimeBn : other.readTime}</span>
                      <span className="text-[#0D9488] font-semibold flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                        <span>{lang === 'bn' ? 'পড়ুন' : 'Read'}</span>
                        <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </a>
                );
              })}
            </div>
          </section>
        )}

      </div>
    </article>
  );
};

export default BlogPostDetailPage;
