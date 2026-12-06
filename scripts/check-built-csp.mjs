import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

const projectRoot = process.cwd();
const outputRoot = join(projectRoot, 'dist');
const cspMetaPattern = /<meta\s+http-equiv="content-security-policy"\s+content="([^"]*)">/giu;
const hashPattern = /^'sha256-[A-Za-z0-9+/]+={0,2}'$/u;

async function collectHtml(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectHtml(path));
    else if (entry.name.endsWith('.html')) files.push(path);
  }
  return files;
}

function require(condition, message) {
  if (!condition) throw new Error(message);
}

function sha256(value) {
  return `'sha256-${createHash('sha256').update(value).digest('base64')}'`;
}

function inlineHashes(html, element) {
  const pattern = element === 'script'
    ? /<script\b([^>]*)>([\s\S]*?)<\/script>/giu
    : /<style\b[^>]*>([\s\S]*?)<\/style>/giu;
  const hashes = [];
  for (const match of html.matchAll(pattern)) {
    if (element === 'script' && /\bsrc\s*=/iu.test(match[1])) continue;
    hashes.push(sha256(match[element === 'script' ? 2 : 1]));
  }
  return new Set(hashes);
}

function parsePolicy(value) {
  return new Map(value.split(';').map((part) => part.trim()).filter(Boolean).map((part) => {
    const [name, ...sources] = part.split(/\s+/u);
    return [name, sources];
  }));
}

function sameHashes(actual, expected) {
  return actual.size === expected.size && [...actual].every((hash) => expected.has(hash));
}

const files = await collectHtml(outputRoot);
for (const file of files) {
  const name = relative(projectRoot, file);
  const html = await readFile(file, 'utf8');
  const metas = [...html.matchAll(cspMetaPattern)];
  require(metas.length === 1, `${name} must contain exactly one CSP meta element`);
  const meta = metas[0];
  const firstProtectedResource = Math.min(
    ...['<script', '<style', '<link rel="stylesheet"'].map((marker) => {
      const index = html.indexOf(marker);
      return index === -1 ? Number.POSITIVE_INFINITY : index;
    }),
  );
  require((meta.index ?? Number.POSITIVE_INFINITY) < firstProtectedResource, `${name} declares CSP after a protected resource`);

  const policy = parsePolicy(meta[1]);
  const required = new Map([
    ['default-src', ["'self'"]],
    ['base-uri', ["'self'"]],
    ['object-src', ["'none'"]],
    ['img-src', ["'self'", 'data:']],
    ['font-src', ["'self'"]],
    ['media-src', ["'self'"]],
    ['connect-src', ["'self'"]],
    ['manifest-src', ["'self'"]],
    ['frame-src', ["'none'"]],
    ['form-action', ["'self'"]],
  ]);
  for (const [directive, sources] of required) {
    const actual = policy.get(directive) ?? [];
    for (const source of sources) require(actual.includes(source), `${name} ${directive} is missing ${source}`);
  }

  const scriptSources = policy.get('script-src') ?? [];
  const styleFallbackSources = policy.get('style-src') ?? [];
  const styleElementSources = policy.get('style-src-elem') ?? [];
  const styleAttributeSources = policy.get('style-src-attr') ?? [];
  require(scriptSources.includes("'self'"), `${name} script-src must allow same-origin bundles`);
  require(!scriptSources.includes("'unsafe-inline'"), `${name} must not allow unsafe-inline scripts`);
  require(!scriptSources.includes("'unsafe-eval'"), `${name} must not allow unsafe-eval`);
  require(styleFallbackSources.includes("'self'"), `${name} style-src must allow same-origin stylesheets`);
  require(!styleFallbackSources.includes("'unsafe-inline'"), `${name} style-src fallback must hash inline style elements`);
  require(styleElementSources.includes("'self'"), `${name} style-src-elem must allow same-origin stylesheets`);
  require(!styleElementSources.includes("'unsafe-inline'"), `${name} must hash inline style elements`);
  require(styleAttributeSources.length === 1 && styleAttributeSources[0] === "'unsafe-inline'", `${name} must scope the interaction compatibility exception to style attributes only`);

  const expectedScriptHashes = inlineHashes(html, 'script');
  const expectedStyleHashes = inlineHashes(html, 'style');
  const actualScriptHashes = new Set(scriptSources.filter((source) => hashPattern.test(source)));
  const actualStyleFallbackHashes = new Set(styleFallbackSources.filter((source) => hashPattern.test(source)));
  const actualStyleHashes = new Set(styleElementSources.filter((source) => hashPattern.test(source)));
  require(sameHashes(actualScriptHashes, expectedScriptHashes), `${name} script hashes do not match its final inline scripts`);
  require(sameHashes(actualStyleFallbackHashes, expectedStyleHashes), `${name} style-src fallback hashes do not match its final inline styles`);
  require(sameHashes(actualStyleHashes, expectedStyleHashes), `${name} style hashes do not match its final inline styles`);
  require(!/\son[a-z]+\s*=/iu.test(html), `${name} contains an inline event handler`);
  require(!/(?:href|src)\s*=\s*["']javascript:/iu.test(html), `${name} contains a javascript: URL`);
}

console.log(`Built CSP checks passed (${files.length} HTML files, exact inline hashes and early policy delivery).`);
