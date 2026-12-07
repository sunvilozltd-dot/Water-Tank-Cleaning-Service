import { BUSINESS_CONFIG, FAQS_DATA } from '../data/config';
import { PROBLEM_QA_ITEMS } from '../data/problemQaData';
import { INITIAL_SERVICES_FAQS } from '../utils/servicesFaqStore';
import { INITIAL_SERVICES } from '../utils/servicesStore';
import { INITIAL_BLOG_POSTS } from '../utils/blogStore';
import { DEFAULT_SERVICE_ZONES, DEFAULT_ZONE_AREAS } from '../services/zoneContentService';
import { resolveHeroCarouselSlides } from '../config/heroSlides';
import {
  LiveSeoDataset,
  getCanonicalBaseUrl,
  isSliceAvailable
} from './siteDataFetcher';
import { escapeAttr, safeJsonForHtmlScript } from './safeSerialize';
import {
  FOOTER_HOTLINE_DISPLAY,
  FOOTER_HOTLINE_E164,
  STATIC_REDIRECTS,
  matchPublicRoutePath,
  normalizePathname,
  resolveAuthoritativeHotline,
  resolveAuthoritativeHotlineDisplay
} from './seoResolver';
import { buildCoreRouteDefaults, resolveRouteMetadata } from './sharedRouteMetadata';

export { normalizePathname, STATIC_REDIRECTS, matchPublicRoutePath };

export interface ResolvedSeoRoute {
  path: string;
  title: string;
  description: string;
  ogTitle?: string;
  ogDescription?: string;
  h1: string;
  summary: string;
  features?: string[];
  faqs?: { question: string; answer: string }[];
  breadcrumbs: { name: string; path: string }[];
  serviceType?: string;
  ogImage?: string;
  ogImageAlt?: string;
  noIndex?: boolean;
  lastmod?: string | null;
  articleMeta?: {
    publishedAt?: string;
    updatedAt?: string;
    imageUrl?: string;
    category?: string;
    readTime?: string;
    author?: string;
    inLanguage?: string;
    content?: string;
  };
  priority: number;
  changefreq?: 'daily' | 'weekly' | 'monthly';
}

export type RouteResolutionResult =
  | { kind: 'redirect'; destination: string; statusCode: 301 | 302 }
  | { kind: 'page'; statusCode: 200; route: ResolvedSeoRoute; fromLastKnownGood?: boolean }
  | { kind: 'not_found'; statusCode: 404 }
  | { kind: 'unavailable'; statusCode: 503; reason: string };

const DEFAULT_LOGO_URL =
  'https://ldzhzeyeuthdkobzxzlm.supabase.co/storage/v1/object/public/site-media/branding/sunviloz-logo-official.png';
const APPROVED_HOME_OG_IMAGE =
  'https://ldzhzeyeuthdkobzxzlm.supabase.co/storage/v1/object/public/site-media/services/overhead-water-tank-cleaning_1794133666768.jpg';
const APPROVED_UNDERGROUND_OG_IMAGE =
  'https://ldzhzeyeuthdkobzxzlm.supabase.co/storage/v1/object/public/site-media/services/underground-water-tank-cleaning_1794133736994.png';
const APPROVED_PIPELINE_OG_IMAGE =
  'https://ldzhzeyeuthdkobzxzlm.supabase.co/storage/v1/object/public/site-media/services/water-pipeline-cleaning_1794133710278.jpg';

const CORE_SERVICE_SLUGS = new Set([
  'water-tank-cleaning',
  'pipeline-cleaning',
  'overhead-tank-cleaning',
  'underground-water-tank-cleaning'
]);

const CORE_CITIES = ['Dhaka', 'Narayanganj', 'Gazipur', 'Savar'];

function resolveAbsoluteImageUrl(rawUrl: string | undefined, baseUrl: string): string {
  if (!rawUrl || !rawUrl.trim()) return APPROVED_HOME_OG_IMAGE;
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return `${baseUrl}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`;
}

