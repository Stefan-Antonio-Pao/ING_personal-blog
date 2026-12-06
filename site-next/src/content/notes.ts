import type { MarkdownInstance } from 'astro';
import { z } from 'astro/zod';
import { isPublicAsset, languages, slugPattern, type Lang, type Note } from './model';

const slug = z.string().regex(slugPattern);
const asset = z.string().refine(isPublicAsset);
const image = z.object({
  src: asset,
  alt: z.string().trim().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});
const frontmatterSchema = z.object({
  language: z.enum(languages),
  translationKey: slug,
  slug,
  title: z.string().trim().min(1),
  summary: z.string().trim().min(1),
  kind: z.enum(['article', 'media']).default('article'),
  preserveLineBreaks: z.boolean().optional(),
  publishedAt: z.iso.date(),
  updatedAt: z.iso.date().optional(),
  image: image.optional(),
  media: z.object({ src: asset, type: z.string().regex(/^(audio|video)\/[a-z0-9.+-]+$/i) }).optional(),
});

const markdown = import.meta.glob<MarkdownInstance<Record<string, unknown>>>(
  './notes/{zh,en}/*.md',
  { eager: true },
);

function publishedNotes(): Record<Lang, Note[]> {
  const result: Record<Lang, Note[]> = { zh: [], en: [] };
  for (const [path, entry] of Object.entries(markdown)) {
    const { frontmatter } = entry;
    if (frontmatter.publicationStatus !== 'published' || frontmatter.disclosure !== 'public') continue;

    const parsed = frontmatterSchema.safeParse(frontmatter);
    if (!parsed.success) {
      const fields = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ');
      throw new Error(`Check these note fields in ${path}: ${fields}`);
    }
    const { publishedAt, updatedAt, ...note } = parsed.data;
    if (path !== `./notes/${note.language}/${note.slug}.md`) {
      throw new Error(`The note language and slug must match the file path: ${path}`);
    }
    if (updatedAt && updatedAt < publishedAt) {
      throw new Error(`The note's update date precedes its publication: ${path}`);
    }
    if (note.kind === 'media' && !note.image && !note.media) {
      throw new Error(`A media note needs an image, audio or video file: ${path}`);
    }

    result[note.language].push({
      ...note,
      date: publishedAt,
      updated: updatedAt,
      sections: entry.getHeadings()
        .filter((heading) => heading.depth === 2)
        .map((heading) => ({ id: heading.slug, title: heading.text, paragraphs: [] })),
      Content: entry.Content,
    });
  }
  for (const language of languages) {
    result[language].sort((left, right) => right.date.localeCompare(left.date) || left.slug.localeCompare(right.slug));
  }
  return result;
}

export const notes = publishedNotes();
