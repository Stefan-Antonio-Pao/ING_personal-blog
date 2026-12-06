import { getCollection, type CollectionEntry } from 'astro:content';
import type { Language } from '../i18n/ui';

export type WritingEntry = CollectionEntry<'writing'>;

function writingPairs(entries: WritingEntry[]) {
  const pairs = new Map<string, Partial<Record<Language, WritingEntry>>>();
  for (const entry of entries) {
    const pair = pairs.get(entry.data.translationKey) ?? {};
    pair[entry.data.language] = entry;
    pairs.set(entry.data.translationKey, pair);
  }
  return pairs;
}

export function assertWritingParity(entries: WritingEntry[]): void {
  const pairs = writingPairs(entries);

  for (const [translationKey, pair] of pairs) {
    if (!pair.zh || !pair.en) continue;
    const shape = (entry: WritingEntry) => ({
      slug: entry.data.slug,
      kind: entry.data.kind,
      maturity: entry.data.maturity ?? null,
      presentation: entry.data.presentation,
      publicationStatus: entry.data.publicationStatus,
      disclosure: entry.data.disclosure,
      publishedAt: entry.data.publishedAt?.toISOString() ?? null,
      updatedAt: entry.data.updatedAt.toISOString(),
      revisionDates: entry.data.revisions.map(({ date }) => date.toISOString()),
      related: entry.data.related,
      sourceUrls: entry.data.sources.map(({ url }) => url),
    });
    if (JSON.stringify(shape(pair.zh)) !== JSON.stringify(shape(pair.en))) {
      throw new Error(`Writing records must keep the same type, status, dates, maturity, presentation, revision dates, relations, and source URLs in both languages: ${translationKey}`);
    }
  }
}

export function assertWritingRelations(entries: WritingEntry[]): void {
  const pairs = writingPairs(entries);
  for (const entry of entries) {
    for (const relatedKey of entry.data.related) {
      const target = pairs.get(relatedKey);
      if (!target?.zh || !target.en || target.zh.data.kind !== 'note' || target.en.data.kind !== 'note') {
        throw new Error(`Writing note relation must resolve to a bilingual note pair: ${entry.data.translationKey} -> ${relatedKey}`);
      }
    }
  }
}

export async function getLocalizedWriting(language: Language) {
  const allEntries = await getCollection('writing');
  assertWritingParity(allEntries);
  assertWritingRelations(allEntries);
  const entries = allEntries.filter(({ data }) => (
    data.language === language
    && data.publicationStatus === 'published'
    && data.disclosure === 'public'
  ));

  return entries.sort((left, right) => {
    const leftTime = left.data.publishedAt?.getTime() ?? 0;
    const rightTime = right.data.publishedAt?.getTime() ?? 0;
    return rightTime - leftTime || left.data.order - right.data.order;
  });
}

export function writingHref(entry: WritingEntry) {
  return `/${entry.data.language}/writing/${entry.data.slug}/`;
}
