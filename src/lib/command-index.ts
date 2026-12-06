export type CommandIndexRecord = {
  id: string;
  kind: string;
  kindLabel: string;
  title: string;
  summary: string;
  href: string;
  date: string;
  dateLabel: string;
  status: string;
  searchText: string;
};

export const isCommandIndexRecord = (value: unknown): value is CommandIndexRecord => {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return ['id', 'kind', 'kindLabel', 'title', 'summary', 'href', 'date', 'dateLabel', 'status', 'searchText']
    .every((key) => typeof record[key] === 'string');
};
