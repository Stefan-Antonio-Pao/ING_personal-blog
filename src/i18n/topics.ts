import type { Language } from './ui';
import type { TopicDomain } from '../data/topics';

type TopicCopy = {
  indexCode: string;
  title: string;
  lead: string;
  recordCount: (count: number) => string;
  kinds: string;
  latest: string;
  open: string;
  empty: string;
  returnTopics: string;
  topicLinks: string;
  records: string;
  related: string;
  noRelated: string;
  viewMode: string;
  listMode: string;
  graphMode: string;
  graphTitle: string;
  graphLead: string;
  graphInstructions: string;
  selectedTopic: string;
  openSelected: string;
  zoomIn: string;
  zoomOut: string;
  resetZoom: string;
  domains: Record<TopicDomain, string>;
  recordKinds: Record<'project' | 'writing' | 'gallery' | 'library' | 'lab' | 'changelog', string>;
};

export const topicCopy: Record<Language, TopicCopy> = {
  zh: {
    indexCode: 'TOPIC CONSTELLATION · INDEX',
    title: '主题',
    lead: '主题将项目、文章、实验与站点记录连接到同一组路径。数量只计算当前语言中已经公开的内容。',
    recordCount: (count) => `${count} 条公开记录`,
    kinds: '内容类型',
    latest: '最近更新',
    open: '打开主题',
    empty: '当前没有可公开的主题记录。',
    returnTopics: '返回主题',
    topicLinks: '所属主题',
    records: '关联记录',
    related: '相邻主题',
    noRelated: '当前没有共同出现的其他主题。',
    viewMode: '查看方式',
    listMode: '列表',
    graphMode: '星图',
    graphTitle: '知识星图',
    graphLead: '节点大小对应公开记录数量，连线表示两个主题出现在同一份记录中。',
    graphInstructions: '选择节点可查看主题说明和关联数量；使用缩放控件调整星图大小。',
    selectedTopic: '当前主题',
    openSelected: '打开主题详情',
    zoomIn: '放大星图',
    zoomOut: '缩小星图',
    resetZoom: '重置缩放',
    domains: {
      care: '人本关怀',
      learning: '学习与教育',
      creation: '创作与交互',
      systems: '系统与工程',
    },
    recordKinds: {
      project: '项目',
      writing: '写作',
      gallery: '画廊',
      library: '书架',
      lab: '实验',
      changelog: '演化记录',
    },
  },
  en: {
    indexCode: 'TOPIC CONSTELLATION · INDEX',
    title: 'Topics',
    lead: 'Topics connect projects, writing, experiments, and site records through one shared set of paths. Counts include public records in the current language only.',
    recordCount: (count) => `${count} public ${count === 1 ? 'record' : 'records'}`,
    kinds: 'Record types',
    latest: 'Latest update',
    open: 'Open topic',
    empty: 'No public topic records are currently available.',
    returnTopics: 'Return to Topics',
    topicLinks: 'Topics in this record',
    records: 'Connected records',
    related: 'Adjacent topics',
    noRelated: 'No other topic currently appears with this one.',
    viewMode: 'View',
    listMode: 'List',
    graphMode: 'Constellation',
    graphTitle: 'Knowledge Constellation',
    graphLead: 'Node size follows the number of public records. A line means two topics appear in the same record.',
    graphInstructions: 'Select a node to inspect its description and connections. Use the controls to change the scale.',
    selectedTopic: 'Selected topic',
    openSelected: 'Open topic details',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    resetZoom: 'Reset zoom',
    domains: {
      care: 'Care',
      learning: 'Learning',
      creation: 'Creation',
      systems: 'Systems',
    },
    recordKinds: {
      project: 'Project',
      writing: 'Writing',
      gallery: 'Gallery',
      library: 'Library',
      lab: 'Lab',
      changelog: 'Changelog',
    },
  },
};
