import { useMemo } from 'react';
import { parseFrontmatter, updateFrontmatter } from './frontmatter';
import type { StudioDocument } from './types';

type ProcessKind = 'discarded' | 'decision' | 'iteration' | 'validation';

type ProcessMedia = {
  src: string;
  alt: string;
  caption?: string;
  width: number;
  height: number;
};

type ProcessRecord = {
  id: string;
  kind: ProcessKind;
  title: string;
  situation: string;
  decision: string;
  reason: string;
  result: string;
  media: ProcessMedia[];
};

const kindOptions: Array<{ value: ProcessKind; label: string }> = [
  { value: 'discarded', label: '被推翻的方案' },
  { value: 'decision', label: '关键判断' },
  { value: 'iteration', label: '迭代' },
  { value: 'validation', label: '测试与验证' },
];

function processRecords(document: StudioDocument | null): ProcessRecord[] {
  if (!document) return [];
  const value = parseFrontmatter(document.frontmatter).data.process;
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
    const record = item as Record<string, unknown>;
    const media = Array.isArray(record.media)
      ? record.media.flatMap((entry) => {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return [];
        const asset = entry as Record<string, unknown>;
        return [{
          src: String(asset.src || ''),
          alt: String(asset.alt || ''),
          ...(asset.caption ? { caption: String(asset.caption) } : {}),
          width: Number(asset.width || 0),
          height: Number(asset.height || 0),
        }];
      })
      : [];
    return [{
      id: String(record.id || ''),
      kind: kindOptions.some(({ value: option }) => option === record.kind) ? record.kind as ProcessKind : 'decision',
      title: String(record.title || ''),
      situation: String(record.situation || ''),
      decision: String(record.decision || ''),
      reason: String(record.reason || ''),
      result: String(record.result || ''),
      media,
    }];
  });
}

function nextRecordId(records: ProcessRecord[]): string {
  let index = records.length + 1;
  while (records.some(({ id }) => id === `process-${index}`)) index += 1;
  return `process-${index}`;
}

