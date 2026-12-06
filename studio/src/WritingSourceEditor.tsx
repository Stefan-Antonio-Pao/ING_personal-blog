import type { Language, MetadataField } from './types';

type WritingSource = {
  label: string;
  url: string;
  note?: string;
};

function recordsFor(value: unknown): WritingSource[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((record) => {
    if (!record || typeof record !== 'object' || Array.isArray(record)) return [];
    const data = record as Record<string, unknown>;
    const note = String(data.note || '');
    return [{
      label: String(data.label || ''),
      url: String(data.url || ''),
      ...(note ? { note } : {}),
    }];
  });
}

function urlsFor(value: unknown): string[] {
  return recordsFor(value).map(({ url }) => url);
}

export function WritingSourceEditor({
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
  onChange: (value: WritingSource[]) => void;
}) {
  const records = recordsFor(value);
  const ownUrls = urlsFor(value);
  const counterpartUrls = urlsFor(counterpartValue);
  const hasEither = ownUrls.length > 0 || counterpartUrls.length > 0;
  const urlsMatch = JSON.stringify(ownUrls) === JSON.stringify(counterpartUrls);
  const labels = language === 'zh'
    ? {
        label: '来源名称',
        url: 'HTTPS 地址',
        note: '引用说明（可选）',
        add: '添加来源',
        remove: '删除这条来源',
        empty: '尚未登记引用来源。',
        parity: '中英文来源地址及顺序必须保持一致。',
      }
    : {
        label: 'Source label',
        url: 'HTTPS URL',
        note: 'Citation note (optional)',
        add: 'Add source',
        remove: 'Remove this source',
        empty: 'No cited sources recorded.',
        parity: 'Chinese and English source URLs and order must match.',
      };

  const update = (index: number, key: keyof WritingSource, nextValue: string) => {
    onChange(records.map((record, recordIndex) => {
      if (recordIndex !== index) return record;
      if (key === 'note' && !nextValue) {
        const { note: _note, ...rest } = record;
        return rest;
      }
      return { ...record, [key]: nextValue };
    }));
  };

  return (
    <fieldset className={`${className} metadata-field--sources`} data-writing-source-editor>
      <legend className="metadata-field__label">
        <span>{descriptor.label}</span>
        <small>{descriptor.labelEn}</small>
      </legend>
      {records.length > 0 ? (
        <div className="writing-source-editor__records">
          {records.map((record, index) => (
            <div className="writing-source-editor__record" key={`${index}-${record.url}`}>
              <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
              <label><b>{labels.label}</b><input type="text" value={record.label} onChange={(event) => update(index, 'label', event.target.value)} /></label>
              <label><b>{labels.url}</b><input type="url" inputMode="url" value={record.url} placeholder="https://" onChange={(event) => update(index, 'url', event.target.value)} /></label>
              <label className="is-wide"><b>{labels.note}</b><textarea rows={2} value={record.note || ''} onChange={(event) => update(index, 'note', event.target.value)} /></label>
              <button type="button" onClick={() => onChange(records.filter((_, recordIndex) => recordIndex !== index))} aria-label={labels.remove}>×</button>
            </div>
          ))}
        </div>
      ) : <p className="writing-source-editor__empty">{labels.empty}</p>}
      <button type="button" className="writing-source-editor__add" onClick={() => onChange([...records, { label: '', url: '' }])}><span aria-hidden="true">＋</span>{labels.add}</button>
      {hasEither && !urlsMatch && <em role="status">{labels.parity}</em>}
    </fieldset>
  );
}
