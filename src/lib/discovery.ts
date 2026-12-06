import type { Language } from '../i18n/ui';
import { getArchiveRecords } from './archive';
import { getTopicSummaries } from './topics';

const fixedRoutes = [
  '', 'projects/', 'writing/', 'gallery/', 'profile/', 'research/', 'now/',
  'timeline/', 'library/', 'lab/', 'archive/', 'topics/', 'contact/',
  'privacy/', 'colophon/', 'changelog/',
];

function escapeXml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export async function buildRss(language: Language, site: URL, selfPath: string) {
  const records = await getArchiveRecords(language);
  const title = language === 'zh' ? 'Stefan Pao｜深夜档案馆' : 'Stefan Pao | The Nocturnal Archive';
  const description = language === 'zh'
    ? '项目、写作、画廊与书架的公开更新。'
    : 'Public updates across projects, writing, gallery, and library.';
  const home = new URL(`/${language}/`, site).href;
  const self = new URL(selfPath, site).href;
  const lastBuildDate = records[0]?.date.toUTCString() ?? new Date('2026-07-23T00:00:00Z').toUTCString();
  const items = records.map((record) => {
    const url = new URL(record.href, site).href;
    return `<item><title>${escapeXml(record.title)}</title><link>${escapeXml(url)}</link><guid isPermaLink="true">${escapeXml(url)}</guid><description>${escapeXml(record.summary)}</description><category>${escapeXml(record.kind)}</category><pubDate>${record.date.toUTCString()}</pubDate></item>`;
  }).join('');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${escapeXml(title)}</title><link>${escapeXml(home)}</link><description>${escapeXml(description)}</description><language>${language === 'zh' ? 'zh-CN' : 'en'}</language><lastBuildDate>${lastBuildDate}</lastBuildDate><atom:link href="${escapeXml(self)}" rel="self" type="application/rss+xml"/>${items}</channel></rss>`;
}

export async function buildSitemap(site: URL) {
  const urls = new Map<string, Date | null>();
  for (const language of ['zh', 'en'] as const) {
    fixedRoutes.forEach((route) => urls.set(new URL(`/${language}/${route}`, site).href, null));
    const records = await getArchiveRecords(language);
    records.forEach((record) => {
      const url = new URL(record.href, site);
      url.hash = '';
      const previous = urls.get(url.href);
      if (!previous || record.date > previous) urls.set(url.href, record.date);
    });
    const topics = await getTopicSummaries(language);
    topics.forEach((topic) => {
      urls.set(new URL(`/${language}/topics/${topic.definition.key}/`, site).href, topic.latest);
    });
  }

  const entries = [...urls.entries()].sort(([left], [right]) => left.localeCompare(right)).map(([url, date]) => (
    `<url><loc>${escapeXml(url)}</loc>${date ? `<lastmod>${date.toISOString().slice(0, 10)}</lastmod>` : ''}</url>`
  )).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</urlset>`;
}
