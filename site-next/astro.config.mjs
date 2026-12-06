import { glob, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { satteri } from '@astrojs/markdown-satteri';
import { defineConfig } from 'astro/config';
import preserveLineBreaks from './scripts/preserve-markdown-line-breaks.mjs';

export default defineConfig({
  site: 'https://stefanpao.com',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'never' },
  markdown: { processor: satteri({ mdastPlugins: [preserveLineBreaks] }) },
  integrations: [{
    name: 'exclude-finder-metadata',
    hooks: {
      async 'astro:build:done'({ dir }) {
        // Astro copies public assets verbatim, including Finder's folder metadata.
        const output = fileURLToPath(dir);
        for await (const path of glob('**/.DS_Store', { cwd: output })) {
          await rm(join(output, path));
        }
      },
    },
  }],
  devToolbar: { enabled: false },
  telemetry: { enabled: false },
});