export function buildAllRoutes(dataset: LiveSeoDataset): ResolvedSeoRoute[] {
  const seoCfg = dataset.siteConfig?.seo;
  const globalOgImage = seoCfg?.socialOgImage || APPROVED_HOME_OG_IMAGE;
  const phoneDisplay = resolveAuthoritativeHotlineDisplay(
    dataset.siteConfig?.business?.displayPhone,
    dataset.siteConfig?.business?.phone
  );
  const coreDefaults = buildCoreRouteDefaults(phoneDisplay);

  const problemFaqs = PROBLEM_QA_ITEMS.map(item => ({
    question: item.questionBn,
    answer: item.directAnswerBn
  }));

  const rawServicesFaqs =
    dataset.status?.configured && isSliceAvailable(dataset.status, 'servicesFaqs')
      ? dataset.servicesFaqs || []
      : INITIAL_SERVICES_FAQS;

  const homeVisibleFaqs = [...rawServicesFaqs]
    .filter(
      f =>
        (f.category === 'water-tank-cleaning' || f.category === 'pipeline-cleaning') &&
        f.isActive !== false
    )
    .sort((a, b) => (a.order ?? 1) - (b.order ?? 1))
    .map(f => ({
      question: f.questionBn || f.questionEn,
      answer: f.answerBn || f.answerEn
    }))
    .filter(item => Boolean(item.question && item.answer));

  const siteFaqList =
    Array.isArray(dataset.siteConfig?.faqs) && dataset.siteConfig.faqs.length > 0
      ? dataset.siteConfig.faqs
      : FAQS_DATA;

  const fullFaqHubItems = [
    ...problemFaqs,
    ...siteFaqList.map(f => ({
      question: f.questionBn || f.question,
      answer: f.answerBn || f.answer
    }))
  ];

  const makeCoreRoute = (
    path: string,
    extra: Partial<ResolvedSeoRoute> = {}
  ): ResolvedSeoRoute => {
    const def = coreDefaults[path];
    return {
      path,
      title: def.title,
      description: def.description,
      h1: def.h1,
      summary: def.summary,
      breadcrumbs: def.breadcrumbs,
      serviceType: def.serviceType,
      priority: def.priority,
      changefreq: def.changefreq,
      ...extra
    };
  };

  const routes: ResolvedSeoRoute[] = [
    makeCoreRoute('/', {
      h1: coreDefaults['/'].h1,
      summary: coreDefaults['/'].summary,
      ogImage: globalOgImage,
      features: [
        'আন্ডারগ্রাউন্ড রিজার্ভ ও ওভারহেড পানির ট্যাংক পরিষ্কার সার্ভিস (Water Tank Cleaning Service)',
        'হাইড্রো-পালস প্রেসারাইজড ওয়াটার পাইপলাইন ফ্লাশিং — দেয়াল বা টাইলস না ভেঙে',
        'হাই-প্রেসার রোটারি ওয়াটার জেট ও সাবমারসিবল স্লাজ পাম্পে কাদা-শ্যাওলা অপসারণ',
        'ঢাকা, গাজীপুর, নারায়ণগঞ্জ ও সাভার জুড়ে নির্ধারিত শিডিউলে মোবাইল টিম সার্ভিস'
      ],
      faqs: homeVisibleFaqs,
      lastmod: dataset.homepageRevision?.publishedAt || dataset.siteConfigUpdatedAt || null
    }),
    makeCoreRoute('/services/water-tank-cleaning', {
      ogImage: APPROVED_HOME_OG_IMAGE,
      faqs: problemFaqs.slice(0, 4),
      lastmod: dataset.siteConfigUpdatedAt || null
    }),
    makeCoreRoute('/services/pipeline-cleaning', {
      ogImage: APPROVED_PIPELINE_OG_IMAGE,
      lastmod: dataset.siteConfigUpdatedAt || null
    }),
    makeCoreRoute('/services/overhead-tank-cleaning', {
      ogImage: APPROVED_HOME_OG_IMAGE,
      lastmod: dataset.siteConfigUpdatedAt || null
    }),
    makeCoreRoute('/services/underground-water-tank-cleaning', {
      ogImage: APPROVED_UNDERGROUND_OG_IMAGE,
      lastmod: dataset.siteConfigUpdatedAt || null
    }),
    makeCoreRoute('/services', {
      ogImage: globalOgImage,
      lastmod: dataset.services.find(s => s.is_active !== false)?.updatedAt || dataset.siteConfigUpdatedAt || null
    }),
    makeCoreRoute('/service-areas', {
      lastmod:
        dataset.areas.find(a => a.isVisible !== false && a.status === 'published')?.updatedAt ||
        dataset.zones.find(z => z.isVisible !== false && z.status === 'published')?.updatedAt ||
        null
    }),
    makeCoreRoute('/get-quote', {
      lastmod: dataset.siteConfigUpdatedAt || null
    }),
    makeCoreRoute('/faq', {
      faqs: fullFaqHubItems,
      lastmod: dataset.siteConfigUpdatedAt || null
    }),
    makeCoreRoute('/portfolio', {
      lastmod:
        (dataset.caseStudies || []).find(
          c => c.status === 'published' && c.customerConsentGranted === true
        )?.updatedAt ||
        (dataset.caseStudies || []).find(
          c => c.status === 'published' && c.customerConsentGranted === true
        )?.serviceDate ||
        null
    }),
    makeCoreRoute('/about'),
    makeCoreRoute('/contact', {
      lastmod: dataset.siteConfigUpdatedAt || null
    }),
    makeCoreRoute('/blog', {
      lastmod:
        dataset.blogPosts.find(p => p.published !== false)?.updatedAt ||
        dataset.blogPosts.find(p => p.published !== false)?.publishedAt ||
        null
    }),
    makeCoreRoute('/reviews', {
      lastmod: dataset.publicReviews?.[0]?.createdAt || null
    }),
    makeCoreRoute('/privacy-policy'),
    makeCoreRoute('/terms')
  ];

  // Effective services list: live DB/LKG when available, falling back to published authoritative services when unconfigured/unavailable
  const servicesAvailable = Boolean(dataset.status?.configured && isSliceAvailable(dataset.status, 'services'));
  const effectiveServices =
    servicesAvailable && dataset.services.length > 0
      ? dataset.services
      : !servicesAvailable || dataset.services.length === 0
      ? INITIAL_SERVICES
      : dataset.services;

  // Dynamic Active Services added/edited in Admin (excluding inactive or slugs redirected statically)
  for (const srv of effectiveServices) {
    if (srv.is_active === false) continue;
    const rawSlug = (srv.slug || '').trim().toLowerCase().replace(/^\/+|\/+$/g, '');
    if (!rawSlug) continue;
    const normalizedSlug =
      rawSlug === 'overhead-water-tank-cleaning'
        ? 'overhead-tank-cleaning'
        : rawSlug === 'water-pipeline-cleaning'
        ? 'pipeline-cleaning'
        : rawSlug;
    const routePath = `/services/${normalizedSlug}`;
    if (STATIC_REDIRECTS[routePath] || CORE_SERVICE_SLUGS.has(normalizedSlug)) {
      const targetPaths = [routePath];
      for (const targetPath of targetPaths) {
        const existing = routes.find(r => r.path === targetPath);
        if (existing) {
          if (srv.metaTitle?.trim()) existing.title = srv.metaTitle.trim();
          if (srv.metaDesc?.trim()) existing.description = srv.metaDesc.trim();
          if (srv.titleBn?.trim()) existing.h1 = srv.titleBn.trim();
          const shortDescText = (srv.shortDescBn || srv.shortDesc || '').trim();
          if (shortDescText) {
            existing.summary = shortDescText;
          }
          if (srv.image?.trim()) existing.ogImage = srv.image.trim();
          if (Array.isArray(srv.faqs) && srv.faqs.length > 0) {
            existing.faqs = srv.faqs.map(f => ({
              question: f.questionBn || f.question,
              answer: f.answerBn || f.answer
            }));
          }
          const srvUpdatedAt = ('updatedAt' in srv ? srv.updatedAt : srv.updated_at) || undefined;
          const srvPublishedAt = ('publishedAt' in srv ? srv.publishedAt : undefined) || undefined;
          if (srvUpdatedAt || srvPublishedAt) {
            existing.lastmod = srvUpdatedAt || srvPublishedAt || existing.lastmod;
          }
        }
      }
      continue;
    }

    const displayTitle = srv.titleBn || srv.title;
    const displaySummary = srv.shortDescBn || srv.shortDesc || '';
    const displayBenefits =
      Array.isArray(srv.benefitsBn) && srv.benefitsBn.length > 0 ? srv.benefitsBn : srv.benefits;

    routes.push({
      path: routePath,
      title: srv.metaTitle || `${srv.title} | SUNVILOZ CLEAN CARE`,
      description:
        srv.metaDesc ||
        srv.shortDescBn ||
        srv.shortDesc ||
        `${srv.title} — SUNVILOZ CLEAN CARE`,
      h1: displayTitle,
      summary: displaySummary,
      features: Array.isArray(displayBenefits) && displayBenefits.length > 0 ? displayBenefits : undefined,
      faqs: Array.isArray(srv.faqs) && srv.faqs.length > 0
        ? srv.faqs.map(f => ({
            question: f.questionBn || f.question,
            answer: f.answerBn || f.answer
          }))
        : undefined,
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'Services', path: '/services' },
        { name: displayTitle, path: routePath }
      ],
      serviceType: srv.title,
      ogImage: srv.image,
      ogImageAlt: displayTitle,
      lastmod:
        ('updatedAt' in srv ? srv.updatedAt : srv.updated_at) ||
        ('publishedAt' in srv ? srv.publishedAt : undefined) ||
        null,
      priority: 0.85,
      changefreq: 'weekly'
    });
  }

  // Dynamic visible & published Zone Area detail pages
  // Uses live Supabase/LKG when available & non-empty; falls back to published DEFAULT_ZONE_AREAS
  // when DB is unconfigured, unavailable without LKG, or empty so /service-areas/dhaka & core area pages never 503.
  const areasAvailable = Boolean(dataset.status?.configured && isSliceAvailable(dataset.status, 'areas'));
  const effectiveAreas =
    areasAvailable && dataset.areas.length > 0
      ? dataset.areas
      : DEFAULT_ZONE_AREAS;

  for (const area of effectiveAreas) {
    if (!area.isVisible || area.status !== 'published') continue;
    const content = area.publishedData;
    const baseTitle = content.seoTitle || content.title || `Water Tank Cleaning Service in ${area.areaName}`;
    const cleanTitle = baseTitle
      .replace(/ \| Sunviloz Clean Care/i, '')
      .replace(/ \| SUNVILOZ CLEAN CARE/i, '');

    routes.push({
      path: `/service-areas/${area.slug}`,
      title: `${cleanTitle} | SUNVILOZ CLEAN CARE`,
      description:
        content.metaDesc ||
        `Water tank cleaning and pipeline cleaning service in ${area.areaName}. WhatsApp or call ${phoneDisplay}.`,
      ogTitle: content.ogTitle,
      ogDescription: content.ogDescription,
      h1: content.titleBn || `${area.areaNameBn} এলাকায় পানির ট্যাংক পরিষ্কার সার্ভিস`,
      summary:
        content.introBn ||
        content.intro ||
        `${area.areaNameBn} এলাকায় আবাসিক ও বাণিজ্যিক ভবনের ওভারহেড, আন্ডারগ্রাউন্ড রিজার্ভ ট্যাংক ও পাইপলাইন পরিষ্কার সার্ভিস।`,
      features: content.coverageDetails,
      faqs: (content.faqs || []).map(f => ({ question: f.question, answer: f.answer })),
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'Service Areas', path: '/service-areas' },
        { name: area.areaName, path: `/service-areas/${area.slug}` }
      ],
      serviceType:
        area.slug === 'dhaka'
          ? 'Dhaka Neighbourhood Water Tank & Pipeline Cleaning Coverage'
          : `Water Tank Cleaning Service in ${area.areaName}`,
      ogImage: content.ogImage || content.heroImage,
      ogImageAlt: content.ogImageAlt || content.heroImageAlt,
      lastmod: area.updatedAt || area.publishedAt || null,
      priority: area.isCoreCity ? 0.9 : 0.85,
      changefreq: 'weekly'
    });
  }

  // Published Blog Articles: live Supabase/LKG when available; falls back to published INITIAL_BLOG_POSTS when DB is unconfigured/unavailable
  const blogsAvailable = Boolean(dataset.status?.configured && isSliceAvailable(dataset.status, 'blogPosts'));
  const effectiveBlogPosts = blogsAvailable
    ? dataset.blogPosts
    : INITIAL_BLOG_POSTS.filter(p => p.published !== false);

  for (const article of effectiveBlogPosts) {
    if (article.published === false) continue;
    const displayTitle = article.titleBn || article.title;
    const displayExcerpt = article.excerptBn || article.excerpt || '';
    const displayContent = article.contentBn || article.content || '';
    const articleMetaTitle = 'metaTitle' in article ? article.metaTitle : undefined;
    const articleMetaDesc = 'metaDescription' in article ? article.metaDescription : undefined;
    routes.push({
      path: `/blog/${article.slug}`,
      title: articleMetaTitle || article.seo?.metaTitle || `${displayTitle} | SUNVILOZ CLEAN CARE`,
      description:
        articleMetaDesc ||
        article.seo?.metaDescription ||
        displayExcerpt ||
        `${displayTitle} — SUNVILOZ CLEAN CARE.`,
      h1: displayTitle,
      summary: displayExcerpt,
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'Blog', path: '/blog' },
        { name: displayTitle, path: `/blog/${article.slug}` }
      ],
      articleMeta: {
        publishedAt: article.publishedAt,
        updatedAt: article.updatedAt,
        imageUrl: article.imageUrl,
        category: article.categoryBn || article.category,
        readTime: article.readTimeBn || article.readTime,
        author: article.author || 'SUNVILOZ এডিটোরিয়াল টিম',
        inLanguage: /[\u0980-\u09FF]/.test(`${displayTitle} ${displayContent}`) ? 'bn-BD' : 'en',
        content: displayContent
      },
      ogImage: article.imageUrl,
      ogImageAlt: article.imageAlt || article.seo?.imageAlt || displayTitle,
      lastmod: article.updatedAt || article.publishedAt || null,
      priority: 0.75,
      changefreq: 'monthly'
    });
  }

  // Published & Consented Case Studies strictly from Supabase portfolio_projects
  for (const cs of dataset.caseStudies || []) {
    if (cs.status !== 'published' || cs.customerConsentGranted !== true) continue;
    const slug = (cs.slug || cs.id || '').trim();
    if (!slug) continue;
    const displayTitle = cs.titleBn || cs.title;
    const summaryText =
      cs.workDoneBn ||
      cs.workDone ||
      cs.customerProblemBn ||
      cs.customerProblem ||
      cs.summaryBn ||
      cs.summary ||
      `${cs.locationBn || cs.area} এলাকায় ${cs.category} পরিষ্কার কাজের কেস স্টাডি।`;
    const features = [cs.customerProblemBn || cs.customerProblem, cs.workDoneBn || cs.workDone, cs.actualResultBn || cs.actualResult]
      .filter((v): v is string => Boolean(v && v.trim()))
      .slice(0, 3);

    routes.push({
      path: `/portfolio/${slug}`,
      title: cs.metaTitle?.trim() || `${displayTitle} | Case Study | SUNVILOZ CLEAN CARE`,
      description:
        cs.metaDescription?.trim() ||
        summaryText.slice(0, 155),
      h1: displayTitle,
      summary: summaryText,
      features: features.length > 0 ? features : undefined,
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'Case Studies', path: '/portfolio' },
        { name: displayTitle, path: `/portfolio/${slug}` }
      ],
      ogImage: cs.afterImage || cs.beforeImage,
      ogImageAlt: cs.afterCaptionBn || cs.afterCaption || displayTitle,
      lastmod: cs.updatedAt || cs.serviceDate || null,
      priority: 0.75,
      changefreq: 'monthly'
    });
  }

  // Resolve final route metadata via shared resolver (pageSeoOverrides[routeKey] > entitySeo > routeDefault, zero `/` bleed)
  for (const r of routes) {
    const resolved = resolveRouteMetadata({
      routeKey: r.path,
      seoConfig: seoCfg,
      entitySeo: {
        title: r.path === '/' ? undefined : r.title,
        description: r.path === '/' ? undefined : r.description,
        ogTitle: r.ogTitle,
        ogDescription: r.ogDescription,
        ogImage: r.ogImage,
        ogImageAlt: r.ogImageAlt,
        noIndex: r.noIndex
      },
      routeDefault: coreDefaults[r.path] || {
        title: r.title,
        description: r.description
      }
    });
    r.title = resolved.title;
    r.description = resolved.description;
    r.ogTitle = resolved.ogTitle;
    r.ogDescription = resolved.ogDescription;
    r.ogImage = resolved.ogImage || globalOgImage;
    r.ogImageAlt = resolved.ogImageAlt;
    if (resolved.noIndex) r.noIndex = true;
  }

  // Exclude any route that is redirected statically or via valid non-looping active DB url_redirects,
  // and deduplicate by normalized pathname so retired/redirected URLs never enter sitemap.xml.
  const activeDbRedirectSources = new Set(
    (dataset.redirects || [])
      .filter(r => {
        if (!r.isActive || !r.fromPath || !r.toPath) return false;
        const fromClean = normalizePathname(r.fromPath);
        const toClean = normalizePathname(r.toPath);
        // Never allow a DB redirect to create a loop with STATIC_REDIRECTS (e.g. /services/pipeline-cleaning -> /services/water-pipeline-cleaning)
        if (fromClean === toClean || STATIC_REDIRECTS[toClean]) return false;
        return true;
      })
      .map(r => normalizePathname(r.fromPath))
  );
  const seenPaths = new Set<string>();
  return routes.filter(r => {
    const clean = normalizePathname(r.path);
    if (STATIC_REDIRECTS[clean] || activeDbRedirectSources.has(clean)) return false;
    if (seenPaths.has(clean)) return false;
    seenPaths.add(clean);
    return true;
  });
}

