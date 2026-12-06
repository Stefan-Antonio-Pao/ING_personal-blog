import type { Language } from './ui';

export type NoteMaturity = 'seedling' | 'growing' | 'evergreen';

type WritingCopy = {
  archiveCode: string;
  title: string;
  lead: string;
  filtersLabel: string;
  filters: Record<'all' | 'technical' | 'essay' | 'poetry' | 'note', string>;
  browseLabel: string;
  sortLabel: string;
  sorts: Record<'published' | 'revised' | 'maturity', string>;
  topicLabel: string;
  allTopics: string;
  resultCount: (visible: number, total: number) => string;
  kinds: Record<'technical' | 'essay' | 'poetry' | 'note', string>;
  readingTime: (minutes: number) => string;
  revised: string;
  revisions: string;
  revisionsLead: string;
  revisedOn: (date: string) => string;
  maturity: string;
  maturities: Record<NoteMaturity, string>;
  aliases: string;
  sources: string;
  sourcesLead: string;
  sourceNote: string;
  noteConnections: string;
  relatedNotes: string;
  backlinks: string;
  noteConnectionsLead: string;
  view: string;
  empty: string;
  returnWriting: string;
  contents: string;
  featureArticle: string;
  chapterNavigation: string;
  openChapterNavigation: string;
  readingProgress: string;
  continueTopic: string;
  print: string;
};

export const writingCopy: Record<Language, WritingCopy> = {
  zh: {
    archiveCode: 'READING ROOM · INDEX',
    title: '写作',
    lead: '技术文章、随笔、诗歌与笔记按时间归档。不同类型保留各自的排版节奏。',
    filtersLabel: '按写作类型筛选',
    filters: { all: '全部', technical: '技术', essay: '随笔', poetry: '诗歌', note: '笔记' },
    browseLabel: '调整写作列表',
    sortLabel: '排序',
    sorts: { published: '首次发布', revised: '最近修订', maturity: '笔记状态' },
    topicLabel: '主题',
    allTopics: '全部主题',
    resultCount: (visible, total) => `显示 ${visible} / ${total} 篇`,
    kinds: { technical: '技术', essay: '随笔', poetry: '诗歌', note: '笔记' },
    readingTime: (minutes) => `${minutes} 分钟阅读`,
    revised: '修订',
    revisions: '修订记录',
    revisionsLead: '记录影响判断、证据或结构的公开修订。',
    revisedOn: (date) => `修订于 ${date}`,
    maturity: '笔记状态',
    maturities: { seedling: '初记', growing: '修订中', evergreen: '稳定' },
    aliases: '别名',
    sources: '引用来源',
    sourcesLead: '这则笔记直接使用或回应的资料。',
    sourceNote: '引用说明',
    noteConnections: '笔记关联',
    relatedNotes: '相关笔记',
    backlinks: '链接至此',
    noteConnectionsLead: '由作者明确建立的笔记关系。',
    view: '阅读全文',
    empty: '目前没有公开文章。',
    returnWriting: '返回写作',
    contents: '目录',
    featureArticle: '专题文章',
    chapterNavigation: '章节导航',
    openChapterNavigation: '展开章节导航',
    readingProgress: '阅读进度',
    continueTopic: '继续这一主题',
    print: '打印文章',
  },
  en: {
    archiveCode: 'READING ROOM · INDEX',
    title: 'Writing',
    lead: 'Technical writing, essays, poetry, and notes are arranged by date. Each type keeps its own reading rhythm.',
    filtersLabel: 'Filter by writing type',
    filters: { all: 'All', technical: 'Technical', essay: 'Essays', poetry: 'Poetry', note: 'Notes' },
    browseLabel: 'Adjust the Writing list',
    sortLabel: 'Sort',
    sorts: { published: 'First published', revised: 'Recently revised', maturity: 'Note status' },
    topicLabel: 'Topic',
    allTopics: 'All topics',
    resultCount: (visible, total) => `Showing ${visible} of ${total}`,
    kinds: { technical: 'Technical', essay: 'Essay', poetry: 'Poetry', note: 'Note' },
    readingTime: (minutes) => `${minutes} min read`,
    revised: 'Revised',
    revisions: 'Revision history',
    revisionsLead: 'Public revisions that changed the judgement, evidence, or structure.',
    revisedOn: (date) => `Revised ${date}`,
    maturity: 'Note status',
    maturities: { seedling: 'Early note', growing: 'Developing', evergreen: 'Stable' },
    aliases: 'Aliases',
    sources: 'Sources',
    sourcesLead: 'Material directly used or addressed by this note.',
    sourceNote: 'Citation note',
    noteConnections: 'Note connections',
    relatedNotes: 'Related notes',
    backlinks: 'Links here',
    noteConnectionsLead: 'Note relationships explicitly maintained by the author.',
    view: 'Read',
    empty: 'No writing is currently published.',
    returnWriting: 'Return to Writing',
    contents: 'Contents',
    featureArticle: 'Feature article',
    chapterNavigation: 'Chapter navigation',
    openChapterNavigation: 'Open chapter navigation',
    readingProgress: 'Reading progress',
    continueTopic: 'Continue this topic',
    print: 'Print article',
  },
};
