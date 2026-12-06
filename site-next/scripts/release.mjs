import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rename, rm, utimes, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gzipSync } from 'node:zlib';
import { parse } from 'parse5';
import { legacyRoutes } from '../src/lib/legacy-routes.mjs';

const siteRoot = fileURLToPath(new URL('../', import.meta.url));
const dist = join(siteRoot, 'dist');
const output = join(siteRoot, 'output');
const origin = 'https://stefanpao.com';
const languages = ['zh', 'en'];
const sections = ['', 'projects/', 'posts/', 'profile/'];
const requiredAssets = new Set([
  'robots.txt', 'sitemap.xml', 'feed.xml', 'favicon.svg',
  ...languages.flatMap(lang => [lang + '/feed.xml', 'downloads/resume/stefan-pao-resume-' + lang + '.pdf']),
]);
const approvedAsset = /^(?:_astro|images|media|scripts)\/[a-z\d_./-]+\.(?:avif|css|gif|ico|jpe?g|js|mjs|mp3|mp4|ogg|png|svg|webm|webp|woff2)$/i;
const assetExtension = /\.(?:avif|gif|ico|jpe?g|png|svg|webp)$/i;
const errors = [];
const require = (test, detail) => { if (!test) errors.push(detail); };
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const digest = bytes => createHash('sha256').update(bytes).digest('base64');
const compressed = bytes => gzipSync(bytes, { level: 9 }).length;
const decode = text => text.replace(/&amp;|&#38;|&quot;|&#34;|&#39;|&apos;/g, match => ({
  '&amp;': '&', '&#38;': '&', '&quot;': '"', '&#34;': '"', '&#39;': "'", '&apos;': "'",
})[match]);

async function filesIn(root, directory = root) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await filesIn(root, path));
    else if (entry.isFile()) files.push(relative(root, path));
    else throw new Error('Expected a regular file: ' + path);
  }
  return files.sort();
}

function readTags(html) {
  const tags = [];
  function visit(node) {
    const location = node.sourceCodeLocation;
    if (node.tagName && location?.startTag) {
      const type = node.tagName.toLowerCase();
      const attrs = Object.fromEntries(node.attrs.map(({ prefix, name, value }) => [prefix ? `${prefix}:${name}` : name, value]));
      const contents = type === 'script' || type === 'style'
        ? html.slice(location.startTag.endOffset, location.endTag?.startOffset ?? location.endOffset)
        : undefined;
      tags.push({ type, attrs, contents, offset: location.startOffset });
    }
    for (const child of node.childNodes ?? []) visit(child);
    if (node.content) visit(node.content);
  }
  visit(parse(html, { scriptingEnabled: false, sourceCodeLocationInfo: true }));
  return tags.sort((first, second) => first.offset - second.offset);
}

function routeFor(file) {
  return file === 'index.html' ? '/' : '/' + file.replace(/index\.html$/, '');
}

function fileFor(path, files) {
  if (path.endsWith('/')) return path.slice(1) + 'index.html';
  const name = path.slice(1);
  return files.has(name) ? name : name + '/index.html';
}

function localTarget(value, parentRoute, files, source, { sameOrigin = false } = {}) {
  let url;
  if (!value) return;
  try {
    url = new URL(value, origin + parentRoute);
  } catch {
    require(false, source + ': invalid URL ' + value);
    return;
  }
  if (url.origin !== origin) {
    require(!sameOrigin && ['https:', 'mailto:', 'tel:'].includes(url.protocol), source + ': disallowed URL ' + value);
    return;
  }
  const target = fileFor(decodeURIComponent(url.pathname), files);
  require(files.has(target), source + ': missing ' + value);
  return files.has(target) ? { file: target, hash: url.hash } : undefined;
}

