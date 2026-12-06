import { getCollection, type CollectionEntry } from 'astro:content';
import type { Language } from '../i18n/ui';

export type ProjectEntry = CollectionEntry<'projects'>;

export async function getLocalizedProjects(language: Language) {
  const entries = await getCollection('projects', ({ data }) => (
    data.language === language && data.disclosure === 'public'
  ));

  return entries.sort((a, b) => a.data.order - b.data.order);
}

export function projectHref(entry: ProjectEntry) {
  return `/${entry.data.language}/projects/${entry.data.slug}/`;
}
