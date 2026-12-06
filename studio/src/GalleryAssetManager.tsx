import { useEffect, useRef, useState } from 'react';
import { deleteGalleryAsset, importGalleryAudio, importGalleryImage, loadGalleryAssets } from './api';
import { prepareGalleryDerivatives, type CropAspect } from './assets';
import type {
  ContentPair,
  GalleryAssetImportPayload,
  GalleryAudioImportPayload,
  GalleryManagedMedia,
} from './types';

type AssetMode = 'library' | 'image' | 'audio';

function revisions(pair: ContentPair) {
  return { zh: pair.zh?.revision || '', en: pair.en?.revision || '' };
}

function base64FromFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('无法读取声音文件。'));
    reader.onload = () => {
      const source = String(reader.result || '');
      const comma = source.indexOf(',');
      if (comma < 0) reject(new Error('声音文件编码失败。'));
      else resolve(source.slice(comma + 1));
    };
    reader.readAsDataURL(file);
  });
}

function audioDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const cleanup = () => URL.revokeObjectURL(url);
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      const duration = audio.duration;
      cleanup();
      if (!Number.isFinite(duration) || duration <= 0) reject(new Error('无法读取声音时长。'));
      else resolve(duration);
    };
    audio.onerror = () => {
      cleanup();
      reject(new Error('无法解码这份声音文件。'));
    };
    audio.src = url;
  });
}

function assetSlugFromMedia(media?: GalleryManagedMedia) {
  if (!media) return 'image-01';
  const file = media.src.split('/').at(-1) || '';
  return file.replace(/-\d+w\.webp$/u, '').replace(/\.(?:m4a|mp3|ogg|wav)$/u, '') || 'image-01';
}

function registerText(media: GalleryManagedMedia | undefined, language: 'zh' | 'en', field: 'title' | 'use') {
  const value = media?.rights[0]?.[field]?.[language] || '';
  return field === 'title' ? value.replace(/\s*·\s*\d+px$/u, '') : value;
}

