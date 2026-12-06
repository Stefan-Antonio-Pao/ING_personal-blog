import type { Language, MetadataField } from './types';

type WritingRevision = {
  date: string;
  summary: string;
};

function recordsFor(value: unknown): WritingRevision[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((record) => {
    if (!record || typeof record !== 'object' || Array.isArray(record)) return [];
    const data = record as Record<string, unknown>;
    return [{
      date: String(data.date || '').slice(0, 10),
      summary: String(data.summary || ''),
    }];
  });
}

function datesFor(value: unknown): string[] {
  return recordsFor(value).map(({ date }) => date);
}

export function WritingRevisionEditor({
  language,
  descriptor,
  value,
  counterpartValue,
  className,
  onChange,
}: {
  language: Language;
  descriptor: MetadataField;
  value: unknown;
  counterpartValue: unknown;
  className: string;
  onChange: (value: WritingRevision[]) => void;
}) {
  const records = recordsFor(value);
  const ownDates = datesFor(value);
  const counterpartDates = datesFor(counterpartValue);
  const hasEither = ownDates.length > 0 || counterpartDates.length > 0;
  const datesMatch = JSON.stringify(ownDates) === JSON.stringify(counterpartDates);
  const labels = language === 'zh'
    ? {
        date: '日期',
        summary: '公开说明',
        add: '添加修订',
        remove: '删除这条修订',
        empty: '尚未登记公开修订。',
        parity: '中英文修订日期必须保持一致。',
      }
    : {
        date: 'Date',
        summary: 'Public summary',
        add: 'Add revision',
        remove: 'Remove this revision',
        empty: 'No public revisions recorded.',
        parity: 'Chinese and English revision dates must match.',
      };

  const update = (index: number, key: keyof WritingRevision, nextValue: string) => {
    onChange(records.map((record, recordIndex) => (
      recordIndex === index ? { ...record, [key]: nextValue } : record
    )));
  };

  const add = () => {
    const today = new Date().toISOString().slice(0, 10);
    onChange([...records, { date: today, summary: '' }]);
  };

  const remove = (index: number) => {
    onChange(records.filter((_, recordIndex) => recordIndex !== index));
  };

  return (
    <fieldset className={`${className} metadata-field--revisions`} data-writing-revision-editor>
      <legend className="metadata-field__label">
        <span>{descriptor.label}</span>
        <small>{descriptor.labelEn}</small>
      </legend>
      {records.length > 0 ? (
        <div className="writing-revision-editor__records">
          {records.map((record, index) => (
            <div className="writing-revision-editor__record" key={`${index}-${record.date}`}>
              <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
              <label>
                <b>{labels.date}</b>
                <input
                  type="date"
                  value={record.date}
                  onChange={(event) => update(index, 'date', event.target.value)}
                />
              </label>
              <label>
                <b>{labels.summary}</b>
                <textarea
                  rows={2}
                  value={record.summary}
                  onChange={(event) => update(index, 'summary', event.target.value)}
                />
              </label>
              <button type="button" onClick={() => remove(index)} aria-label={labels.remove}>×</button>
            </div>
          ))}
        </div>
      ) : <p className="writing-revision-editor__empty">{labels.empty}</p>}
      <button type="button" className="writing-revision-editor__add" onClick={add}><span aria-hidden="true">＋</span>{labels.add}</button>
      {hasEither && !datesMatch && <em role="status">{labels.parity}</em>}
    </fieldset>
  );
}