/**
 * Resolves an incoming URL path to a redirect, an authoritative 200 route, a true 404,
 * or a temporary 503 only when a configured database query failed for an unverified custom detail slug.
 */
export function resolveRoute(rawPath: string, dataset: LiveSeoDataset): RouteResolutionResult {
  const match = matchPublicRoutePath(rawPath);
  const cleanPath = match.lowerPath;
  const status = dataset.status;
  const stale = new Set(status?.staleSlices || []);

  // 1. Dynamic DB redirects (guarded against self-redirects and loops with STATIC_REDIRECTS)
  const dbRedirect = dataset.redirects.find(
    r => r.isActive && normalizePathname(r.fromPath).toLowerCase() === cleanPath
  );
  if (dbRedirect) {
    const targetClean = normalizePathname(dbRedirect.toPath).toLowerCase();
    if (targetClean !== cleanPath && !STATIC_REDIRECTS[targetClean]) {
      return {
        kind: 'redirect',
        destination: dbRedirect.toPath,
        statusCode: dbRedirect.statusCode === 302 ? 302 : 301
      };
    }
  }

  // 2. Canonical static redirects (reuses shared matchPublicRoutePath)
  if (match.kind === 'static_redirect' && match.redirect) {
    return {
      kind: 'redirect',
      destination: match.redirect.destination,
      statusCode: match.redirect.statusCode
    };
  }

  // 3. Match published route (includes /, /services, /service-areas, /blog, /portfolio, core services, published areas, and matched DB slugs)
  const allRoutes = buildAllRoutes(dataset);
  const matched = allRoutes.find(r => r.path.toLowerCase() === cleanPath);
  if (matched) {
    let fromLkg = Boolean(status?.usedLastKnownGood);
    if (cleanPath === '/' && status && (!status.configured || !isSliceAvailable(status, 'siteSettings'))) {
      fromLkg = true;
    }
    if (
      (match.kind === 'blog_hub' || match.kind === 'blog_detail') &&
      (stale.has('blogPosts') || (status && (!status.configured || !isSliceAvailable(status, 'blogPosts'))))
    ) {
      fromLkg = true;
    }
    if (
      (match.kind === 'service_areas_hub' || match.kind === 'area_detail') &&
      (stale.has('areas') || (status && (!status.configured || !isSliceAvailable(status, 'areas') || !isSliceAvailable(status, 'zones'))))
    ) {
      fromLkg = true;
    }
    if (
      (match.kind === 'services_hub' || match.kind === 'service_detail') &&
      (stale.has('services') || (status && (!status.configured || !isSliceAvailable(status, 'services'))))
    ) {
      fromLkg = true;
    }
    if (
      (match.kind === 'portfolio_hub' || match.kind === 'portfolio_detail') &&
      (stale.has('caseStudies') || (status && (!status.configured || !isSliceAvailable(status, 'caseStudies'))))
    ) {
      fromLkg = true;
    }
    return { kind: 'page', statusCode: 200, route: matched, fromLastKnownGood: fromLkg };
  }

  // 4. For unmatched single-segment DB-backed detail slugs:
  //    - Invalid multi-segment nested paths (kind === 'unknown', e.g. /services/a/b) ALWAYS return HTTP 404.
  //    - When DB is NOT configured: bundled published catalog is authoritative -> return true HTTP 404.
  //    - When DB IS configured and the slice succeeded (or used LKG): slug is confirmed missing -> return true HTTP 404.
  //    - Only when DB IS configured and the slice failed without LKG (transient outage): return HTTP 503 so custom DB slugs aren't deindexed.
  const isBlogDetail = match.kind === 'blog_detail';
  const isAreaDetail = match.kind === 'area_detail';
  const isServiceDetail = match.kind === 'service_detail';
  const isPortfolioDetail = match.kind === 'portfolio_detail';
  const isDatabaseDetailRoute = isBlogDetail || isAreaDetail || isServiceDetail || isPortfolioDetail;

  if (status && status.configured && isDatabaseDetailRoute) {
    if (isBlogDetail && !isSliceAvailable(status, 'blogPosts')) {
      return {
        kind: 'unavailable',
        statusCode: 503,
        reason: 'Unable to verify custom blog article slug due to temporary database outage.'
      };
    }

    if (isAreaDetail && !isSliceAvailable(status, 'areas')) {
      return {
        kind: 'unavailable',
        statusCode: 503,
        reason: 'Unable to verify custom service area slug due to temporary database outage.'
      };
    }

    if (isServiceDetail && !isSliceAvailable(status, 'services')) {
      return {
        kind: 'unavailable',
        statusCode: 503,
        reason: 'Unable to verify custom service slug due to temporary database outage.'
      };
    }

    if (isPortfolioDetail && !isSliceAvailable(status, 'caseStudies')) {
      return {
        kind: 'unavailable',
        statusCode: 503,
        reason: 'Unable to verify case study slug due to temporary database outage.'
      };
    }
  }

  // 5. Truly unknown URLs, invalid nested paths, and confirmed missing detail records -> HTTP 404
  return { kind: 'not_found', statusCode: 404 };
}

