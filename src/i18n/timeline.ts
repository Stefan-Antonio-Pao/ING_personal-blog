import type { Language } from './ui';
import timelineData from '../data/timeline.json';

export const timelineFilters = ['all', 'site', 'projects', 'learning', 'roles'] as const;
export type TimelineFilter = (typeof timelineFilters)[number];

type TimelineCopy = {
  archiveCode: string;
  title: string;
  lead: string;
  filterLabel: string;
  scaleLabel: string;
  scales: {
    overview: string;
    detail: string;
  };
  filters: Record<TimelineFilter, string>;
  view: string;
  empty: string;
  rangeLabel: string;
  range: string;
};

export const timelineCopy: Record<Language, TimelineCopy> = {
  zh: {
    archiveCode: 'SELECTED COORDINATES · 2024—2026',
    title: '时轴',
    lead: '选择一些改变方法、方向与判断的坐标。项目、学习、角色与网站版本在同一条轴线上相遇。',
    filterLabel: '筛选时间坐标',
    scaleLabel: '阅读尺度',
    scales: { overview: '全景', detail: '详读' },
    filters: { all: '全部', site: '网站', projects: '项目', learning: '学习', roles: '角色' },
    view: '前往相关档案',
    empty: '这个分类目前没有公开坐标。',
    rangeLabel: '记录跨度',
    range: timelineData.range.zhDisplay,
  },
  en: {
    archiveCode: 'SELECTED COORDINATES · 2024—2026',
    title: 'Timeline',
    lead: 'Selected coordinates that changed a method, direction, or judgment. Projects, learning, roles, and site versions meet on one axis.',
    filterLabel: 'Filter timeline coordinates',
    scaleLabel: 'Reading scale',
    scales: { overview: 'Overview', detail: 'Detail' },
    filters: { all: 'All', site: 'Site', projects: 'Projects', learning: 'Learning', roles: 'Roles' },
    view: 'Open related record',
    empty: 'No public coordinate is recorded in this category.',
    rangeLabel: 'Recorded range',
    range: timelineData.range.enDisplay,
  },
};
