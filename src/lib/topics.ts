import type { Language } from '../i18n/ui';
import {
  topicByKey,
  topicDefinitions,
  type TopicDefinition,
  type TopicKey,
} from '../data/topics';
import { getArchiveRecords, type ArchiveKind, type ArchiveRecord } from './archive';

export type TopicSummary = {
  definition: TopicDefinition;
  records: ArchiveRecord[];
  latest: Date;
  kinds: ArchiveKind[];
};

export type RelatedTopic = {
  definition: TopicDefinition;
  count: number;
};

export async function getTopicSummaries(language: Language): Promise<TopicSummary[]> {
  const records = await getArchiveRecords(language);
  return topicDefinitions
    .map((definition) => {
      const connected = records.filter((record) => record.topicKeys.includes(definition.key));
      return {
        definition,
        records: connected,
        latest: connected[0]?.date ?? new Date(0),
        kinds: [...new Set(connected.map((record) => record.kind))],
      };
    })
    .filter((topic) => topic.records.length > 0)
    .sort((left, right) => (
      right.records.length - left.records.length
      || right.latest.getTime() - left.latest.getTime()
      || left.definition.label[language].localeCompare(right.definition.label[language], language)
    ));
}

export async function getTopicSummary(language: Language, key: TopicKey) {
  return (await getTopicSummaries(language)).find((topic) => topic.definition.key === key) ?? null;
}

export function getRelatedTopics(summary: TopicSummary): RelatedTopic[] {
  const counts = new Map<TopicKey, number>();
  summary.records.forEach((record) => {
    record.topicKeys.forEach((key) => {
      if (key !== summary.definition.key) counts.set(key, (counts.get(key) || 0) + 1);
    });
  });
  return [...counts.entries()]
    .flatMap(([key, count]) => {
      const definition = topicByKey.get(key);
      return definition ? [{ definition, count }] : [];
    })
    .sort((left, right) => right.count - left.count || left.definition.key.localeCompare(right.definition.key));
}
