import { getCollection, type CollectionEntry } from 'astro:content';
import type { Language } from '../i18n/ui';

export type LibraryEntry = CollectionEntry<'library'>;

export async function getLocalizedLibrary(language: Language) {
  const entries = await getCollection('library', ({ data }) => (
    data.language === language
    && data.publicationStatus === 'published'
    && data.disclosure === 'public'
  ));

  return entries.sort((left, right) => (
    left.data.order - right.data.order
    || right.data.updatedAt.getTime() - left.data.updatedAt.getTime()
  ));
}

