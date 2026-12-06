import { extname, relative, resolve, sep } from 'node:path';
import { findForbiddenPublicCopy } from './public-copy-rules.mjs';

const visibleExtensions = new Set(['.astro', '.css', '.md', '.mdx', '.ts', '.tsx', '.js', '.jsx', '.json']);
const publicRoots = [
  'src/content',
  'src/data',
  'src/i18n',
  'src/components',
  'src/layouts',
  'src/pages',
  'src/scripts',
  'src/styles',
];

function isPublicSource(projectRoot, file) {
  const cleanFile = file.split('?', 1)[0];
  if (!visibleExtensions.has(extname(cleanFile))) return false;

  const relativeFile = relative(projectRoot, cleanFile);
  return publicRoots.some((root) => relativeFile === root || relativeFile.startsWith(`${root}${sep}`));
}

export function publicCopyGuard() {
  const projectRoot = resolve(process.cwd());

  return {
    name: 'stefanpao-public-copy-guard',
    enforce: 'pre',
    transform(code, id) {
      if (!isPublicSource(projectRoot, id)) return null;

      const failure = findForbiddenPublicCopy(code);
      if (!failure) return null;

      const file = relative(projectRoot, id.split('?', 1)[0]);
      const location = failure.line === null ? '跨行内容' : String(failure.line);
      this.error(
        `Public copy check failed in ${file}:${location} [${failure.label}]\n${failure.text}\n` +
        'Rewrite this visitor-facing text with direct, concrete wording.',
      );
    },
  };
}
