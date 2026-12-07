import {
  fetchLiveSeoDataset,
  getCanonicalBaseUrl,
  hasUnrecoveredCriticalFailure,
  isSliceAvailable
} from '../src/seo/siteDataFetcher';
import { buildLlmsTxt } from '../src/seo/seoGenerators';
import { PROBLEM_QA_ITEMS } from '../src/data/problemQaData';
import { INITIAL_SERVICES } from '../src/utils/servicesStore';
import { INITIAL_BLOG_POSTS } from '../src/utils/blogStore';
import { DEFAULT_SERVICE_ZONES, DEFAULT_ZONE_AREAS } from '../src/services/zoneContentService';

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.status(405).send('Method not allowed');
  }

  try {
    const dataset = await fetchLiveSeoDataset();
    const isDegraded =
      Boolean(dataset.status.usedLastKnownGood) ||
      hasUnrecoveredCriticalFailure(dataset.status, [
        'siteSettings',
        'zones',
        'areas',
        'services',
        'blogPosts'
      ]);

    const baseUrl = getCanonicalBaseUrl();
    const services =
      dataset.status.configured && isSliceAvailable(dataset.status, 'services') && dataset.services.length > 0
        ? dataset.services
        : INITIAL_SERVICES;
    const zones =
      dataset.status.configured && isSliceAvailable(dataset.status, 'zones') && dataset.zones.length > 0
        ? dataset.zones
        : DEFAULT_SERVICE_ZONES;
    const areas =
      dataset.status.configured && isSliceAvailable(dataset.status, 'areas') && dataset.areas.length > 0
        ? dataset.areas
        : DEFAULT_ZONE_AREAS;
    const articles =
      dataset.status.configured && isSliceAvailable(dataset.status, 'blogPosts')
        ? dataset.blogPosts
        : INITIAL_BLOG_POSTS.filter(p => p.published !== false);

    const txt = buildLlmsTxt({
      baseUrl,
      siteConfig: dataset.siteConfig,
      services,
      zones,
      areas,
      articles,
      caseStudies: dataset.caseStudies,
      qaItems: PROBLEM_QA_ITEMS
    });

    const cacheValue = isDegraded
      ? 'public, max-age=0, s-maxage=15'
      : 'public, max-age=0, s-maxage=60, stale-while-revalidate=300';

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    if (dataset.status.usedLastKnownGood) {
      res.setHeader('X-Content-Source', 'last-known-good');
    } else if (isDegraded) {
      res.setHeader('X-Content-Source', 'fallback-snapshot');
    }
    res.setHeader('Cache-Control', cacheValue);
    res.setHeader('CDN-Cache-Control', cacheValue);
    res.setHeader('Vercel-CDN-Cache-Control', cacheValue);

    if (req.method === 'HEAD') {
      return res.status(200).end();
    }
    return res.status(200).send(txt);
  } catch (err: any) {
    console.error('[api/llms] Failed generating dynamic llms.txt:', err?.message || err);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).send('Unable to generate llms.txt');
  }
}
