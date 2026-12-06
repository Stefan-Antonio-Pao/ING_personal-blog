import type { MarkdownInstance } from 'astro';

export const languages = ['zh', 'en'] as const;
export type Lang = (typeof languages)[number];

export type Section = {
  id: string;
  title: string;
  paragraphs: string[];
};

export type Image = {
  src: string;
  alt: string;
  width: number;
  height: number;
};

export type Project = {
  language: Lang;
  translationKey: string;
  slug: string;
  title: string;
  teaser: string;
  summary: string;
  category: string;
  status: string;
  order: number;
  period: string;
  years: string[];
  role: string;
  updated: string;
  disclosure: 'public' | 'private' | 'controlled';
  publicationStatus: 'draft' | 'published' | 'archived';
  sections: Section[];
  links: { label: string; url: string }[];
  evidence: { label: string; value: string }[];
  iconPosition?: string;
  icon?: Image;
  image?: Image;
};

export type Note = {
  language: Lang;
  translationKey: string;
  slug: string;
  title: string;
  summary: string;
  date: string;
  updated?: string;
  kind: 'article' | 'media';
  sections: Section[];
  Content: MarkdownInstance<Record<string, unknown>>['Content'];
  image?: Image;
  media?: { src: string; type: string };
};

export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isPublicAsset(src: string): boolean {
  return /^\/(?:images|media)\/[a-z0-9][a-z0-9._/-]*$/i.test(src) &&
    src.split('/').every((segment) => segment !== '.' && segment !== '..');
}
