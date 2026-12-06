import type { Language } from './ui';

export const libraryKinds = ['all', 'book', 'film', 'music', 'game', 'tool'] as const;
export const libraryStatuses = ['all', 'want', 'reading', 'finished', 'paused'] as const;
export type LibraryKindFilter = (typeof libraryKinds)[number];
export type LibraryStatusFilter = (typeof libraryStatuses)[number];

type LibraryCopy = {
  archiveCode: string;
  title: string;
  lead: string;
  typeFilterLabel: string;
  statusFilterLabel: string;
  kinds: Record<LibraryKindFilter, string>;
  statuses: Record<LibraryStatusFilter, string>;
  empty: string;
  filterEmpty: string;
  rating: string;
  related: string;
  count: (count: number) => string;
  filterResultCount: (count: number) => string;
};

export const libraryCopy: Record<Language, LibraryCopy> = {
  zh: {
    archiveCode: 'PERSONAL LIBRARY · INDEX',
    title: '书架',
    lead: '阅读与长期回访的思想来源。首期从书籍开始，之后可加入电影、音乐、游戏与工具。',
    typeFilterLabel: '按媒介类型筛选',
    statusFilterLabel: '按阅读状态筛选',
    kinds: { all: '全部媒介', book: '书籍', film: '电影', music: '音乐', game: '游戏', tool: '工具' },
    statuses: { all: '全部状态', want: '想读', reading: '在读', finished: '读完', paused: '搁置' },
    empty: '目前没有公开书架记录。',
    filterEmpty: '当前筛选没有匹配的公开记录。',
    rating: '个人评分',
    related: '相关内容',
    count: (count) => `${count} 条公开记录`,
    filterResultCount: (count) => `筛选后显示 ${count} 条记录`,
  },
  en: {
    archiveCode: 'PERSONAL LIBRARY · INDEX',
    title: 'Library',
    lead: 'Sources for reading and long-term return. The first edition begins with books, with room for film, music, games, and tools.',
    typeFilterLabel: 'Filter by medium',
    statusFilterLabel: 'Filter by status',
    kinds: { all: 'All media', book: 'Books', film: 'Film', music: 'Music', game: 'Games', tool: 'Tools' },
    statuses: { all: 'All statuses', want: 'Want to read', reading: 'Reading', finished: 'Finished', paused: 'Paused' },
    empty: 'No library record is currently public.',
    filterEmpty: 'No public record matches the current filters.',
    rating: 'Personal rating',
    related: 'Related',
    count: (count) => `${count} public records`,
    filterResultCount: (count) => `${count} records shown after filtering`,
  },
};
