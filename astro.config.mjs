import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import { publicCopyGuard } from './scripts/public-copy-vite-plugin.mjs';

export default defineConfig({
  site: 'https://stefanpao.com',
  output: 'static',
  trailingSlash: 'always',
  markdown: {
    // Prism emits classes instead of Shiki's inline declarations, so future
    // technical articles remain compatible with the enforced CSP.
    syntaxHighlight: 'prism',
  },
  security: {
    csp: {
      algorithm: 'SHA-256',
      directives: [
        "default-src 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        "img-src 'self' data:",
        "font-src 'self'",
        "media-src 'self'",
        "connect-src 'self'",
        "manifest-src 'self'",
        "frame-src 'none'",
        "form-action 'self'",
      ],
      styleDirective: {
        resources: [
          { resource: "'self'", kind: 'element' },
          { resource: "'unsafe-inline'", kind: 'attribute' },
        ],
      },
    },
  },
  integrations: [mdx()],
  vite: {
    plugins: [publicCopyGuard()],
    build: {
      // Shared interaction modules are reused across many static routes. Keeping
      // them external avoids repeating their bytes and CSP hashes in every HTML file.
      assetsInlineLimit: (filePath, content) => filePath.endsWith('.js')
        ? false
        : content.length < 4096,
    },
  },
  i18n: {
    locales: ['zh', 'en'],
    defaultLocale: 'zh',
    routing: {
      prefixDefaultLocale: true,
      redirectToDefaultLocale: false,
    },
  },
});
