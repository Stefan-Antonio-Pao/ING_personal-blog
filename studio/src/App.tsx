import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildPreview,
  createPair,
  importGalleryImage,
  listEntries,
  loadGitReview,
  loadNow,
  loadTimeline,
  loadPair,
  recordGitVersion,
  removeDraft,
  removeNowDraft,
  removeTimelineDraft,
  saveNow,
  saveNowDraft,
  saveTimeline,
  saveTimelineDraft,
  savePair,
  saveDraft,
  startSession,
  validateProject,
} from './api';
import { prepareGalleryDerivatives, type CropAspect } from './assets';
import { GalleryAssetManager } from './GalleryAssetManager';
import { GitReviewPanel } from './GitReviewPanel';
import { ContactInbox } from './ContactInbox';
import { AnalyticsObservatory } from './AnalyticsObservatory';
import { MusicLibraryManager } from './MusicLibraryManager';
import { renderMarkdown } from './markdown';
import { NowEditor } from './NowEditor';
import { TimelineEditor } from './TimelineEditor';
import { ProjectProcessEditor } from './ProjectProcessEditor';
import { WritingRevisionEditor } from './WritingRevisionEditor';
import { WritingSourceEditor } from './WritingSourceEditor';
import { isMissing, parseFrontmatter, updateFrontmatter, valueForInput } from './frontmatter';
import type {
  BuildPreviewResult,
  CollectionInfo,
  ContentPair,
  Draft,
  DraftDocument,
  EntrySummary,
  GalleryAssetImportPayload,
  GitCommitResult,
  GitReview,
  Language,
  LinkAuditIssue,
  MetadataField,
  Session,
  StudioDocument,
  NowDraft,
  NowRecord,
  TimelineDraft,
  TimelineRecord,
  ValidationResult,
} from './types';

type ViewMode = 'edit' | 'split' | 'preview';
type SaveState = 'idle' | 'drafting' | 'drafted' | 'saving' | 'saved' | 'error';
type ActiveWorkspace = 'content' | 'now' | 'timeline';

const languageLabels: Record<Language, { name: string; code: string }> = {
  zh: { name: '中文', code: 'ZH' },
  en: { name: 'English', code: 'EN' },
};

function documentSnapshot(document: StudioDocument): DraftDocument {
  return {
    language: document.language,
    fileSlug: document.fileSlug,
    frontmatter: document.frontmatter,
    body: document.body,
    revision: document.revision,
  };
}

function pairSnapshot(pair: ContentPair): Partial<Record<Language, DraftDocument>> {
  return {
    ...(pair.zh ? { zh: documentSnapshot(pair.zh) } : {}),
    ...(pair.en ? { en: documentSnapshot(pair.en) } : {}),
  };
}

function applyDraft(pair: ContentPair, draft: Draft): ContentPair {
  const next = { ...pair };
  (['zh', 'en'] as const).forEach((language) => {
    const current = pair[language];
    const saved = draft.documents[language];
    if (!current || !saved) return;
    next[language] = { ...current, ...saved };
  });
  return next;
}

function collectionLabel(collection: string, info?: CollectionInfo): string {
  return info ? `${info.label} · ${info.labelEn}` : collection;
}

function StatusBadge({ value }: { value: string }) {
  return <span className={`status-badge status-badge--${value || 'unknown'}`}>{value || '—'}</span>;
}

function StudioInteraction() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const points: Array<{ x: number; y: number; age: number }> = [];
    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    let visible = false;
    let interactive = false;
    let activeGlass: HTMLElement | null = null;
    let frame = 0;

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(window.innerWidth * ratio);
      canvas.height = Math.floor(window.innerHeight * ratio);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    const draw = () => {
      context.clearRect(0, 0, window.innerWidth, window.innerHeight);
      if (visible && finePointer.matches) {
        if (!reducedMotion.matches && points.length > 2) {
          const gradient = context.createLinearGradient(points[0].x, points[0].y, x, y);
          gradient.addColorStop(0, 'rgba(202, 162, 93, 0)');
          gradient.addColorStop(0.55, 'rgba(202, 162, 93, .14)');
          gradient.addColorStop(1, 'rgba(229, 202, 145, .64)');
          context.beginPath();
          context.moveTo(points[0].x, points[0].y);
          for (let index = 1; index < points.length - 1; index += 1) {
            const point = points[index];
            const next = points[index + 1];
            context.quadraticCurveTo(point.x, point.y, (point.x + next.x) / 2, (point.y + next.y) / 2);
          }
          context.lineTo(x, y);
          context.strokeStyle = gradient;
          context.lineWidth = 0.9;
          context.lineCap = 'round';
          context.stroke();
        }
        points.forEach((point) => { point.age += 1; });
        while (points[0]?.age > 20) points.shift();
        context.save();
        context.shadowColor = 'rgba(229, 202, 145, .6)';
        context.shadowBlur = interactive ? 13 : 8;
        context.beginPath();
        context.strokeStyle = 'rgba(239, 218, 173, .94)';
        context.lineWidth = 1;
        context.arc(x, y, interactive ? 8 : 6, 0, Math.PI * 2);
        context.stroke();
        context.beginPath();
        context.fillStyle = 'rgba(247, 228, 188, .98)';
        context.arc(x, y, 1.3, 0, Math.PI * 2);
        context.fill();
        context.restore();
      } else {
        points.length = 0;
      }
      frame = requestAnimationFrame(draw);
    };
    const move = (event: PointerEvent) => {
      x = event.clientX;
      y = event.clientY;
      visible = true;
      canvas.parentElement?.style.setProperty('--studio-pointer-x', `${x}px`);
      canvas.parentElement?.style.setProperty('--studio-pointer-y', `${y}px`);
      const nextGlass = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-responsive-glass]') : null;
      if (nextGlass !== activeGlass) {
        activeGlass?.removeAttribute('data-glass-active');
        activeGlass = nextGlass;
        activeGlass?.setAttribute('data-glass-active', 'true');
      }
      if (activeGlass) {
        const bounds = activeGlass.getBoundingClientRect();
        activeGlass.style.setProperty('--glass-x', `${x - bounds.left}px`);
        activeGlass.style.setProperty('--glass-y', `${y - bounds.top}px`);
      }
      if (finePointer.matches) {
        points.push({ x, y, age: 0 });
        if (points.length > 20) points.shift();
      }
    };
    const over = (event: PointerEvent) => {
      interactive = Boolean(event.target instanceof Element && event.target.closest('button, a, input, textarea, select, summary'));
    };
    const leave = () => { visible = false; interactive = false; activeGlass?.removeAttribute('data-glass-active'); activeGlass = null; };

    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerover', over, { passive: true });
    window.addEventListener('pointerleave', leave);
    window.addEventListener('resize', resize, { passive: true });
    resize();
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerover', over);
      window.removeEventListener('pointerleave', leave);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <div className="studio-interaction" aria-hidden="true"><span /><canvas ref={canvasRef} /></div>;
}

