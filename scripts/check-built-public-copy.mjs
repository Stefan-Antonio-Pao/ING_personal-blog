import { readFile, readdir } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
import { findForbiddenPublicCopy } from './public-copy-rules.mjs';

const projectRoot = process.cwd();
const outputRoot = join(projectRoot, 'dist');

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

const files = await collectHtml(outputRoot);
const failures = [];

for (const file of files) {
  const html = await readFile(file, 'utf8');
  const failure = findForbiddenPublicCopy(html);
  if (failure) {
    failures.push(`${relative(projectRoot, file)} [${failure.label}]`);
  }
}

if (failures.length > 0) {
  console.error('Built public copy check failed. Forbidden visitor-facing text reached generated HTML:\n');
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Built public copy check passed (${files.length} HTML files).`);
}
