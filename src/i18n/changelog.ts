import type { Language } from './ui';

export const changelogStages = ['foundation', 'experience', 'content', 'services', 'release'] as const;
export type ChangelogStage = (typeof changelogStages)[number];

type ChangelogCopy = {
  archiveCode: string;
  title: string;
  lead: string;
  countTemplate: string;
  filterLabel: string;
  filters: Array<{ key: 'all' | ChangelogStage; label: string }>;
  stageLabels: Record<ChangelogStage, string>;
  highlightsLabel: string;
  detailOpen: string;
  relatedLabel: string;
  emptyTitle: string;
  emptyDescription: string;
  archiveAction: string;
  rssAction: string;
  returnAction: string;
};

export const changelogCopy: Record<Language, ChangelogCopy> = {
  zh: {
    archiveCode: 'SITE CHRONICLE · 12',
    title: '演化记录',
    lead: '记录 stefanpao.com 已经完成的结构、内容与体验变化。每条记录对应一个可以打开或核对的站点状态。',
    countTemplate: '共 {count} 条公开记录',
    filterLabel: '按阶段筛选',
    filters: [
      { key: 'all', label: '全部' },
      { key: 'foundation', label: '底座' },
      { key: 'experience', label: '体验' },
      { key: 'content', label: '内容' },
      { key: 'services', label: '服务' },
      { key: 'release', label: '发布' },
    ],
    stageLabels: { foundation: '底座', experience: '体验', content: '内容', services: '服务', release: '发布' },
    highlightsLabel: '本次变化',
    detailOpen: '阅读记录',
    relatedLabel: '相关位置',
    emptyTitle: '这个阶段暂无记录',
    emptyDescription: '可以切换到全部或其他阶段继续查看。',
    archiveAction: '在总览中查看全部内容',
    rssAction: '订阅 RSS',
    returnAction: '返回档案馆',
  },
  en: {
    archiveCode: 'SITE CHRONICLE · 12',
    title: 'Changelog',
    lead: 'A record of completed structural, content, and experience changes to stefanpao.com. Each entry points to a site state that can be opened or verified.',
    countTemplate: '{count} public records',
    filterLabel: 'Filter by stage',
    filters: [
      { key: 'all', label: 'All' },
      { key: 'foundation', label: 'Foundation' },
      { key: 'experience', label: 'Experience' },
      { key: 'content', label: 'Content' },
      { key: 'services', label: 'Services' },
      { key: 'release', label: 'Release' },
    ],
    stageLabels: { foundation: 'Foundation', experience: 'Experience', content: 'Content', services: 'Services', release: 'Release' },
    highlightsLabel: 'Changes',
    detailOpen: 'Read record',
    relatedLabel: 'Related places',
    emptyTitle: 'No record in this stage',
    emptyDescription: 'Choose All or another stage to continue.',
    archiveAction: 'View all content in All Archives',
    rssAction: 'Subscribe via RSS',
    returnAction: 'Return to the Archive',
  },
};