function EmptyWorkspace() {
  return (
    <section className="empty-workspace">
      <span>EDITORIAL DESK · 00</span>
      <h2>选择一组双语档案</h2>
      <p>左侧列出当前 Markdown 内容。打开一组记录后，可以并排修改中英文、预览正文并保存草稿。</p>
    </section>
  );
}

function StructuredMetadataEditor({
  document,
  counterpart,
  fields,
  onChange,
}: {
  document: StudioDocument;
  counterpart: StudioDocument | null;
  fields: MetadataField[];
  onChange: (next: StudioDocument) => void;
}) {
  const parsed = useMemo(() => parseFrontmatter(document.frontmatter), [document.frontmatter]);
  const counterpartData = useMemo(() => parseFrontmatter(counterpart?.frontmatter || '').data, [counterpart?.frontmatter]);
  const [editError, setEditError] = useState('');

  const setField = (descriptor: MetadataField, value: unknown) => {
    try {
      let frontmatter = updateFrontmatter(document.frontmatter, descriptor.key, value, !descriptor.required);
      setEditError('');
      let derived: Partial<StudioDocument> = descriptor.key === 'title'
        ? { title: String(value || '') }
        : descriptor.key === 'publicationStatus' || descriptor.key === 'status'
          ? { publicationStatus: String(value || '') }
          : descriptor.key === 'disclosure'
            ? { disclosure: String(value || '') }
            : descriptor.key === 'updatedAt' || descriptor.key === 'recordedAt'
              ? { updatedAt: String(value || '') }
              : {};
      if (descriptor.key === 'revisions' && Array.isArray(value) && value.length > 0) {
        const latest = value.at(-1);
        const latestDate = latest && typeof latest === 'object' && !Array.isArray(latest)
          ? String((latest as Record<string, unknown>).date || '')
          : '';
        if (latestDate) {
          frontmatter = updateFrontmatter(frontmatter, 'updatedAt', latestDate);
          derived = { ...derived, updatedAt: latestDate };
        }
      }
      onChange({ ...document, ...derived, frontmatter });
    } catch (reason) {
      setEditError(reason instanceof Error ? reason.message : 'YAML 更新失败。');
    }
  };

  if (parsed.error) {
    return <div className="metadata-error"><span>YAML ERROR</span><p>{parsed.error}</p><small>请在下方高级 YAML 编辑器中修正后继续。</small></div>;
  }

  return (
    <section className="metadata-form" aria-label={`${languageLabels[document.language].name} metadata`}>
      <header><div><span>STRUCTURED METADATA</span><b>内容字段</b></div><small>{fields.length} FIELDS</small></header>
      <div className="metadata-form__grid">
        {fields.map((descriptor) => {
          if (descriptor.visibleWhen && parsed.data[descriptor.visibleWhen.key] !== descriptor.visibleWhen.equals) return null;
          const value = parsed.data[descriptor.key];
          const counterpartIsMissing = descriptor.bilingual && isMissing(counterpartData[descriptor.key]);
          const ownIsMissing = descriptor.required && isMissing(value);
          const id = `${document.language}-${descriptor.key}`;
          const label = <><span>{descriptor.label}</span><small>{descriptor.labelEn}{descriptor.required ? ' · REQUIRED' : ''}</small></>;
          const fieldClass = `metadata-field metadata-field--${descriptor.type}${ownIsMissing ? ' is-missing' : ''}${counterpartIsMissing ? ' counterpart-missing' : ''}`;

          if (descriptor.type === 'revisions') {
            return (
              <WritingRevisionEditor
                key={descriptor.key}
                language={document.language}
                descriptor={descriptor}
                value={value}
                counterpartValue={counterpartData[descriptor.key]}
                className={fieldClass}
                onChange={(nextValue) => setField(descriptor, nextValue)}
              />
            );
          }

          if (descriptor.type === 'sources') {
            return (
              <WritingSourceEditor
                key={descriptor.key}
                language={document.language}
                descriptor={descriptor}
                value={value}
                counterpartValue={counterpartData[descriptor.key]}
                className={fieldClass}
                onChange={(nextValue) => setField(descriptor, nextValue)}
              />
            );
          }

          if (descriptor.type === 'boolean') {
            return (
              <label className={fieldClass} htmlFor={id} key={descriptor.key}>
                <span className="metadata-field__label">{label}</span>
                <input id={id} type="checkbox" checked={Boolean(value)} onChange={(event) => setField(descriptor, event.target.checked)} />
                <i aria-hidden="true" />
                {counterpartIsMissing && <em>{document.language === 'zh' ? '英文缺少对应字段' : '中文缺少对应字段'}</em>}
              </label>
            );
          }

          let control;
          if (descriptor.type === 'select') {
            control = (
              <select id={id} value={valueForInput(value)} required={descriptor.required} onChange={(event) => setField(descriptor, event.target.value)}>
                {!descriptor.required && <option value="">—</option>}
                {descriptor.options?.map((option) => <option value={option} key={option}>{option}</option>)}
              </select>
            );
          } else if (descriptor.type === 'textarea') {
            control = <textarea id={id} rows={3} value={valueForInput(value)} required={descriptor.required} onChange={(event) => setField(descriptor, event.target.value)} />;
          } else if (descriptor.type === 'tags') {
            control = <input id={id} type="text" value={valueForInput(value)} required={descriptor.required} placeholder="使用逗号分隔" onChange={(event) => setField(descriptor, event.target.value.split(/[,，\n]/u).map((item) => item.trim()).filter(Boolean))} />;
          } else if (descriptor.type === 'number') {
            control = <input id={id} type="number" value={valueForInput(value)} required={descriptor.required} min={descriptor.min} max={descriptor.max} step={descriptor.step} onChange={(event) => setField(descriptor, event.target.value === '' ? '' : Number(event.target.value))} />;
          } else {
            control = <input id={id} type={descriptor.type === 'date' ? 'date' : 'text'} value={valueForInput(value)} required={descriptor.required} onChange={(event) => setField(descriptor, event.target.value)} />;
          }

          return (
            <label className={fieldClass} htmlFor={id} key={descriptor.key}>
              <span className="metadata-field__label">{label}</span>
              {control}
              {counterpartIsMissing && <em>{document.language === 'zh' ? '英文缺少对应字段' : '中文缺少对应字段'}</em>}
            </label>
          );
        })}
      </div>
      {editError && <p className="metadata-form__error" role="alert">{editError}</p>}
    </section>
  );
}

function bilingualReport(pair: ContentPair | null, info?: CollectionInfo) {
  if (!pair || !info) return { missing: [] as Array<{ language: Language; key: string; label: string }>, total: 0 };
  const missing: Array<{ language: Language; key: string; label: string }> = [];
  const bilingualFields = info.fields.filter((descriptor) => descriptor.bilingual);
  for (const language of ['zh', 'en'] as const) {
    const document = pair[language];
    const data = document ? parseFrontmatter(document.frontmatter).data : {};
    bilingualFields.forEach((descriptor) => {
      if (!document || isMissing(data[descriptor.key])) missing.push({ language, key: descriptor.key, label: descriptor.label });
    });
    if (info.hasBody && (!document || isMissing(document.body))) missing.push({ language, key: 'body', label: '正文' });
  }
  return { missing, total: (bilingualFields.length + (info.hasBody ? 1 : 0)) * 2 };
}

