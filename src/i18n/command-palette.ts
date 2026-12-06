import type { Language } from './ui';

type CommandPaletteCopy = {
  eyebrow: string;
  title: string;
  searchLabel: string;
  searchPlaceholder: string;
  recent: string;
  matches: string;
  countTemplate: string;
  loading: string;
  loadError: string;
  noResults: string;
  noResultsHint: string;
  openFullSearch: string;
  randomWalk: string;
  keyboardHint: string;
  close: string;
};

export const commandPaletteCopy: Record<Language, CommandPaletteCopy> = {
  zh: {
    eyebrow: 'QUICK FIND · 00',
    title: '命令面板',
    searchLabel: '搜索公开档案',
    searchPlaceholder: '输入标题、主题或技术',
    recent: '最近更新',
    matches: '检索结果',
    countTemplate: '{count} 条记录',
    loading: '正在读取公开索引',
    loadError: '未能读取检索索引',
    noResults: '没有找到对应记录',
    noResultsHint: '可以缩短关键词，或打开完整搜索使用类型筛选。',
    openFullSearch: '打开完整搜索',
    randomWalk: '随机漫游',
    keyboardHint: '↑ ↓ 选择 · Enter 打开 · Esc 关闭',
    close: '关闭命令面板',
  },
  en: {
    eyebrow: 'QUICK FIND · 00',
    title: 'Command palette',
    searchLabel: 'Search the public archive',
    searchPlaceholder: 'Enter a title, topic, or technology',
    recent: 'Recently updated',
    matches: 'Search results',
    countTemplate: '{count} records',
    loading: 'Loading the public index',
    loadError: 'The search index could not be loaded',
    noResults: 'No matching records',
    noResultsHint: 'Try a shorter query, or open full search to use type filters.',
    openFullSearch: 'Open full search',
    randomWalk: 'Random walk',
    keyboardHint: '↑ ↓ select · Enter open · Esc close',
    close: 'Close command palette',
  },
};
