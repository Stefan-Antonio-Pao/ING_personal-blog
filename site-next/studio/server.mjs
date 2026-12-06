import { createServer } from 'node:http';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { defaultProjectOptions, legacyProjectOptionCopyKeys } from '../src/content/project-option-defaults.mjs';
import { createCandidates, readSeedNotes } from './candidate.mjs';
import { createResumeFiles } from './resumes.mjs';
import { createWorkspaceStore, optionalJson, readJson, resumeFileLimit, sha256, StudioError } from './workspace.mjs';
import { checkSyncTarget, syncRelease } from './sync.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const client = join(root, 'studio/client');
const data = resolve(process.env.STUDIO_DATA ?? join(root, 'private/studio'));
const uploads = join(data, 'uploads');
const candidateDirectory = join(data, 'candidates');
const bind = '127.0.0.1';
const service = 'nocturnal-archive-studio';
const content = join(root, 'src/content');
const knownCopyGroups = await readJson(join(content, 'page-copy-groups.json'));
const copyGroups = Object.fromEntries(Object.entries(knownCopyGroups)
  .filter(([group]) => group !== '首页' && group !== '个人档案')
  .map(([group, keys]) => [group, keys.filter(key => !legacyProjectOptionCopyKeys.has(key))]));
const copy = await readJson(join(content, 'page-copy.json'));
const store = createWorkspaceStore(data, {
  copy,
  projects: await optionalJson(join(content, 'studio-projects.json')) ?? await readJson(join(content, 'projects-data.json')),
  notes: await readSeedNotes(root),
  projectOptions: await optionalJson(join(content, 'studio-project-options.json')) ?? defaultProjectOptions(copy),
  pageLayout: await optionalJson(join(content, 'studio-page-layout.json')) ?? undefined,
});
const resumeFiles = createResumeFiles({ root, directory: join(data, 'resumes') });
const candidates = createCandidates({ root, directory: candidateDirectory, uploads, resumeFiles });
await mkdir(uploads, { recursive: true, mode: 0o700 });
await mkdir(candidateDirectory, { recursive: true, mode: 0o700 });
await store.initialize();
let busy = false;
let previewOrigin;
let studioOrigin;

const mediaTypes = {
  '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.webm': 'video/webm', '.ogg': 'audio/ogg',
};
const mime = {
  ...mediaTypes, '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpeg': 'image/jpeg', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.gif': 'image/gif', '.avif': 'image/avif',
  '.pdf': 'application/pdf', '.woff2': 'font/woff2', '.gz': 'application/gzip',
};
const policy = "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self'; media-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";

function send(res, status, bytes, type, headers = {}) {
  res.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': policy,
    'Referrer-Policy': 'no-referrer',
    ...headers,
  });
  res.end(bytes);
}

function json(res, value, status = 200) {
  send(res, status, JSON.stringify(value), 'application/json; charset=utf-8');
}

function downloadPdf(res, { filename, pdf }) {
  const fallback = filename.replace(/[^a-zA-Z0-9 ._-]/g, '_');
  const encoded = encodeURIComponent(filename).replace(/['()*]/g, char => '%' + char.charCodeAt(0).toString(16).toUpperCase());
  send(res, 200, pdf, mime['.pdf'], {
    'Content-Disposition': `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`,
  });
}

async function bytesFrom(req, max) {
  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > max) throw new StudioError('文件超出上传大小限制。', 413);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, length);
}

async function input(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) throw new StudioError('需要 JSON 请求。', 415);
  const bytes = await bytesFrom(req, 5 * 1024 * 1024);
  try {
    const value = JSON.parse(bytes);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return value;
  } catch {
    throw new StudioError('请求内容有误。');
  }
}

async function exclusive(action) {
  if (busy) throw new StudioError('另一项保存或发布操作正在运行。', 409);
  busy = true;
  try { return await action(); } finally { busy = false; }
}

function displayed(candidate) {
  if (!candidate) return null;
  return { ...candidate, previewUrl: previewOrigin + '/zh/' };
}

async function view() {
  const [workspace, history, candidate] = await Promise.all([store.current(), store.history(), candidates.selected()]);
  return {
    ...workspace,
    copyGroups,
    history,
    candidate: displayed(candidate?.revision === workspace.revision ? candidate : null),
  };
}