function BilingualHealth({ report }: { report: ReturnType<typeof bilingualReport> }) {
  const complete = report.total - report.missing.length;
  return (
    <div className={`bilingual-health${report.missing.length === 0 ? ' is-complete' : ''}`}>
      <div><i /><span>双语完整度</span><b>{complete}/{report.total}</b></div>
      {report.missing.length > 0 && (
        <details>
          <summary>{report.missing.length} 项待补</summary>
          <div>{report.missing.map((item) => <span key={`${item.language}-${item.key}`}>{item.language.toUpperCase()} · {item.label}</span>)}</div>
        </details>
      )}
    </div>
  );
}

function DocumentEditor({
  document,
  counterpart,
  info,
  mode,
  onChange,
}: {
  document: StudioDocument;
  counterpart: StudioDocument | null;
  info: CollectionInfo;
  mode: ViewMode;
  onChange: (next: StudioDocument) => void;
}) {
  const parsed = useMemo(() => parseFrontmatter(document.frontmatter).data, [document.frontmatter]);
  const previewSource = document.body.trim() || `# ${String(parsed.title || parsed.milestone || '')}\n\n${String(parsed.summary || parsed.note || '')}`;
  const preview = useMemo(() => renderMarkdown(previewSource), [previewSource]);
  const update = (field: 'frontmatter' | 'body', value: string) => onChange({ ...document, [field]: value });

  return (
    <article className={`document-editor document-editor--${mode}`}>
      <header className="document-editor__header">
        <div><span>{languageLabels[document.language].code}</span><h2>{languageLabels[document.language].name}</h2></div>
        <p>{document.relativePath}</p>
        <StatusBadge value={document.publicationStatus} />
      </header>

      {mode !== 'preview' && (
        <div className={`document-editor__inputs${info.hasBody ? '' : ' document-editor__inputs--metadata-only'}`}>
          <StructuredMetadataEditor document={document} counterpart={counterpart} fields={info.fields} onChange={onChange} />
          {document.collection === 'projects' && <ProjectProcessEditor document={document} counterpart={counterpart} onChange={onChange} />}
          <details className="advanced-yaml">
            <summary><span>ADVANCED</span> 原始 YAML</summary>
            <label>
              <span>YAML metadata</span>
              <textarea
                className="frontmatter-editor"
                spellCheck={false}
                value={document.frontmatter}
                onChange={(event) => update('frontmatter', event.target.value)}
              />
            </label>
          </details>
          {info.hasBody && <label className="body-editor">
            <span>MARKDOWN · 正文</span>
            <textarea
              spellCheck
              value={document.body}
              onChange={(event) => update('body', event.target.value)}
            />
          </label>}
        </div>
      )}

      {mode !== 'edit' && (
        <div className="document-preview" data-preview-language={document.language}>
          <div className="document-preview__folio"><span>PREVIEW</span><i>{document.language.toUpperCase()}</i></div>
          <div className="document-preview__body" dangerouslySetInnerHTML={{ __html: preview }} />
        </div>
      )}
    </article>
  );
}

function CreationDialog({
  collections,
  onClose,
  onCreate,
}: {
  collections: Record<string, CollectionInfo>;
  onClose: () => void;
  onCreate: (collection: string, slug: string, key: string, templateVariant?: string) => Promise<void>;
}) {
  const available = Object.entries(collections).filter(([, info]) => info.template);
  const [collection, setCollection] = useState(available[0]?.[0] || 'writing');
  const activeCollection = collections[collection];
  const templateVariants = activeCollection?.templateVariants ?? [];
  const [templateVariant, setTemplateVariant] = useState(activeCollection?.template || '');
  const [slug, setSlug] = useState('');
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const safe = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!safe.test(slug) || !safe.test(key)) {
      setError('文件名与翻译键只能使用小写英文、数字和连字符。');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onCreate(collection, slug, key, templateVariants.length > 1 ? templateVariant : undefined);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '新建内容失败。');
      setBusy(false);
    }
  };

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form className="creation-dialog" onSubmit={submit}>
        <header><span>NEW BILINGUAL ENTRY</span><h2>新建双语内容</h2><button type="button" onClick={onClose} aria-label="关闭">×</button></header>
        <label><span>内容类型</span><select value={collection} onChange={(event) => { const next = event.target.value; setCollection(next); setTemplateVariant(collections[next]?.template || ''); }}>{available.map(([keyName, info]) => <option key={keyName} value={keyName}>{collectionLabel(keyName, info)}</option>)}</select></label>
        {templateVariants.length > 1 && <label><span>写作模板 / Writing template</span><select value={templateVariant} onChange={(event) => setTemplateVariant(event.target.value)}>{templateVariants.map((variant) => <option key={variant.value} value={variant.value}>{variant.label} · {variant.labelEn}</option>)}</select></label>}
        <label><span>文件名 / File slug</span><input value={slug} onChange={(event) => { setSlug(event.target.value); if (!key) setKey(event.target.value); }} placeholder="new-entry" autoFocus /></label>
        <label><span>双语对应键 / Translation key</span><input value={key} onChange={(event) => setKey(event.target.value)} placeholder="new-entry" /></label>
        <p>将从后端白名单内的 `docs/templates` 同时建立中文与英文 Markdown 草稿。公开状态仍由内容字段和全站检查决定。</p>
        {error && <div className="form-error" role="alert">{error}</div>}
        <footer><button type="button" onClick={onClose}>取消</button><button className="primary-action" disabled={busy}>{busy ? '正在建立…' : '建立双语草稿'}</button></footer>
      </form>
    </div>
  );
}

