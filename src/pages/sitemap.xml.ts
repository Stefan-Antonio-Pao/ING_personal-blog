import type { APIRoute } from 'astro';
import { buildSitemap } from '../lib/discovery';

export const GET: APIRoute = async ({ site }) => new Response(
  await buildSitemap(site!),
  { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
);