async function serveFiles(req, res, directory, url, with404 = false) {
  const pathname = decodeURIComponent(url.pathname);
  let target = resolve(directory, '.' + pathname);
  if (target !== directory && !target.startsWith(directory + sep)) throw new StudioError('找不到该文件。', 404);
  let response, status = 200;
  try {
    if ((await stat(target)).isDirectory()) target = join(target, 'index.html');
    response = await readFile(target);
  } catch (error) {
    if (!['ENOENT', 'EISDIR', 'ENOTDIR'].includes(error.code)) throw error;
    if (!with404) throw new StudioError('找不到该文件。', 404);
    target = join(directory, '404.html');
    response = await readFile(target);
    status = 404;
  }
  const extension = extname(target);
  const type = mime[extension] ?? 'application/octet-stream';
  if (!Object.hasOwn(mediaTypes, extension)) return send(res, status, response, type);
  const headers = { 'Accept-Ranges': 'bytes' };
  if (!req.headers.range) return send(res, status, response, type, headers);

  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, response.length - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), response.length - 1) : response.length - 1;
    if (start <= end) return send(res, 206, response.subarray(start, end + 1), type, {
      ...headers, 'Content-Range': `bytes ${start}-${end}/${response.length}`,
      'Content-Length': end - start + 1,
    });
  }
  return send(res, 416, null, type, { ...headers, 'Content-Range': 'bytes */' + response.length });
}

async function saveAsset(req, filename) {
  const bytes = await bytesFrom(req, 64 * 1024 * 1024);
  let ext = extname(filename ?? '').toLowerCase();
  let dimensions = {};
  let result = bytes;
  if (['.jpg', '.jpeg', '.png', '.webp', '.avif'].includes(ext)) {
    try {
      const image = sharp(bytes, { limitInputPixels: 35_000_000 });
      const expectedFormats = { '.jpg': 'jpeg', '.jpeg': 'jpeg', '.png': 'png', '.webp': 'webp', '.avif': 'heif' };
      if ((await image.metadata()).format !== expectedFormats[ext]) throw new Error();
      const output = await image.rotate().resize({ width: 1600, height: 1600, withoutEnlargement: true, fit: 'inside' })
        .webp({ quality: 79 }).toBuffer({ resolveWithObject: true });
      result = output.data;
      dimensions = { width: output.info.width, height: output.info.height };
      ext = '.webp';
    } catch {
      throw new StudioError('无法读取图片。请检查格式和尺寸。');
    }
  } else {
    const valid = (ext === '.mp4' && bytes.toString('ascii', 4, 8) === 'ftyp') ||
      (ext === '.webm' && bytes.subarray(0, 4).equals(Buffer.from('1a45dfa3', 'hex'))) ||
      (ext === '.ogg' && bytes.toString('ascii', 0, 4) === 'OggS') ||
      (ext === '.mp3' && (bytes.toString('ascii', 0, 3) === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)));
    if (!valid) throw new StudioError('请选择受支持的图片、MP4、WebM、MP3 或 Ogg 文件。', 415);
  }
  const name = sha256(result) + ext;
  await writeFile(join(uploads, name), result, { mode: 0o600, flag: 'wx' }).catch(error => {
    if (error.code !== 'EEXIST') throw error;
  });
  return { src: '/media/uploads/' + name, type: mime[ext], ...dimensions };
}

