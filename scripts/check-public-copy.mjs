import { readFile, readdir } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
import { findForbiddenPublicCopy } from './public-copy-rules.mjs';

const projectRoot = process.cwd();
const scanRoots = [
  'src/content',
  'src/data',
  'src/i18n',
  'src/components',
  'src/layouts',
  'src/pages',
  'src/scripts',
  'src/styles',
  'docs/templates',
  'public',
];
const visibleExtensions = new Set([
  '.astro',
  '.css',
  '.html',
  '.js',
  '.jsx',
  '.json',
  '.md',
  '.mdx',
  '.svg',
  '.ts',
  '.tsx',
  '.txt',
  '.webmanifest',
  '.xml',
]);

async function collectFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectFiles(path));
    else if (visibleExtensions.has(extname(entry.name))) files.push(path);
  }
  return files;
}

const files = (await Promise.all(scanRoots.map((root) => collectFiles(join(projectRoot, root))))).flat();
const failures = [];

for (const file of files) {
  const content = await readFile(file, 'utf8');
  const failure = findForbiddenPublicCopy(content);
  if (failure) {
    const location = failure.line === null ? ':跨行内容' : `:${failure.line}`;
    failures.push(`${relative(projectRoot, file)}${location} [${failure.label}] ${failure.text}`);
  }
}

if (failures.length > 0) {
  console.error('Public copy check failed. Rewrite the following visitor-facing text with direct, concrete wording:\n');
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Public copy check passed (${files.length} files).`);
}
