import type { APIRoute } from 'astro';
import { archiveCopy } from '../../i18n/archive';
import { isLanguage, type Language } from '../../i18n/ui';
import { getArchiveRecords } from '../../lib/archive';
import type { CommandIndexRecord } from '../../lib/command-index';

export function getStaticPaths() {
  return [{ params: { lang: 'zh' } }, { params: { lang: 'en' } }];
}

export const GET: APIRoute = async ({ params }) => {
  const language: Language = isLanguage(params.lang) ? params.lang : 'zh';
  const records = await getArchiveRecords(language);
  const labels = archiveCopy[language].typeLabels;

  const payload: CommandIndexRecord[] = records.map((record) => ({
    id: record.id,
    kind: record.kind,
    kindLabel: labels[record.kind],
    title: record.title,
    summary: record.summary,
    href: record.href,
    date: record.date.toISOString(),
    dateLabel: record.dateLabel,
    status: record.status,
    searchText: record.searchText,
  }));

  return new Response(JSON.stringify(payload), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=300, stale-while-revalidate=86400',
    },
  });
};
