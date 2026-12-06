import type { APIRoute } from 'astro';
import { buildRss } from '../../lib/discovery';
import { languages, type Language } from '../../i18n/ui';

export function getStaticPaths() {
  return languages.map((language) => ({ params: { lang: language }, props: { language } }));
}

export const GET: APIRoute = async ({ props, site }) => {
  const language = props.language as Language;
  return new Response(await buildRss(language, site!, `/${language}/feed.xml`), {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
};
