import { notes, type Lang } from '../content';
import { copyFor } from '../content/page-copy';
import { absolute, languageTag, pathFor } from './site';

export const xmlEscape = (value: string) => value.replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
})[character] ?? character);
export const xmlResponse = (body: string, contentType = 'application/xml') => new Response(
  `<?xml version="1.0" encoding="UTF-8"?>\n${body}\n`,
  { headers: { 'Content-Type': `${contentType}; charset=utf-8` } },
);

export function rss(lang: Lang, pathname: string) {
  const t = copyFor(lang);
  const items = notes[lang].map(note => {
    const url = xmlEscape(absolute(pathFor(lang, `posts/${note.slug}`)));
    return `<item><title>${xmlEscape(note.title)}</title><link>${url}</link><guid>${url}</guid><description>${xmlEscape(note.summary)}</description><pubDate>${new Date(note.date).toUTCString()}</pubDate></item>`;
  });
  return xmlResponse(
    `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${xmlEscape(`${t('site.author')} · ${t('site.name')}`)}</title><link>${absolute(pathFor(lang, 'posts'))}</link><description>${xmlEscape(t('site.name'))}</description><language>${languageTag(lang)}</language><atom:link href="${xmlEscape(absolute(pathname))}" rel="self" type="application/rss+xml"/>${items.join('')}</channel></rss>`,
    'application/rss+xml',
  );
}
