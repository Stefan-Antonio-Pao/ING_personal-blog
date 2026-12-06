import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const outputRoot = join(process.cwd(), 'dist');
const cspMetaPattern = /<meta\s+http-equiv="content-security-policy"\s+content="([^"]*)">/iu;
const hashPattern = /^'sha(?:256|384|512)-[^']+'$/u;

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
  return [...new Set(hashes)].sort();
}

function parsePolicy(value) {
  return value.split(';').map((part) => part.trim()).filter(Boolean).map((part) => {
    const [name, ...sources] = part.split(/\s+/u);
    return { name, sources };
  });
}

function replaceHashes(directives, name, hashes) {
  const directive = directives.find((entry) => entry.name === name);
  if (!directive) throw new Error(`Generated CSP is missing ${name}`);
  directive.sources = [...new Set([
    ...directive.sources.filter((source) => !hashPattern.test(source)),
    ...hashes,
  ])];
}

function serializePolicy(directives) {
  return directives.map(({ name, sources }) => `${name}${sources.length ? ` ${sources.join(' ')}` : ''}`).join(';');
}

function movePolicyFirst(html, meta) {
  const withoutPolicy = html.replace(cspMetaPattern, '');
  const charsetPattern = /(<meta\s+charset="[^"]+">)/iu;
  if (charsetPattern.test(withoutPolicy)) return withoutPolicy.replace(charsetPattern, `$1${meta}`);
  return withoutPolicy.replace(/<head>/iu, `<head>${meta}`);
}

const files = await collectHtml(outputRoot);
for (const file of files) {
  const html = await readFile(file, 'utf8');
  const meta = html.match(cspMetaPattern);
  if (!meta) throw new Error(`Astro did not emit a CSP meta element for ${file}`);
  const directives = parsePolicy(meta[1]);
  replaceHashes(directives, 'script-src', inlineHashes(html, 'script'));
  const styleHashes = inlineHashes(html, 'style');
  replaceHashes(directives, 'style-src', styleHashes);
  replaceHashes(directives, 'style-src-elem', styleHashes);
  const finalizedMeta = `<meta http-equiv="content-security-policy" content="${serializePolicy(directives)}">`;
  await writeFile(file, movePolicyFirst(html, finalizedMeta));
}

console.log(`Finalized exact CSP hashes for ${files.length} HTML files.`);
