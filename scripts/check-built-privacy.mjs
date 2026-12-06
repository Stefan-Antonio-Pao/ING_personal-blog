import { readFile, readdir } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';

const projectRoot = process.cwd();
const outputRoot = join(projectRoot, 'dist');
const siteOrigin = 'https://stefanpao.com';

async function collectHtml(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectHtml(path));
    else if (extname(entry.name) === '.html') files.push(path);
  }
  return files;
}

function external(value) {
  if (!value || value.startsWith('/') || value.startsWith('./') || value.startsWith('../') || value.startsWith('data:')) return false;
  try { return new URL(value, siteOrigin).origin !== siteOrigin; } catch { return true; }
}

const pages = await collectHtml(outputRoot);
const failures = [];
const trackerPatterns = [
  ['Google analytics', /\bgtag\s*\(|googletagmanager|google-analytics\.com/iu],
  ['Meta pixel', /\bfbq\s*\(|connect\.facebook\.net/iu],
  ['cross-site tracker', /hotjar\.com|clarity\.ms|segment\.com\/analytics/iu],
  ['Cookie write', /document\.cookie\s*=/u],
];

for (const page of pages) {
  const html = await readFile(page, 'utf8');
  const activeAssets = [
    ...html.matchAll(/<(?:script|iframe|img|audio|video|source)\b[^>]*\bsrc=["']([^"']+)["']/giu),
    ...html.matchAll(/<link\b(?=[^>]*\brel=["'][^"']*(?:stylesheet|preload|modulepreload|icon)[^"']*["'])[^>]*\bhref=["']([^"']+)["']/giu),
  ];
  for (const match of activeAssets) {
    if (external(match[1])) failures.push(`${relative(projectRoot, page)} loads third-party asset ${match[1]}`);
  }
  for (const [label, pattern] of trackerPatterns) {
    pattern.lastIndex = 0;
    if (pattern.test(html)) failures.push(`${relative(projectRoot, page)} contains ${label}`);
  }
  if (/dist\/(?:zh|en)\//u.test(page) && !/data-analytics-enabled=["'](?:true|false)["']/u.test(html)) {
    failures.push(`${relative(projectRoot, page)} lacks an explicit analytics state`);
  }
}

if (failures.length) {
  console.error('Built privacy check failed:\n');
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Built privacy check passed (${pages.length} HTML files, no third-party runtime assets or known trackers).`);
}