function inspectPolicy(tags, source) {
  const csp = tags.find(tag => tag.type === 'meta' && tag.attrs['http-equiv']?.toLowerCase() === 'content-security-policy');
  require(Boolean(csp), source + ': missing content security policy');
  const policy = new Map((csp?.attrs.content ?? '').split(';').map(part => part.trim().split(/\s+/))
    .filter(([directive]) => directive).map(([directive, ...tokens]) => [directive, tokens]));
  const scripts = policy.get('script-src') ?? policy.get('default-src') ?? [];
  const styles = policy.get('style-src') ?? policy.get('default-src') ?? [];
  require(scripts.every(token => token === "'self'" || token === "'none'" || /^'sha256-[\w+/]{43}='$/.test(token)), source + ': unsafe script policy');
  require(styles.every(token => token === "'self'" || token === "'none'" || /^'sha256-[\w+/]{43}='$/.test(token)), source + ': unsafe style policy');
  require(policy.get('object-src')?.includes("'none'"), source + ': object-src must be disabled');
  require(Boolean(policy.get('base-uri')?.some(value => value === "'self'" || value === "'none'")), source + ': uncontrolled base URI');
  const firstAsset = tags.findIndex(tag => tag.type === 'script' || tag.type === 'style' || tag.attrs.rel === 'stylesheet');
  require(firstAsset === -1 || tags.indexOf(csp) < firstAsset, source + ': content security policy must precede assets');
  for (const { type, attrs, contents } of tags) {
    if (type === 'script' && !attrs.src) {
      require(scripts.includes("'sha256-" + digest(contents) + "'"), source + ': unhashed inline script');
    }
    if (type === 'style') {
      require(styles.includes("'sha256-" + digest(contents) + "'"), source + ': unhashed inline style');
    }
  }
  require(!tags.some(tag => Object.keys(tag.attrs).some(key => /^on[a-z]/i.test(key))), source + ': inline event handler');
  require(tags.every(tag => tag.type !== 'iframe'), source + ': third-party frame in static output');
}