function GalleryAssetDialog({
  pair,
  onClose,
  onImport,
}: {
  pair: ContentPair;
  onClose: () => void;
  onImport: (payload: GalleryAssetImportPayload) => Promise<void>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [assetSlug, setAssetSlug] = useState('image-01');
  const [aspect, setAspect] = useState<CropAspect>('original');
  const [focusX, setFocusX] = useState(.5);
  const [focusY, setFocusY] = useState(.5);
  const [rights, setRights] = useState<'self-created' | 'licensed'>('self-created');
  const [creator, setCreator] = useState('Stefan Pao');
  const [titleZh, setTitleZh] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [useZh, setUseZh] = useState('');
  const [useEn, setUseEn] = useState('');
  const [altZh, setAltZh] = useState('');
  const [altEn, setAltEn] = useState('');
  const [captionZh, setCaptionZh] = useState('');
  const [captionEn, setCaptionEn] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const acceptFile = (next: File | undefined) => {
    if (!next) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(next.type)) {
      setError('仅支持 JPEG、PNG 与 WebP 图片。');
      return;
    }
    if (next.size > 40 * 1024 * 1024) {
      setError('原图不能超过 40 MiB。');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const url = URL.createObjectURL(next);
    const image = new Image();
    image.onload = () => setDimensions({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => setError('无法读取这张图片。');
    image.src = url;
    setFile(next);
    setPreviewUrl(url);
    setError('');
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!file || !pair.zh || !pair.en) {
      setError('请先选择图片，并确认中英文记录都存在。');
      return;
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(assetSlug)) {
      setError('素材文件名只能使用小写英文、数字和连字符。');
      return;
    }
    setError('');
    try {
      setBusy('正在生成 640–1920px WebP 衍生图…');
      const derivatives = await prepareGalleryDerivatives(file, aspect, focusX, focusY);
      setBusy('正在写入双语媒体记录与版权台账…');
      await onImport({
        translationKey: pair.translationKey,
        fileSlug: pair.zh.fileSlug,
        expectedRevisions: { zh: pair.zh.revision, en: pair.en.revision },
        assetSlug,
        rights,
        creator,
        title: { zh: titleZh, en: titleEn },
        use: { zh: useZh, en: useEn },
        alt: { zh: altZh, en: altEn },
        caption: { zh: captionZh, en: captionEn },
        derivatives,
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '素材导入失败。');
      setBusy('');
    }
  };

  const aspectRatio = aspect === 'original'
    ? `${dimensions.width || 4} / ${dimensions.height || 3}`
    : aspect.replace(':', ' / ');

  return (
    <div className="dialog-backdrop asset-dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}>
      <form className="asset-dialog" onSubmit={submit}>
        <header><div><span>ASSET LIBRARY · GALLERY</span><h2>导入画廊图片</h2><p>{pair.zh?.title || pair.en?.title}</p></div><button type="button" onClick={onClose} disabled={Boolean(busy)} aria-label="关闭素材导入">×</button></header>
        <div className="asset-dialog__layout">
          <section className="asset-crop-workbench">
            <button
              type="button"
              className={`asset-dropzone${previewUrl ? ' has-image' : ''}`}
              onClick={() => inputRef.current?.click()}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => { event.preventDefault(); acceptFile(event.dataTransfer.files[0]); }}
              style={{ aspectRatio, '--asset-focus-x': `${focusX * 100}%`, '--asset-focus-y': `${focusY * 100}%` } as React.CSSProperties}
            >
              {previewUrl ? <img src={previewUrl} alt="本地裁切预览" /> : <><i>＋</i><b>拖放或选择原图</b><small>JPEG / PNG / WebP · 原图只在浏览器中处理</small></>}
            </button>
            <input ref={inputRef} type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(event) => acceptFile(event.target.files?.[0])} />
            <div className="asset-crop-controls">
              <label><span>裁切比例</span><select value={aspect} onChange={(event) => setAspect(event.target.value as CropAspect)}><option value="original">保留原比例</option><option value="1:1">1 : 1</option><option value="4:3">4 : 3</option><option value="3:2">3 : 2</option><option value="16:9">16 : 9</option></select></label>
              <label><span>水平焦点</span><input type="range" min="0" max="1" step="0.01" value={focusX} onChange={(event) => setFocusX(Number(event.target.value))} /></label>
              <label><span>垂直焦点</span><input type="range" min="0" max="1" step="0.01" value={focusY} onChange={(event) => setFocusY(Number(event.target.value))} /></label>
            </div>
            <p className="asset-source-note"><span>{file ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} MiB` : '尚未选择文件'}</span><b>{dimensions.width ? `${dimensions.width} × ${dimensions.height}` : '—'}</b></p>
          </section>

          <section className="asset-metadata">
            <div className="asset-fields asset-fields--compact">
              <label><span>素材文件名</span><input value={assetSlug} onChange={(event) => setAssetSlug(event.target.value)} required /></label>
              <label><span>权利状态</span><select value={rights} onChange={(event) => setRights(event.target.value as 'self-created' | 'licensed')}><option value="self-created">本人创作</option><option value="licensed">已获许可</option></select></label>
              <label className="asset-fields__wide"><span>创作者</span><input value={creator} onChange={(event) => setCreator(event.target.value)} required /></label>
            </div>
            <div className="asset-language-grid">
              <fieldset><legend><i>ZH</i> 中文记录</legend><label><span>台账名称</span><input value={titleZh} onChange={(event) => setTitleZh(event.target.value)} required /></label><label><span>公开用途</span><input value={useZh} onChange={(event) => setUseZh(event.target.value)} required /></label><label><span>替代文本</span><textarea rows={3} value={altZh} onChange={(event) => setAltZh(event.target.value)} required /></label><label><span>可选说明</span><input value={captionZh} onChange={(event) => setCaptionZh(event.target.value)} /></label></fieldset>
              <fieldset><legend><i>EN</i> English record</legend><label><span>Register title</span><input value={titleEn} onChange={(event) => setTitleEn(event.target.value)} required /></label><label><span>Public use</span><input value={useEn} onChange={(event) => setUseEn(event.target.value)} required /></label><label><span>Alternative text</span><textarea rows={3} value={altEn} onChange={(event) => setAltEn(event.target.value)} required /></label><label><span>Optional caption</span><input value={captionEn} onChange={(event) => setCaptionEn(event.target.value)} /></label></fieldset>
            </div>
            <div className="asset-rights-note"><span>RIGHTS CHECK</span><p>参考图不能导入公开目录。导入后会同时更新中英文 Gallery 媒体字段与公开资产台账，并保留修改前版本。</p></div>
          </section>
        </div>
        {error && <div className="form-error" role="alert">{error}</div>}
        <footer><span>{busy || '将生成不放大的响应式 WebP，原图不会写入仓库。'}</span><button type="button" onClick={onClose} disabled={Boolean(busy)}>取消</button><button className="primary-action" disabled={Boolean(busy) || !file}>{busy ? '处理中…' : '生成并登记素材'}</button></footer>
      </form>
    </div>
  );
}

function ValidationPanel({ result, onClose }: { result: ValidationResult; onClose: () => void }) {
  return (
    <aside className="validation-panel">
      <header><div><span>VALIDATION</span><h2>{result.ok ? '检查通过' : '检查未通过'}</h2></div><button onClick={onClose} aria-label="关闭检查结果">×</button></header>
      <pre>{result.output.trim() || '检查没有返回文本。'}</pre>
    </aside>
  );
}

function previewHref(pair: ContentPair, language: Language, baseUrl: string): string | null {
  const document = pair[language];
  if (!document) return null;
  const metadata = parseFrontmatter(document.frontmatter).data;
  const isPublic = document.disclosure === 'public';
  const isPublished = document.publicationStatus === 'published';
  const routeAvailable = pair.collection === 'projects'
    ? isPublic
    : isPublic && isPublished && (pair.collection !== 'gallery' || metadata.rights !== 'reference-only');
  if (!routeAvailable) return null;
  const routes: Record<string, string> = {
    projects: `/${language}/projects/${document.slug}/`,
    writing: `/${language}/writing/${document.slug}/`,
    gallery: `/${language}/gallery/${document.slug}/`,
    library: `/${language}/library/`,
    lab: `/${language}/lab/`,
    changelog: `/${language}/changelog/#${document.slug}`,
  };
  return `${baseUrl}${routes[pair.collection] || `/${language}/`}`;
}

function BuildPreviewPanel({ result, pair, standalonePath, onClose }: { result: BuildPreviewResult; pair: ContentPair | null; standalonePath?: 'now' | 'timeline'; onClose: () => void }) {
  const links = (['zh', 'en'] as const)
    .map((language) => ({ language, href: standalonePath ? `${result.baseUrl}/${language}/${standalonePath}/` : pair ? previewHref(pair, language, result.baseUrl) : null }))
    .filter((item): item is { language: Language; href: string } => Boolean(item.href));
  const issueLabels: Record<LinkAuditIssue['kind'], string> = {
    'missing-target': '目标页面或文件不存在',
    'missing-anchor': '页内锚点不存在',
    'invalid-url': '地址无法解析',
    'invalid-encoding': '地址编码无效',
    'escaped-root': '路径越出构建目录',
  };
  return (
    <aside className="validation-panel build-preview-panel">
      <header><div><span>ASTRO BUILD PREVIEW</span><h2>{result.ok ? '正式站点预览已生成' : '预览构建未通过'}</h2></div><button onClick={onClose} aria-label="关闭构建预览">×</button></header>
      <div className="build-preview-panel__body">
        {result.ok && (
          <div className="build-preview-panel__links">
            <p>以下链接使用刚刚生成的 Astro 页面。未发布或非公开草稿不会进入正式构建，仍可使用编辑区内预览。</p>
            {links.map(({ language, href }) => <a key={language} href={href} target="_blank" rel="noreferrer"><span>{languageLabels[language].name}</span><b>打开正式样式预览</b><i>↗</i></a>)}
            {links.length === 0 && <div className="build-preview-panel__empty"><span>DRAFT ONLY</span><b>当前记录没有公开构建路由</b><small>请在编辑区预览；发布状态与披露级别满足要求后，这里才会出现正式页面入口。</small></div>}
          </div>
        )}
        <section className={`build-preview-panel__audit${result.linkReport.available && result.linkReport.issues.length ? ' build-preview-panel__audit--failed' : ''}`} aria-label="站内链接检查">
          <div className="build-preview-panel__audit-heading">
            <div><span>INTERNAL LINK AUDIT</span><h3>站内链接检查</h3></div>
            {result.linkReport.available && <b>{result.linkReport.issues.length ? `${result.linkReport.issues.length} 处待修正` : '检查通过'}</b>}
          </div>
          {result.linkReport.available ? (
            <>
              <dl>
                <div><dt>构建页面</dt><dd>{result.linkReport.pages}</dd></div>
                <div><dt>内部引用</dt><dd>{result.linkReport.checkedReferences}</dd></div>
                <div><dt>问题</dt><dd>{result.linkReport.issues.length}</dd></div>
              </dl>
              {result.linkReport.issues.length === 0 ? (
                <p className="build-preview-panel__audit-success">本次构建中的页面、资源与页内锚点均可到达。</p>
              ) : (
                <ol className="build-preview-panel__issues">
                  {result.linkReport.issues.map((entry, index) => (
                    <li key={`${entry.kind}-${entry.source}-${entry.target}`}>
                      <span>{String(index + 1).padStart(2, '0')} · {issueLabels[entry.kind]}</span>
                      <b>{entry.sourceRoute}</b>
                      <code>{entry.target}</code>
                      <small>{entry.source}</small>
                    </li>
                  ))}
                </ol>
              )}
            </>
          ) : (
            <p className="build-preview-panel__audit-unavailable">{result.linkReport.message || '本次没有可读取的链接检查结果。请先处理构建错误后重试。'}</p>
          )}
        </section>
        <details className="build-preview-panel__output"><summary>查看完整构建输出</summary><pre>{result.output.trim() || '构建没有返回文本。'}</pre></details>
      </div>
    </aside>
  );
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [entries, setEntries] = useState<EntrySummary[]>([]);
  const [pair, setPair] = useState<ContentPair | null>(null);
  const [pendingDraft, setPendingDraft] = useState<Draft | null>(null);
  const [activeWorkspace, setActiveWorkspace] = useState<ActiveWorkspace>('content');
  const [nowRecord, setNowRecord] = useState<NowRecord | null>(null);
  const [pendingNowDraft, setPendingNowDraft] = useState<NowDraft | null>(null);
  const [timelineRecord, setTimelineRecord] = useState<TimelineRecord | null>(null);
  const [pendingTimelineDraft, setPendingTimelineDraft] = useState<TimelineDraft | null>(null);
  const [selectedId, setSelectedId] = useState('');
  const [collectionFilter, setCollectionFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<ViewMode>('split');
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [message, setMessage] = useState('正在连接本地档案…');
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [showAssets, setShowAssets] = useState(false);
  const [showMusicLibrary, setShowMusicLibrary] = useState(false);
  const [showContactInbox, setShowContactInbox] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [validating, setValidating] = useState(false);
  const [buildResult, setBuildResult] = useState<BuildPreviewResult | null>(null);
  const [building, setBuilding] = useState(false);
  const [gitReview, setGitReview] = useState<GitReview | null>(null);
  const [showGitReview, setShowGitReview] = useState(false);
  const [refreshingGit, setRefreshingGit] = useState(false);
  const [committingGit, setCommittingGit] = useState(false);
  const [gitCommitResult, setGitCommitResult] = useState<GitCommitResult | null>(null);
  const initialSnapshot = useRef('');
  const nowInitialSnapshot = useRef('');
  const timelineInitialSnapshot = useRef('');
  const draftTimer = useRef<number | undefined>(undefined);
  const nowDraftTimer = useRef<number | undefined>(undefined);
  const timelineDraftTimer = useRef<number | undefined>(undefined);

  const refreshEntries = useCallback(async () => {
    const next = await listEntries();
    setEntries(next);
    return next;
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const nextSession = await startSession();
        if (!active) return;
        setSession(nextSession);
        const nextEntries = await refreshEntries();
        if (!active) return;
        setMessage(`${nextEntries.length} 组内容 · 本地连接`);
      } catch (reason) {
        if (!active) return;
        setError(reason instanceof Error ? reason.message : '无法连接 Archive Studio 本地服务。');
      }
    })();
    return () => { active = false; };
  }, [refreshEntries]);

  const serializedPair = useMemo(() => pair ? JSON.stringify(pairSnapshot(pair)) : '', [pair]);
  const contentDirty = Boolean(pair && serializedPair !== initialSnapshot.current);
  const serializedNow = useMemo(() => nowRecord ? JSON.stringify(nowRecord.data) : '', [nowRecord]);
  const nowDirty = Boolean(nowRecord && serializedNow !== nowInitialSnapshot.current);
  const serializedTimeline = useMemo(() => timelineRecord ? JSON.stringify(timelineRecord.data) : '', [timelineRecord]);
  const timelineDirty = Boolean(timelineRecord && serializedTimeline !== timelineInitialSnapshot.current);
  const activeDirty = activeWorkspace === 'now' ? nowDirty : activeWorkspace === 'timeline' ? timelineDirty : contentDirty;

  useEffect(() => {
    if (!pair || !contentDirty) return;
    window.clearTimeout(draftTimer.current);
    setSaveState('drafting');
    draftTimer.current = window.setTimeout(async () => {
      try {
        const draft = await saveDraft(pair.collection, pair.translationKey, pairSnapshot(pair));
        setSaveState('drafted');
        setMessage(`草稿已自动保存 · ${new Date(draft.savedAt).toLocaleTimeString()}`);
      } catch (reason) {
        setSaveState('error');
        setError(reason instanceof Error ? reason.message : '自动保存草稿失败。');
      }
    }, 1200);
    return () => window.clearTimeout(draftTimer.current);
  }, [contentDirty, pair, serializedPair]);

  useEffect(() => {
    if (!nowRecord || !nowDirty) return;
    window.clearTimeout(nowDraftTimer.current);
    setSaveState('drafting');
    nowDraftTimer.current = window.setTimeout(async () => {
      try {
        const draft = await saveNowDraft(nowRecord.data, nowRecord.revision);
        setSaveState('drafted');
        setMessage(`Now 草稿已自动保存 · ${new Date(draft.savedAt).toLocaleTimeString()}`);
      } catch (reason) {
        setSaveState('error');
        setError(reason instanceof Error ? reason.message : 'Now 自动草稿保存失败。');
      }
    }, 1200);
    return () => window.clearTimeout(nowDraftTimer.current);
  }, [nowDirty, nowRecord, serializedNow]);

  useEffect(() => {
    if (!timelineRecord || !timelineDirty) return;
    window.clearTimeout(timelineDraftTimer.current);
    setSaveState('drafting');
    timelineDraftTimer.current = window.setTimeout(async () => {
      try {
        const draft = await saveTimelineDraft(timelineRecord.data, timelineRecord.revision);
        setSaveState('drafted');
        setMessage(`Timeline 草稿已自动保存 · ${new Date(draft.savedAt).toLocaleTimeString()}`);
      } catch (reason) {
        setSaveState('error');
        setError(reason instanceof Error ? reason.message : 'Timeline 自动草稿保存失败。');
      }
    }, 1200);
    return () => window.clearTimeout(timelineDraftTimer.current);
  }, [serializedTimeline, timelineDirty, timelineRecord]);

  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!contentDirty && !nowDirty && !timelineDirty) return;
      event.preventDefault();
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [contentDirty, nowDirty, timelineDirty]);

  const openEntry = async (entry: EntrySummary) => {
    if (activeDirty && !window.confirm('当前修改尚未写入源文件。继续切换吗？自动草稿仍会保留。')) return;
    setError('');
    setMessage('正在读取双语档案…');
    try {
      const response = await loadPair(entry.collection, entry.translationKey);
      setPair(response.pair);
      setActiveWorkspace('content');
      setPendingDraft(response.draft);
      setSelectedId(entry.id);
      initialSnapshot.current = JSON.stringify(pairSnapshot(response.pair));
      setSaveState('idle');
      setMessage(response.draft ? '发现较早保存的工作草稿' : '已载入当前 Markdown');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '读取内容失败。');
    }
  };

  const openNowWorkspace = async () => {
    if (activeWorkspace !== 'now' && activeDirty && !window.confirm('当前修改尚未写入。继续切换吗？自动草稿仍会保留。')) return;
    setError('');
    setBuildResult(null);
    if (nowRecord) {
      setActiveWorkspace('now');
      setSelectedId('');
      return;
    }
    setMessage('正在读取 Now 双语信号…');
    try {
      const response = await loadNow();
      setNowRecord(response.record);
      setPendingNowDraft(response.draft);
      nowInitialSnapshot.current = JSON.stringify(response.record.data);
      setActiveWorkspace('now');
      setSelectedId('');
      setSaveState('idle');
      setMessage(response.draft ? '发现 Now 工作草稿' : '已载入 Now 数据');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '读取 Now 数据失败。');
    }
  };

  const openTimelineWorkspace = async () => {
    if (activeWorkspace !== 'timeline' && activeDirty && !window.confirm('当前修改尚未写入。继续切换吗？自动草稿仍会保留。')) return;
    setError('');
    setBuildResult(null);
    if (timelineRecord) {
      setActiveWorkspace('timeline');
      setSelectedId('');
      return;
    }
    setMessage('正在读取 Timeline 双语坐标…');
    try {
      const response = await loadTimeline();
      setTimelineRecord(response.record);
      setPendingTimelineDraft(response.draft);
      timelineInitialSnapshot.current = JSON.stringify(response.record.data);
      setActiveWorkspace('timeline');
      setSelectedId('');
      setSaveState('idle');
      setMessage(response.draft ? '发现 Timeline 工作草稿' : '已载入 Timeline 数据');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '读取 Timeline 数据失败。');
    }
  };

  const updateDocument = (language: Language, next: StudioDocument) => {
    setPair((current) => current ? { ...current, [language]: next } : current);
    setSaveState('idle');
  };

  const restoreDraft = () => {
    if (!pair || !pendingDraft) return;
    setPair(applyDraft(pair, pendingDraft));
    setPendingDraft(null);
    setMessage(`已恢复 ${new Date(pendingDraft.savedAt).toLocaleString()} 的工作草稿`);
  };

  const discardDraft = async () => {
    if (!pair) return;
    await removeDraft(pair.collection, pair.translationKey);
    setPendingDraft(null);
    setMessage('已舍弃旧草稿');
  };

  const restoreNowDraft = () => {
    if (!nowRecord || !pendingNowDraft) return;
    setNowRecord({ ...nowRecord, data: pendingNowDraft.data, revision: pendingNowDraft.revision || nowRecord.revision });
    setPendingNowDraft(null);
    setMessage(`已恢复 ${new Date(pendingNowDraft.savedAt).toLocaleString()} 的 Now 草稿`);
  };

  const discardNowDraft = async () => {
    await removeNowDraft();
    setPendingNowDraft(null);
    setMessage('已舍弃 Now 旧草稿');
  };

  const restoreTimelineDraft = () => {
    if (!timelineRecord || !pendingTimelineDraft) return;
    setTimelineRecord({ ...timelineRecord, data: pendingTimelineDraft.data, revision: pendingTimelineDraft.revision || timelineRecord.revision });
    setPendingTimelineDraft(null);
    setMessage(`已恢复 ${new Date(pendingTimelineDraft.savedAt).toLocaleString()} 的 Timeline 草稿`);
  };

  const discardTimelineDraft = async () => {
    await removeTimelineDraft();
    setPendingTimelineDraft(null);
    setMessage('已舍弃 Timeline 旧草稿');
  };

  const saveAll = async () => {
    if (!pair) return;
    setSaveState('saving');
    setError('');
    try {
      const saved = await savePair(pair);
      setPair(saved);
      initialSnapshot.current = JSON.stringify(pairSnapshot(saved));
      await removeDraft(pair.collection, pair.translationKey);
      setPendingDraft(null);
      setSaveState('saved');
      setMessage('中英文 Markdown 已原子保存，旧版本已进入私有历史');
      await refreshEntries();
    } catch (reason) {
      setSaveState('error');
      setError(reason instanceof Error ? reason.message : '保存失败。');
    }
  };

  const saveNowRecord = async () => {
    if (!nowRecord) return;
    setSaveState('saving');
    setError('');
    try {
      const saved = await saveNow(nowRecord.data, nowRecord.revision);
      setNowRecord(saved);
      nowInitialSnapshot.current = JSON.stringify(saved.data);
      setPendingNowDraft(null);
      setSaveState('saved');
      setMessage('Now 双语数据已保存，旧版本已进入私有历史');
    } catch (reason) {
      setSaveState('error');
      setError(reason instanceof Error ? reason.message : 'Now 保存失败。');
    }
  };

  const saveTimelineRecord = async () => {
    if (!timelineRecord) return;
    setSaveState('saving');
    setError('');
    try {
      const saved = await saveTimeline(timelineRecord.data, timelineRecord.revision);
      setTimelineRecord(saved);
      timelineInitialSnapshot.current = JSON.stringify(saved.data);
      setPendingTimelineDraft(null);
      setSaveState('saved');
      setMessage('Timeline 双语数据已保存，旧版本已进入私有历史');
    } catch (reason) {
      setSaveState('error');
      setError(reason instanceof Error ? reason.message : 'Timeline 保存失败。');
    }
  };

  const runChecks = async () => {
    setValidating(true);
    setError('');
    try {
      setValidation(await validateProject());
    } catch (reason) {
      const failure = reason as Error & { details?: unknown };
      setError(failure.message || '项目检查失败。');
    } finally {
      setValidating(false);
    }
  };

  const runBuildPreview = async () => {
    if ((activeWorkspace === 'content' && !pair) || (activeWorkspace === 'now' && !nowRecord) || (activeWorkspace === 'timeline' && !timelineRecord)) return;
    if (activeDirty) {
      setError('请先保存当前双语修改，再生成正式站点预览。');
      return;
    }
    setBuilding(true);
    setError('');
    try {
      const result = await buildPreview();
      setBuildResult(result);
      setMessage(result.ok ? 'Astro 正式站点预览已生成' : '预览构建未通过，请查看输出');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '预览构建失败。');
    } finally {
      setBuilding(false);
    }
  };

  const refreshGitReview = async () => {
    setRefreshingGit(true);
    setError('');
    try {
      setGitReview(await loadGitReview());
      setShowGitReview(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '读取版本差异失败。');
    } finally {
      setRefreshingGit(false);
    }
  };

  const commitGitVersion = async (commitMessage: string) => {
    if (!gitReview?.canCommit) return false;
    setCommittingGit(true);
    setError('');
    try {
      const result = await recordGitVersion(gitReview.revision, commitMessage);
      setGitReview(result.review);
      setGitCommitResult(result);
      setMessage(`本地版本 ${result.commit.shortHash} 已记录；尚未执行 Push`);
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '记录本地版本失败。');
      try {
        setGitReview(await loadGitReview());
      } catch {}
      return false;
    } finally {
      setCommittingGit(false);
    }
  };

  const handleCreate = async (collection: string, slug: string, key: string, templateVariant?: string) => {
    const created = await createPair(collection, slug, key, templateVariant);
    const nextEntries = await refreshEntries();
    const entry = nextEntries.find((item) => item.collection === collection && item.translationKey === key);
    setShowCreate(false);
    setPair(created);
    setPendingDraft(null);
    setSelectedId(entry?.id || `${collection}:${key}`);
    initialSnapshot.current = JSON.stringify(pairSnapshot(created));
    setSaveState('idle');
    setMessage('双语模板已建立，请先填写事实内容并保持草稿状态');
  };

  const handleGalleryImport = async (payload: GalleryAssetImportPayload) => {
    const imported = await importGalleryImage(payload);
    setPair(imported.pair);
    initialSnapshot.current = JSON.stringify(pairSnapshot(imported.pair));
    setSaveState('saved');
    setShowAssets(false);
    setMessage(`${imported.assets.length} 个响应式衍生图已登记并写入双语 Gallery`);
    await refreshEntries();
  };

  const handleGalleryAssetsChanged = (nextPair: ContentPair, nextMessage: string) => {
    setPair(nextPair);
    initialSnapshot.current = JSON.stringify(pairSnapshot(nextPair));
    setSaveState('saved');
    setMessage(nextMessage);
    void refreshEntries();
  };

  const filteredEntries = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return entries.filter((entry) => {
      if (collectionFilter !== 'all' && entry.collection !== collectionFilter) return false;
      if (!needle) return true;
      return [entry.translationKey, entry.zh?.title, entry.en?.title].filter(Boolean).some((value) => String(value).toLocaleLowerCase().includes(needle));
    });
  }, [collectionFilter, entries, query]);
  const activeCollection = pair ? session?.collections[pair.collection] : undefined;
  const completionReport = useMemo(() => bilingualReport(pair, activeCollection), [activeCollection, pair]);

  if (!session && !error) {
    return <main className="studio-boot"><div className="studio-boot__seal">SP</div><p>档案工坊正在展开</p><span>LOCAL SESSION · 127.0.0.1</span></main>;
  }

  return (
    <div className="studio-shell" data-save-state={saveState} data-workspace={activeWorkspace}>
      <StudioInteraction />
      <div className="studio-atmosphere" aria-hidden="true"><i /><i /><i /><span /></div>
      <header className="studio-header">
        <div className="studio-brand"><span>SP</span><div><b>档案工坊</b><small>ARCHIVE STUDIO · LOCAL</small></div></div>
        <div className="studio-status"><i /><span>{message}</span>{activeDirty && <b>未写入</b>}</div>
        <nav aria-label="Studio actions">
          <button onClick={() => setShowCreate(true)} disabled={!session || activeWorkspace !== 'content'}>＋ <span>新建</span></button>
          {activeWorkspace === 'content' && pair?.collection === 'gallery' && <button onClick={() => setShowAssets(true)} disabled={contentDirty}>▧ <span>素材</span></button>}
          <button onClick={() => setShowMusicLibrary(true)} disabled={!session || activeDirty}>♪ <span>曲库</span></button>
          <button onClick={runChecks} disabled={validating || !session}>{validating ? '◌' : '✓'} <span>{validating ? '检查中' : '检查'}</span></button>
          <button onClick={runBuildPreview} disabled={building || (activeWorkspace === 'content' ? !pair : activeWorkspace === 'now' ? !nowRecord : !timelineRecord) || activeDirty}>{building ? '◌' : '◇'} <span>{building ? '构建中' : '正式预览'}</span></button>
          <button className="save-action" onClick={activeWorkspace === 'now' ? saveNowRecord : activeWorkspace === 'timeline' ? saveTimelineRecord : saveAll} disabled={!activeDirty || saveState === 'saving'}>⌘ <span>{saveState === 'saving' ? '保存中' : activeWorkspace === 'now' ? '保存 Now' : activeWorkspace === 'timeline' ? '保存 Timeline' : '保存 Markdown'}</span></button>
        </nav>
      </header>

      {error && <div className="global-error" role="alert"><span>!</span><p>{error}</p><button onClick={() => setError('')} aria-label="关闭错误">×</button></div>}
      {activeWorkspace === 'content' && pendingDraft && <div className="draft-banner"><div><span>RECOVERED DRAFT</span><p>发现 {new Date(pendingDraft.savedAt).toLocaleString()} 保存的工作草稿。</p></div><button onClick={discardDraft}>舍弃</button><button className="primary-action" onClick={restoreDraft}>恢复草稿</button></div>}
      {activeWorkspace === 'now' && pendingNowDraft && <div className="draft-banner"><div><span>RECOVERED NOW DRAFT</span><p>发现 {new Date(pendingNowDraft.savedAt).toLocaleString()} 保存的 Now 工作草稿。</p></div><button onClick={discardNowDraft}>舍弃</button><button className="primary-action" onClick={restoreNowDraft}>恢复草稿</button></div>}
      {activeWorkspace === 'timeline' && pendingTimelineDraft && <div className="draft-banner"><div><span>RECOVERED TIMELINE DRAFT</span><p>发现 {new Date(pendingTimelineDraft.savedAt).toLocaleString()} 保存的 Timeline 工作草稿。</p></div><button onClick={discardTimelineDraft}>舍弃</button><button className="primary-action" onClick={restoreTimelineDraft}>恢复草稿</button></div>}

      <div className="studio-layout">
        <aside className="collection-sidebar">
          <header><span>COLLECTION INDEX</span><b>{filteredEntries.length.toString().padStart(2, '0')}</b></header>
          <label className="search-field"><span>⌕</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索标题或对应键" /></label>
          <div className="collection-tabs" role="tablist" aria-label="内容类型">
            <button className={collectionFilter === 'all' ? 'is-active' : ''} onClick={() => setCollectionFilter('all')}>全部</button>
            {Object.entries(session?.collections || {}).map(([key, info]) => <button key={key} className={collectionFilter === key ? 'is-active' : ''} onClick={() => setCollectionFilter(key)}>{info.label}</button>)}
          </div>
          <nav className="studio-tools" aria-label="专用编辑工具">
            <button className={activeWorkspace === 'now' ? 'is-active' : ''} onClick={openNowWorkspace}><span>⌁</span><div><b>此刻</b><small>NOW SIGNALS</small></div><i>→</i></button>
            <button className={activeWorkspace === 'timeline' ? 'is-active' : ''} onClick={openTimelineWorkspace}><span>↕</span><div><b>时轴</b><small>TIMELINE</small></div><i>→</i></button>
            <button onClick={() => setShowContactInbox(true)}><span>✉</span><div><b>来信</b><small>PRIVATE INBOX</small></div><i>↗</i></button>
            <button onClick={() => setShowAnalytics(true)}><span>◎</span><div><b>统计观察</b><small>ANALYTICS</small></div><i>↗</i></button>
            <button onClick={refreshGitReview} disabled={refreshingGit || committingGit}><span>≋</span><div><b>版本差异</b><small>GIT · LOCAL</small></div><i>↗</i></button>
          </nav>
          <div className="entry-list">
            {filteredEntries.map((entry, index) => (
              <button key={entry.id} className={selectedId === entry.id ? 'is-active' : ''} onClick={() => openEntry(entry)}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                <div><small>{collectionLabel(entry.collection, session?.collections[entry.collection])}</small><b>{entry.zh?.title || entry.en?.title || entry.translationKey}</b><em>{entry.en?.title || (entry.en ? entry.translationKey : '缺少英文对应')}</em></div>
                <i className={entry.zh && entry.en ? 'is-paired' : 'is-missing'} aria-label={entry.zh && entry.en ? '双语完整' : '缺少译文'} />
              </button>
            ))}
            {filteredEntries.length === 0 && <p className="entry-list__empty">没有符合当前条件的内容。</p>}
          </div>
        </aside>

        <main className="editor-workspace">
          {activeWorkspace === 'now' && nowRecord ? <NowEditor data={nowRecord.data} relativePath={nowRecord.relativePath} onChange={(data) => { setNowRecord({ ...nowRecord, data }); setSaveState('idle'); }} /> : activeWorkspace === 'timeline' && timelineRecord ? <TimelineEditor data={timelineRecord.data} relativePath={timelineRecord.relativePath} onChange={(data) => { setTimelineRecord({ ...timelineRecord, data }); setSaveState('idle'); }} /> : pair && activeCollection ? (
            <>
              <header className="workspace-header">
                <div><span>{collectionLabel(pair.collection, session?.collections[pair.collection])}</span><h1>{pair.zh?.title || pair.en?.title || pair.translationKey}</h1><p>{pair.translationKey}</p></div>
                <div className="workspace-controls">
                  <BilingualHealth report={completionReport} />
                  <div className="view-switcher" role="group" aria-label="编辑视图">
                    {(['edit', 'split', 'preview'] as const).map((item) => <button key={item} className={mode === item ? 'is-active' : ''} onClick={() => setMode(item)}>{item === 'edit' ? '编辑' : item === 'split' ? '分栏' : '预览'}</button>)}
                  </div>
                </div>
              </header>
              <section className={`bilingual-editor bilingual-editor--${mode}`}>
                {pair.zh && <DocumentEditor document={pair.zh} counterpart={pair.en} info={activeCollection} mode={mode} onChange={(next) => updateDocument('zh', next)} />}
                {pair.en && <DocumentEditor document={pair.en} counterpart={pair.zh} info={activeCollection} mode={mode} onChange={(next) => updateDocument('en', next)} />}
              </section>
            </>
          ) : <EmptyWorkspace />}
        </main>
      </div>

      <footer className="studio-footer"><span>PRIVATE TOOL · NOT INCLUDED IN PUBLIC BUILD</span><span>{session?.projectName}</span><span>MARKDOWN / YAML / GIT</span></footer>
      {showCreate && session && <CreationDialog collections={session.collections} onClose={() => setShowCreate(false)} onCreate={handleCreate} />}
      {showAssets && pair?.collection === 'gallery' && <GalleryAssetManager pair={pair} onClose={() => setShowAssets(false)} onPairChange={handleGalleryAssetsChanged} />}
      {showMusicLibrary && <MusicLibraryManager onClose={() => setShowMusicLibrary(false)} onChanged={setMessage} />}
      {showContactInbox && <ContactInbox onClose={() => setShowContactInbox(false)} onChanged={setMessage} />}
      {showAnalytics && <AnalyticsObservatory onClose={() => setShowAnalytics(false)} onChanged={setMessage} />}
      {validation && <ValidationPanel result={validation} onClose={() => setValidation(null)} />}
      {buildResult && <BuildPreviewPanel result={buildResult} pair={activeWorkspace === 'content' ? pair : null} standalonePath={activeWorkspace === 'now' ? 'now' : activeWorkspace === 'timeline' ? 'timeline' : undefined} onClose={() => setBuildResult(null)} />}
      {showGitReview && gitReview && <GitReviewPanel review={gitReview} onRefresh={refreshGitReview} onClose={() => setShowGitReview(false)} onCommit={commitGitVersion} refreshing={refreshingGit} committing={committingGit} commitResult={gitCommitResult} />}
    </div>
  );
}
