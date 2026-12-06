import type { APIRoute } from 'astro';
import { rss } from '../lib/xml';

export const GET: APIRoute = ({ url }) => rss('zh', url.pathname);
