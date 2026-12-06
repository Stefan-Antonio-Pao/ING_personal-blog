import { useEffect, useRef, useState } from 'react';
import { deleteMusicTrack, importMusicTrack, loadMusicLibrary, updateMusicTrack } from './api';
import type {
  GalleryAudioImportPayload,
  MusicLibraryRecord,
  MusicRights,
  MusicTrackRecord,
} from './types';

type MusicMode = 'library' | 'import' | 'edit';
type AudioMime = GalleryAudioImportPayload['mimeType'];

const acceptedAudioTypes: AudioMime[] = [
  'audio/mpeg',
  'audio/mp4',
  'audio/x-m4a',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
];

function base64FromFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('无法读取这份音乐文件。'));
    reader.onload = () => {
      const source = String(reader.result || '');
      const comma = source.indexOf(',');
      if (comma < 0) reject(new Error('音乐文件编码失败。'));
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
      if (!Number.isFinite(duration) || duration <= 0) reject(new Error('无法读取这份音乐的时长。'));
      else resolve(duration);
    };
    audio.onerror = () => {
      cleanup();
      reject(new Error('浏览器无法解码这份音乐文件。'));
    };
    audio.src = url;
  });
}

function audioMime(file: File): AudioMime | null {
  if (acceptedAudioTypes.includes(file.type as AudioMime)) return file.type as AudioMime;
  const extension = file.name.split('.').at(-1)?.toLocaleLowerCase();
  if (extension === 'mp3') return 'audio/mpeg';
  if (extension === 'm4a') return 'audio/mp4';
  if (extension === 'ogg') return 'audio/ogg';
  if (extension === 'wav') return 'audio/wav';
  return null;
}

function roomSlugs(value: string): string[] {
  return [...new Set(value.split(/[,\s，]+/u).map((item) => item.trim()).filter(Boolean))];
}