function renderCrawlableBody(route: ResolvedSeoRoute, dataset: LiveSeoDataset, baseUrl: string): string {
  const isHome = route.path === '/';
  const biz = dataset.siteConfig?.business;
  const phone = resolveAuthoritativeHotline(biz?.phone);
  const displayPhone = resolveAuthoritativeHotlineDisplay(biz?.displayPhone, biz?.phone);
  const whatsappUrl = biz?.whatsappUrl || BUSINESS_CONFIG.whatsappUrl;
  const logoUrl = resolveAbsoluteImageUrl(dataset.siteConfig?.images?.logo, baseUrl);

  return `
    <header style="padding: 1rem 1.5rem; border-bottom: 1px solid #E2E8F0; background: #123047;">
      <nav style="max-width: 1200px; margin: 0 auto; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem;">
        <a href="/" style="color: #38BDF8; font-weight: 900; text-decoration: none; font-size: 1.35rem; display: flex; align-items: center; gap: 0.5rem;">
          <img src="${escapeAttr(logoUrl)}" alt="SUNVILOZ CLEAN CARE Logo" style="height: 38px; width: auto;" />
          <span>SUNVILOZ CLEAN CARE</span>
        </a>
        <div style="display: flex; gap: 1.25rem; align-items: center; flex-wrap: wrap;">
          <a href="/services" style="color: #E2E8F0; text-decoration: none; font-size: 0.9rem;">Services</a>
          <a href="/services/water-tank-cleaning" style="color: #E2E8F0; text-decoration: none; font-size: 0.9rem;">Water Tank Cleaning</a>
          <a href="/services/pipeline-cleaning" style="color: #E2E8F0; text-decoration: none; font-size: 0.9rem;">Pipeline Cleaning</a>
          <a href="/service-areas" style="color: #E2E8F0; text-decoration: none; font-size: 0.9rem;">Service Areas</a>
          <a href="/blog" style="color: #E2E8F0; text-decoration: none; font-size: 0.9rem;">Tips &amp; Guides</a>
          <a href="/get-quote" style="color: #38BDF8; font-weight: bold; text-decoration: none; font-size: 0.9rem;">Get Quote</a>
        </div>
      </nav>
    </header>

    <main id="main-content" style="max-width: 1200px; margin: 0 auto; padding: 2.5rem 1.5rem; color: #172B3A;">
      ${
        !isHome
          ? `
        <nav aria-label="Breadcrumb" style="margin-bottom: 1.5rem; font-size: 0.85rem; color: #64748B;">
          ${route.breadcrumbs
            .map(
              (bc, idx) => `
            ${idx > 0 ? ' <span style="margin: 0 0.4rem; color: #CBD5E1;">/</span> ' : ''}
            <a href="${escapeAttr(bc.path)}" style="color: ${idx === route.breadcrumbs.length - 1 ? '#0D9488' : '#64748B'}; text-decoration: none; font-weight: ${idx === route.breadcrumbs.length - 1 ? 'bold' : 'normal'};">${escapeAttr(bc.name)}</a>
          `
            )
            .join('')}
        </nav>
      `
          : ''
      }

      <div style="margin-bottom: 2rem;">
        <h1 style="font-size: 2.15rem; font-weight: 900; color: #123047; line-height: 1.25; margin-bottom: 1rem;">
          ${escapeAttr(route.h1)}
        </h1>
        <p style="font-size: 1.1rem; color: #475569; max-width: 850px; line-height: 1.7; margin-bottom: 1.75rem;">
          ${escapeAttr(route.summary)}
        </p>

        <div style="display: flex; gap: 1rem; flex-wrap: wrap; align-items: center; margin-bottom: 2.5rem;">
          <a href="${escapeAttr(whatsappUrl)}" target="_blank" rel="noopener noreferrer" style="display: inline-flex; align-items: center; gap: 0.5rem; background: #25D366; color: #FFFFFF; padding: 0.85rem 1.75rem; border-radius: 0.75rem; text-decoration: none; font-weight: bold; font-size: 0.95rem;">
            <span>WhatsApp-এ কোটেশন নিন</span>
          </a>
          <a href="tel:${escapeAttr(phone)}" style="display: inline-flex; align-items: center; gap: 0.5rem; background: #123047; color: #FFFFFF; padding: 0.85rem 1.75rem; border-radius: 0.75rem; text-decoration: none; font-weight: bold; font-size: 0.95rem;">
            <span>সরাসরি কল করুন: ${escapeAttr(displayPhone)}</span>
          </a>
        </div>
      </div>

      ${
        route.features && route.features.length > 0
          ? `
        <section style="margin-bottom: 2.5rem;">
          <h2 style="font-size: 1.35rem; font-weight: 800; color: #123047; margin-bottom: 1rem;">সেবা ও কভারেজের মূল বৈশিষ্ট্য</h2>
          <ul style="padding-left: 1.25rem; color: #334155; line-height: 1.8;">
            ${route.features.map(f => `<li>${escapeAttr(f)}</li>`).join('')}
          </ul>
        </section>
      `
          : ''
      }

      ${
        route.faqs && route.faqs.length > 0
          ? `
        <section style="margin-bottom: 3rem;">
          <h2 style="font-size: 1.5rem; font-weight: 800; color: #123047; margin-bottom: 1.25rem;">
            সাধারণ প্রশ্ন ও উত্তর (Frequently Asked Questions)
          </h2>
          <div style="display: flex; flex-direction: column; gap: 1rem;">
            ${route.faqs
              .map(
                faq => `
              <article style="background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 0.75rem; padding: 1.25rem;">
                <h3 style="font-size: 1.05rem; font-weight: 700; color: #123047; margin-top: 0; margin-bottom: 0.5rem;">
                  ${escapeAttr(faq.question)}
                </h3>
                <p style="color: #64748B; font-size: 0.95rem; line-height: 1.6; margin: 0;">
                  ${escapeAttr(faq.answer)}
                </p>
              </article>
            `
              )
              .join('')}
          </div>
        </section>
      `
          : ''
      }
    </main>

    <footer style="background: #123047; color: #CBD5E1; padding: 2rem 1.5rem; font-size: 0.85rem; margin-top: 4rem;">
      <div style="max-width: 1200px; margin: 0 auto; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem;">
        <div>
          <strong style="color: #FFFFFF;">SUNVILOZ CLEAN CARE</strong> — Water Tank &amp; Pipeline Cleaning Service
        </div>
        <div style="display: flex; gap: 1.25rem; flex-wrap: wrap; align-items: center;">
          <span>ফোন: <a href="tel:${escapeAttr(phone)}" style="color: #38BDF8; text-decoration: none; font-weight: bold;">${escapeAttr(displayPhone)}</a></span>
          <span>হটলাইন: <a href="tel:${escapeAttr(FOOTER_HOTLINE_E164)}" style="color: #CBD5E1; text-decoration: none; font-weight: 600;">${escapeAttr(FOOTER_HOTLINE_DISPLAY)}</a></span>
        </div>
      </div>
    </footer>
  `;
}

