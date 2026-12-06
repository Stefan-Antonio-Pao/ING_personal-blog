import type { Language } from './ui';
import type { ArchiveKind } from '../lib/archive';

type ArchiveCopy = {
  archiveCode: string;
  title: string;
  searchTitle: string;
  lead: string;
  searchLead: string;
  searchLabel: string;
  searchPlaceholder: string;
  searchHint: string;
  clearSearch: string;
  filterLabel: string;
  filters: Array<{ key: 'all' | ArchiveKind; label: string }>;
  sortLabel: string;
  sorts: Array<{ key: 'newest' | 'oldest' | 'title'; label: string }>;
  resultTemplate: string;
  emptyTitle: string;
  emptyDescription: string;
  openRecord: string;
  typeLabels: Record<ArchiveKind, string>;
  relatedLabel: string;
  relatedTitle: string;
  related: Array<{ label: string; description: string; href: string }>;
};

export const archiveCopy: Record<Language, ArchiveCopy> = {
  zh: {
    archiveCode: 'ALL ARCHIVES · 10',
    title: '总览',
    searchTitle: '搜索',
    lead: '项目、文章、画廊作品、书架、实验与网站演化记录汇集在同一份索引中，可按类型、时间与关键词查找。',
    searchLead: '输入标题、摘要、主题或使用过的技术，查找当前语言下的公开记录。',
    searchLabel: '搜索公开记录',
    searchPlaceholder: '输入标题、主题或技术',
    searchHint: '按 / 或 Command K 可直接开始搜索',
    clearSearch: '清除',
    filterLabel: '按类型筛选',
    filters: [
      { key: 'all', label: '全部' },
      { key: 'project', label: '项目' },
      { key: 'writing', label: '写作' },
      { key: 'gallery', label: '画廊' },
      { key: 'library', label: '书架' },
      { key: 'lab', label: '实验' },
      { key: 'changelog', label: '演化' },
    ],
    sortLabel: '排序',
    sorts: [
      { key: 'newest', label: '最近更新' },
      { key: 'oldest', label: '最早记录' },
      { key: 'title', label: '标题' },
    ],
    resultTemplate: '找到 {count} 条记录',
    emptyTitle: '没有找到对应记录',
    emptyDescription: '可以缩短关键词、切换类型，或清除当前条件。',
    openRecord: '打开记录',
    typeLabels: { project: '项目', writing: '写作', gallery: '画廊', library: '书架', lab: '实验', changelog: '演化记录' },
    relatedLabel: 'OTHER COORDINATES',
    relatedTitle: '继续沿着其他坐标查看。',
    related: [
      { label: '研究', description: '当前研究问题、方法与相关项目。', href: '/research/' },
      { label: '时轴', description: '曾经改变方向与判断的时间坐标。', href: '/timeline/' },
      { label: '此刻', description: '近期正在学习、开发与阅读的内容。', href: '/now/' },
      { label: '实验', description: '可操作的交互原型与技术试验。', href: '/lab/' },
    ],
  },
  en: {
    archiveCode: 'ALL ARCHIVES · 10',
    title: 'All Archives',
    searchTitle: 'Search',
    lead: 'Projects, writing, gallery works, library records, experiments, and site changes share one index with filters for type, time, and keywords.',
    searchLead: 'Search public records in this language by title, summary, topic, or technology.',
    searchLabel: 'Search public records',
    searchPlaceholder: 'Enter a title, topic, or technology',
    searchHint: 'Press / or Command K to start searching',
    clearSearch: 'Clear',
    filterLabel: 'Filter by type',
    filters: [
      { key: 'all', label: 'All' },
      { key: 'project', label: 'Projects' },
      { key: 'writing', label: 'Writing' },
      { key: 'gallery', label: 'Gallery' },
      { key: 'library', label: 'Library' },
      { key: 'lab', label: 'Lab' },
      { key: 'changelog', label: 'Changes' },
    ],
    sortLabel: 'Sort',
    sorts: [
      { key: 'newest', label: 'Recently updated' },
      { key: 'oldest', label: 'Earliest record' },
      { key: 'title', label: 'Title' },
    ],
    resultTemplate: '{count} records found',
    emptyTitle: 'No matching records',
    emptyDescription: 'Try a shorter query, choose another type, or clear the current filters.',
    openRecord: 'Open record',
    typeLabels: { project: 'Project', writing: 'Writing', gallery: 'Gallery', library: 'Library', lab: 'Lab', changelog: 'Changelog' },
    relatedLabel: 'OTHER COORDINATES',
    relatedTitle: 'Continue through another coordinate.',
    related: [
      { label: 'Research', description: 'Current questions, methods, and connected projects.', href: '/research/' },
      { label: 'Timeline', description: 'Dates that changed a direction or judgment.', href: '/timeline/' },
      { label: 'Now', description: 'What I am currently learning, building, and reading.', href: '/now/' },
      { label: 'Lab', description: 'Operable interaction prototypes and technical studies.', href: '/lab/' },
    ],
  },
};
