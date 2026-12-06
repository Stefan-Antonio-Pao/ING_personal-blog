import DOMPurify from 'dompurify';
import { marked } from 'marked';

marked.use({
  gfm: true,
  breaks: false,
});

export function renderMarkdown(source: string): string {
  const rendered = marked.parse(source, { async: false });
  return DOMPurify.sanitize(rendered, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['iframe', 'object', 'embed', 'style', 'script'],
    FORBID_ATTR: ['style', 'srcset'],
  });
}