async function handler(req, res) {
  if (req.headers.host !== new URL(studioOrigin).host) throw new StudioError('此制作器只接受本机访问。', 403);
  let url;
  try { url = new URL(req.url, studioOrigin); } catch { throw new StudioError('请求地址无效。'); }
  if (url.origin !== studioOrigin) throw new StudioError('请求来源无效。', 403);
  const method = req.method;
  const path = url.pathname;
  if (path.startsWith('/api/') && ![undefined, 'none', 'same-origin'].includes(req.headers['sec-fetch-site'])) {
    throw new StudioError('此操作只接受当前制作器发出的请求。', 403);
  }
  if (method === 'GET' && path === '/api/health') return json(res, { service, previewOrigin });
  if (method === 'GET' && path === '/api/workspace') return json(res, await view());
  if (method === 'GET' && path === '/api/sync-target') return json(res, await checkSyncTarget());
  if (method === 'GET' && path === '/api/resume/portrait') {
    return send(res, 200, await resumeFiles.portrait(url.searchParams.get('id')), mime['.jpg']);
  }
  if (method === 'GET' && path === '/api/resume/pdf') {
    const id = url.searchParams.get('id');
    const document = id === null ? await resumeFiles.original(url.searchParams.get('lang')) : await resumeFiles.byId(id);
    return downloadPdf(res, document);
  }
  if (method === 'GET' && path === '/api/download') {
    const candidate = await candidates.selected();
    if (candidate?.id !== url.searchParams.get('id')) throw new StudioError('候选不存在。', 404);
    await candidates.forSync(candidate.id, candidate.sha256, (await store.current()).revision);
    const archive = await readFile(join(candidates.packagePath(candidate), 'release.tar.gz'));
    res.setHeader('Content-Disposition', 'attachment; filename="nocturnal-archive-release.tar.gz"');
    return send(res, 200, archive, 'application/gzip');
  }

  if (method === 'GET' && path === '/favicon.svg') return serveFiles(req, res, join(root, 'public'), url);
  if (method === 'GET' && !path.startsWith('/api/')) return serveFiles(req, res, client, url);
  if (req.headers['x-studio-action'] !== '1' || (req.headers.origin && req.headers.origin !== studioOrigin)) {
    throw new StudioError('此操作只接受当前制作器发出的请求。', 403);
  }
  if (method === 'POST' && path === '/api/asset') return json(res, await saveAsset(req, url.searchParams.get('name')));
  if (method === 'POST' && path === '/api/resume/portrait') {
    if (Number(req.headers['content-length']) > resumeFileLimit) {
      throw new StudioError('简历照片超过 15 MiB 上传限制。', 413);
    }
    const photo = await bytesFrom(req, resumeFileLimit);
    return json(res, await exclusive(() => resumeFiles.uploadPortrait(photo, url.searchParams.get('name'))));
  }
  if (method === 'POST' && path === '/api/resume/upload') {
    if (Number(req.headers['content-length']) > resumeFileLimit) {
      throw new StudioError('简历 PDF 超过 15 MiB 上传限制。', 413);
    }
    const pdf = await bytesFrom(req, resumeFileLimit);
    return json(res, await exclusive(() => resumeFiles.upload(pdf, url.searchParams.get('name'))));
  }
  const body = await input(req);
  if (method === 'POST' && path === '/api/resume/render') {
    return json(res, await exclusive(() => resumeFiles.render(body.lang, body.content, body.portraitId)));
  }
  if (method === 'PUT' && path === '/api/workspace') {
    await exclusive(() => store.update(body));
    return json(res, await view());
  }
  if (method === 'POST' && path === '/api/restore') {
    await exclusive(() => store.restore(body.revision, body.currentRevision));
    return json(res, await view());
  }
  if (method === 'DELETE' && path === '/api/history') {
    const history = await exclusive(() => store.deleteRevision(body.revision, body.currentRevision));
    return json(res, { history });
  }
  if (method === 'POST' && path === '/api/preview') {
    const candidate = await exclusive(async () => candidates.build(await store.assertCurrent(body.revision)));
    return json(res, displayed(candidate));
  }
  if (method === 'POST' && path === '/api/approve') {
    const candidate = await exclusive(async () => candidates.approve(body.id, body.sha256, (await store.current()).revision));
    return json(res, displayed(candidate));
  }
  if (method === 'POST' && path === '/api/sync') {
    const result = await exclusive(async () => {
      const candidate = await candidates.forSync(body.id, body.sha256, (await store.current()).revision);
      const published = await syncRelease({ packageDir: candidates.packagePath(candidate), expectedSha256: candidate.sha256 });
      await candidates.markSync(candidate, published);
      return published;
    });
    return json(res, result);
  }
  throw new StudioError('找不到该操作。', 404);
}

async function previewHandler(req, res) {
  if (req.method !== 'GET' || req.headers.host !== new URL(previewOrigin).host) throw new StudioError('请求来源无效。', 403);
  const candidate = await candidates.selected();
  if (!candidate) return send(res, 404, '请先在制作器中生成预览。', 'text/plain; charset=utf-8');
  return serveFiles(req, res, candidates.distPath(candidate.id), new URL(req.url, previewOrigin), true);
}

function listener(action) {
  return createServer((req, res) => {
    action(req, res).catch(error => {
      const status = error.status ?? 500;
      if (status === 500) console.error(error);
      if (!res.headersSent) json(res, { error: error.message }, status);
    });
  });
}

function listen(server, port) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, bind, () => resolve(`http://${bind}:${server.address().port}`));
  });
}

const previewServer = listener(previewHandler);
const editor = listener(handler);
const previewPort = Number(process.env.STUDIO_PREVIEW_PORT ?? 8799);
const studioPort = Number(process.env.STUDIO_PORT ?? 8798);
try {
  previewOrigin = await listen(previewServer, previewPort);
  studioOrigin = await listen(editor, studioPort);
  console.log(`Archive Studio ${studioOrigin}\nPreview ${previewOrigin}`);
} catch (error) {
  previewServer.close();
  if (error.code !== 'EADDRINUSE' || !studioPort || !previewPort) throw error;

  const origin = `http://${bind}:${studioPort}`;
  const existing = await fetch(origin + '/api/health', { signal: AbortSignal.timeout(1500) })
    .then(response => response.ok ? response.json() : null)
    .catch(() => null);
  if (existing?.service !== service || existing.previewOrigin !== `http://${bind}:${previewPort}`) throw error;
  console.log(`工作台已在运行：${origin}\n网站预览：${existing.previewOrigin}`);
}