function ImageAssetForm({
  pair,
  replacement,
  onSaved,
  onCancel,
}: {
  pair: ContentPair;
  replacement?: GalleryManagedMedia;
  onSaved: (pair: ContentPair, message: string) => void;
  onCancel: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [assetSlug, setAssetSlug] = useState(assetSlugFromMedia(replacement));
  const [aspect, setAspect] = useState<CropAspect>('original');
  const [focusX, setFocusX] = useState(.5);
  const [focusY, setFocusY] = useState(.5);
  const [rights, setRights] = useState<'self-created' | 'licensed'>((replacement?.rights[0]?.rights as 'self-created' | 'licensed') || 'self-created');
  const [creator, setCreator] = useState(replacement?.rights[0]?.creator || 'Stefan Pao');
  const [titleZh, setTitleZh] = useState(registerText(replacement, 'zh', 'title'));
  const [titleEn, setTitleEn] = useState(registerText(replacement, 'en', 'title'));
  const [useZh, setUseZh] = useState(registerText(replacement, 'zh', 'use'));
  const [useEn, setUseEn] = useState(registerText(replacement, 'en', 'use'));
  const [altZh, setAltZh] = useState(replacement?.alt.zh || '');
  const [altEn, setAltEn] = useState(replacement?.alt.en || '');
  const [captionZh, setCaptionZh] = useState(replacement?.caption.zh || '');
  const [captionEn, setCaptionEn] = useState(replacement?.caption.en || '');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const acceptFile = (next?: File) => {
    if (!next) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(next.type)) return setError('仅支持 JPEG、PNG 与 WebP 图片。');
    if (next.size > 40 * 1024 * 1024) return setError('原图不能超过 40 MiB。');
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
    if (!file || !pair.zh || !pair.en) return setError('请先选择图片，并确认中英文记录都存在。');
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(assetSlug)) return setError('素材文件名只能使用小写英文、数字和连字符。');
    setError('');
    try {
      setBusy('正在生成响应式 WebP…');
      const derivatives = await prepareGalleryDerivatives(file, aspect, focusX, focusY);
      setBusy('正在更新双语记录、版权台账与历史…');
      const payload: GalleryAssetImportPayload = {
        translationKey: pair.translationKey,
        fileSlug: pair.zh.fileSlug,
        expectedRevisions: revisions(pair),
        ...(replacement ? { mediaIndex: replacement.index } : {}),
        assetSlug,
        rights,
        creator,
        title: { zh: titleZh, en: titleEn },
        use: { zh: useZh, en: useEn },
        alt: { zh: altZh, en: altEn },
        caption: { zh: captionZh, en: captionEn },
        derivatives,
      };
      const result = await importGalleryImage(payload);
      onSaved(result.pair, replacement ? '图片素材已替换，旧版本已进入私有历史' : `${result.assets.length} 个响应式图片已登记`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '图片素材写入失败。');
      setBusy('');
    }
  };

  const aspectRatio = aspect === 'original' ? `${dimensions.width || 4} / ${dimensions.height || 3}` : aspect.replace(':', ' / ');
  return (
    <form className="asset-manager__form" onSubmit={submit}>
      <div className="asset-dialog__layout">
        <section className="asset-crop-workbench">
          <button type="button" className={`asset-dropzone${previewUrl ? ' has-image' : ''}`} onClick={() => inputRef.current?.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); acceptFile(event.dataTransfer.files[0]); }} style={{ aspectRatio, '--asset-focus-x': `${focusX * 100}%`, '--asset-focus-y': `${focusY * 100}%` } as React.CSSProperties}>
            {previewUrl ? <img src={previewUrl} alt="本地裁切预览" /> : <><i>＋</i><b>{replacement ? '选择新的原图' : '拖放或选择原图'}</b><small>JPEG / PNG / WebP · 原图只在浏览器中处理</small></>}
          </button>
          <input ref={inputRef} type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(event) => acceptFile(event.target.files?.[0])} />
          <div className="asset-crop-controls">
            <label><span>裁切比例</span><select value={aspect} onChange={(event) => setAspect(event.target.value as CropAspect)}><option value="original">保留原比例</option><option value="1:1">1 : 1</option><option value="4:3">4 : 3</option><option value="3:2">3 : 2</option><option value="16:9">16 : 9</option></select></label>
            <label><span>水平焦点</span><input type="range" min="0" max="1" step="0.01" value={focusX} onChange={(event) => setFocusX(Number(event.target.value))} /></label>
            <label><span>垂直焦点</span><input type="range" min="0" max="1" step="0.01" value={focusY} onChange={(event) => setFocusY(Number(event.target.value))} /></label>
          </div>
          <p className="asset-source-note"><span>{file ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} MiB` : '尚未选择文件'}</span><b>{dimensions.width ? `${dimensions.width} × ${dimensions.height}` : '—'}</b></p>
        </section>
        <AssetMetadataFields values={{ assetSlug, rights, creator, titleZh, titleEn, useZh, useEn, altZh, altEn, captionZh, captionEn }} setters={{ setAssetSlug, setRights, setCreator, setTitleZh, setTitleEn, setUseZh, setUseEn, setAltZh, setAltEn, setCaptionZh, setCaptionEn }} />
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      <footer><span>{busy || (replacement ? '替换会保留旧文件、双语记录与版权台账的私有历史。' : '原图不会写入仓库。')}</span><button type="button" onClick={onCancel} disabled={Boolean(busy)}>返回素材库</button><button className="primary-action" disabled={Boolean(busy) || !file}>{busy ? '处理中…' : replacement ? '确认替换' : '生成并登记图片'}</button></footer>
    </form>
  );
}

type MetadataValues = {
  assetSlug: string; rights: 'self-created' | 'licensed'; creator: string;
  titleZh: string; titleEn: string; useZh: string; useEn: string;
  altZh: string; altEn: string; captionZh: string; captionEn: string;
};

function AssetMetadataFields({ values, setters }: {
  values: MetadataValues;
  setters: Record<string, React.Dispatch<React.SetStateAction<any>>>;
}) {
  return (
    <section className="asset-metadata">
      <div className="asset-fields asset-fields--compact">
        <label><span>素材文件名</span><input value={values.assetSlug} onChange={(event) => setters.setAssetSlug(event.target.value)} required /></label>
        <label><span>权利状态</span><select value={values.rights} onChange={(event) => setters.setRights(event.target.value)}><option value="self-created">本人创作</option><option value="licensed">已获许可</option></select></label>
        <label className="asset-fields__wide"><span>创作者</span><input value={values.creator} onChange={(event) => setters.setCreator(event.target.value)} required /></label>
      </div>
      <div className="asset-language-grid">
        <fieldset><legend><i>ZH</i> 中文记录</legend><label><span>台账名称</span><input value={values.titleZh} onChange={(event) => setters.setTitleZh(event.target.value)} required /></label><label><span>公开用途</span><input value={values.useZh} onChange={(event) => setters.setUseZh(event.target.value)} required /></label><label><span>替代文本 / 声音描述</span><textarea rows={3} value={values.altZh} onChange={(event) => setters.setAltZh(event.target.value)} required /></label><label><span>可选说明</span><input value={values.captionZh} onChange={(event) => setters.setCaptionZh(event.target.value)} /></label></fieldset>
        <fieldset><legend><i>EN</i> English record</legend><label><span>Register title</span><input value={values.titleEn} onChange={(event) => setters.setTitleEn(event.target.value)} required /></label><label><span>Public use</span><input value={values.useEn} onChange={(event) => setters.setUseEn(event.target.value)} required /></label><label><span>Alternative text / audio description</span><textarea rows={3} value={values.altEn} onChange={(event) => setters.setAltEn(event.target.value)} required /></label><label><span>Optional caption</span><input value={values.captionEn} onChange={(event) => setters.setCaptionEn(event.target.value)} /></label></fieldset>
      </div>
      <div className="asset-rights-note"><span>RIGHTS CHECK</span><p>参考图或未获得公开传播权的声音不能进入公开目录。保存会同步双语媒体字段、公开资产台账和私有历史。</p></div>
    </section>
  );
}

function AudioAssetForm({ pair, onSaved, onCancel }: { pair: ContentPair; onSaved: (pair: ContentPair, message: string) => void; onCancel: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState(0);
  const [assetSlug, setAssetSlug] = useState('sound-01');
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

  const acceptFile = async (next?: File) => {
    if (!next) return;
    const accepted = ['audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/ogg', 'audio/wav', 'audio/x-wav'];
    if (!accepted.includes(next.type)) return setError('仅支持 MP3、M4A、OGG 与 WAV。');
    if (next.size > 20 * 1024 * 1024) return setError('声音文件不能超过 20 MiB。');
    try {
      setDuration(await audioDuration(next));
      setFile(next);
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '无法读取声音文件。');
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!file || !pair.zh || !pair.en || !duration) return setError('请先选择能够读取的声音文件。');
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(assetSlug)) return setError('素材文件名只能使用小写英文、数字和连字符。');
    setError('');
    try {
      setBusy('正在读取本地声音…');
      const data = await base64FromFile(file);
      setBusy('正在更新双语记录、版权台账与历史…');
      const payload: GalleryAudioImportPayload = {
        translationKey: pair.translationKey,
        fileSlug: pair.zh.fileSlug,
        expectedRevisions: revisions(pair),
        assetSlug,
        rights,
        creator,
        title: { zh: titleZh, en: titleEn },
        use: { zh: useZh, en: useEn },
        alt: { zh: altZh, en: altEn },
        caption: { zh: captionZh, en: captionEn },
        mimeType: file.type as GalleryAudioImportPayload['mimeType'],
        durationSeconds: duration,
        data,
      };
      const result = await importGalleryAudio(payload);
      onSaved(result.pair, `声音素材已登记 · ${result.asset.duration}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '声音素材写入失败。');
      setBusy('');
    }
  };

  const values = { assetSlug, rights, creator, titleZh, titleEn, useZh, useEn, altZh, altEn, captionZh, captionEn };
  const setters = { setAssetSlug, setRights, setCreator, setTitleZh, setTitleEn, setUseZh, setUseEn, setAltZh, setAltEn, setCaptionZh, setCaptionEn };
  return (
    <form className="asset-manager__form asset-manager__form--audio" onSubmit={submit}>
      <div className="asset-dialog__layout">
        <section className="asset-crop-workbench">
          <button type="button" className={`asset-dropzone asset-dropzone--audio${file ? ' has-audio' : ''}`} onClick={() => inputRef.current?.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); void acceptFile(event.dataTransfer.files[0]); }}>
            <i>♪</i><b>{file ? file.name : '拖放或选择声音文件'}</b><small>MP3 / M4A / OGG / WAV · 不自动播放</small>
            {file && <span>{(file.size / 1024 / 1024).toFixed(2)} MiB · {Math.floor(duration / 60)}:{String(Math.round(duration) % 60).padStart(2, '0')}</span>}
          </button>
          <input ref={inputRef} type="file" hidden accept=".mp3,.m4a,.ogg,.wav,audio/mpeg,audio/mp4,audio/ogg,audio/wav" onChange={(event) => void acceptFile(event.target.files?.[0])} />
          <div className="asset-audio-boundary"><span>PLAYBACK BOUNDARY</span><p>公开页面只在访客主动操作后播放。没有公开传播权的音乐不得导入。</p></div>
        </section>
        <AssetMetadataFields values={values} setters={setters} />
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      <footer><span>{busy || '声音原文件会作为公开播放文件保存，并登记 SHA-256 与权利信息。'}</span><button type="button" onClick={onCancel} disabled={Boolean(busy)}>返回素材库</button><button className="primary-action" disabled={Boolean(busy) || !file}>{busy ? '处理中…' : '登记声音素材'}</button></footer>
    </form>
  );
}

