import { getCollection, type CollectionEntry } from 'astro:content';
import type { Language } from '../i18n/ui';

export type ChangelogEntry = CollectionEntry<'changelog'>;

export async function getLocalizedChangelog(language: Language): Promise<ChangelogEntry[]> {
  const entries = await getCollection('changelog');
  const publicEntries = entries.filter(({ data }) => (
    data.publicationStatus === 'published'
    && data.disclosure === 'public'
  ));
  const pairedKeys = new Set(
    publicEntries
      .filter((entry) => publicEntries.some((candidate) => (
        candidate.data.translationKey === entry.data.translationKey
        && candidate.data.language !== entry.data.language
      )))
      .map((entry) => entry.data.translationKey),
  );

  return publicEntries
    .filter(({ data }) => data.language === language && pairedKeys.has(data.translationKey))
    .sort((left, right) => (
      right.data.recordedAt.getTime() - left.data.recordedAt.getTime()
      || right.data.order - left.data.order
      || left.data.title.localeCompare(right.data.title, language)
    ));
}

export function changelogHref(entry: ChangelogEntry) {
  return `/${entry.data.language}/changelog/#${entry.data.slug}`;
}
