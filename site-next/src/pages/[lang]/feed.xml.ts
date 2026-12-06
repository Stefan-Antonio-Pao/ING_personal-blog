import type { APIRoute } from 'astro';
import { languages, type Lang } from '../../content';
import { rss } from '../../lib/xml';

export const getStaticPaths = () => languages.map(lang => ({ params: { lang }, props: { lang } }));
export const GET: APIRoute<{ lang: Lang }> = ({ props, url }) => rss(props.lang, url.pathname);
