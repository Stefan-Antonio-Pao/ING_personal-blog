/** @typedef {{ id: string, zh: string, en: string }} ProjectOption */
/** @typedef {{ categories: ProjectOption[], statuses: ProjectOption[] }} ProjectOptions */

const legacyKeys = {
  categories: {
    learning: 'projects.filterLearning',
    games: 'projects.filterGames',
    tools: 'projects.filterTools',
  },
  statuses: {
    complete: 'projects.statusComplete',
    'in-progress': 'projects.statusInProgress',
    mvp: 'projects.statusMvp',
  },
};

export const legacyProjectOptionCopyKeys = new Set(Object.values(legacyKeys).flatMap(group => Object.values(group)));

/** @param {{ zh: Record<string, string>, en: Record<string, string> }} copy @returns {ProjectOptions} */
export function defaultProjectOptions(copy) {
  /** @param {Record<string, string>} keys */
  const list = keys => Object.entries(keys).map(([id, key]) => ({ id, zh: copy.zh[key], en: copy.en[key] }));
  return { categories: list(legacyKeys.categories), statuses: list(legacyKeys.statuses) };
}

/** @param {unknown} options */
export function projectOptionListIssue(options) {
  if (!Array.isArray(options) || !options.length) return 'empty';
  if (options.some(option => !option ||
    typeof option.zh !== 'string' || !option.zh.trim() || typeof option.en !== 'string' || !option.en.trim())) {
    return 'labels';
  }
  const ids = options.map(option => option.id);
  if (new Set(ids).size !== ids.length || ids.some(id =>
    typeof id !== 'string' || id === 'all' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))) {
    return 'ids';
  }
}
