import type { APIRoute } from 'astro';
import { languages, notes, projects } from '../content';
import { absolute, languageTag, pathFor } from '../lib/site';
import { xmlEscape, xmlResponse } from '../lib/xml';

export const GET: APIRoute = () => {
  const paths = ['', 'projects', 'posts', 'profile', ...projects.zh.map(project => `projects/${project.slug}`), ...notes.zh.map(note => `posts/${note.slug}`)];
  const entries = paths.flatMap(path => languages.map(lang => {
    const translated = languages.map(other => `<xhtml:link rel="alternate" hreflang="${languageTag(other)}" href="${xmlEscape(absolute(pathFor(other, path)))}"/>`);
    return `<url><loc>${xmlEscape(absolute(pathFor(lang, path)))}</loc>${translated.join('')}<xhtml:link rel="alternate" hreflang="x-default" href="${xmlEscape(absolute(pathFor('zh', path)))}"/></url>`;
  }));
  return xmlResponse(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${entries.join('')}</urlset>`);
};
