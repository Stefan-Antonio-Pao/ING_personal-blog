import type { APIRoute } from 'astro';
import { buildRss } from '../lib/discovery';

export const GET: APIRoute = async ({ site }) => new Response(
  await buildRss('zh', site!, '/feed.xml'),
  { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } },
);