function formatBytes(value: number): string {
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KiB`;
  return `${(value / 1024 / 1024).toFixed(2)} MiB`;
}

function MusicTrackForm({
  library,
  track,
  onSaved,
  onCancel,
}: {
  library: MusicLibraryRecord;
  track?: MusicTrackRecord;
  onSaved: (library: MusicLibraryRecord, message: string) => void;
  onCancel: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const editing = Boolean(track);
  const [file, setFile] = useState<File | null>(null);
  const [mimeType, setMimeType] = useState<AudioMime | null>(null);
  const [duration, setDuration] = useState(0);
  const [previewUrl, setPreviewUrl] = useState('');
  const [id, setId] = useState(track?.id || '');
  const [rights, setRights] = useState<MusicRights>(track?.rights || 'self-created');
  const [creator, setCreator] = useState(track?.creator || 'Stefan Pao');
  const [titleZh, setTitleZh] = useState(track?.title.zh || '');
  const [titleEn, setTitleEn] = useState(track?.title.en || '');
  const [artistZh, setArtistZh] = useState(track?.artist.zh || '');
  const [artistEn, setArtistEn] = useState(track?.artist.en || '');
  const [rightsNoteZh, setRightsNoteZh] = useState(track?.rightsNote.zh || '');
  const [rightsNoteEn, setRightsNoteEn] = useState(track?.rightsNote.en || '');
  const [useZh, setUseZh] = useState(track?.use.zh || '全站背景音乐公开播放');
  const [useEn, setUseEn] = useState(track?.use.en || 'Public playback as site background music');
  const [rooms, setRooms] = useState(track?.suggestedRooms.join(', ') || '');
  const [cleared, setCleared] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const acceptFile = async (next?: File) => {
    if (!next) return;
    const nextMime = audioMime(next);
    if (!nextMime) return setError('仅支持 MP3、M4A、OGG 与 WAV。');
    if (next.size > 20 * 1024 * 1024) return setError('公开播放文件不能超过 20 MiB。');
    try {
      const nextDuration = await audioDuration(next);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setFile(next);
      setMimeType(nextMime);
      setDuration(nextDuration);
      setPreviewUrl(URL.createObjectURL(next));
      setError('');
      if (!id) setId(next.name.replace(/\.[^.]+$/u, '').toLocaleLowerCase().replace(/[^a-z0-9]+/gu, '-').replace(/^-|-$/gu, ''));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '无法读取这份音乐文件。');
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(id)) return setError('曲目 ID 只能使用小写英文、数字与连字符。');
    if (!editing && (!file || !mimeType || !duration)) return setError('请先选择可读取的公开播放文件。');
    if (!editing && !cleared) return setError('请先确认这份音乐拥有网站公开播放权。');
    const suggestedRooms = roomSlugs(rooms);
    if (suggestedRooms.some((room) => !/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(room))) {
      return setError('推荐展厅只能填写英文 slug，并使用逗号分隔。');
    }
    setError('');
    try {
      setBusy(editing ? '正在同步曲库与版权台账…' : '正在读取公开播放文件…');
      const metadata = {
        expectedRevision: library.revision,
        id,
        rights,
        creator,
        title: { zh: titleZh, en: titleEn },
        artist: { zh: artistZh, en: artistEn },
        rightsNote: { zh: rightsNoteZh, en: rightsNoteEn },
        use: { zh: useZh, en: useEn },
        suggestedRooms,
      };
      if (editing) {
        const next = await updateMusicTrack(metadata);
        onSaved(next, `曲目资料已更新 · ${titleZh}`);
      } else {
        setBusy('正在写入曲库、公开文件、版权台账与私有历史…');
        const data = await base64FromFile(file as File);
        const next = await importMusicTrack({
          ...metadata,
          mimeType: mimeType as AudioMime,
          durationSeconds: duration,
          data,
        });
        onSaved(next, `曲目已登记 · ${titleZh}`);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '曲目保存失败。');
      setBusy('');
    }
  };

  return (
    <form className="music-library__form" onSubmit={submit}>
      <div className="music-library__form-layout">
        <section className="music-source-panel">
          {editing ? (
            <div className="music-source-panel__registered" data-responsive-glass>
              <span>REGISTERED PUBLIC AUDIO</span>
              <i aria-hidden="true">♪</i>
              <b>{track?.src}</b>
              <small>{track ? `${formatBytes(track.sizeBytes)} · ${track.sha256.slice(0, 12)}…` : '—'}</small>
              <p>编辑资料不会替换声音文件或改变公开路径。</p>
            </div>
          ) : (
            <>
              <button
                type="button"
                className={`music-source-dropzone${file ? ' has-audio' : ''}`}
                data-responsive-glass
                onClick={() => inputRef.current?.click()}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  void acceptFile(event.dataTransfer.files[0]);
                }}
              >
                <i aria-hidden="true">♪</i>
                <b>{file?.name || '拖放或选择公开播放文件'}</b>
                <small>MP3 / M4A / OGG / WAV · 最大 20 MiB</small>
                {file && <span>{formatBytes(file.size)} · {Math.floor(duration / 60)}:{String(Math.round(duration) % 60).padStart(2, '0')}</span>}
              </button>
              <input
                ref={inputRef}
                type="file"
                hidden
                accept=".mp3,.m4a,.ogg,.wav,audio/mpeg,audio/mp4,audio/ogg,audio/wav"
                onChange={(event) => {
                  void acceptFile(event.target.files?.[0]);
                  event.currentTarget.value = '';
                }}
              />
              {previewUrl && <audio className="music-source-preview" controls preload="metadata" src={previewUrl}>浏览器不支持本地声音预览。</audio>}
            </>
          )}
          <div className="music-source-boundary">
            <span>PUBLIC PLAYBACK BOUNDARY</span>
            <p>这里只导入用于网站公开播放的压缩版本。无损母带、工程文件、个人购买或仅限私人收听的音乐不得进入公开目录。</p>
          </div>
        </section>

        <section className="music-metadata">
          <div className="music-fields">
            <label><span>曲目 ID</span><input value={id} disabled={editing} onChange={(event) => setId(event.target.value)} required placeholder="midnight-archive" /></label>
            <label><span>权利状态</span><select value={rights} onChange={(event) => setRights(event.target.value as MusicRights)}><option value="self-created">本人创作</option><option value="licensed">已获公开播放许可</option></select></label>
            <label className="music-fields__wide"><span>创作者 / 权利人</span><input value={creator} onChange={(event) => setCreator(event.target.value)} required /></label>
            <label className="music-fields__wide"><span>推荐展厅 slug（可选）</span><input value={rooms} onChange={(event) => setRooms(event.target.value)} placeholder="archive, writing, gallery" /></label>
          </div>

          <div className="music-language-grid">
            <fieldset>
              <legend><i>ZH</i> 中文曲目资料</legend>
              <label><span>曲名</span><input value={titleZh} onChange={(event) => setTitleZh(event.target.value)} required /></label>
              <label><span>作者 / 演奏者</span><input value={artistZh} onChange={(event) => setArtistZh(event.target.value)} required /></label>
              <label><span>公开用途</span><input value={useZh} onChange={(event) => setUseZh(event.target.value)} required /></label>
              <label><span>权利依据</span><textarea rows={3} value={rightsNoteZh} onChange={(event) => setRightsNoteZh(event.target.value)} required /></label>
            </fieldset>
            <fieldset>
              <legend><i>EN</i> English track record</legend>
              <label><span>Track title</span><input value={titleEn} onChange={(event) => setTitleEn(event.target.value)} required /></label>
              <label><span>Artist / performer</span><input value={artistEn} onChange={(event) => setArtistEn(event.target.value)} required /></label>
              <label><span>Public use</span><input value={useEn} onChange={(event) => setUseEn(event.target.value)} required /></label>
              <label><span>Rights basis</span><textarea rows={3} value={rightsNoteEn} onChange={(event) => setRightsNoteEn(event.target.value)} required /></label>
            </fieldset>
          </div>

          {!editing && (
            <label className="music-rights-confirmation">
              <input type="checkbox" checked={cleared} onChange={(event) => setCleared(event.target.checked)} />
              <span><b>我确认这份音乐由本人创作，或已获得网站公开播放许可。</b><small>参考音乐、流媒体下载、个人购买和未明确授权的作品不能导入。</small></span>
            </label>
          )}
        </section>
      </div>
      {error && <div className="form-error music-library__error" role="alert">{error}</div>}
      <footer>
        <span>{busy || (editing ? '保存会同步曲库与版权台账，并保留修改前版本。' : '导入将同时写入曲库、公开音频、版权台账与私有历史。')}</span>
        <button type="button" onClick={onCancel} disabled={Boolean(busy)}>返回曲库</button>
        <button className="primary-action" disabled={Boolean(busy) || (!editing && (!file || !cleared))}>{busy ? '处理中…' : editing ? '保存曲目资料' : '确认登记曲目'}</button>
      </footer>
    </form>
  );
}

export function MusicLibraryManager({
  onClose,
  onChanged,
}: {
  onClose: () => void;
  onChanged: (message: string) => void;
}) {
  const [library, setLibrary] = useState<MusicLibraryRecord | null>(null);
  const [mode, setMode] = useState<MusicMode>('library');
  const [editing, setEditing] = useState<MusicTrackRecord | undefined>(undefined);
  const [confirmId, setConfirmId] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const refresh = async () => {
    setBusy('正在读取全局曲库…');
    setError('');
    try {
      setLibrary(await loadMusicLibrary());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '无法读取全局曲库。');
    } finally {
      setBusy('');
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [busy, onClose]);

  const saved = (next: MusicLibraryRecord, message: string) => {
    setLibrary(next);
    setEditing(undefined);
    setMode('library');
    setConfirmId('');
    setBusy('');
    setError('');
    onChanged(message);
  };

  const remove = async (track: MusicTrackRecord) => {
    if (!library) return;
    if (confirmId !== track.id) {
      setConfirmId(track.id);
      return;
    }
    setBusy(`正在移除 ${track.title.zh}…`);
    setError('');
    try {
      const next = await deleteMusicTrack({ expectedRevision: library.revision, id: track.id });
      setLibrary(next);
      setConfirmId('');
      onChanged(`曲目已移出公开曲库 · ${track.title.zh}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '曲目移除失败。');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="dialog-backdrop asset-dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}>
      <section className="asset-dialog asset-manager music-library" role="dialog" aria-modal="true" aria-labelledby="music-library-title">
        <header>
          <div><span>GLOBAL MUSIC · RIGHTS-CLEARED</span><h2 id="music-library-title">全局音乐曲库</h2><p>维护共享 Control 播放器使用的公开曲目与权利记录。</p></div>
          <button type="button" onClick={onClose} disabled={Boolean(busy)} aria-label="关闭全局音乐曲库">×</button>
        </header>
        <nav className="asset-manager__tabs music-library__tabs" aria-label="曲库操作">
          <button className={mode === 'library' ? 'is-active' : ''} onClick={() => { setEditing(undefined); setMode('library'); }}>已登记 <b>{(library?.tracks.length || 0).toString().padStart(2, '0')}</b></button>
          <button className={mode === 'import' ? 'is-active' : ''} onClick={() => { setEditing(undefined); setMode('import'); }}>＋ 导入曲目</button>
          {mode === 'edit' && <button className="is-active" disabled>编辑资料</button>}
        </nav>

        {mode === 'library' && (
          <div className="asset-manager__library music-library__records">
            {!library && !error && <div className="asset-manager__empty"><span>READING MUSIC LIBRARY</span><p>正在读取曲库与版权台账。</p></div>}
            {library?.tracks.length === 0 && <div className="asset-manager__empty"><span>NO RIGHTS-CLEARED TRACKS</span><p>当前没有可公开播放的曲目。</p><small>播放器会继续显示约定的空曲库状态。</small><button onClick={() => setMode('import')}>登记第一首曲目</button></div>}
            {library?.tracks.map((track, index) => (
              <article key={track.id} className="music-library__record" data-responsive-glass>
                <div className="music-library__record-mark"><span>{String(index + 1).padStart(2, '0')}</span><i aria-hidden="true">♪</i></div>
                <div className="music-library__record-copy">
                  <span>{track.rights === 'self-created' ? 'SELF-CREATED' : 'LICENSED'} · {formatBytes(track.sizeBytes)}</span>
                  <h3>{track.title.zh}<small>{track.title.en}</small></h3>
                  <p>{track.artist.zh} / {track.artist.en}</p>
                  <code>{track.src}</code>
                  <small>{track.suggestedRooms.length ? `推荐展厅 · ${track.suggestedRooms.join(' · ')}` : '未指定推荐展厅'}</small>
                </div>
                <div className="music-library__record-rights">
                  <span>RIGHTS NOTE</span>
                  <p>{track.rightsNote.zh}</p>
                  <small>SHA-256 · {track.sha256.slice(0, 16)}…</small>
                </div>
                <div className="asset-manager__record-actions">
                  <button onClick={() => { setEditing(track); setMode('edit'); }}>编辑资料</button>
                  <button className={confirmId === track.id ? 'is-confirming' : ''} onClick={() => void remove(track)} disabled={Boolean(busy)}>{confirmId === track.id ? '再次点击确认移除' : '移出曲库'}</button>
                </div>
              </article>
            ))}
            {library && <div className="music-library__revision"><span>{library.relativePath}</span><b>REV · {library.revision.slice(0, 12)}</b><button type="button" onClick={() => void refresh()} disabled={Boolean(busy)}>重新读取</button></div>}
          </div>
        )}
        {mode === 'import' && library && <MusicTrackForm library={library} onSaved={saved} onCancel={() => setMode('library')} />}
        {mode === 'edit' && library && editing && <MusicTrackForm library={library} track={editing} onSaved={saved} onCancel={() => { setEditing(undefined); setMode('library'); }} />}
        {error && <div className="form-error music-library__error" role="alert">{error}{!library && <button type="button" onClick={() => void refresh()}>重试</button>}</div>}
        {busy && <div className="asset-manager__busy" role="status">{busy}</div>}
      </section>
    </div>
  );
}
