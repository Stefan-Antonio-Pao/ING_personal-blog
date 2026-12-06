import { getCollection, type CollectionEntry } from 'astro:content';
import type { Language } from '../i18n/ui';

export type GalleryEntry = CollectionEntry<'gallery'>;

export async function getLocalizedGallery(language: Language) {
  const entries = await getCollection('gallery', ({ data }) => (
    data.language === language
    && data.publicationStatus === 'published'
    && data.disclosure === 'public'
    && data.rights !== 'reference-only'
  ));

  return entries.sort((left, right) => (
    Number(right.data.featured) - Number(left.data.featured)
    || left.data.order - right.data.order
    || (right.data.publishedAt?.getTime() ?? 0) - (left.data.publishedAt?.getTime() ?? 0)
  ));
}

export function galleryHref(entry: GalleryEntry) {
  return `/${entry.data.language}/gallery/${entry.data.slug}/`;
}

