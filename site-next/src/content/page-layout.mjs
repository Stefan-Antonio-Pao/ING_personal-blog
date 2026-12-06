/** @typedef {{ zh: string, en: string }} BilingualText */
/** @typedef {'featured' | 'notes'} HomeSection */
/** @typedef {'approach' | 'contact' | 'timeline' | 'now' | 'privacy' | 'colophon'} BuiltinProfileModule */
/** @typedef {{ id: string, date: BilingualText, text: BilingualText, datetime?: string }} TimelineItem */
/** @typedef {{
 *   id: string,
 *   kind: BuiltinProfileModule | 'text',
 *   visible: boolean,
 *   title?: BilingualText,
 *   body?: BilingualText,
 *   items?: TimelineItem[],
 * }} ProfileModule */
/** @typedef {{
 *   featuredProjects: string[],
 *   featuredNotes: string[],
 *   featuredNotesTitle: BilingualText,
 *   homeSections: HomeSection[],
 *   profileModules: ProfileModule[],
 * }} PageLayout */
/** @typedef {Pick<PageLayout, 'featuredNotes' | 'featuredNotesTitle'>} FeaturedNotesLayout */
/** @typedef {Omit<PageLayout, keyof FeaturedNotesLayout> & Partial<FeaturedNotesLayout>} StoredPageLayout */

/** @type {BuiltinProfileModule[]} */
const builtinModules = ['approach', 'contact', 'timeline', 'now', 'privacy', 'colophon'];
const identifierPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** @param {StoredPageLayout} layout @param {Partial<FeaturedNotesLayout>} [previous] @returns {PageLayout} */
export function normalizePageLayout(layout, previous) {
  const {
    featuredNotes = previous?.featuredNotes ?? [],
    featuredNotesTitle = previous?.featuredNotesTitle ?? { zh: '精选内容', en: 'Featured content' },
  } = layout;
  return { ...layout, featuredNotes, featuredNotesTitle };
}

/** @param {{ zh: Record<string, string>, en: Record<string, string> }} copy @returns {PageLayout} */
export function defaultPageLayout(copy) {
  /** @param {string} key */
  const bilingual = key => ({ zh: copy.zh[key], en: copy.en[key] });
  const items = [
    { id: 'site', date: bilingual('profile.timelineSiteDate'), text: bilingual('profile.timelineSiteText'), datetime: '2026-07' },
    { id: 'projects', date: bilingual('profile.timelineProjectsDate'), text: bilingual('profile.timelineProjectsText') },
  ];
  return normalizePageLayout({
    featuredProjects: ['children-shopping-instruction', 'lumiread', 'cursed-canvas'],
    homeSections: ['featured', 'notes'],
    profileModules: builtinModules.map(kind => kind === 'timeline'
      ? { id: kind, kind, visible: true, items }
      : { id: kind, kind, visible: true }),
  });
}

/** @param {unknown} value */
function isIdentifier(value) {
  return typeof value === 'string' && identifierPattern.test(value);
}

function isBilingual(value) {
  return value && typeof value.zh === 'string' && typeof value.en === 'string';
}

/** @param {unknown[]} values */
function unique(values) {
  return new Set(values).size === values.length;
}

/** @param {PageLayout | null | undefined} layout */
export function pageLayoutIssue(layout) {
  if (!Array.isArray(layout?.featuredProjects) || !Array.isArray(layout.homeSections) || !Array.isArray(layout.profileModules)) {
    return '页面布局有误，请重新载入工作区后再试。';
  }
  if (!layout.featuredProjects.every(isIdentifier) || !unique(layout.featuredProjects)) {
    return '请在首页布局中重新选择精选项目，每个项目只选一次。';
  }
  if (!Array.isArray(layout.featuredNotes) || !layout.featuredNotes.every(isIdentifier) || !unique(layout.featuredNotes)) {
    return '请在首页布局中重新选择精选内容，每篇内容只选一次。';
  }
  if (!isBilingual(layout.featuredNotesTitle) || !completeBilingual(layout.featuredNotesTitle)) {
    return '请填写精选内容栏目的中英文标题。';
  }
  if (!layout.homeSections.every(kind => kind === 'featured' || kind === 'notes') || !unique(layout.homeSections)) {
    return '首页栏目设置有误，每个栏目只能出现一次。';
  }
  for (const module of layout.profileModules) {
    if (!module || !isIdentifier(module.id) || typeof module.visible !== 'boolean') {
      return '个人档案的模块设置有误，请重新载入工作区后再试。';
    }
    if (module.kind === 'text') {
      if (builtinModules.some(kind => kind === module.id)) return '个人档案的模块设置有误，请重新载入工作区后再试。';
      if ((module.title !== undefined && !isBilingual(module.title)) || (module.body !== undefined && !isBilingual(module.body))) {
        return '请使用自定义文字模块的中英文栏位填写标题和正文。';
      }
    } else if (!builtinModules.includes(module.kind) || module.id !== module.kind) {
      return '个人档案的模块设置有误，请重新载入工作区后再试。';
    }
    if (module.kind === 'timeline' && module.items !== undefined) {
      if (!Array.isArray(module.items) || !module.items.every(item => item && isIdentifier(item.id) &&
        isBilingual(item.date) && isBilingual(item.text) && (item.datetime === undefined || typeof item.datetime === 'string')) ||
        !unique(module.items.map(item => item.id))) {
        return '时间线设置有误，请重新载入工作区后再试。';
      }
    }
  }
  if (!unique(layout.profileModules.map(module => module.id))) return '个人档案的每个模块只能出现一次。';
}

/** @param {BilingualText | undefined} value */
function completeBilingual(value) {
  return Boolean(value?.zh.trim() && value.en.trim());
}

/** @param {PageLayout} layout */
export function pageLayoutPublicationIssue(layout) {
  for (const module of layout.profileModules.filter(module => module.visible)) {
    if (module.kind === 'text' && (!completeBilingual(module.title) || !completeBilingual(module.body))) {
      return '请补齐个人档案自定义文字模块的中英文标题和正文，或先隐藏该模块。';
    }
    if (module.kind === 'timeline') {
      const pending = (module.items ?? []).findIndex(item => !completeBilingual(item.date) || !completeBilingual(item.text));
      if (pending !== -1) return `请补齐时间线第 ${pending + 1} 条记录的中英文日期和内容，或先隐藏时间线。`;
    }
  }
}