function readPublishedNotes(files) {
  function readFeed(file, lang) {
    const xml = files.get(file)?.toString() ?? '';
    require(/<rss\b[\s\S]+<channel>[\s\S]+<\/channel>[\s\S]*<\/rss>/.test(xml), file + ': invalid RSS');
    const items = [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/g)];
    require(items.length === [...xml.matchAll(/<item[\s>]/g)].length, file + ': invalid item element');
    const expectedLink = origin + '/' + lang + '/posts/';
    const entries = [];
    for (const [, item] of items) {
      const link = decode(item.match(/<link>([^<]+)<\/link>/)?.[1] ?? '');
      const slug = link.slice(expectedLink.length);
      const guid = decode(item.match(/<guid>([^<]+)<\/guid>/)?.[1] ?? '');
      require(link.startsWith(expectedLink) && /^[a-z\d]+(?:-[a-z\d]+)*\/$/.test(slug) && guid === link,
        file + ': invalid published note URL ' + link);
      if (link.startsWith(expectedLink) && /^[a-z\d]+(?:-[a-z\d]+)*\/$/.test(slug)) entries.push(slug.slice(0, -1));
    }
    require(new Set(entries).size === entries.length, file + ': duplicate item URLs');
    return entries.sort();
  }
  const zh = readFeed('zh/feed.xml', 'zh');
  const en = readFeed('en/feed.xml', 'en');
  readFeed('feed.xml', 'zh');
  require(en.join('\n') === zh.join('\n'), 'Localized RSS feeds must represent paired note slugs.');
  const rootFeed = files.get('feed.xml')?.toString() ?? '';
  const zhFeed = files.get('zh/feed.xml')?.toString() ?? '';
  require(rootFeed.replace(/(href=["'])https:\/\/stefanpao\.com\/feed\.xml(["'])/, '$1' + origin + '/zh/feed.xml$2') === zhFeed,
    'Root feed must represent the same content as the Chinese feed.');
  return { zh, en };
}

async function readPublishedProjects() {
  const content = join(siteRoot, 'src/content');
  let source;
  try {
    source = await readFile(join(content, 'studio-projects.json'), 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    source = await readFile(join(content, 'projects-data.json'), 'utf8');
  }
  const records = JSON.parse(source);
  const projectSlugs = {};
  for (const lang of languages) {
    const entries = records?.[lang];
    if (!Array.isArray(entries)) throw new Error('Missing project records for ' + lang);
    const slugs = entries.filter(row => row.publicationStatus === 'published' && row.disclosure === 'public')
      .map(({ slug }) => slug).sort();
    require(slugs.every(slug => typeof slug === 'string' && /^[a-z\d]+(?:-[a-z\d]+)*$/.test(slug)),
      lang + ': invalid published project slug');
    require(new Set(slugs).size === slugs.length, lang + ': duplicate published project slug');
    projectSlugs[lang] = slugs;
  }
  require(projectSlugs.zh.join('\n') === projectSlugs.en.join('\n'), 'Localized projects must have paired slugs.');
  return projectSlugs;
}

async function checkBuiltSite() {
  let paths;
  try {
    paths = await filesIn(dist);
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error('Build site-next/dist first with npm run build.');
    throw error;
  }
  const files = new Map(await Promise.all(paths.map(async path => [path, await readFile(join(dist, path))])));
  const notes = readPublishedNotes(files);
  const projects = await readPublishedProjects();
  const canonicalPages = new Set(languages.flatMap(lang => [
    ...sections,
    ...projects[lang].map(slug => 'projects/' + slug + '/'),
    ...notes[lang].map(slug => 'posts/' + slug + '/'),
  ].map(path => '/' + lang + '/' + path)));
  const expectedHtml = new Set(['index.html', '404.html', ...[...canonicalPages, ...Object.keys(legacyRoutes)]
    .map(path => path.slice(1) + 'index.html')]);
  for (const path of [...expectedHtml, ...requiredAssets]) require(files.has(path), 'Missing output: ' + path);
  for (const path of paths) {
    require(expectedHtml.has(path) || requiredAssets.has(path) || approvedAsset.test(path), 'Unapproved output: ' + path);
    require(!/(^|\/)(?:\.[^/]*|private|drafts?|studio|node_modules)(?:\/|$)/.test(path), 'Private path in output: ' + path);
  }
  const tagIndex = new Map(paths.filter(path => path.endsWith('.html')).map(path => [path, readTags(files.get(path).toString())]));
  const pages = {};
  for (const [file, tags] of tagIndex) {
    const route = routeFor(file);
    const ids = tags.flatMap(tag => tag.attrs.id ? [tag.attrs.id] : []);
    require(new Set(ids).size === ids.length, file + ': duplicate element ID');
    inspectPolicy(tags, file);
    const originLink = tags.find(tag => tag.type === 'link' && tag.attrs.rel === 'canonical')?.attrs.href;
    if (canonicalPages.has(route)) {
      const chinese = route.replace(/^\/en\//, '/zh/');
      const english = route.replace(/^\/zh\//, '/en/');
      const alternates = new Map(tags.filter(tag => tag.attrs.hreflang && tag.attrs.rel === 'alternate')
        .map(tag => [tag.attrs.hreflang, tag.attrs.href]));
      require(originLink === origin + route &&
        alternates.get('zh-CN') === origin + chinese && alternates.get('en') === origin + english &&
        alternates.get('x-default') === origin + chinese, file + ': incorrect canonical or language alternates');
    }
    const redirect = legacyRoutes[route];
    if (redirect || file === '404.html') {
      require(tags.some(tag => tag.attrs.name === 'robots' && /\bnoindex\b/.test(tag.attrs.content)), file + ': missing noindex');
    }
    if (redirect) {
      const target = new URL(redirect, origin);
      require(originLink === origin + target.pathname && tags.some(tag => tag.type === 'a' && tag.attrs.href === redirect),
        file + ': incorrect legacy target ' + redirect);
    }

    const css = new Set();
    const js = new Set();
    const images = new Set();
    for (const { type, attrs } of tags) {
      for (const key of ['href', 'src', 'poster', 'action', 'data-src']) {
        const sameOrigin = key !== 'href' || type === 'link';
        const resource = localTarget(attrs[key], route, files, file, { sameOrigin });
        if (!resource) continue;
        const asset = resource.file;
        if (attrs.rel === 'stylesheet' && key === 'href') css.add(asset);
        if ((type === 'script' && key === 'src') || attrs.rel === 'modulepreload') js.add(asset);
        if ((type === 'img' || key === 'poster') && attrs.loading !== 'lazy') images.add(asset);
        if (resource.hash && tagIndex.has(asset)) {
          const id = decodeURIComponent(resource.hash.slice(1));
          require(tagIndex.get(asset).some(tag => tag.attrs.id === id), file + ': missing anchor ' + attrs[key]);
        }
      }
      if (attrs.srcset) {
        for (const candidate of attrs.srcset.split(',')) {
          localTarget(candidate.trim().split(/\s+/, 1)[0], route, files, file, { sameOrigin: true });
        }
      }
      if (type === 'meta' && attrs.property === 'og:image') {
        localTarget(attrs.content, route, files, file, { sameOrigin: true });
      }
      if (type === 'meta' && attrs['http-equiv']?.toLowerCase() === 'refresh') {
        localTarget(attrs.content.split(/url\s*=/i)[1], route, files, file, { sameOrigin: true });
      }
    }
    for (const file of css) {
      for (const match of files.get(file).toString().matchAll(/url\(\s*['"]?([^'")\s]+)['"]?\s*\)/gi)) {
        if (match[1].startsWith('#')) continue;
        const asset = localTarget(match[1], '/' + file, files, file, { sameOrigin: true })?.file;
        if (asset && assetExtension.test(asset)) images.add(asset);
        if (asset?.endsWith('.css')) css.add(asset);
      }
    }
    for (const file of js) {
      const script = files.get(file).toString();
      for (const match of script.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["']((?:\.{1,2}\/|\/)[^"']+\.m?js)["']/g)) {
        const asset = localTarget(match[1], '/' + file, files, file, { sameOrigin: true })?.file;
        if (asset) js.add(asset);
      }
      for (const match of script.matchAll(/["'](\/images\/[a-z\d_./-]+)["']/gi)) {
        const asset = localTarget(match[1], '/' + file, files, file, { sameOrigin: true })?.file;
        if (asset && assetExtension.test(asset)) images.add(asset);
      }
    }
    const size = {
      css: [...css].reduce((count, name) => count + compressed(files.get(name)), 0),
      js: [...js].reduce((count, name) => count + compressed(files.get(name)), 0),
      images: [...images].reduce((count, name) => count + files.get(name).length, 0),
    };
    require(size.css <= 18 * 1024, file + ': exceeds the 18 KiB gzip CSS budget');
    require(size.js <= 12 * 1024, file + ': exceeds the 12 KiB gzip JS budget');
    require(size.images <= 220 * 1024, file + ': exceeds the 220 KiB eager image and CSS imagery budget');
    if (canonicalPages.has(route)) pages[route] = size;
  }

  const sitemap = files.get('sitemap.xml')?.toString() ?? '';
  const listed = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => decode(match[1])));
  require([...canonicalPages].every(path => listed.has(origin + path)) &&
    [...listed].every(url => url === origin + '/' || (url.startsWith(origin) && canonicalPages.has(url.slice(origin.length)))),
  'Sitemap must include the localized pages and published project and note routes.');
  require(files.get('robots.txt')?.toString().includes('Sitemap: ' + origin + '/sitemap.xml'), 'robots.txt: missing sitemap');
  for (const file of [...requiredAssets].filter(path => path.endsWith('.pdf'))) {
    require(files.get(file)?.subarray(0, 5).toString() === '%PDF-', file + ': invalid PDF');
  }
  if (errors.length) throw new Error(errors.join('\n'));
  return { files, pages, projects, notes, htmlCount: expectedHtml.size };
}

function nginxAliases() {
  const lines = ['# Generated from src/lib/legacy-routes.mjs. Include from the HTTPS server block.', ''];
  for (const [path, target] of Object.entries(legacyRoutes)) {
    const [targetPath, fragment] = target.split('#');
    for (const oldPath of [path, path.slice(0, -1), path + 'index.html']) {
      lines.push('location = ' + oldPath + ' {');
      if (targetPath.includes('?')) {
        lines.push('    if ($args != "") { return 301 "' + targetPath + '&$args"; }', '    return 301 "' + targetPath + '";');
      } else {
        lines.push('    return 301 "' + targetPath + '$is_args$args' + (fragment ? '#' + fragment : '') + '";');
      }
      lines.push('}', '');
    }
  }
  return lines.join('\n');
}

async function fingerprintSources() {
  const directories = ['src', 'public', 'scripts', 'deploy'];
  const files = ['package.json', 'package-lock.json', 'astro.config.mjs', 'tsconfig.json',
    ...(await Promise.all(directories.map(async directory =>
      (await filesIn(join(siteRoot, directory))).map(name => directory + '/' + name)))).flat(),
  ].sort();
  const checksums = await Promise.all(files.map(async file => hash(await readFile(join(siteRoot, file))) + '  ' + file));
  return hash(checksums.join('\n') + '\n');
}

async function packageRelease(files, pages, projects, notes) {
  const sourceSha256 = await fingerprintSources();
  const checksums = [...files].map(([file, bytes]) => hash(bytes) + '  ' + file).join('\n') + '\n';
  const treeSha256 = hash(checksums);
  const candidate = join(output, 'candidate-' + hash(sourceSha256 + treeSha256).slice(0, 16));
  await mkdir(output, { recursive: true });
  const temporary = await mkdtemp(join(output, '.candidate-'));
  try {
    const payload = join(temporary, 'payload');
    for (const [file, bytes] of files) {
      const path = join(payload, file);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, bytes, { mode: 0o644 });
      await utimes(path, 0, 0);
    }
    const tar = promisify(execFile);
    const { stdout } = await tar('tar', ['-cf', '-', '--format', 'ustar', '-C', payload, ...files.keys()],
      { encoding: 'buffer', maxBuffer: 64 * 1024 * 1024 });
    const archive = gzipSync(stdout, { level: 9 });
    const manifest = {
      site: origin, sourceSha256, treeSha256, releaseSha256: hash(archive),
      legacySourceCommit: 'fa4ec1ad37227caf57f3b644eaa73412edb78e3f',
      projects,
      notes,
      aliases: legacyRoutes,
      budgets: pages,
      files: files.size,
    };
    await rm(payload, { recursive: true });
    const results = new Map([
      ['release.tar.gz', archive],
      ['release-files.sha256', Buffer.from(checksums)],
      ['release.tar.gz.sha256', Buffer.from(manifest.releaseSha256 + '  release.tar.gz\n')],
      ['release-manifest.json', Buffer.from(JSON.stringify(manifest, null, 2) + '\n')],
      ['legacy-nginx.conf', Buffer.from(nginxAliases())],
    ]);
    for (const [file, bytes] of results) await writeFile(join(temporary, file), bytes);
    try {
      await rename(temporary, candidate);
    } catch (error) {
      if (!['ENOTEMPTY', 'EEXIST'].includes(error.code)) throw error;
      // A repeat with the same source and built tree should be byte-for-byte identical.
      for (const [file, bytes] of results) {
        if (!(await readFile(join(candidate, file))).equals(bytes)) throw new Error('Different artifact at ' + candidate + '/' + file);
      }
    }
    console.log(candidate);
    console.log(manifest.releaseSha256 + '  release.tar.gz');
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}

const command = process.argv[2] ?? 'check';
if (!['check', 'package'].includes(command)) throw new Error('Usage: node scripts/release.mjs [check|package]');
const { files, pages, projects, notes, htmlCount } = await checkBuiltSite();
console.log('Verified ' + htmlCount + ' HTML pages, ' + (projects.zh.length + projects.en.length) +
  ' project details, ' + Object.keys(legacyRoutes).length + ' legacy aliases, ' +
  (notes.zh.length + notes.en.length) + ' localized notes, and ' + files.size + ' files.');
for (const section of ['', 'projects/', 'posts/', 'profile/']) {
  const route = '/zh/' + section;
  const sizes = pages[route];
  console.log(route + ' CSS ' + (sizes.css / 1024).toFixed(1) + ' KiB gzip, JS ' +
    (sizes.js / 1024).toFixed(1) + ' KiB gzip, images ' + (sizes.images / 1024).toFixed(1) + ' KiB');
}
if (command === 'package') await packageRelease(files, pages, projects, notes);