/**
 * Generates complete HTML with route metadata, safe JSON-LD, safe hydration snapshots,
 * and crawlable SSR body HTML inside `#root`.
 */
export function renderRouteHtmlFromTemplate(
  baseTemplate: string,
  route: ResolvedSeoRoute,
  dataset: LiveSeoDataset,
  renderedRootHtmlOverride?: string
): string {
  const baseUrl = getCanonicalBaseUrl();
  const canonicalUrl = `${baseUrl}${route.path === '/' ? '/' : route.path}`;
  const biz = dataset.siteConfig?.business;
  const seoCfg = dataset.siteConfig?.seo;
  const hotlineE164 = resolveAuthoritativeHotline(biz?.phone);
  const logoUrl = resolveAbsoluteImageUrl(dataset.siteConfig?.images?.logo, baseUrl);
  const resolvedSocialImage = resolveAbsoluteImageUrl(route.ogImage || seoCfg?.socialOgImage, baseUrl);
  const ogAlt = route.ogImageAlt || seoCfg?.ogImageAlt || 'SUNVILOZ CLEAN CARE — Water Tank & Pipeline Cleaning Service';
  const gbpVerified = Boolean(biz?.gbpVerified && biz?.googleBusinessProfileUrl);
  const indexingDisabled = seoCfg?.indexingAllowed === false || route.noIndex;
  const ogType = route.articleMeta ? 'article' : 'website';
  const resolvedOgTitle = route.ogTitle || route.title;
  const resolvedOgDescription = route.ogDescription || route.description;

  let html = baseTemplate.replace(/<title>.*?<\/title>/i, `<title>${escapeAttr(route.title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content=".*?"\s*\/?>/i,
    `<meta name="description" content="${escapeAttr(route.description)}" />`
  );
  html = html.replace(/<link\s+rel="alternate"\s+hreflang="[^"]*"\s+href="[^"]*"\s*\/?>\s*/gi, '');
  html = html.replace(/<meta\s+name="robots"\s+content="[^"]*"\s*\/?>\s*/gi, '');
  // Strip ALL existing canonical tags so strictly 1 canonical tag is emitted on indexable pages (0 on noindex)
  html = html.replace(/<link\b[^>]*\brel=["']canonical["'][^>]*>\s*/gi, '');
  html = html.replace(
    /<meta\s+property="og:type"\s+content=".*?"\s*\/?>/i,
    `<meta property="og:type" content="${ogType}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content=".*?"\s*\/?>/i,
    `<meta property="og:title" content="${escapeAttr(resolvedOgTitle)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content=".*?"\s*\/?>/i,
    `<meta property="og:description" content="${escapeAttr(resolvedOgDescription)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content=".*?"\s*\/?>/i,
    `<meta property="og:url" content="${escapeAttr(canonicalUrl)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:image"\s+content=".*?"\s*\/?>/i,
    `<meta property="og:image" content="${escapeAttr(resolvedSocialImage)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:image:alt"\s+content=".*?"\s*\/?>/i,
    `<meta property="og:image:alt" content="${escapeAttr(ogAlt)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content=".*?"\s*\/?>/i,
    `<meta name="twitter:title" content="${escapeAttr(resolvedOgTitle)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content=".*?"\s*\/?>/i,
    `<meta name="twitter:description" content="${escapeAttr(resolvedOgDescription)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:image"\s+content=".*?"\s*\/?>/i,
    `<meta name="twitter:image" content="${escapeAttr(resolvedSocialImage)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:image:alt"\s+content=".*?"\s*\/?>/i,
    `<meta name="twitter:image:alt" content="${escapeAttr(ogAlt)}" />`
  );

  // Inject single canonical (when indexable) + robots + verification tags cleanly before </head>
  const extraMetaTags: string[] = [];
  if (!indexingDisabled) {
    extraMetaTags.push(`<link rel="canonical" href="${escapeAttr(canonicalUrl)}" />`);
  }
  extraMetaTags.push(
    `<meta name="robots" content="${indexingDisabled ? 'noindex, nofollow' : 'index, follow'}" />`
  );
  if (biz?.googleSiteVerification?.trim()) {
    extraMetaTags.push(
      `<meta name="google-site-verification" content="${escapeAttr(biz.googleSiteVerification.trim())}" />`
    );
  }
  if (biz?.bingSiteVerification?.trim()) {
    extraMetaTags.push(`<meta name="msvalidate.01" content="${escapeAttr(biz.bingSiteVerification.trim())}" />`);
  }
  if (route.path === '/') {
    const mergedHeroImages = {
      ...(dataset.siteConfig?.images || {}),
      ...(dataset.imageRegistry?.siteImages || {})
    };
    const managedHeroSlides =
      dataset.imageRegistry?.heroSlides ?? dataset.siteConfig?.hero?.slides;
    const firstPublishedSlide = resolveHeroCarouselSlides(
      mergedHeroImages,
      managedHeroSlides
    )[0];

    if (firstPublishedSlide?.url) {
      if (firstPublishedSlide.mobileUrl) {
        extraMetaTags.push(
          `<link rel="preload" as="image" href="${escapeAttr(firstPublishedSlide.mobileUrl)}" media="(max-width: 767px)" fetchpriority="high" />`
        );
        extraMetaTags.push(
          `<link rel="preload" as="image" href="${escapeAttr(firstPublishedSlide.url)}" media="(min-width: 768px)" fetchpriority="high" />`
        );
      } else {
        extraMetaTags.push(
          `<link rel="preload" as="image" href="${escapeAttr(firstPublishedSlide.url)}" fetchpriority="high" />`
        );
      }
    }
  }
  html = html.replace('</head>', `  ${extraMetaTags.join('\n    ')}\n  </head>`);

  // Structured JSON-LD
  const localBusinessSchema: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': ['LocalBusiness', 'HomeAndConstructionBusiness'],
    '@id': `${baseUrl}/#localbusiness`,
    name: biz?.name || 'SUNVILOZ CLEAN CARE',
    url: baseUrl,
    telephone: hotlineE164,
    email: biz?.email || BUSINESS_CONFIG.email,
    image: logoUrl,
    logo: logoUrl,
    description:
      'Water tank cleaning service and water pipeline cleaning service across Dhaka, Narayanganj, Gazipur, and Savar for overhead PVC/RCC tanks and underground reservoirs.',
    areaServed: CORE_CITIES.map(c => ({ '@type': 'City', name: c }))
  };

  if (biz?.operatingHours?.trim()) {
    localBusinessSchema.openingHours = biz.operatingHours.trim();
  }

  if (gbpVerified && biz?.googleBusinessProfileUrl) {
    localBusinessSchema.sameAs = [biz.googleBusinessProfileUrl];
    localBusinessSchema.hasMap = biz.googleBusinessProfileUrl;
  }

  const schemaEntries: { id: string; data: Record<string, any> }[] = [
    { id: 'jsonld-local-business', data: localBusinessSchema }
  ];

  if (route.breadcrumbs && route.breadcrumbs.length > 0) {
    schemaEntries.push({
      id: 'jsonld-breadcrumbs',
      data: {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: route.breadcrumbs.map((bc, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: bc.name,
          item: `${baseUrl}${bc.path.startsWith('/') ? bc.path : `/${bc.path}`}`
        }))
      }
    });
  }

  if (route.serviceType) {
    schemaEntries.push({
      id: 'jsonld-service',
      data: {
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: route.serviceType,
        serviceType: route.serviceType,
        description: route.summary,
        provider: {
          '@type': 'HomeAndConstructionBusiness',
          '@id': `${baseUrl}/#localbusiness`,
          name: biz?.name || 'SUNVILOZ CLEAN CARE',
          telephone: hotlineE164,
          url: baseUrl
        },
        areaServed: CORE_CITIES.map(c => ({ '@type': 'City', name: c }))
      }
    });
  }

  if (route.faqs && route.faqs.length > 0) {
    schemaEntries.push({
      id: 'jsonld-faq',
      data: {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: route.faqs.map(faq => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer
          }
        }))
      }
    });
  }

  if (route.articleMeta) {
    const blogPosting: Record<string, any> = {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: route.h1,
      description: route.description,
      inLanguage: route.articleMeta.inLanguage || 'bn-BD',
      image: [resolvedSocialImage],
      author: {
        '@type': 'Organization',
        name: route.articleMeta.author || 'SUNVILOZ এডিটোরিয়াল টিম',
        url: baseUrl
      },
      publisher: {
        '@type': 'Organization',
        name: biz?.name || 'SUNVILOZ CLEAN CARE',
        logo: {
          '@type': 'ImageObject',
          url: logoUrl
        }
      },
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': canonicalUrl
      }
    };
    if (route.articleMeta.publishedAt) {
      blogPosting.datePublished = route.articleMeta.publishedAt;
    }
    if (route.articleMeta.updatedAt || route.articleMeta.publishedAt) {
      blogPosting.dateModified = route.articleMeta.updatedAt || route.articleMeta.publishedAt;
    }
    schemaEntries.push({ id: 'jsonld-blog-posting', data: blogPosting });
  }

  // Strip ALL existing JSON-LD scripts across the document so zero duplicate JSON-LD blocks can survive in SSR HTML
  html = html.replace(
    /<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>\s*/gi,
    ''
  );

  // Deduplicate schemaEntries by id before emitting
  const seenSchemaIds = new Set<string>();
  const uniqueSchemaEntries = schemaEntries.filter((entry) => {
    if (seenSchemaIds.has(entry.id)) return false;
    seenSchemaIds.add(entry.id);
    return true;
  });

  const schemasMarkup = indexingDisabled
    ? ''
    : uniqueSchemaEntries
        .map(
          entry =>
            `    <script id="${entry.id}" type="application/ld+json">\n    ${safeJsonForHtmlScript(entry.data, true).replace(/\n/g, '\n    ')}\n    </script>`
        )
        .join('\n');

  if (schemasMarkup) {
    html = html.replace('</head>', `${schemasMarkup}\n  </head>`);
  }

  const rootBody = renderedRootHtmlOverride || renderCrawlableBody(route, dataset, baseUrl);
  html = html.replace(/<div\s+id="root">[\s\S]*?<\/div>/i, `<div id="root">${rootBody}</div>`);

  // Safe public hydration snapshots using safeJsonForHtmlScript (prevents </script> breakout and strips secrets)
  const snapshotScripts: string[] = [];
  if (dataset.homepageSections.length > 0) {
    snapshotScripts.push(
      `window.__INITIAL_HOMEPAGE_SECTIONS__ = ${safeJsonForHtmlScript(dataset.homepageSections)}; window.__HOMEPAGE_REVISION__ = ${safeJsonForHtmlScript(dataset.homepageRevision)};`
    );
  }
  if (dataset.imageRegistry) {
    snapshotScripts.push(
      `window.__INITIAL_IMAGE_REGISTRY__ = ${safeJsonForHtmlScript(dataset.imageRegistry)};`
    );
  }
  const isPublicFallbackRoute =
    route.path === '/' ||
    route.path === '/services' ||
    route.path.startsWith('/services/') ||
    route.path === '/service-areas' ||
    route.path.startsWith('/service-areas/') ||
    route.path === '/blog' ||
    route.path.startsWith('/blog/') ||
    route.path === '/get-quote' ||
    route.path === '/faq';

  if (dataset.status?.configured && isSliceAvailable(dataset.status, 'servicesFaqs')) {
    snapshotScripts.push(
      `window.__INITIAL_SERVICES_FAQS__ = ${safeJsonForHtmlScript(dataset.servicesFaqs)};`
    );
  } else if (isPublicFallbackRoute) {
    snapshotScripts.push(
      `window.__INITIAL_SERVICES_FAQS__ = ${safeJsonForHtmlScript(INITIAL_SERVICES_FAQS)};`
    );
  }

  if (dataset.status?.configured && isSliceAvailable(dataset.status, 'services')) {
    const publicServices = dataset.services.filter(s => s.is_active !== false);
    const resolvedServices = publicServices.length > 0 ? publicServices : INITIAL_SERVICES;
    snapshotScripts.push(
      `window.__INITIAL_SERVICES__ = ${safeJsonForHtmlScript(resolvedServices)};`
    );
  } else if (isPublicFallbackRoute) {
    snapshotScripts.push(
      `window.__INITIAL_SERVICES__ = ${safeJsonForHtmlScript(INITIAL_SERVICES)};`
    );
  }

  if (dataset.status?.configured && isSliceAvailable(dataset.status, 'blogPosts')) {
    const publicPosts = dataset.blogPosts.filter(p => p.published !== false);
    snapshotScripts.push(
      `window.__INITIAL_BLOG_POSTS__ = ${safeJsonForHtmlScript(publicPosts)};`
    );
  } else if (isPublicFallbackRoute) {
    snapshotScripts.push(
      `window.__INITIAL_BLOG_POSTS__ = ${safeJsonForHtmlScript(INITIAL_BLOG_POSTS.filter(p => p.published !== false))};`
    );
  }

  if (dataset.status?.configured && isSliceAvailable(dataset.status, 'zones')) {
    const publicZones = dataset.zones.filter(z => z.isVisible !== false && z.status !== 'draft');
    const resolvedZones = publicZones.length > 0 ? publicZones : DEFAULT_SERVICE_ZONES;
    snapshotScripts.push(
      `window.__INITIAL_ZONES__ = ${safeJsonForHtmlScript(resolvedZones)};`
    );
  } else if (isPublicFallbackRoute) {
    snapshotScripts.push(
      `window.__INITIAL_ZONES__ = ${safeJsonForHtmlScript(DEFAULT_SERVICE_ZONES)};`
    );
  }

  if (dataset.status?.configured && isSliceAvailable(dataset.status, 'areas')) {
    const publicAreas = dataset.areas.filter(a => a.isVisible !== false && a.status === 'published');
    const resolvedAreas = publicAreas.length > 0 ? publicAreas : DEFAULT_ZONE_AREAS;
    snapshotScripts.push(
      `window.__INITIAL_AREAS__ = ${safeJsonForHtmlScript(resolvedAreas)};`
    );
  } else if (isPublicFallbackRoute) {
    snapshotScripts.push(
      `window.__INITIAL_AREAS__ = ${safeJsonForHtmlScript(DEFAULT_ZONE_AREAS)};`
    );
  }

  if (dataset.status?.configured && isSliceAvailable(dataset.status, 'caseStudies')) {
    const publicCases = (dataset.caseStudies || []).filter(
      c => c.status === 'published' && c.customerConsentGranted === true
    );
    snapshotScripts.push(
      `window.__INITIAL_CASE_STUDIES__ = ${safeJsonForHtmlScript(publicCases)};`
    );
  }
  if (dataset.publicReviews && dataset.publicReviews.length > 0) {
    snapshotScripts.push(
      `window.__INITIAL_PUBLIC_REVIEWS__ = ${safeJsonForHtmlScript(dataset.publicReviews)};`
    );
  }
  if (dataset.siteConfig) {
    const publicSiteConfig: Record<string, any> = {
      business: dataset.siteConfig.business || undefined,
      announcement: dataset.siteConfig.announcement || undefined,
      hero: dataset.siteConfig.hero || undefined,
      sections: dataset.siteConfig.sections || undefined,
      whyChooseUs: dataset.siteConfig.whyChooseUs || undefined,
      cleaningSteps: dataset.siteConfig.cleaningSteps || undefined,
      faqs: dataset.siteConfig.faqs || undefined,
      reviews: dataset.siteConfig.reviews || undefined,
      areas: dataset.siteConfig.areas || undefined,
      images: dataset.siteConfig.images || undefined,
      seo: dataset.siteConfig.seo
        ? { ...dataset.siteConfig.seo, indexNowKey: '' }
        : undefined
    };
    snapshotScripts.push(
      `window.__INITIAL_SITE_CONFIG__ = ${safeJsonForHtmlScript(publicSiteConfig)};`
    );
  }

  if (snapshotScripts.length > 0) {
    const snapshotTag = `<script id="__SUNVILOZ_HOMEPAGE_SNAPSHOT__">${snapshotScripts.join(' ')}</script>`;
    html = html.replace('</head>', `  ${snapshotTag}\n</head>`);
  }

  return html;
}

