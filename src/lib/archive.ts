import type { Language } from '../i18n/ui';
import { topicByKey, type TopicKey } from '../data/topics';
import { changelogHref, getLocalizedChangelog } from './changelog';
import { galleryHref, getLocalizedGallery } from './gallery';
import { getLocalizedLab } from './lab';
import { getLocalizedLibrary } from './library';
import { getLocalizedProjects, projectHref } from './projects';
import { getLocalizedWriting, writingHref } from './writing';

export type ArchiveKind = 'project' | 'writing' | 'gallery' | 'library' | 'lab' | 'changelog';

export type ArchiveRecord = {
  id: string;
  kind: ArchiveKind;
  title: string;
  summary: string;
  href: string;
  date: Date;
  dateLabel: string;
  status: string;
  topics: string[];
  topicKeys: TopicKey[];
  searchText: string;
};

function formatDate(date: Date, language: Language) {
  return new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : 'en-GB', {
    year: 'numeric',
    month: 'short',
  }).format(date);
}

const statusLabels = {
  zh: {
    complete: '已完成', 'in-progress': '进行中', mvp: 'MVP',
    technical: '技术', essay: '随笔', poetry: '诗歌', note: '笔记',
    photography: '摄影', manuscript: '手稿', drawing: '绘画', sound: '声音',
    want: '想读', reading: '在读', finished: '已完成', paused: '暂停',
    foundation: '底座', experience: '体验', content: '内容', services: '服务', release: '发布',
    live: '运行中', prototype: '原型', archived: '已归档',
  },
  en: {
    complete: 'Complete', 'in-progress': 'In progress', mvp: 'MVP',
    technical: 'Technical', essay: 'Essay', poetry: 'Poetry', note: 'Note',
    photography: 'Photography', manuscript: 'Manuscript', drawing: 'Drawing', sound: 'Sound',
    want: 'Want to read', reading: 'Reading', finished: 'Finished', paused: 'Paused',
    foundation: 'Foundation', experience: 'Experience', content: 'Content', services: 'Services', release: 'Release',
    live: 'Live', prototype: 'Prototype', archived: 'Archived',
  },
} as const;

function localizeStatus(language: Language, status: string) {
  return statusLabels[language][status as keyof typeof statusLabels[Language]] ?? status;
}

function createRecord(
  language: Language,
  record: Omit<ArchiveRecord, 'dateLabel' | 'searchText'>,
): ArchiveRecord {
  const topicLabels = record.topicKeys.flatMap((key) => {
    const topic = topicByKey.get(key);
    return topic ? [key, topic.label[language]] : [key];
  });
  const searchText = [record.title, record.summary, record.status, ...record.topics, ...topicLabels]
    .join(' ')
    .normalize('NFKC')
    .toLocaleLowerCase(language === 'zh' ? 'zh-CN' : 'en-US');

  return { ...record, dateLabel: formatDate(record.date, language), searchText };
}

export async function getArchiveRecords(language: Language): Promise<ArchiveRecord[]> {
  const [projects, writing, gallery, library, lab, changelog] = await Promise.all([
    getLocalizedProjects(language),
    getLocalizedWriting(language),
    getLocalizedGallery(language),
    getLocalizedLibrary(language),
    getLocalizedLab(language),
    getLocalizedChangelog(language),
  ]);

  const records: ArchiveRecord[] = [
    ...projects.map((entry) => createRecord(language, {
      id: `project-${entry.data.translationKey}`,
      kind: 'project',
      title: entry.data.title,
      summary: entry.data.summary,
      href: projectHref(entry),
      date: entry.data.updatedAt,
      status: localizeStatus(language, entry.data.status),
      topics: [...entry.data.themes, ...entry.data.stack, entry.data.role],
      topicKeys: entry.data.topics,
    })),
    ...writing.map((entry) => createRecord(language, {
      id: `writing-${entry.data.translationKey}`,
      kind: 'writing',
      title: entry.data.title,
      summary: entry.data.summary,
      href: writingHref(entry),
      date: entry.data.publishedAt ?? entry.data.updatedAt,
      status: localizeStatus(language, entry.data.kind),
      topics: [...entry.data.topics, ...entry.data.aliases],
      topicKeys: entry.data.topics,
    })),
    ...gallery.map((entry) => createRecord(language, {
      id: `gallery-${entry.data.translationKey}`,
      kind: 'gallery',
      title: entry.data.title,
      summary: entry.data.summary,
      href: galleryHref(entry),
      date: entry.data.publishedAt ?? entry.data.updatedAt,
      status: localizeStatus(language, entry.data.kind),
      topics: [entry.data.series, entry.data.kind],
      topicKeys: entry.data.topics,
    })),
    ...library.map((entry) => createRecord(language, {
      id: `library-${entry.data.translationKey}`,
      kind: 'library',
      title: entry.data.title,
      summary: entry.data.note,
      href: `/${language}/library/#${encodeURIComponent(entry.data.translationKey)}`,
      date: entry.data.updatedAt,
      status: localizeStatus(language, entry.data.status),
      topics: [entry.data.creator, entry.data.kind],
      topicKeys: entry.data.topics,
    })),
    ...lab.map((entry) => createRecord(language, {
      id: `lab-${entry.data.translationKey}`,
      kind: 'lab',
      title: entry.data.title,
      summary: entry.data.summary,
      href: `/${language}/lab/#${encodeURIComponent(entry.data.slug)}`,
      date: entry.data.recordedAt,
      status: localizeStatus(language, entry.data.status),
      topics: [...entry.data.controls, ...entry.data.compatibility],
      topicKeys: entry.data.topics,
    })),
    ...changelog.map((entry) => createRecord(language, {
      id: `changelog-${entry.data.translationKey}`,
      kind: 'changelog',
      title: entry.data.title,
      summary: entry.data.summary,
      href: changelogHref(entry),
      date: entry.data.recordedAt,
      status: localizeStatus(language, entry.data.stage),
      topics: [entry.data.milestone, entry.data.stage, ...entry.data.highlights],
      topicKeys: entry.data.topics,
    })),
  ];

  return records.sort((left, right) => (
    right.date.getTime() - left.date.getTime()
    || left.title.localeCompare(right.title, language)
  ));
}
