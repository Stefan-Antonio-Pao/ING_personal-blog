import { readFile, readdir, stat } from 'node:fs/promises';
import { extname, join, relative, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const projectRoot = process.cwd();
const outputRoot = join(projectRoot, 'dist');
const limits = {
  html: 64 * 1024,
  cssFile: 96 * 1024,
  cssTotal: 281 * 1024,
  jsFile: 64 * 1024,
  jsTotal: 110 * 1024,
  fontTotal: 72 * 1024,
  pageCss: 128 * 1024,
  pageCssGzip: 28 * 1024,
  pageJs: 72 * 1024,
  pageJsGzip: 24 * 1024,
};

async function collect(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const groups = await Promise.all(entries.map(async (entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? collect(path) : [{ path, size: (await stat(path)).size, extension: extname(entry.name).toLowerCase() }];
  }));
  return groups.flat();
}

const files = await collect(outputRoot);
const groups = {
  css: files.filter((file) => file.extension === '.css'),
  js: files.filter((file) => file.extension === '.js'),
  html: files.filter((file) => file.extension === '.html'),
  fonts: files.filter((file) => ['.woff', '.woff2'].includes(file.extension)),
};
const total = (items) => items.reduce((sum, item) => sum + item.size, 0);
const failures = [];
for (const file of groups.html) if (file.size > limits.html) failures.push(`${relative(projectRoot, file.path)} exceeds HTML budget: ${file.size}`);
for (const file of groups.css) if (file.size > limits.cssFile) failures.push(`${relative(projectRoot, file.path)} exceeds CSS file budget: ${file.size}`);
for (const file of groups.js) if (file.size > limits.jsFile) failures.push(`${relative(projectRoot, file.path)} exceeds JS file budget: ${file.size}`);
if (total(groups.css) > limits.cssTotal) failures.push(`Total CSS exceeds budget: ${total(groups.css)}`);
if (total(groups.js) > limits.jsTotal) failures.push(`Total JS exceeds budget: ${total(groups.js)}`);
if (total(groups.fonts) > limits.fontTotal) failures.push(`Total fonts exceed budget: ${total(groups.fonts)}`);

const sourceCache = new Map();
async function source(path) {
  if (!sourceCache.has(path)) sourceCache.set(path, await readFile(path, 'utf8'));
  return sourceCache.get(path);
}
const attribute = (tag, name) => tag.match(new RegExp(`\\b${name}=["']([^"']*)["']`, 'iu'))?.[1];
const localPath = (url) => resolve(outputRoot, `.${new URL(url, 'https://stefanpao.com').pathname}`);
// Follow static module imports. Dynamic import() remains an on-demand cost.
async function scriptClosure(path, visited) {
  if (visited.has(path)) return;
  visited.add(path);
  const code = await source(path);
  for (const match of code.matchAll(/\b(?:import|export)\s*(?:[^"'();]*?\bfrom\s*)?["']([^"']+)["']/gu)) {
    if (!match[1].startsWith('.') && !match[1].startsWith('/')) continue;
    const dependency = match[1].startsWith('/') ? localPath(match[1]) : resolve(path, '..', match[1]);
    await scriptClosure(dependency, visited);
  }
}
const byteSize = (text) => Buffer.byteLength(text);
const compressedSize = (text) => gzipSync(text).length;
const pages = [];
for (const file of groups.html) {
  const html = await source(file.path);
  const cssPaths = new Set();
  const jsPaths = new Set();
  const inlineCss = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/giu)].map((match) => match[1]);
  const inlineJs = [];
  for (const match of html.matchAll(/<link\b[^>]*>/giu)) {
    if (attribute(match[0], 'rel') === 'stylesheet') cssPaths.add(localPath(attribute(match[0], 'href')));
  }
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/giu)) {
    if (attribute(match[1], 'type') === 'application/ld+json') continue;
    const src = attribute(match[1], 'src');
    if (src) await scriptClosure(localPath(src), jsPaths);
    else inlineJs.push(match[2]);
  }
  const css = [...await Promise.all([...cssPaths].map(source)), ...inlineCss];
  const js = [...await Promise.all([...jsPaths].map(source)), ...inlineJs];
  const page = {
    path: relative(outputRoot, file.path),
    css: css.reduce((sum, text) => sum + byteSize(text), 0),
    cssGzip: css.reduce((sum, text) => sum + compressedSize(text), 0),
    js: js.reduce((sum, text) => sum + byteSize(text), 0),
    jsGzip: js.reduce((sum, text) => sum + compressedSize(text), 0),
  };
  for (const key of ['css', 'cssGzip', 'js', 'jsGzip']) {
    const limit = limits[`page${key[0].toUpperCase()}${key.slice(1)}`];
    if (page[key] > limit) failures.push(`${page.path} exceeds page ${key} budget: ${page[key]} > ${limit}`);
  }
  pages.push(page);
}
if (process.argv.includes('--json')) console.log(JSON.stringify({ limits, pages }, null, 2));
if (failures.length) {
  console.error(`Performance-budget check failed:\n${failures.join('\n')}`);
  process.exitCode = 1;
} else if (!process.argv.includes('--json')) {
  console.log(`Performance budgets passed (CSS ${total(groups.css)} B, JS ${total(groups.js)} B, fonts ${total(groups.fonts)} B; ${pages.length} page budgets, including static JS dependencies).`);
  for (const key of ['css', 'cssGzip', 'js', 'jsGzip']) {
    const largest = pages.reduce((max, page) => page[key] > max[key] ? page : max);
    console.log(`Largest page ${key}: ${largest[key]} B (${largest.path}).`);
  }
}