export function render404HtmlFromTemplate(
  baseTemplate: string,
  dataset: LiveSeoDataset,
  renderedRootHtmlOverride?: string
): string {
  const baseUrl = getCanonicalBaseUrl();
  const logoUrl = resolveAbsoluteImageUrl(dataset.siteConfig?.images?.logo, baseUrl);
  let html = baseTemplate.replace(
    /<title>.*?<\/title>/i,
    '<title>404 — Page Not Found | SUNVILOZ CLEAN CARE</title>'
  );
  html = html.replace(
    /<meta\s+name="description"\s+content=".*?"\s*\/?>/i,
    '<meta name="description" content="Requested page could not be found on SUNVILOZ CLEAN CARE." />'
  );
  html = html.replace(/<link\b[^>]*\brel=["']canonical["'][^>]*>\s*/gi, '');
  html = html.replace(/<link\s+rel="alternate"\s+hreflang="[^"]*"\s+href="[^"]*"\s*\/?>\s*/gi, '');
  html = html.replace(/<meta\s+name="robots"\s+content="[^"]*"\s*\/?>\s*/gi, '');
  html = html.replace(
    /<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>\s*/gi,
    ''
  );
  html = html.replace('</head>', '  <meta name="robots" content="noindex, nofollow" />\n</head>');

  const fallback404Body = `
      <main style="max-width: 720px; margin: 4rem auto; padding: 2rem; text-align: center; font-family: sans-serif;">
        <img src="${escapeAttr(logoUrl)}" alt="SUNVILOZ CLEAN CARE" style="height: 48px; margin: 0 auto 1rem;" />
        <h1 style="font-size: 2rem; color: #123047;">৪০৪ — পৃষ্ঠাটি পাওয়া যায়নি (Page Not Found)</h1>
        <p style="color: #475569; margin: 1rem 0 2rem;">আপনি যে লিংকটি খুঁজছেন তা পরিবর্তন হয়েছে অথবা বর্তমানে উপলব্ধ নয়।</p>
        <div style="display: flex; gap: 1rem; justify-content: center; flex-wrap: wrap;">
          <a href="/" style="background: #123047; color: #fff; padding: 0.75rem 1.5rem; border-radius: 0.75rem; text-decoration: none; font-weight: bold;">হোমপেজে ফিরুন</a>
          <a href="/service-areas" style="background: #0D9488; color: #fff; padding: 0.75rem 1.5rem; border-radius: 0.75rem; text-decoration: none; font-weight: bold;">সার্ভিস এরিয়া দেখুন</a>
        </div>
      </main>
    `;

  html = html.replace(
    /<div\s+id="root">[\s\S]*?<\/div>/i,
    `<div id="root">${renderedRootHtmlOverride || fallback404Body}</div>`
  );
  return html;
}

export function render503HtmlFromTemplate(
  baseTemplate: string,
  dataset: LiveSeoDataset
): string {
  const baseUrl = getCanonicalBaseUrl();
  const logoUrl = resolveAbsoluteImageUrl(dataset.siteConfig?.images?.logo, baseUrl);
  const phone = resolveAuthoritativeHotline(dataset.siteConfig?.business?.phone);
  const displayPhone = resolveAuthoritativeHotlineDisplay(
    dataset.siteConfig?.business?.displayPhone,
    dataset.siteConfig?.business?.phone
  );

  let html = baseTemplate.replace(
    /<title>.*?<\/title>/i,
    '<title>503 — Temporarily Unavailable | SUNVILOZ CLEAN CARE</title>'
  );
  html = html.replace(
    /<meta\s+name="description"\s+content=".*?"\s*\/?>/i,
    '<meta name="description" content="This page is temporarily unavailable while reconnecting to the content database. Please retry shortly." />'
  );
  html = html.replace(/<link\b[^>]*\brel=["']canonical["'][^>]*>\s*/gi, '');
  html = html.replace(/<link\s+rel="alternate"\s+hreflang="[^"]*"\s+href="[^"]*"\s*\/?>\s*/gi, '');
  html = html.replace(/<meta\s+name="robots"\s+content="[^"]*"\s*\/?>\s*/gi, '');
  html = html.replace(
    /<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>\s*/gi,
    ''
  );
  html = html.replace('</head>', '  <meta name="robots" content="noindex, nofollow" />\n</head>');

  const fallback503Body = `
      <main style="max-width: 720px; margin: 4rem auto; padding: 2rem; text-align: center; font-family: sans-serif;">
        <img src="${escapeAttr(logoUrl)}" alt="SUNVILOZ CLEAN CARE" style="height: 48px; margin: 0 auto 1rem;" />
        <h1 style="font-size: 1.85rem; color: #123047;">সাময়িক সংযোগ ত্রুটি (503 — Service Temporarily Unavailable)</h1>
        <p style="color: #475569; margin: 1rem 0 2rem; line-height: 1.6;">
          সার্ভারের ডেটাবেজ সংযোগে সাময়িক সমস্যা হওয়ায় এই মুহূর্তে পৃষ্ঠাটি লোড করা যাচ্ছে না। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।
        </p>
        <div style="display: flex; gap: 1rem; justify-content: center; flex-wrap: wrap;">
          <a href="/" style="background: #123047; color: #fff; padding: 0.75rem 1.5rem; border-radius: 0.75rem; text-decoration: none; font-weight: bold;">হোমপেজে যান</a>
          <a href="tel:${escapeAttr(phone)}" style="background: #0D9488; color: #fff; padding: 0.75rem 1.5rem; border-radius: 0.75rem; text-decoration: none; font-weight: bold;">কল করুন: ${escapeAttr(displayPhone)}</a>
        </div>
      </main>
    `;

  html = html.replace(/<div\s+id="root">[\s\S]*?<\/div>/i, `<div id="root">${fallback503Body}</div>`);
  return html;
}
