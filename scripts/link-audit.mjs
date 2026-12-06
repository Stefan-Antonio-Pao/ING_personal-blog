import { access, readFile, readdir } from 'node:fs/promises';
import { extname, join, normalize, relative, resolve, sep } from 'node:path';

const defaultSiteOrigin = 'https://stefanpao.com';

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

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

function decodeAttribute(value) {
  return value.replaceAll('&amp;', '&').replaceAll('&#38;', '&').trim();
}

function anchorExists(html, hash) {
  if (!hash) return true;
  const id = decodeURIComponent(hash.slice(1)).replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
  return new RegExp(`(?:id|name)=["']${id}["']`, 'u').test(html);
}

function sourceRoute(outputRoot, page) {
  const source = relative(outputRoot, page).split(sep).join('/');
  if (source === 'index.html') return '/';
  if (source.endsWith('/index.html')) return `/${source.slice(0, -'index.html'.length)}`;
  return `/${source.replace(/\.html$/u, '')}`;
}

function issue(kind, source, sourceRouteValue, target, message) {
  return { kind, source, sourceRoute: sourceRouteValue, target, message };
}

export async function auditBuiltLinks({
  projectRoot = process.cwd(),
  outputRoot = resolve(projectRoot, 'dist'),
  siteOrigin = defaultSiteOrigin,
} = {}) {
  const resolvedProjectRoot = resolve(projectRoot);
  const resolvedOutputRoot = resolve(outputRoot);
  const insideOutput = (path) => {
    const value = normalize(path);
    return value === resolvedOutputRoot || value.startsWith(`${resolvedOutputRoot}${sep}`);
  };
  const pages = await collectHtml(resolvedOutputRoot);
  const issues = [];
  const htmlCache = new Map();
  let checkedReferences = 0;

  for (const page of pages) {
    const html = await readFile(page, 'utf8');
    htmlCache.set(page, html);
    const source = relative(resolvedProjectRoot, page).split(sep).join('/');
    const route = sourceRoute(resolvedOutputRoot, page);
    const attributes = html.matchAll(/\b(?:href|src)=["']([^"'<>]+)["']/gu);
    for (const match of attributes) {
      const raw = decodeAttribute(match[1]);
      if (!raw) continue;
      if (raw.startsWith('#')) {
        checkedReferences += 1;
        try {
          if (!anchorExists(html, raw)) issues.push(issue('missing-anchor', source, route, raw, `missing anchor ${raw}`));
        } catch {
          issues.push(issue('invalid-encoding', source, route, raw, `invalid encoding ${raw}`));
        }
        continue;
      }
      if (/^(?:mailto:|tel:|data:|blob:|javascript:)/iu.test(raw) || raw.startsWith('//')) continue;

      let url;
      try {
        url = new URL(raw, siteOrigin);
      } catch {
        checkedReferences += 1;
        issues.push(issue('invalid-url', source, route, raw, `invalid URL ${raw}`));
        continue;
      }
      if (url.origin !== siteOrigin) continue;
      checkedReferences += 1;

      let pathname;
      try {
        pathname = decodeURIComponent(url.pathname);
      } catch {
        issues.push(issue('invalid-encoding', source, route, raw, `invalid encoding ${raw}`));
        continue;
      }
      const relativePath = pathname.replace(/^\/+/, '');
      const direct = resolve(resolvedOutputRoot, relativePath);
      if (!insideOutput(direct)) {
        issues.push(issue('escaped-root', source, route, raw, `escaped output root ${raw}`));
        continue;
      }

      const candidates = pathname.endsWith('/')
        ? [join(direct, 'index.html')]
        : extname(pathname)
          ? [direct]
          : [direct, join(direct, 'index.html')];
      const target = (await Promise.all(candidates.map(async (candidate) => await exists(candidate) ? candidate : null))).find(Boolean);
      if (!target) {
        issues.push(issue('missing-target', source, route, raw, `missing ${raw}`));
        continue;
      }
      if (url.hash && extname(target) === '.html') {
        const targetHtml = htmlCache.get(target) ?? await readFile(target, 'utf8');
        htmlCache.set(target, targetHtml);
        try {
          if (!anchorExists(targetHtml, url.hash)) issues.push(issue('missing-anchor', source, route, raw, `missing anchor ${raw}`));
        } catch {
          issues.push(issue('invalid-encoding', source, route, raw, `invalid encoding ${raw}`));
        }
      }
    }
  }

  const deduplicatedIssues = [...new Map(
    issues.map((entry) => [`${entry.kind}\u0000${entry.source}\u0000${entry.target}`, entry]),
  ).values()];
  return {
    pages: pages.length,
    checkedReferences,
    issues: deduplicatedIssues,
  };
}

export function formatLinkIssue(entry) {
  return `${entry.source} -> ${entry.message}`;
}
