import type { CollectionEntry } from 'astro:content';

type ProjectEntry = CollectionEntry<'projects'>;

export function assertProjectProcessParity(projects: ProjectEntry[]): void {
  const pairs = new Map<string, Partial<Record<'zh' | 'en', ProjectEntry>>>();

  for (const project of projects) {
    const pair = pairs.get(project.data.translationKey) ?? {};
    pair[project.data.language] = project;
    pairs.set(project.data.translationKey, pair);
  }

  for (const [translationKey, pair] of pairs) {
    if (!pair.zh || !pair.en) continue;
    const zhShape = pair.zh.data.process.map(({ id, kind, media }) => ({
      id,
      kind,
      media: media.map(({ src, width, height }) => ({ src, width, height })),
    }));
    const enShape = pair.en.data.process.map(({ id, kind, media }) => ({
      id,
      kind,
      media: media.map(({ src, width, height }) => ({ src, width, height })),
    }));
    if (JSON.stringify(zhShape) !== JSON.stringify(enShape)) {
      throw new Error(`Project process records must keep the same IDs, kinds, order, and media geometry in both languages: ${translationKey}`);
    }
    const zhFacets = {
      group: pair.zh.data.group,
      status: pair.zh.data.status,
      years: pair.zh.data.years,
      roleTags: pair.zh.data.roleTags,
    };
    const enFacets = {
      group: pair.en.data.group,
      status: pair.en.data.status,
      years: pair.en.data.years,
      roleTags: pair.en.data.roleTags,
    };
    if (JSON.stringify(zhFacets) !== JSON.stringify(enFacets)) {
      throw new Error(`Project filters must keep the same group, status, years, and role tags in both languages: ${translationKey}`);
    }
  }
}
