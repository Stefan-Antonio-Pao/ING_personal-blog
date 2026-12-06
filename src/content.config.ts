import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { topicKeys } from './data/topics';

const sharedTopics = z.array(z.enum(topicKeys)).default([]);

const writingRevision = z.object({
  date: z.coerce.date(),
  summary: z.string().min(1),
});

const writingSource = z.object({
  label: z.string().min(1),
  url: z.url().refine((value) => value.startsWith('https://'), 'Writing sources must use HTTPS'),
  note: z.string().min(1).optional(),
});

const projectLink = z.object({
  label: z.string(),
  url: z.url(),
});

const projectEvidence = z.object({
  label: z.string(),
  value: z.string(),
});

const projectProcessMedia = z.object({
  src: z.string().startsWith('/'),
  alt: z.string().min(1),
  caption: z.string().optional(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

const projectProcessRecord = z.object({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u),
  kind: z.enum(['discarded', 'decision', 'iteration', 'validation']),
  title: z.string().min(1),
  situation: z.string().min(1),
  decision: z.string().min(1),
  reason: z.string().min(1),
  result: z.string().min(1),
  media: z.array(projectProcessMedia).max(2).default([]),
});

const projectRoleTags = ['design', 'development', 'research', 'ai', 'testing', 'content'] as const;

const projects = defineCollection({
  loader: glob({
    pattern: '**/*.md',
    base: './src/content/projects',
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  schema: z.object({
    language: z.enum(['zh', 'en']),
    translationKey: z.string(),
    slug: z.string(),
    title: z.string(),
    subtitle: z.string(),
    summary: z.string(),
    group: z.enum(['signature', 'impact', 'engineering', 'in-progress']),
    status: z.enum(['complete', 'in-progress', 'mvp', 'archived']),
    years: z.array(z.string().regex(/^\d{4}$/u)).min(1),
    roleTags: z.array(z.enum(projectRoleTags)).min(1),
    period: z.string(),
    role: z.string(),
    stack: z.array(z.string()),
    themes: z.array(z.string()),
    topics: sharedTopics,
    evidence: z.array(projectEvidence).default([]),
    process: z.array(projectProcessRecord).default([]),
    links: z.array(projectLink).default([]),
    featured: z.boolean().default(false),
    order: z.number().int().nonnegative(),
    disclosure: z.enum(['public', 'controlled', 'private']).default('public'),
    updatedAt: z.coerce.date(),
  }).superRefine((entry, context) => {
    if (new Set(entry.years).size !== entry.years.length) {
      context.addIssue({ code: 'custom', path: ['years'], message: 'Project years must be unique' });
    }
    if (new Set(entry.roleTags).size !== entry.roleTags.length) {
      context.addIssue({ code: 'custom', path: ['roleTags'], message: 'Project role tags must be unique' });
    }
  }),
});

const writing = defineCollection({
  loader: glob({
    pattern: '**/*.{md,mdx}',
    base: './src/content/writing',
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  schema: z.object({
    language: z.enum(['zh', 'en']),
    translationKey: z.string(),
    slug: z.string(),
    title: z.string(),
    summary: z.string(),
    kind: z.enum(['technical', 'essay', 'poetry', 'note']),
    maturity: z.enum(['seedling', 'growing', 'evergreen']).optional(),
    presentation: z.enum(['standard', 'feature']).default('standard'),
    publicationStatus: z.enum(['draft', 'published', 'archived']).default('draft'),
    disclosure: z.enum(['public', 'controlled', 'private']).default('public'),
    publishedAt: z.coerce.date().optional(),
    updatedAt: z.coerce.date(),
    revisions: z.array(writingRevision).default([]),
    aliases: z.array(z.string().min(1)).default([]),
    related: z.array(z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u)).default([]),
    sources: z.array(writingSource).default([]),
    readingMinutes: z.number().int().positive(),
    topics: sharedTopics,
    featured: z.boolean().default(false),
    order: z.number().int().nonnegative().default(100),
  }).superRefine((entry, context) => {
    if (entry.publicationStatus === 'published' && !entry.publishedAt) {
      context.addIssue({ code: 'custom', path: ['publishedAt'], message: 'Published writing requires publishedAt' });
    }
    if (entry.presentation === 'feature' && !['technical', 'essay'].includes(entry.kind)) {
      context.addIssue({ code: 'custom', path: ['presentation'], message: 'Feature writing is limited to technical articles and essays' });
    }
    if (entry.kind === 'note' && !entry.maturity) {
      context.addIssue({ code: 'custom', path: ['maturity'], message: 'Writing notes require a maturity state' });
    }
    if (entry.kind !== 'note' && entry.maturity) {
      context.addIssue({ code: 'custom', path: ['maturity'], message: 'Writing maturity is limited to notes' });
    }
    if (entry.kind !== 'note' && (entry.aliases.length > 0 || entry.related.length > 0 || entry.sources.length > 0)) {
      context.addIssue({ code: 'custom', path: ['aliases'], message: 'Writing aliases, relations, and sources are limited to notes' });
    }
    if (new Set(entry.aliases).size !== entry.aliases.length) {
      context.addIssue({ code: 'custom', path: ['aliases'], message: 'Writing note aliases must be unique' });
    }
    if (new Set(entry.related).size !== entry.related.length) {
      context.addIssue({ code: 'custom', path: ['related'], message: 'Writing note relations must be unique' });
    }
    if (entry.related.includes(entry.translationKey)) {
      context.addIssue({ code: 'custom', path: ['related'], message: 'Writing notes cannot relate to themselves' });
    }
    const sourceUrls = entry.sources.map(({ url }) => url);
    if (new Set(sourceUrls).size !== sourceUrls.length) {
      context.addIssue({ code: 'custom', path: ['sources'], message: 'Writing note source URLs must be unique' });
    }
    entry.revisions.forEach((revision, index) => {
      const previous = entry.revisions[index - 1];
      if (previous && revision.date.getTime() <= previous.date.getTime()) {
        context.addIssue({ code: 'custom', path: ['revisions', index, 'date'], message: 'Writing revisions must use strictly ascending dates' });
      }
      if (entry.publishedAt && revision.date.getTime() < entry.publishedAt.getTime()) {
        context.addIssue({ code: 'custom', path: ['revisions', index, 'date'], message: 'Writing revisions cannot predate publication' });
      }
      if (revision.date.getTime() > entry.updatedAt.getTime()) {
        context.addIssue({ code: 'custom', path: ['revisions', index, 'date'], message: 'Writing revisions cannot be newer than updatedAt' });
      }
    });
    const latestRevision = entry.revisions.at(-1);
    if (latestRevision && latestRevision.date.getTime() !== entry.updatedAt.getTime()) {
      context.addIssue({ code: 'custom', path: ['updatedAt'], message: 'Writing updatedAt must match the latest revision date' });
    }
    if (
      entry.publicationStatus === 'published'
      && entry.publishedAt
      && entry.updatedAt.getTime() > entry.publishedAt.getTime()
      && entry.revisions.length === 0
    ) {
      context.addIssue({ code: 'custom', path: ['revisions'], message: 'Revised published writing requires a public revision record' });
    }
  }),
});

const galleryImageSource = z.object({
  src: z.string().startsWith('/'),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  type: z.literal('image/webp'),
});

const galleryMedia = z.object({
  type: z.enum(['image', 'audio']),
  src: z.string().startsWith('/'),
  alt: z.string(),
  caption: z.string().optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  duration: z.string().optional(),
  sources: z.array(galleryImageSource).default([]),
});

const gallery = defineCollection({
  loader: glob({
    pattern: '**/*.md',
    base: './src/content/gallery',
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  schema: z.object({
    language: z.enum(['zh', 'en']),
    translationKey: z.string(),
    slug: z.string(),
    title: z.string(),
    summary: z.string(),
    kind: z.enum(['photography', 'manuscript', 'drawing', 'sound']),
    series: z.string(),
    topics: sharedTopics,
    createdAt: z.string(),
    locationVisibility: z.enum(['private', 'region', 'city', 'exact']).default('private'),
    locationLabel: z.string().optional(),
    rights: z.enum(['self-created', 'licensed', 'reference-only']),
    publicationStatus: z.enum(['draft', 'published', 'archived']).default('draft'),
    disclosure: z.enum(['public', 'controlled', 'private']).default('private'),
    publishedAt: z.coerce.date().optional(),
    updatedAt: z.coerce.date(),
    media: z.array(galleryMedia).default([]),
    featured: z.boolean().default(false),
    order: z.number().int().nonnegative().default(100),
  }).superRefine((entry, context) => {
    if (entry.publicationStatus === 'published' && !entry.publishedAt) {
      context.addIssue({ code: 'custom', path: ['publishedAt'], message: 'Published gallery work requires publishedAt' });
    }
    if (entry.publicationStatus === 'published' && entry.media.length === 0) {
      context.addIssue({ code: 'custom', path: ['media'], message: 'Published gallery work requires media' });
    }
    if (entry.disclosure === 'public' && entry.rights === 'reference-only') {
      context.addIssue({ code: 'custom', path: ['rights'], message: 'Reference-only media cannot be public' });
    }
  }),
});

const libraryLink = z.object({
  label: z.string(),
  url: z.string(),
});

const library = defineCollection({
  loader: glob({
    pattern: '**/*.md',
    base: './src/content/library',
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  schema: z.object({
    language: z.enum(['zh', 'en']),
    translationKey: z.string(),
    title: z.string(),
    creator: z.string(),
    kind: z.enum(['book', 'film', 'music', 'game', 'tool']),
    status: z.enum(['want', 'reading', 'finished', 'paused']),
    note: z.string(),
    quote: z.string().optional(),
    rating: z.number().min(0).max(5).optional(),
    startedAt: z.string().optional(),
    finishedAt: z.string().optional(),
    cover: z.string().startsWith('/').optional(),
    topics: sharedTopics,
    related: z.array(libraryLink).default([]),
    publicationStatus: z.enum(['draft', 'published', 'archived']).default('draft'),
    disclosure: z.enum(['public', 'controlled', 'private']).default('private'),
    updatedAt: z.coerce.date(),
    order: z.number().int().nonnegative().default(100),
  }),
});

const lab = defineCollection({
  loader: glob({
    pattern: '**/*.md',
    base: './src/content/lab',
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  schema: z.object({
    language: z.enum(['zh', 'en']),
    translationKey: z.string(),
    slug: z.string(),
    title: z.string(),
    summary: z.string(),
    status: z.enum(['live', 'prototype', 'archived']),
    recordedAt: z.coerce.date(),
    updatedAt: z.coerce.date(),
    controls: z.array(z.string()).min(1),
    sourceHref: z.string(),
    componentKey: z.enum(['easing-observatory']),
    staticCover: z.string().min(1),
    loadPolicy: z.enum(['inline', 'on-demand']),
    performance: z.enum(['low', 'medium', 'high']),
    compatibility: z.array(z.string()).min(1),
    topics: sharedTopics,
    publicationStatus: z.enum(['draft', 'published', 'archived']).default('draft'),
    disclosure: z.enum(['public', 'controlled', 'private']).default('private'),
    order: z.number().int().nonnegative().default(100),
  }).superRefine((entry, context) => {
    if (entry.performance === 'high' && entry.loadPolicy !== 'on-demand') {
      context.addIssue({
        code: 'custom',
        path: ['loadPolicy'],
        message: 'High-performance Lab experiments must use on-demand loading',
      });
    }
  }),
});

const changelogLink = z.object({
  label: z.string(),
  href: z.string().startsWith('/'),
});

const changelog = defineCollection({
  loader: glob({
    pattern: '**/*.md',
    base: './src/content/changelog',
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  schema: z.object({
    language: z.enum(['zh', 'en']),
    translationKey: z.string(),
    slug: z.string(),
    milestone: z.string(),
    title: z.string(),
    summary: z.string(),
    stage: z.enum(['foundation', 'experience', 'content', 'services', 'release']),
    recordedAt: z.coerce.date(),
    highlights: z.array(z.string()).min(1),
    topics: sharedTopics,
    related: z.array(changelogLink).default([]),
    publicationStatus: z.enum(['draft', 'published', 'archived']).default('draft'),
    disclosure: z.enum(['public', 'controlled', 'private']).default('private'),
    order: z.number().int().nonnegative().default(100),
  }),
});

export const collections = { projects, writing, gallery, library, lab, changelog };