export function GalleryAssetManager({ pair, onClose, onPairChange }: { pair: ContentPair; onClose: () => void; onPairChange: (pair: ContentPair, message: string) => void }) {
  const [mode, setMode] = useState<AssetMode>('library');
  const [activePair, setActivePair] = useState(pair);
  const [media, setMedia] = useState<GalleryManagedMedia[]>([]);
  const [replacement, setReplacement] = useState<GalleryManagedMedia>();
  const [confirmIndex, setConfirmIndex] = useState<number | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const refresh = async (nextPair = activePair) => {
    const result = await loadGalleryAssets(nextPair.translationKey);
    setActivePair(result.pair);
    setMedia(result.media);
    return result;
  };

  useEffect(() => {
    void refresh(pair).catch((reason) => setError(reason instanceof Error ? reason.message : '无法读取 Gallery 素材。'));
  }, [pair.translationKey]);

  const saved = async (nextPair: ContentPair, message: string) => {
    const result = await refresh(nextPair);
    setMode('library');
    setReplacement(undefined);
    setConfirmIndex(null);
    onPairChange(result.pair, message);
  };

  const remove = async (item: GalleryManagedMedia) => {
    if (!activePair.zh || !activePair.en) return;
    if (confirmIndex !== item.index) {
      setConfirmIndex(item.index);
      return;
    }
    setBusy(`正在移除素材 ${String(item.index + 1).padStart(2, '0')}…`);
    setError('');
    try {
      const result = await deleteGalleryAsset({
        translationKey: activePair.translationKey,
        fileSlug: activePair.zh.fileSlug,
        mediaIndex: item.index,
        expectedRevisions: revisions(activePair),
      });
      setActivePair(result.pair);
      setMedia(result.media);
      setConfirmIndex(null);
      onPairChange(result.pair, '素材已从公开记录移除，文件和台账旧版已进入私有历史');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '素材移除失败。');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="dialog-backdrop asset-dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}>
      <section className="asset-dialog asset-manager" role="dialog" aria-modal="true" aria-labelledby="asset-manager-title">
        <header><div><span>ASSET LIBRARY · GALLERY</span><h2 id="asset-manager-title">画廊素材库</h2><p>{activePair.zh?.title || activePair.en?.title}</p></div><button type="button" onClick={onClose} disabled={Boolean(busy)} aria-label="关闭素材库">×</button></header>
        <nav className="asset-manager__tabs" aria-label="素材操作">
          <button className={mode === 'library' ? 'is-active' : ''} onClick={() => setMode('library')}>已登记 <b>{media.length.toString().padStart(2, '0')}</b></button>
          <button className={mode === 'image' ? 'is-active' : ''} onClick={() => { setReplacement(undefined); setMode('image'); }}>＋ 图片</button>
          <button className={mode === 'audio' ? 'is-active' : ''} onClick={() => setMode('audio')}>♪ 声音</button>
        </nav>
        {mode === 'library' && <div className="asset-manager__library">
          {media.length === 0 && <div className="asset-manager__empty"><span>NO REGISTERED MEDIA</span><p>这份作品尚未登记素材。</p><button onClick={() => setMode('image')}>导入第一张图片</button></div>}
          {media.map((item) => <article key={`${item.index}-${item.src}`} className="asset-manager__record">
            <div className="asset-manager__preview">{item.type === 'image' ? <img src={item.src} alt="" /> : <span aria-hidden="true">♪</span>}</div>
            <div><span>{String(item.index + 1).padStart(2, '0')} · {item.type.toUpperCase()}</span><h3>{item.caption.zh || item.alt.zh || item.src}</h3><p>{item.src}</p><small>{item.type === 'image' ? `${item.width || '—'} × ${item.height || '—'} · ${item.sources.length} 个响应式来源` : item.duration || '未记录时长'}{!item.synchronized ? ' · 双语字段未同步' : ''}</small></div>
            <div className="asset-manager__record-actions">
              {item.type === 'image' && <button onClick={() => { setReplacement(item); setMode('image'); }}>替换</button>}
              <button className={confirmIndex === item.index ? 'is-confirming' : ''} onClick={() => void remove(item)} disabled={Boolean(busy)}>{confirmIndex === item.index ? '再次点击确认移除' : '移除'}</button>
            </div>
          </article>)}
        </div>}
        {mode === 'image' && <ImageAssetForm pair={activePair} replacement={replacement} onSaved={(nextPair, message) => void saved(nextPair, message)} onCancel={() => { setReplacement(undefined); setMode('library'); }} />}
        {mode === 'audio' && <AudioAssetForm pair={activePair} onSaved={(nextPair, message) => void saved(nextPair, message)} onCancel={() => setMode('library')} />}
        {error && <div className="form-error" role="alert">{error}</div>}
        {busy && <div className="asset-manager__busy" role="status">{busy}</div>}
      </section>
    </div>
  );
}
