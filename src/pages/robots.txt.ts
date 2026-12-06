import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => new Response(
  [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /private/',
    'Disallow: /admin/',
    `Sitemap: ${new URL('/sitemap.xml', site!).href}`,
    '',
  ].join('\n'),
  { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
);
