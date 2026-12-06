import { getCollection, type CollectionEntry } from 'astro:content';
import type { Language } from '../i18n/ui';

export type LabEntry = CollectionEntry<'lab'>;

export function assertLabParity(entries: LabEntry[]): void {
  const pairs = new Map<string, Partial<Record<Language, LabEntry>>>();
  for (const entry of entries) {
    const pair = pairs.get(entry.data.translationKey) ?? {};
    pair[entry.data.language] = entry;
    pairs.set(entry.data.translationKey, pair);
  }

  for (const [translationKey, pair] of pairs) {
    if (!pair.zh || !pair.en) continue;
    const shape = (entry: LabEntry) => ({
      slug: entry.data.slug,
      status: entry.data.status,
      recordedAt: entry.data.recordedAt.toISOString(),
      componentKey: entry.data.componentKey,
      staticCover: entry.data.staticCover,
      loadPolicy: entry.data.loadPolicy,
      performance: entry.data.performance,
      sourceHref: entry.data.sourceHref,
      controlCount: entry.data.controls.length,
      compatibility: entry.data.compatibility,
    });
    if (JSON.stringify(shape(pair.zh)) !== JSON.stringify(shape(pair.en))) {
      throw new Error(`Lab records must keep the same runtime, dates, control count, and compatibility snapshot in both languages: ${translationKey}`);
    }
  }
}

export async function getLocalizedLab(language: Language) {
  const allEntries = await getCollection('lab');
  assertLabParity(allEntries);
  const entries = allEntries.filter(({ data }) => (
    data.language === language
    && data.publicationStatus === 'published'
    && data.disclosure === 'public'
  ));

  return entries.sort((left, right) => (
    left.data.order - right.data.order
    || right.data.recordedAt.getTime() - left.data.recordedAt.getTime()
  ));
}