export function ProjectProcessEditor({
  document,
  counterpart,
  onChange,
}: {
  document: StudioDocument;
  counterpart: StudioDocument | null;
  onChange: (next: StudioDocument) => void;
}) {
  const records = useMemo(() => processRecords(document), [document.frontmatter]);
  const counterpartRecords = useMemo(() => processRecords(counterpart), [counterpart?.frontmatter]);
  const counterpartShape = counterpartRecords.map(({ id, kind }) => `${id}:${kind}`);
  const currentShape = records.map(({ id, kind }) => `${id}:${kind}`);
  const parity = JSON.stringify(currentShape) === JSON.stringify(counterpartShape);

  const commit = (next: ProcessRecord[]) => {
    const normalized = next.map((record) => ({
      ...record,
      media: record.media.map((media) => ({
        src: media.src,
        alt: media.alt,
        ...(media.caption ? { caption: media.caption } : {}),
        width: media.width,
        height: media.height,
      })),
    }));
    onChange({
      ...document,
      frontmatter: updateFrontmatter(document.frontmatter, 'process', normalized, true),
    });
  };

  const updateRecord = <Key extends keyof ProcessRecord>(index: number, key: Key, value: ProcessRecord[Key]) => {
    commit(records.map((record, recordIndex) => recordIndex === index ? { ...record, [key]: value } : record));
  };
  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= records.length) return;
    const next = [...records];
    [next[index], next[target]] = [next[target], next[index]];
    commit(next);
  };
  const updateMedia = <Key extends keyof ProcessMedia>(recordIndex: number, mediaIndex: number, key: Key, value: ProcessMedia[Key]) => {
    const nextMedia = records[recordIndex].media.map((media, index) => index === mediaIndex ? { ...media, [key]: value } : media);
    updateRecord(recordIndex, 'media', nextMedia);
  };

  return (
    <section className="project-process-editor">
      <header>
        <div><span>PROJECT PROCESS</span><b>过程与判断</b></div>
        <small>{records.length} RECORDS</small>
      </header>
      <p className="project-process-editor__intro">记录真实限制、最终选择、判断依据与结果。没有已确认事实时保持为空；过程图最多两张，并先完成素材权利登记。</p>
      {!parity && (
        <p className="project-process-editor__parity" role="status">
          当前语言与另一语言的记录 ID、类型或顺序不一致；公开构建前必须补齐。
        </p>
      )}
      <div className="project-process-editor__records">
        {records.map((record, index) => (
          <details open key={`${record.id}-${index}`}>
            <summary>
              <span>{String(index + 1).padStart(2, '0')}</span>
              <b>{record.title || '未命名过程记录'}</b>
              <small>{kindOptions.find(({ value }) => value === record.kind)?.label}</small>
            </summary>
            <div className="project-process-editor__toolbar">
              <button type="button" onClick={() => move(index, -1)} disabled={index === 0}>上移</button>
              <button type="button" onClick={() => move(index, 1)} disabled={index === records.length - 1}>下移</button>
              <button type="button" className="is-danger" onClick={() => commit(records.filter((_, recordIndex) => recordIndex !== index))}>删除记录</button>
            </div>
            <div className="project-process-editor__fields">
              <label><span>稳定 ID</span><input value={record.id} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" onChange={(event) => updateRecord(index, 'id', event.target.value)} /></label>
              <label><span>记录类型</span><select value={record.kind} onChange={(event) => updateRecord(index, 'kind', event.target.value as ProcessKind)}>{kindOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
              <label className="is-wide"><span>标题</span><input value={record.title} onChange={(event) => updateRecord(index, 'title', event.target.value)} /></label>
              <label className="is-wide"><span>当时面对</span><textarea rows={2} value={record.situation} onChange={(event) => updateRecord(index, 'situation', event.target.value)} /></label>
              <label className="is-wide"><span>最终选择</span><textarea rows={2} value={record.decision} onChange={(event) => updateRecord(index, 'decision', event.target.value)} /></label>
              <label className="is-wide"><span>判断依据</span><textarea rows={2} value={record.reason} onChange={(event) => updateRecord(index, 'reason', event.target.value)} /></label>
              <label className="is-wide"><span>已有结果</span><textarea rows={2} value={record.result} onChange={(event) => updateRecord(index, 'result', event.target.value)} /></label>
            </div>
            <section className="project-process-editor__media">
              <header><span>过程图 · 最多两张</span><button type="button" disabled={record.media.length >= 2} onClick={() => updateRecord(index, 'media', [...record.media, { src: '', alt: '', width: 0, height: 0 }])}>添加过程图</button></header>
              {record.media.map((media, mediaIndex) => (
                <fieldset key={`${record.id}-media-${mediaIndex}`}>
                  <legend>MEDIA {String(mediaIndex + 1).padStart(2, '0')}</legend>
                  <label className="is-wide"><span>站内路径</span><input value={media.src} placeholder="/media/projects/..." onChange={(event) => updateMedia(index, mediaIndex, 'src', event.target.value)} /></label>
                  <label className="is-wide"><span>替代文本</span><textarea rows={2} value={media.alt} onChange={(event) => updateMedia(index, mediaIndex, 'alt', event.target.value)} /></label>
                  <label className="is-wide"><span>图片说明</span><input value={media.caption || ''} onChange={(event) => updateMedia(index, mediaIndex, 'caption', event.target.value)} /></label>
                  <label><span>宽度</span><input type="number" min="1" value={media.width || ''} onChange={(event) => updateMedia(index, mediaIndex, 'width', Number(event.target.value))} /></label>
                  <label><span>高度</span><input type="number" min="1" value={media.height || ''} onChange={(event) => updateMedia(index, mediaIndex, 'height', Number(event.target.value))} /></label>
                  <button type="button" className="is-danger" onClick={() => updateRecord(index, 'media', record.media.filter((_, targetIndex) => targetIndex !== mediaIndex))}>移除图片</button>
                </fieldset>
              ))}
            </section>
          </details>
        ))}
      </div>
      <button
        type="button"
        className="project-process-editor__add"
        onClick={() => commit([...records, {
          id: nextRecordId(records),
          kind: 'decision',
          title: '',
          situation: '',
          decision: '',
          reason: '',
          result: '',
          media: [],
        }])}
      >
        ＋ 新增过程记录
      </button>
    </section>
  );
}
