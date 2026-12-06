import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import {
  access,
  copyFile,
  mkdir,
  open,
  readFile,
  realpath,
  readdir,
  rename,
  rm,
  stat,
} from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { basename, extname, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { auditBuiltLinks } from '../scripts/link-audit.mjs';
import { findForbiddenPublicCopy } from '../scripts/public-copy-rules.mjs';

const studioRoot = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(process.env.ARCHIVE_STUDIO_ROOT || join(studioRoot, '..'));
const contentRoot = join(projectRoot, 'src', 'content');
const privateRoot = join(projectRoot, 'private');
const publicRoot = join(projectRoot, 'public');
const rightsRegisterPath = join(projectRoot, 'src', 'data', 'rights-register.json');
const musicLibraryPath = join(projectRoot, 'src', 'data', 'music.json');
const nowDataPath = join(projectRoot, 'src', 'data', 'now.json');
const timelineDataPath = join(projectRoot, 'src', 'data', 'timeline.json');
const contactAdminScript = join(studioRoot, '..', 'server', 'contact_admin.py');
const analyticsAdminScript = join(studioRoot, '..', 'server', 'analytics_admin.py');
const studioDist = join(studioRoot, 'dist');
const publicDist = join(projectRoot, 'dist');
const host = '127.0.0.1';
const port = Number(process.env.ARCHIVE_STUDIO_PORT || 8790);
const apiOnly = process.argv.includes('--api-only');
const sessionToken = randomBytes(32).toString('base64url');
const maxBodyBytes = 2 * 1024 * 1024;
const analyticsPeriods = new Set([7, 30, 90, 180]);
let previewReady = false;
let activeProjectCommand = null;

const field = (key, label, labelEn, type = 'text', settings = {}) => ({ key, label, labelEn, type, ...settings });
const publicationOptions = ['draft', 'published', 'archived'];
const disclosureOptions = ['public', 'controlled', 'private'];
const collections = {
  projects: {
    label: '项目', labelEn: 'Projects', template: 'project', hasBody: true,
    fields: [
      field('title', '标题', 'Title', 'text', { required: true, bilingual: true }),
      field('subtitle', '副标题', 'Subtitle', 'textarea', { required: true, bilingual: true }),
      field('summary', '摘要', 'Summary', 'textarea', { required: true, bilingual: true }),
      field('group', '馆藏组', 'Collection group', 'select', { required: true, options: ['signature', 'impact', 'engineering', 'in-progress'] }),
      field('status', '项目状态', 'Project status', 'select', { required: true, options: ['complete', 'in-progress', 'mvp', 'archived'] }),
      field('years', '年份索引', 'Year index', 'tags', { required: true }),
      field('roleTags', '角色索引', 'Role index', 'tags', { required: true }),
      field('period', '时间', 'Period', 'text', { required: true }),
      field('role', '职责', 'Role', 'textarea', { required: true, bilingual: true }),
      field('stack', '技术栈', 'Stack', 'tags', { required: true }),
      field('themes', '主题', 'Themes', 'tags', { required: true, bilingual: true }),
      field('topics', '共享主题键', 'Shared topic keys', 'tags'),
      field('featured', '首页精选', 'Featured', 'boolean'),
      field('order', '排序', 'Order', 'number', { required: true, min: 0, step: 1 }),
      field('disclosure', '披露级别', 'Disclosure', 'select', { required: true, options: disclosureOptions }),
      field('updatedAt', '更新日期', 'Updated at', 'date', { required: true }),
    ],
  },
  writing: {
    label: '写作', labelEn: 'Writing', template: 'writing', hasBody: true,
    templateVariants: [
      { value: 'writing', label: '文章', labelEn: 'Article' },
      { value: 'note', label: '笔记', labelEn: 'Note' },
    ],
    fields: [
      field('title', '标题', 'Title', 'text', { required: true, bilingual: true }),
      field('summary', '摘要', 'Summary', 'textarea', { required: true, bilingual: true }),
      field('kind', '类型', 'Kind', 'select', { required: true, options: ['technical', 'essay', 'poetry', 'note'] }),
      field('maturity', '笔记状态', 'Note status', 'select', { options: ['seedling', 'growing', 'evergreen'], visibleWhen: { key: 'kind', equals: 'note' } }),
      field('publicationStatus', '发布状态', 'Publication status', 'select', { required: true, options: publicationOptions }),
      field('disclosure', '披露级别', 'Disclosure', 'select', { required: true, options: disclosureOptions }),
      field('publishedAt', '发布日期', 'Published at', 'date'),
      field('updatedAt', '更新日期', 'Updated at', 'date', { required: true }),
      field('revisions', '公开修订', 'Public revisions', 'revisions'),
      field('aliases', '别名', 'Aliases', 'tags', { bilingual: true, visibleWhen: { key: 'kind', equals: 'note' } }),
      field('related', '相关笔记键', 'Related note keys', 'tags', { visibleWhen: { key: 'kind', equals: 'note' } }),
      field('sources', '引用来源', 'Sources', 'sources', { visibleWhen: { key: 'kind', equals: 'note' } }),
      field('readingMinutes', '阅读分钟', 'Reading minutes', 'number', { required: true, min: 1, step: 1 }),
      field('topics', '共享主题键', 'Shared topic keys', 'tags'),
      field('featured', '首页精选', 'Featured', 'boolean'),
      field('order', '排序', 'Order', 'number', { required: true, min: 0, step: 1 }),
    ],
  },
  gallery: {
    label: '画廊', labelEn: 'Gallery', template: 'gallery', hasBody: true,
    fields: [
      field('title', '作品名', 'Title', 'text', { required: true, bilingual: true }),
      field('summary', '作品说明', 'Summary', 'textarea', { required: true, bilingual: true }),
      field('kind', '媒介', 'Kind', 'select', { required: true, options: ['photography', 'manuscript', 'drawing', 'sound'] }),
      field('series', '系列', 'Series', 'text', { required: true, bilingual: true }),
      field('topics', '共享主题键', 'Shared topic keys', 'tags'),
      field('createdAt', '创作时间', 'Created at', 'text', { required: true }),
      field('locationVisibility', '地点精度', 'Location visibility', 'select', { required: true, options: ['private', 'region', 'city', 'exact'] }),
      field('locationLabel', '地点', 'Location label', 'text', { bilingual: true }),
      field('rights', '权利状态', 'Rights', 'select', { required: true, options: ['self-created', 'licensed', 'reference-only'] }),
      field('publicationStatus', '发布状态', 'Publication status', 'select', { required: true, options: publicationOptions }),
      field('disclosure', '披露级别', 'Disclosure', 'select', { required: true, options: disclosureOptions }),
      field('publishedAt', '发布日期', 'Published at', 'date'),
      field('updatedAt', '更新日期', 'Updated at', 'date', { required: true }),
      field('featured', '首页精选', 'Featured', 'boolean'),
      field('order', '排序', 'Order', 'number', { required: true, min: 0, step: 1 }),
    ],
  },
  library: {
    label: '书架', labelEn: 'Library', template: 'library', hasBody: false,
    fields: [
      field('title', '作品名', 'Title', 'text', { required: true, bilingual: true }),
      field('creator', '作者 / 创作者', 'Creator', 'text', { required: true }),
      field('kind', '类型', 'Kind', 'select', { required: true, options: ['book', 'film', 'music', 'game', 'tool'] }),
      field('status', '阅读状态', 'Status', 'select', { required: true, options: ['want', 'reading', 'finished', 'paused'] }),
      field('note', '个人记录', 'Note', 'textarea', { required: true, bilingual: true }),
      field('quote', '摘录', 'Quote', 'textarea', { bilingual: true }),
      field('rating', '评分', 'Rating', 'number', { min: 0, max: 5, step: 0.5 }),
      field('startedAt', '开始时间', 'Started at', 'text'),
      field('finishedAt', '完成时间', 'Finished at', 'text'),
      field('cover', '封面路径', 'Cover path', 'text'),
      field('topics', '共享主题键', 'Shared topic keys', 'tags'),
      field('publicationStatus', '发布状态', 'Publication status', 'select', { required: true, options: publicationOptions }),
      field('disclosure', '披露级别', 'Disclosure', 'select', { required: true, options: disclosureOptions }),
      field('updatedAt', '更新日期', 'Updated at', 'date', { required: true }),
      field('order', '排序', 'Order', 'number', { required: true, min: 0, step: 1 }),
    ],
  },
  lab: {
    label: '实验', labelEn: 'Lab', template: 'lab', hasBody: true,
    fields: [
      field('title', '实验名', 'Title', 'text', { required: true, bilingual: true }),
      field('summary', '摘要', 'Summary', 'textarea', { required: true, bilingual: true }),
      field('status', '实验状态', 'Status', 'select', { required: true, options: ['live', 'prototype', 'archived'] }),
      field('recordedAt', '记录日期', 'Recorded at', 'date', { required: true }),
      field('updatedAt', '更新日期', 'Updated at', 'date', { required: true }),
      field('controls', '控制方式', 'Controls', 'tags', { required: true, bilingual: true }),
      field('sourceHref', '参数 / 源码入口', 'Parameters / source link', 'text', { required: true }),
      field('componentKey', '交互组件', 'Interactive component', 'select', { required: true, options: ['easing-observatory'] }),
      field('staticCover', '静态预览标识', 'Static preview key', 'text', { required: true }),
      field('loadPolicy', '加载方式', 'Load policy', 'select', { required: true, options: ['inline', 'on-demand'] }),
      field('performance', '性能级别', 'Performance', 'select', { required: true, options: ['low', 'medium', 'high'] }),
      field('compatibility', '兼容快照', 'Compatibility snapshot', 'tags', { required: true }),
      field('topics', '共享主题键', 'Shared topic keys', 'tags'),
      field('publicationStatus', '发布状态', 'Publication status', 'select', { required: true, options: publicationOptions }),
      field('disclosure', '披露级别', 'Disclosure', 'select', { required: true, options: disclosureOptions }),
      field('order', '排序', 'Order', 'number', { required: true, min: 0, step: 1 }),
    ],
  },
  changelog: {
    label: '演化记录', labelEn: 'Changelog', template: null, hasBody: true,
    fields: [
      field('milestone', '里程碑编号', 'Milestone', 'text', { required: true }),
      field('title', '标题', 'Title', 'text', { required: true, bilingual: true }),
      field('summary', '摘要', 'Summary', 'textarea', { required: true, bilingual: true }),
      field('stage', '阶段', 'Stage', 'select', { required: true, options: ['foundation', 'experience', 'content', 'services', 'release'] }),
      field('topics', '共享主题键', 'Shared topic keys', 'tags'),
      field('recordedAt', '记录日期', 'Recorded at', 'date', { required: true }),
      field('publicationStatus', '发布状态', 'Publication status', 'select', { required: true, options: publicationOptions }),
      field('disclosure', '披露级别', 'Disclosure', 'select', { required: true, options: disclosureOptions }),
      field('order', '排序', 'Order', 'number', { required: true, min: 0, step: 1 }),
    ],
  },
};
const collectionNames = new Set(Object.keys(collections));
const languageNames = new Set(['zh', 'en']);
const contactStatuses = new Set(['received', 'reviewing', 'replied', 'archived']);
const contactEmailStatuses = new Set(['pending', 'sent', 'failed', 'unconfigured']);
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

const allowedOrigins = new Set([
  `http://127.0.0.1:${port}`,
  `http://localhost:${port}`,
  'http://127.0.0.1:4322',
  'http://localhost:4322',
  ...String(process.env.ARCHIVE_STUDIO_DEV_ORIGINS || '').split(',').map((value) => value.trim()).filter(Boolean),
]);

function json(response, statusCode, value, origin) {
  const payload = Buffer.from(JSON.stringify(value));
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': payload.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...(origin && allowedOrigins.has(origin) ? {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Headers': 'Content-Type, X-Archive-Studio-Token',
      'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
      Vary: 'Origin',
    } : {}),
  });
  response.end(payload);
}

function failure(response, statusCode, message, origin, details) {
  json(response, statusCode, { ok: false, error: message, ...(details ? { details } : {}) }, origin);
}

function isLoopbackRequest(request) {
  const address = request.socket.remoteAddress || '';
  return address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1';
}

function hasSafeHost(request) {
  const hostname = String(request.headers.host || '').split(':')[0].toLowerCase();
  return hostname === '127.0.0.1' || hostname === 'localhost';
}

function validateOrigin(request) {
  const origin = String(request.headers.origin || '');
  return origin && allowedOrigins.has(origin) ? origin : null;
}

function hasSession(request) {
  return request.headers['x-archive-studio-token'] === sessionToken;
}

function ensureChoice(value, choices, label) {
  if (typeof value !== 'string' || !choices.has(value)) throw new StudioError(400, `Invalid ${label}.`);
  return value;
}

function ensureSlug(value, label = 'slug') {
  if (typeof value !== 'string' || !slugPattern.test(value)) throw new StudioError(400, `Invalid ${label}.`);
  return value;
}

function assertInside(root, target) {
  const relativePath = relative(root, target);
  if (!relativePath || relativePath.startsWith(`..${sep}`) || relativePath === '..' || resolve(target) === resolve(root)) {
    throw new StudioError(400, 'Resolved path is outside the allowed content directory.');
  }
}

async function assertCanonicalPath(root, target, allowMissing = false) {
  const canonicalRoot = await realpath(root);
  let canonicalTarget;
  if (allowMissing && !await fileExists(target)) {
    canonicalTarget = join(await realpath(dirname(target)), basename(target));
  } else {
    canonicalTarget = await realpath(target);
  }
  assertInside(canonicalRoot, canonicalTarget);
}

async function assertCanonicalContentPath(target, allowMissing = false) {
  await assertCanonicalPath(contentRoot, target, allowMissing);
}

class StudioError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function hash(source) {
  return createHash('sha256').update(source).digest('hex');
}

function splitMarkdown(source) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/u.exec(source);
  if (!match) throw new StudioError(422, 'Markdown file requires YAML frontmatter enclosed by --- markers.');
  let metadata;
  try {
    metadata = YAML.parse(match[1]) || {};
  } catch (error) {
    throw new StudioError(422, 'YAML frontmatter could not be parsed.', String(error));
  }
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    throw new StudioError(422, 'YAML frontmatter must be a mapping.');
  }
  return { frontmatter: match[1], body: match[2], metadata };
}

function composeMarkdown(frontmatter, body) {
  return `---\n${frontmatter.trim()}\n---\n${body.replace(/^\n+/u, '')}`;
}

function publicCopyFailure(source) {
  return findForbiddenPublicCopy(source);
}

async function readJsonBody(request, limit = maxBodyBytes) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw new StudioError(413, 'Request body is too large.');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    throw new StudioError(400, 'Request body must be valid JSON.');
  }
}

async function fileExists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function atomicWrite(path, source) {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.${Date.now()}.tmp`;
  const handle = await open(temporary, 'wx', 0o600);
  try {
    await handle.writeFile(source, 'utf8');
    await handle.sync();
  } finally {
    await handle.close();
  }
  await rename(temporary, path);
}

async function atomicWriteBinary(path, source) {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.${Date.now()}.tmp`;
  const handle = await open(temporary, 'wx', 0o600);
  try {
    await handle.writeFile(source);
    await handle.sync();
  } finally {
    await handle.close();
  }
  await rename(temporary, path);
}

function contentPath(collection, language, slug) {
  const target = join(contentRoot, collection, language, `${slug}.md`);
  assertInside(contentRoot, target);
  return target;
}

async function documentFromPath(path, collection, language) {
  await assertCanonicalContentPath(path);
  const source = await readFile(path, 'utf8');
  const { frontmatter, body, metadata } = splitMarkdown(source);
  return {
    collection,
    language,
    slug: String(metadata.slug || path.split(sep).at(-1)?.replace(/\.md$/u, '') || ''),
    fileSlug: path.split(sep).at(-1)?.replace(/\.md$/u, '') || '',
    translationKey: String(metadata.translationKey || ''),
    title: String(metadata.title || metadata.milestone || ''),
    publicationStatus: String(metadata.publicationStatus || metadata.status || ''),
    disclosure: String(metadata.disclosure || ''),
    updatedAt: String(metadata.updatedAt || metadata.recordedAt || ''),
    frontmatter,
    body,
    metadata,
    revision: hash(source),
    relativePath: relative(projectRoot, path),
  };
}

async function collectEntries() {
  const groups = new Map();
  for (const collection of collectionNames) {
    for (const language of languageNames) {
      const directory = join(contentRoot, collection, language);
      if (!await fileExists(directory)) continue;
      const names = (await readdir(directory)).filter((name) => name.endsWith('.md')).sort();
      for (const name of names) {
        const document = await documentFromPath(join(directory, name), collection, language);
        const key = document.translationKey || `${collection}:${document.fileSlug}`;
        const id = `${collection}:${key}`;
        const group = groups.get(id) || { id, collection, translationKey: key, zh: null, en: null };
        group[language] = {
          slug: document.fileSlug,
          title: document.title,
          publicationStatus: document.publicationStatus,
          disclosure: document.disclosure,
          updatedAt: document.updatedAt,
          revision: document.revision,
        };
        groups.set(id, group);
      }
    }
  }
  return [...groups.values()].sort((left, right) => {
    if (left.collection !== right.collection) return left.collection.localeCompare(right.collection);
    const leftTitle = left.zh?.title || left.en?.title || left.translationKey;
    const rightTitle = right.zh?.title || right.en?.title || right.translationKey;
    return leftTitle.localeCompare(rightTitle, 'zh-CN');
  });
}

async function findPair(collection, translationKey) {
  ensureChoice(collection, collectionNames, 'collection');
  if (typeof translationKey !== 'string' || !translationKey.trim()) throw new StudioError(400, 'Missing translation key.');
  const result = { collection, translationKey, zh: null, en: null };
  for (const language of languageNames) {
    const directory = join(contentRoot, collection, language);
    if (!await fileExists(directory)) continue;
    for (const name of await readdir(directory)) {
      if (!name.endsWith('.md')) continue;
      const path = join(directory, name);
      const document = await documentFromPath(path, collection, language);
      if (document.translationKey === translationKey) result[language] = document;
    }
  }
  if (!result.zh && !result.en) throw new StudioError(404, 'Content pair was not found.');
  return result;
}

function metadataIsoDate(value, label, required = false) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(value)) return value;
  if (!required && (value === undefined || value === null || value === '')) return '';
  throw new StudioError(422, `${label} must use YYYY-MM-DD.`);
}

function validateWritingMetadata(metadata, language) {
  const updatedAt = metadataIsoDate(metadata.updatedAt, `${language} updatedAt`, true);
  const publishedAt = metadataIsoDate(metadata.publishedAt, `${language} publishedAt`);
  const revisions = metadata.revisions ?? [];
  if (!Array.isArray(revisions)) throw new StudioError(422, `${language} revisions must be a list.`);
  let previousDate = '';
  const dates = revisions.map((revision, index) => {
    if (!revision || typeof revision !== 'object' || Array.isArray(revision)) {
      throw new StudioError(422, `${language} revision ${index + 1} must be an object.`);
    }
    const date = metadataIsoDate(revision.date, `${language} revision ${index + 1} date`, true);
    requiredText(revision.summary, `${language} revision ${index + 1} summary`);
    if (previousDate && date <= previousDate) throw new StudioError(422, `${language} revision dates must be strictly ascending.`);
    if (publishedAt && date < publishedAt) throw new StudioError(422, `${language} revisions cannot predate publication.`);
    if (date > updatedAt) throw new StudioError(422, `${language} revisions cannot be newer than updatedAt.`);
    previousDate = date;
    return date;
  });
  if (dates.length > 0 && dates.at(-1) !== updatedAt) {
    throw new StudioError(422, `${language} updatedAt must match the latest revision date.`);
  }
  if (metadata.publicationStatus === 'published' && publishedAt && updatedAt > publishedAt && dates.length === 0) {
    throw new StudioError(422, `${language} revised published writing requires a public revision record.`);
  }
  const aliases = metadata.aliases ?? [];
  const related = metadata.related ?? [];
  const sources = metadata.sources ?? [];
  if (!Array.isArray(aliases) || aliases.some((alias) => typeof alias !== 'string' || !alias.trim())) {
    throw new StudioError(422, `${language} aliases must be a list of non-empty strings.`);
  }
  if (new Set(aliases).size !== aliases.length) throw new StudioError(422, `${language} aliases must be unique.`);
  if (!Array.isArray(related) || related.some((key) => typeof key !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(key))) {
    throw new StudioError(422, `${language} related note keys must use lowercase kebab-case.`);
  }
  if (new Set(related).size !== related.length) throw new StudioError(422, `${language} related note keys must be unique.`);
  if (related.includes(metadata.translationKey)) throw new StudioError(422, `${language} writing notes cannot relate to themselves.`);
  if (!Array.isArray(sources)) throw new StudioError(422, `${language} sources must be a list.`);
  const sourceUrls = sources.map((source, index) => {
    if (!source || typeof source !== 'object' || Array.isArray(source)) {
      throw new StudioError(422, `${language} source ${index + 1} must be an object.`);
    }
    requiredText(source.label, `${language} source ${index + 1} label`);
    if (source.note !== undefined) requiredText(source.note, `${language} source ${index + 1} note`);
    let url;
    try {
      url = new URL(requiredText(source.url, `${language} source ${index + 1} URL`));
    } catch {
      throw new StudioError(422, `${language} source ${index + 1} URL is invalid.`);
    }
    if (url.protocol !== 'https:') throw new StudioError(422, `${language} source ${index + 1} URL must use HTTPS.`);
    return url.href;
  });
  if (new Set(sourceUrls).size !== sourceUrls.length) throw new StudioError(422, `${language} source URLs must be unique.`);
  if (metadata.kind !== 'note' && (aliases.length > 0 || related.length > 0 || sources.length > 0)) {
    throw new StudioError(422, `${language} aliases, relations, and sources are limited to notes.`);
  }
  return { revisionDates: dates, related, sourceUrls };
}

function validateWritingPair(prepared) {
  if (prepared.length !== 2) return;
  const byLanguage = Object.fromEntries(prepared.map((item) => [item.language, item]));
  if (!byLanguage.zh || !byLanguage.en) return;
  const shape = (item) => ({
    kind: item.metadata.kind ?? '',
    maturity: item.metadata.maturity ?? null,
    presentation: item.metadata.presentation ?? 'standard',
    publicationStatus: item.metadata.publicationStatus ?? 'draft',
    disclosure: item.metadata.disclosure ?? 'public',
    publishedAt: metadataIsoDate(item.metadata.publishedAt, `${item.language} publishedAt`),
    updatedAt: metadataIsoDate(item.metadata.updatedAt, `${item.language} updatedAt`, true),
    ...validateWritingMetadata(item.metadata, item.language),
  });
  if (JSON.stringify(shape(byLanguage.zh)) !== JSON.stringify(shape(byLanguage.en))) {
    throw new StudioError(422, 'Chinese and English writing must keep the same type, status, dates, maturity, presentation, revision dates, relations, and source URLs.');
  }
}

const projectRoleTags = new Set(['design', 'development', 'research', 'ai', 'testing', 'content']);

function validateProjectMetadata(metadata, language) {
  const years = metadata.years ?? [];
  const roleTags = metadata.roleTags ?? [];
  if (!Array.isArray(years) || years.length === 0 || years.some((year) => typeof year !== 'string' || !/^\d{4}$/u.test(year))) {
    throw new StudioError(422, `${language} project years must contain one or more four-digit strings.`);
  }
  if (new Set(years).size !== years.length) throw new StudioError(422, `${language} project years must be unique.`);
  if (!Array.isArray(roleTags) || roleTags.length === 0 || roleTags.some((role) => !projectRoleTags.has(role))) {
    throw new StudioError(422, `${language} project role tags must use the registered role index.`);
  }
  if (new Set(roleTags).size !== roleTags.length) throw new StudioError(422, `${language} project role tags must be unique.`);
  return {
    group: metadata.group ?? '',
    status: metadata.status ?? '',
    years,
    roleTags,
  };
}

function validateProjectPair(prepared) {
  if (prepared.length !== 2) return;
  const byLanguage = Object.fromEntries(prepared.map((item) => [item.language, item]));
  if (!byLanguage.zh || !byLanguage.en) return;
  if (JSON.stringify(validateProjectMetadata(byLanguage.zh.metadata, 'zh')) !== JSON.stringify(validateProjectMetadata(byLanguage.en.metadata, 'en'))) {
    throw new StudioError(422, 'Chinese and English projects must keep the same group, status, years, and role tags.');
  }
}

async function prepareDocumentSave(payload) {
  const collection = ensureChoice(payload.collection, collectionNames, 'collection');
  const language = ensureChoice(payload.language, languageNames, 'language');
  const fileSlug = ensureSlug(payload.fileSlug, 'file slug');
  if (typeof payload.frontmatter !== 'string' || typeof payload.body !== 'string') {
    throw new StudioError(400, 'Frontmatter and body must be strings.');
  }
  const source = composeMarkdown(payload.frontmatter, payload.body);
  const { metadata } = splitMarkdown(source);
  if (metadata.language !== language) throw new StudioError(422, `Frontmatter language must be ${language}.`);
  if (typeof metadata.translationKey !== 'string' || !metadata.translationKey.trim()) {
    throw new StudioError(422, 'Frontmatter requires translationKey.');
  }
  if (typeof metadata.slug === 'string' && metadata.slug !== fileSlug) {
    throw new StudioError(422, 'Frontmatter slug must match the file slug.');
  }
  if (collection === 'projects') validateProjectMetadata(metadata, language);
  if (collection === 'writing') validateWritingMetadata(metadata, language);
  const copyFailure = publicCopyFailure(source);
  if (copyFailure) throw new StudioError(422, `Public-copy rule failed: ${copyFailure.label}.`, copyFailure);

  const path = contentPath(collection, language, fileSlug);
  const exists = await fileExists(path);
  await assertCanonicalContentPath(path, !exists);
  let previous = '';
  if (exists) {
    previous = await readFile(path, 'utf8');
    if (!payload.expectedRevision || payload.expectedRevision !== hash(previous)) {
      throw new StudioError(409, 'The file changed after it was opened. Reload before saving.');
    }
  } else if (payload.expectedRevision) {
    throw new StudioError(409, 'The file no longer exists. Reload before saving.');
  }
  return { collection, language, fileSlug, path, exists, previous, source, metadata };
}

function historyStamp() {
  return `${new Date().toISOString().replace(/[:.]/gu, '-')}-${randomBytes(3).toString('hex')}`;
}

async function backupPreparedDocument(prepared, stamp) {
  if (!prepared.exists) return;
  const backup = join(privateRoot, 'studio-history', stamp, relative(projectRoot, prepared.path));
  assertInside(privateRoot, backup);
  await mkdir(dirname(backup), { recursive: true });
  await assertCanonicalPath(privateRoot, backup, true);
  await copyFile(prepared.path, backup);
}

async function saveDocument(payload) {
  const prepared = await prepareDocumentSave(payload);
  await backupPreparedDocument(prepared, historyStamp());
  await atomicWrite(prepared.path, prepared.source);
  return documentFromPath(prepared.path, prepared.collection, prepared.language);
}

async function saveContentPair(payload) {
  const collection = ensureChoice(payload.collection, collectionNames, 'collection');
  const translationKey = ensureSlug(payload.translationKey, 'translation key');
  if (!payload.documents || typeof payload.documents !== 'object') {
    throw new StudioError(400, 'A bilingual save requires a documents mapping.');
  }
  const documents = [...languageNames]
    .map((language) => payload.documents[language])
    .filter(Boolean);
  if (documents.length === 0) throw new StudioError(400, 'No documents were supplied for saving.');

  const prepared = [];
  const seenLanguages = new Set();
  for (const document of documents) {
    if (document.collection !== collection) throw new StudioError(422, 'All documents must belong to the selected collection.');
    const item = await prepareDocumentSave(document);
    if (seenLanguages.has(item.language)) throw new StudioError(422, 'Each language can only appear once in a bilingual save.');
    if (item.metadata.translationKey !== translationKey) throw new StudioError(422, 'Both documents must use the selected translationKey.');
    seenLanguages.add(item.language);
    prepared.push(item);
  }
  if (collection === 'projects') validateProjectPair(prepared);
  if (collection === 'writing') validateWritingPair(prepared);

  const stamp = historyStamp();
  for (const item of prepared) await backupPreparedDocument(item, stamp);
  const written = [];
  try {
    for (const item of prepared) {
      await atomicWrite(item.path, item.source);
      written.push(item);
    }
  } catch (error) {
    for (const item of written.reverse()) {
      if (item.exists) await atomicWrite(item.path, item.previous);
      else await rm(item.path, { force: true });
    }
    throw error;
  }
  return findPair(collection, translationKey);
}

function draftPath(collection, translationKey) {
  ensureChoice(collection, collectionNames, 'collection');
  const safeKey = ensureSlug(translationKey, 'translation key');
  const target = join(privateRoot, 'studio-drafts', collection, `${safeKey}.json`);
  assertInside(privateRoot, target);
  return target;
}

async function readDraft(collection, translationKey) {
  const path = draftPath(collection, translationKey);
  if (!await fileExists(path)) return null;
  await assertCanonicalPath(privateRoot, path);
  return JSON.parse(await readFile(path, 'utf8'));
}

async function writeDraft(payload) {
  const path = draftPath(payload.collection, payload.translationKey);
  const draft = {
    version: 1,
    collection: payload.collection,
    translationKey: payload.translationKey,
    savedAt: new Date().toISOString(),
    documents: payload.documents,
  };
  await mkdir(dirname(path), { recursive: true });
  await assertCanonicalPath(privateRoot, path, true);
  await atomicWrite(path, `${JSON.stringify(draft, null, 2)}\n`);
  return draft;
}

async function deleteDraft(collection, translationKey) {
  const path = draftPath(collection, translationKey);
  if (await fileExists(path)) await assertCanonicalPath(privateRoot, path);
  await rm(path, { force: true });
}

const nowSectionKeys = ['learning', 'building', 'reading'];

function validateInternalHref(value, label) {
  if (typeof value !== 'string' || !/^\/(?!zh\/|en\/)(?!.*\.\.)(?:[a-z0-9-]+\/)*$/u.test(value)) {
    throw new StudioError(422, `${label} has an invalid site link.`);
  }
  return value;
}

function validateNowData(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new StudioError(422, 'Now data must be an object.');
  if (value.version !== 1) throw new StudioError(422, 'Now data must use version 1.');
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(value.updatedIso || '')) throw new StudioError(422, 'Now updatedIso must use YYYY-MM-DD.');
  for (const language of languageNames) {
    const localized = value[language];
    requiredText(localized?.updatedDisplay, `${language} updated display`);
    if (!Array.isArray(localized?.sections) || localized.sections.length !== 3) throw new StudioError(422, `${language} Now data requires exactly three sections.`);
    localized.sections.forEach((section, sectionIndex) => {
      const expectedKey = nowSectionKeys[sectionIndex];
      if (section.key !== expectedKey) throw new StudioError(422, `${language} Now sections must remain learning, building, reading.`);
      if (section.index !== String(sectionIndex + 1).padStart(2, '0')) throw new StudioError(422, `${language} ${section.key} index is invalid.`);
      requiredText(section.label, `${language} ${section.key} label`);
      requiredText(section.status, `${language} ${section.key} status`);
      if (!Array.isArray(section.entries) || section.entries.length < 1 || section.entries.length > 8) {
        throw new StudioError(422, `${language} ${section.key} requires one to eight entries.`);
      }
      section.entries.forEach((entry, entryIndex) => {
        requiredText(entry?.title, `${language} ${section.key} entry ${entryIndex + 1} title`);
        requiredText(entry?.description, `${language} ${section.key} entry ${entryIndex + 1} description`);
        if (entry.href !== undefined) {
          validateInternalHref(entry.href, `${language} ${section.key} entry ${entryIndex + 1}`);
          requiredText(entry.linkLabel, `${language} ${section.key} entry ${entryIndex + 1} link label`);
        } else if (entry.linkLabel) {
          throw new StudioError(422, `${language} ${section.key} entry ${entryIndex + 1} has a link label without a link.`);
        }
      });
    });
  }
  for (let sectionIndex = 0; sectionIndex < nowSectionKeys.length; sectionIndex += 1) {
    const zhEntries = value.zh.sections[sectionIndex].entries;
    const enEntries = value.en.sections[sectionIndex].entries;
    if (zhEntries.length !== enEntries.length) throw new StudioError(422, `${nowSectionKeys[sectionIndex]} must contain the same number of Chinese and English entries.`);
    for (let entryIndex = 0; entryIndex < zhEntries.length; entryIndex += 1) {
      if ((zhEntries[entryIndex].href || '') !== (enEntries[entryIndex].href || '')) {
        throw new StudioError(422, `${nowSectionKeys[sectionIndex]} entry ${entryIndex + 1} must use the same bilingual link.`);
      }
    }
  }
  const copyFailure = publicCopyFailure(JSON.stringify(value));
  if (copyFailure) throw new StudioError(422, `Public-copy rule failed: ${copyFailure.label}.`, copyFailure);
  return value;
}

async function readNowRecord() {
  await assertCanonicalPath(projectRoot, nowDataPath);
  const source = await readFile(nowDataPath, 'utf8');
  return { data: validateNowData(JSON.parse(source)), revision: hash(source), relativePath: relative(projectRoot, nowDataPath) };
}

function nowDraftPath() {
  const path = join(privateRoot, 'studio-drafts', 'now.json');
  assertInside(privateRoot, path);
  return path;
}

async function readNowDraft() {
  const path = nowDraftPath();
  if (!await fileExists(path)) return null;
  await assertCanonicalPath(privateRoot, path);
  const draft = JSON.parse(await readFile(path, 'utf8'));
  if (draft?.version !== 1 || !draft.data || typeof draft.data !== 'object') return null;
  return draft;
}

async function writeNowDraft(payload) {
  if (!payload?.data || typeof payload.data !== 'object' || Array.isArray(payload.data)) {
    throw new StudioError(422, 'Now draft data must be an object.');
  }
  const path = nowDraftPath();
  await mkdir(dirname(path), { recursive: true });
  await assertCanonicalPath(privateRoot, path, true);
  const draft = { version: 1, savedAt: new Date().toISOString(), revision: payload.revision || '', data: payload.data };
  await atomicWrite(path, `${JSON.stringify(draft, null, 2)}\n`);
  return draft;
}

async function deleteNowDraft() {
  const path = nowDraftPath();
  if (await fileExists(path)) await assertCanonicalPath(privateRoot, path);
  await rm(path, { force: true });
}

async function saveNowData(payload) {
  const currentSource = await readFile(nowDataPath, 'utf8');
  if (!payload.expectedRevision || payload.expectedRevision !== hash(currentSource)) throw new StudioError(409, 'Now data changed after it was opened. Reload before saving.');
  const data = validateNowData(payload.data);
  const source = `${JSON.stringify(data, null, 2)}\n`;
  const stamp = historyStamp();
  const backup = join(privateRoot, 'studio-history', stamp, relative(projectRoot, nowDataPath));
  assertInside(privateRoot, backup);
  await mkdir(dirname(backup), { recursive: true });
  await assertCanonicalPath(privateRoot, backup, true);
  await copyFile(nowDataPath, backup);
  await atomicWrite(nowDataPath, source);
  await deleteNowDraft();
  return readNowRecord();
}

const timelineCategories = new Set(['site', 'projects', 'learning', 'roles']);

function validateTimelineData(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new StudioError(422, 'Timeline data must be an object.');
  if (value.version !== 1) throw new StudioError(422, 'Timeline data must use version 1.');
  if (!value.range || !/^\d{4}-\d{2}$/u.test(value.range.start || '') || !/^\d{4}-\d{2}$/u.test(value.range.end || '')) {
    throw new StudioError(422, 'Timeline range dates must use YYYY-MM.');
  }
  if (value.range.start > value.range.end) throw new StudioError(422, 'Timeline range start must not be later than its end.');
  requiredText(value.range.zhDisplay, 'Timeline Chinese range');
  requiredText(value.range.enDisplay, 'Timeline English range');
  if (!Array.isArray(value.entries) || value.entries.length < 1 || value.entries.length > 40) throw new StudioError(422, 'Timeline requires one to forty entries.');
  const ids = new Set();
  let previousDate = '9999-99';
  value.entries.forEach((entry, index) => {
    const id = requiredText(entry?.id, `Timeline entry ${index + 1} id`);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(id)) throw new StudioError(422, `Timeline entry ${index + 1} id must be a lowercase slug.`);
    if (ids.has(id)) throw new StudioError(422, `Timeline entry id ${id} is duplicated.`);
    ids.add(id);
    if (!/^\d{4}-\d{2}$/u.test(entry.sortDate || '')) throw new StudioError(422, `Timeline entry ${id} sortDate must use YYYY-MM.`);
    if (entry.sortDate > previousDate) throw new StudioError(422, 'Timeline entries must remain in descending sortDate order.');
    previousDate = entry.sortDate;
    if (!timelineCategories.has(entry.category)) throw new StudioError(422, `Timeline entry ${id} has an invalid category.`);
    if (entry.href !== undefined && entry.href !== '') validateInternalHref(entry.href, `Timeline entry ${id}`);
    for (const language of languageNames) {
      const localized = entry[language];
      requiredText(localized?.period, `${language} Timeline period`);
      requiredText(localized?.title, `${language} Timeline title`);
      requiredText(localized?.context, `${language} Timeline context`);
      requiredText(localized?.description, `${language} Timeline description`);
    }
  });
  const copyFailure = publicCopyFailure(JSON.stringify(value));
  if (copyFailure) throw new StudioError(422, `Public-copy rule failed: ${copyFailure.label}.`, copyFailure);
  return value;
}

async function readTimelineRecord() {
  await assertCanonicalPath(projectRoot, timelineDataPath);
  const source = await readFile(timelineDataPath, 'utf8');
  return { data: validateTimelineData(JSON.parse(source)), revision: hash(source), relativePath: relative(projectRoot, timelineDataPath) };
}

function timelineDraftPath() {
  return join(privateRoot, 'studio-drafts', 'timeline.json');
}

async function readTimelineDraft() {
  const path = timelineDraftPath();
  if (!await fileExists(path)) return null;
  await assertCanonicalPath(privateRoot, path);
  const draft = JSON.parse(await readFile(path, 'utf8'));
  if (draft?.version !== 1 || !draft.data || typeof draft.data !== 'object') return null;
  return draft;
}

async function writeTimelineDraft(payload) {
  if (!payload?.data || typeof payload.data !== 'object' || Array.isArray(payload.data)) throw new StudioError(422, 'Timeline draft data must be an object.');
  const path = timelineDraftPath();
  await mkdir(dirname(path), { recursive: true });
  await assertCanonicalPath(privateRoot, path, true);
  const draft = { version: 1, savedAt: new Date().toISOString(), revision: payload.revision || '', data: payload.data };
  await atomicWrite(path, `${JSON.stringify(draft, null, 2)}\n`);
  return draft;
}

async function deleteTimelineDraft() {
  const path = timelineDraftPath();
  if (await fileExists(path)) await assertCanonicalPath(privateRoot, path);
  await rm(path, { force: true });
}

async function saveTimelineData(payload) {
  const currentSource = await readFile(timelineDataPath, 'utf8');
  if (!payload.expectedRevision || payload.expectedRevision !== hash(currentSource)) throw new StudioError(409, 'Timeline data changed after it was opened. Reload before saving.');
  const data = validateTimelineData(payload.data);
  const stamp = historyStamp();
  const backup = join(privateRoot, 'studio-history', stamp, relative(projectRoot, timelineDataPath));
  assertInside(privateRoot, backup);
  await mkdir(dirname(backup), { recursive: true });
  await assertCanonicalPath(privateRoot, backup, true);
  await copyFile(timelineDataPath, backup);
  await atomicWrite(timelineDataPath, `${JSON.stringify(data, null, 2)}\n`);
  await deleteTimelineDraft();
  return readTimelineRecord();
}

function runFixedCommand(command, args, timeoutMs = 15_000) {
  return new Promise((resolveResult) => {
    const child = spawn(command, args, { cwd: projectRoot, env: process.env });
    let stdout = '';
    let stderr = '';
    const append = (current, chunk) => `${current}${chunk}`.slice(-240_000);
    child.stdout.on('data', (chunk) => { stdout = append(stdout, chunk); });
    child.stderr.on('data', (chunk) => { stderr = append(stderr, chunk); });
    const timeout = setTimeout(() => child.kill('SIGTERM'), timeoutMs);
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      resolveResult(result);
    };
    child.on('error', (error) => finish({ ok: false, code: null, stdout, stderr: `${stderr}${error.message}` }));
    child.on('close', (code) => finish({ ok: code === 0, code, stdout, stderr }));
  });
}

function ensureContactMessageId(value) {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(value)) {
    throw new StudioError(400, 'Invalid contact message id.');
  }
  return value;
}

function ensureContactStatus(value, label = 'contact status') {
  if (typeof value !== 'string' || !contactStatuses.has(value)) throw new StudioError(400, `Invalid ${label}.`);
  return value;
}

function ensureContactEmailStatus(value) {
  if (typeof value !== 'string' || !contactEmailStatuses.has(value)) throw new StudioError(400, 'Invalid contact email status.');
  return value;
}

async function runContactAdmin(args, timeoutMs = 20_000) {
  if (!await fileExists(contactAdminScript)) throw new StudioError(503, 'Contact administration script is unavailable.');
  const python = process.env.ARCHIVE_STUDIO_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
  const result = await runFixedCommand(python, [contactAdminScript, ...args], timeoutMs);
  if (!result.ok) {
    throw new StudioError(409, 'Contact history changed or could not be updated.', process.env.ARCHIVE_STUDIO_TEST === '1' ? (result.stderr || result.stdout) : undefined);
  }
  return result.stdout.trim();
}

function validateContactInbox(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !Array.isArray(value.messages)) {
    throw new StudioError(503, 'Contact administration returned an invalid response.');
  }
  const counts = Object.fromEntries([...contactStatuses].map((status) => [status, Number(value.counts?.[status]) || 0]));
  const messages = value.messages.map((message) => {
    const id = ensureContactMessageId(message?.id);
    const status = ensureContactStatus(message?.status);
    const emailStatus = ensureContactEmailStatus(message?.email_status);
    if (!['zh', 'en'].includes(message.locale)) throw new StudioError(503, 'Contact history contains an invalid locale.');
    if (typeof message.created_at !== 'string' || !message.created_at) throw new StudioError(503, 'Contact history contains an invalid timestamp.');
    if (typeof message.email !== 'string' || typeof message.message !== 'string') throw new StudioError(503, 'Contact history contains an invalid message.');
    return {
      id,
      createdAt: message.created_at,
      locale: message.locale,
      topic: String(message.topic || ''),
      name: String(message.name || ''),
      email: message.email,
      message: message.message,
      status,
      emailStatus,
      emailError: typeof message.email_error === 'string' ? message.email_error : '',
    };
  });
  return {
    available: true,
    retentionDays: Number(value.retentionDays) || 365,
    smtpConfigured: value.smtpConfigured === true,
    counts,
    messages,
  };
}

async function readContactInbox(status = '') {
  const args = ['overview', '--limit', '200'];
  if (status) args.push('--status', ensureContactStatus(status));
  try {
    return validateContactInbox(JSON.parse(await runContactAdmin(args)));
  } catch (error) {
    if (error instanceof StudioError && error.status === 400) throw error;
    return {
      available: false,
      message: error instanceof Error ? error.message : 'Contact history is unavailable.',
      retentionDays: 365,
      smtpConfigured: false,
      counts: Object.fromEntries([...contactStatuses].map((item) => [item, 0])),
      messages: [],
    };
  }
}

async function updateContactMessage(payload) {
  const id = ensureContactMessageId(payload?.id);
  const status = ensureContactStatus(payload?.status);
  const expectedStatus = ensureContactStatus(payload?.expectedStatus, 'expected contact status');
  await runContactAdmin(['status', id, status, '--expected', expectedStatus]);
}

async function retryContactEmail(payload) {
  const id = ensureContactMessageId(payload?.id);
  const expectedEmailStatus = ensureContactEmailStatus(payload?.expectedEmailStatus);
  await runContactAdmin(['retry-email', id, '--expected-email-status', expectedEmailStatus], 30_000);
}

async function deleteContactMessage(payload) {
  if (payload?.confirmed !== true) throw new StudioError(422, 'Contact-message deletion requires explicit confirmation.');
  const id = ensureContactMessageId(payload?.id);
  if (typeof payload?.expectedCreatedAt !== 'string' || !payload.expectedCreatedAt || payload.expectedCreatedAt.length > 64) {
    throw new StudioError(400, 'Invalid contact message timestamp.');
  }
  await runContactAdmin(['delete', id, '--expected-created-at', payload.expectedCreatedAt]);
}

async function exportContactMessages() {
  const directory = join(privateRoot, 'exports');
  await mkdir(directory, { recursive: true });
  await assertCanonicalPath(privateRoot, directory);
  const stamp = new Date().toISOString().replaceAll(':', '-').replace(/\.\d{3}Z$/u, 'Z');
  const path = join(directory, `contact-messages-${stamp}.csv`);
  await assertCanonicalPath(privateRoot, path, true);
  await runContactAdmin(['export', path]);
  return { relativePath: relative(projectRoot, path).split(sep).join('/') };
}

async function runAnalyticsAdmin(args, timeoutMs = 20_000) {
  if (!await fileExists(analyticsAdminScript)) throw new StudioError(503, 'Analytics administration script is unavailable.');
  const python = process.env.ARCHIVE_STUDIO_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
  const result = await runFixedCommand(python, [analyticsAdminScript, ...args], timeoutMs);
  if (!result.ok) {
    throw new StudioError(409, 'Anonymous analytics could not be read or updated.', process.env.ARCHIVE_STUDIO_TEST === '1' ? (result.stderr || result.stdout) : undefined);
  }
  return result.stdout.trim();
}

function ensureAnalyticsPeriod(value) {
  const days = Number(value || 30);
  if (!Number.isInteger(days) || !analyticsPeriods.has(days)) throw new StudioError(400, 'Invalid analytics period.');
  return days;
}

function validateAnalyticsOverview(value) {
  const metrics = [
    'event',
    'page',
    'language',
    'theme',
    'effects',
    'device',
    'browser',
    'version',
    'navigation_target',
    'search_result',
    'preference',
    'resource_error',
    'performance_page_load',
    'performance_lcp',
    'performance_inp',
    'performance_cls',
  ];
  if (!value || typeof value !== 'object' || Array.isArray(value) || value.available !== true) {
    throw new StudioError(503, 'Analytics administration returned an invalid response.');
  }
  const rangeDays = ensureAnalyticsPeriod(value.rangeDays);
  if (!Array.isArray(value.series) || value.series.length !== rangeDays) throw new StudioError(503, 'Analytics trend has an invalid range.');
  const series = value.series.map((item) => {
    if (!item || typeof item.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/u.test(item.day)) throw new StudioError(503, 'Analytics trend contains an invalid day.');
    const count = Number(item.count);
    if (!Number.isSafeInteger(count) || count < 0) throw new StudioError(503, 'Analytics trend contains an invalid count.');
    return { day: item.day, count };
  });
  const breakdowns = Object.fromEntries(metrics.map((metric) => {
    const items = value.breakdowns?.[metric];
    if (!Array.isArray(items)) throw new StudioError(503, `Analytics breakdown ${metric} is unavailable.`);
    return [metric, items.map((item) => {
      const count = Number(item?.count);
      if (typeof item?.value !== 'string' || item.value.length > 180 || !Number.isSafeInteger(count) || count < 0) {
        throw new StudioError(503, `Analytics breakdown ${metric} contains an invalid value.`);
      }
      return { value: item.value, count };
    })];
  }));
  const summary = Object.fromEntries(['events', 'pageViews', 'resourceErrors', 'activeDays'].map((key) => {
    const count = Number(value.summary?.[key]);
    if (!Number.isSafeInteger(count) || count < 0) throw new StudioError(503, `Analytics summary ${key} is invalid.`);
    return [key, count];
  }));
  return {
    available: true,
    generatedAt: typeof value.generatedAt === 'string' ? value.generatedAt : '',
    rangeDays,
    retentionDays: Number(value.retentionDays) || 180,
    summary,
    series,
    breakdowns,
  };
}

async function readAnalyticsOverview(days = 30) {
  const rangeDays = ensureAnalyticsPeriod(days);
  try {
    return validateAnalyticsOverview(JSON.parse(await runAnalyticsAdmin(['overview', '--days', String(rangeDays)])));
  } catch (error) {
    if (error instanceof StudioError && error.status === 400) throw error;
    return {
      available: false,
      message: error instanceof Error ? error.message : 'Anonymous analytics are unavailable.',
      generatedAt: '',
      rangeDays,
      retentionDays: 180,
      summary: { events: 0, pageViews: 0, resourceErrors: 0, activeDays: 0 },
      series: [],
      breakdowns: {},
    };
  }
}

async function exportAnalytics() {
  const directory = join(privateRoot, 'exports');
  await mkdir(directory, { recursive: true });
  await assertCanonicalPath(privateRoot, directory);
  const stamp = new Date().toISOString().replaceAll(':', '-').replace(/\.\d{3}Z$/u, 'Z');
  const path = join(directory, `anonymous-analytics-${stamp}.csv`);
  await assertCanonicalPath(privateRoot, path, true);
  await runAnalyticsAdmin(['export', path]);
  return { relativePath: relative(projectRoot, path).split(sep).join('/') };
}

async function purgeExpiredAnalytics(payload) {
  if (payload?.confirmed !== true) throw new StudioError(422, 'Analytics retention cleanup requires explicit confirmation.');
  const output = await runAnalyticsAdmin(['purge-expired']);
  const removed = Number(output);
  if (!Number.isSafeInteger(removed) || removed < 0) throw new StudioError(503, 'Analytics cleanup returned an invalid count.');
  return { removed };
}

async function gitWorktreeRevision(status, diff, staged, changedPaths) {
  const digest = createHash('sha256')
    .update(status)
    .update('\0')
    .update(diff)
    .update('\0')
    .update(staged);
  const paths = [...new Set(changedPaths.split('\0').filter(Boolean))].sort();
  for (const name of paths) {
    const path = resolve(projectRoot, name);
    try {
      await assertCanonicalPath(projectRoot, path);
      const metadata = await stat(path);
      if (!metadata.isFile()) continue;
      digest.update('\0').update(name).update('\0').update(await readFile(path));
    } catch {
      digest.update('\0').update(name).update('\0UNREADABLE');
    }
  }
  return digest.digest('hex');
}

async function repositoryOperationInProgress() {
  for (const marker of ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'rebase-merge', 'rebase-apply']) {
    const pathResult = await runFixedCommand('git', ['rev-parse', '--git-path', marker]);
    if (!pathResult.ok) continue;
    const path = resolve(projectRoot, pathResult.stdout.trim());
    if (pathResult.stdout.trim() && await fileExists(path)) return marker;
  }
  return '';
}

async function readGitReview() {
  const rootResult = await runFixedCommand('git', ['rev-parse', '--show-toplevel']);
  if (!rootResult.ok) {
    return {
      available: false,
      message: '当前项目目录没有可读取的 Git 仓库。',
      files: [],
      diff: '',
      stagedDiff: '',
      revision: '',
      canCommit: false,
      commitBlockers: ['请先为当前网站建立独立 Git 仓库。'],
    };
  }
  const repositoryRoot = rootResult.stdout.trim();
  const canonicalProjectRoot = await realpath(projectRoot);
  const scope = relative(repositoryRoot, canonicalProjectRoot) || '.';
  const [branch, head, status, diff, staged, tracked, untracked, modified, stagedNames, conflicts, userName, userEmail, operation] = await Promise.all([
    runFixedCommand('git', ['branch', '--show-current']),
    runFixedCommand('git', ['rev-parse', '--verify', 'HEAD']),
    runFixedCommand('git', ['status', '--short', '--untracked-files=all', '--', '.']),
    runFixedCommand('git', ['diff', '--no-ext-diff', '--no-color', '--', '.']),
    runFixedCommand('git', ['diff', '--cached', '--no-ext-diff', '--no-color', '--', '.']),
    runFixedCommand('git', ['ls-files', '--error-unmatch', '--', '.']),
    runFixedCommand('git', ['ls-files', '--others', '--exclude-standard', '-z', '--', '.']),
    runFixedCommand('git', ['ls-files', '--modified', '--deleted', '-z', '--', '.']),
    runFixedCommand('git', ['diff', '--cached', '--name-only', '-z', '--', '.']),
    runFixedCommand('git', ['diff', '--name-only', '--diff-filter=U', '--', '.']),
    runFixedCommand('git', ['config', '--get', 'user.name']),
    runFixedCommand('git', ['config', '--get', 'user.email']),
    repositoryOperationInProgress(),
  ]);
  const lines = status.stdout.split(/\r?\n/u).filter(Boolean);
  const files = lines.map((line) => ({ status: line.slice(0, 2), path: line.slice(3) }));
  const warnings = [];
  const commitBlockers = [];
  if (resolve(repositoryRoot) !== resolve(canonicalProjectRoot)) {
    warnings.push(`当前项目位于父级仓库中，本次只读取 ${scope} 范围。`);
    commitBlockers.push('当前网站不是独立 Git 仓库。为避免写入上级或其他项目的版本历史，Studio 禁止记录版本。');
  }
  if (!tracked.ok) warnings.push('当前项目文件尚未进入 Git 跟踪；未跟踪文件只能列出，无法生成逐行差异。');
  if (!branch.stdout.trim()) commitBlockers.push('当前仓库处于 detached HEAD，需先切换到明确分支。');
  if (conflicts.stdout.trim()) commitBlockers.push('工作区存在尚未解决的合并冲突。');
  if (operation) commitBlockers.push(`Git 正在执行 ${operation}，完成或取消该操作后才能记录新版本。`);
  if (!userName.ok || !userName.stdout.trim() || !userEmail.ok || !userEmail.stdout.trim()) commitBlockers.push('Git 尚未配置 user.name 与 user.email。');
  if (!files.length) commitBlockers.push('当前项目范围没有需要记录的改动。');
  return {
    available: true,
    repositoryRoot,
    scope,
    branch: branch.stdout.trim() || '(detached)',
    head: head.ok ? head.stdout.trim() : '',
    files,
    diff: diff.stdout,
    stagedDiff: staged.stdout,
    warnings,
    revision: await gitWorktreeRevision(status.stdout, diff.stdout, staged.stdout, `${untracked.stdout}\0${modified.stdout}\0${stagedNames.stdout}`),
    canCommit: commitBlockers.length === 0,
    commitBlockers,
  };
}

async function gitReview() {
  if (activeProjectCommand) throw new StudioError(409, `Project command ${activeProjectCommand} is running. Wait before refreshing Git review.`);
  return readGitReview();
}

async function recordGitVersion(payload) {
  const message = typeof payload?.message === 'string' ? payload.message.trim() : '';
  if (!payload?.confirmed) throw new StudioError(422, '请先确认当前差异均属于本次版本范围。');
  if (!message || message.length < 4 || message.length > 120 || /[\r\n\0]/u.test(message)) {
    throw new StudioError(422, '版本说明需为 4–120 个字符的单行文本。');
  }
  const before = await readGitReview();
  if (!before.available || !before.canCommit) {
    throw new StudioError(409, '当前环境不允许记录版本。', before.commitBlockers || [before.message]);
  }
  if (!payload.expectedRevision || payload.expectedRevision !== before.revision) {
    throw new StudioError(409, '版本差异在确认后发生变化，请刷新并重新审阅。');
  }

  activeProjectCommand = 'record-version';
  try {
    const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    const build = await runFixedCommand(npmCommand, ['run', 'build'], 180_000);
    const buildOutput = `${build.stdout}${build.stderr}`;
    if (!build.ok) {
      throw new StudioError(422, '完整构建未通过，未记录版本。请先查看正式预览并修正问题。', { output: buildOutput });
    }
    const afterBuild = await readGitReview();
    if (afterBuild.revision !== before.revision) {
      throw new StudioError(409, '完整构建期间版本范围发生变化，未记录版本。请刷新后重新审阅。');
    }

    const staged = await runFixedCommand('git', ['add', '--all', '--', '.']);
    if (!staged.ok) throw new StudioError(500, '无法暂存当前项目范围，未创建版本记录。', staged.stderr || staged.stdout);
    const hasStagedChanges = await runFixedCommand('git', ['diff', '--cached', '--quiet', '--', '.']);
    if (hasStagedChanges.code === 0) throw new StudioError(409, '当前项目范围没有可写入版本记录的改动。');
    if (hasStagedChanges.code !== 1) throw new StudioError(500, '无法确认暂存范围，未创建版本记录。', hasStagedChanges.stderr || hasStagedChanges.stdout);

    const committed = await runFixedCommand('git', ['commit', '-m', message]);
    if (!committed.ok) {
      throw new StudioError(500, 'Git 未能创建版本记录；已暂存内容保持原状，请在版本差异中复核。', committed.stderr || committed.stdout);
    }
    const [head, summary] = await Promise.all([
      runFixedCommand('git', ['rev-parse', 'HEAD']),
      runFixedCommand('git', ['show', '--stat', '--oneline', '--summary', '--no-renames', 'HEAD']),
    ]);
    if (!head.ok) throw new StudioError(500, '版本记录已执行，但无法读取新版本编号。');
    return {
      commit: {
        hash: head.stdout.trim(),
        shortHash: head.stdout.trim().slice(0, 8),
        message,
        summary: summary.stdout.trim(),
      },
      build: { ok: true, output: buildOutput },
      review: await readGitReview(),
    };
  } finally {
    activeProjectCommand = null;
  }
}

async function createPair(payload) {
  const collection = ensureChoice(payload.collection, collectionNames, 'collection');
  const fileSlug = ensureSlug(payload.fileSlug, 'file slug');
  const translationKey = ensureSlug(payload.translationKey, 'translation key');
  const collectionInfo = collections[collection];
  const defaultTemplate = collectionInfo.template;
  const availableTemplates = new Set(collectionInfo.templateVariants?.map(({ value }) => value) ?? (defaultTemplate ? [defaultTemplate] : []));
  const template = payload.templateVariant === undefined || payload.templateVariant === ''
    ? defaultTemplate
    : ensureChoice(payload.templateVariant, availableTemplates, 'template variant');
  if (!template) throw new StudioError(422, 'This collection does not have a creation template yet.');
  const today = new Date().toISOString().slice(0, 10);
  const targets = [...languageNames].map((language) => ({ language, path: contentPath(collection, language, fileSlug) }));
  for (const target of targets) {
    if (await fileExists(target.path)) throw new StudioError(409, `${target.language} file already exists.`);
    await assertCanonicalContentPath(target.path, true);
  }
  const created = {};
  for (const { language, path } of targets) {
    const templatePath = join(projectRoot, 'docs', 'templates', `${template}.${language}.md`);
    let source = await readFile(templatePath, 'utf8');
    source = source
      .replace(/translationKey:\s*[^\n]+/u, `translationKey: ${translationKey}`)
      .replace(/slug:\s*[^\n]+/u, `slug: ${fileSlug}`)
      .replace(/updatedAt:\s*\d{4}-\d{2}-\d{2}/u, `updatedAt: ${today}`)
      .replace(/publishedAt:\s*\d{4}-\d{2}-\d{2}/u, `publishedAt: ${today}`)
      .replace(/recordedAt:\s*\d{4}-\d{2}-\d{2}/u, `recordedAt: ${today}`);
    await atomicWrite(path, source);
    created[language] = await documentFromPath(path, collection, language);
  }
  return { collection, translationKey, ...created };
}

function requiredText(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new StudioError(422, `${label} is required.`);
  return value.trim();
}

function decodeWebpDerivative(derivative) {
  if (!derivative || derivative.mimeType !== 'image/webp') throw new StudioError(422, 'Gallery derivatives must be WebP images.');
  if (!Number.isInteger(derivative.width) || derivative.width < 1 || derivative.width > 1920) throw new StudioError(422, 'Invalid derivative width.');
  if (!Number.isInteger(derivative.height) || derivative.height < 1 || derivative.height > 4096) throw new StudioError(422, 'Invalid derivative height.');
  if (typeof derivative.data !== 'string' || derivative.data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/u.test(derivative.data)) {
    throw new StudioError(422, 'Derivative image data is invalid.');
  }
  const bytes = Buffer.from(derivative.data, 'base64');
  if (bytes.length < 12 || bytes.subarray(0, 4).toString('ascii') !== 'RIFF' || bytes.subarray(8, 12).toString('ascii') !== 'WEBP') {
    throw new StudioError(422, 'Derivative image is not a valid WebP container.');
  }
  return { width: derivative.width, height: derivative.height, bytes };
}

function frontmatterWithGalleryMedia(document, media, mediaIndex = null) {
  const yaml = YAML.parseDocument(document.frontmatter);
  if (yaml.errors.length) throw new StudioError(422, 'Gallery YAML could not be updated.', yaml.errors.map((error) => error.message));
  const existing = Array.isArray(document.metadata.media) ? document.metadata.media : [];
  const next = [...existing];
  if (mediaIndex === null) next.push(media);
  else {
    if (!Number.isInteger(mediaIndex) || mediaIndex < 0 || mediaIndex >= next.length) throw new StudioError(422, 'Gallery media index is invalid.');
    if (media === null) next.splice(mediaIndex, 1);
    else next[mediaIndex] = media;
  }
  yaml.set('media', next);
  yaml.set('updatedAt', new Date().toISOString().slice(0, 10));
  return yaml.toString({ lineWidth: 0 }).trim();
}

function galleryMediaPublicPaths(media) {
  if (!media || typeof media !== 'object') return [];
  const paths = [
    typeof media.src === 'string' ? media.src : '',
    ...(Array.isArray(media.sources) ? media.sources.map((source) => typeof source?.src === 'string' ? source.src : '') : []),
  ].filter(Boolean);
  return [...new Set(paths)];
}

function galleryAssetPath(publicPath, fileSlug) {
  if (
    typeof publicPath !== 'string'
    || !publicPath.startsWith(`/gallery/${fileSlug}/`)
    || publicPath.includes('..')
    || !/\.(?:m4a|mp3|ogg|wav|webp)$/iu.test(publicPath)
  ) {
    throw new StudioError(422, 'Gallery media references an unsupported or unsafe public asset path.');
  }
  const path = join(publicRoot, publicPath.replace(/^\/+/, ''));
  assertInside(publicRoot, path);
  return path;
}

async function backupGalleryAsset(path, stamp) {
  if (!await fileExists(path)) return;
  const backup = join(privateRoot, 'studio-history', stamp, relative(projectRoot, path));
  assertInside(privateRoot, backup);
  await mkdir(dirname(backup), { recursive: true });
  await assertCanonicalPath(privateRoot, backup, true);
  await copyFile(path, backup);
}

async function commitGalleryAssetTransaction({
  preparedDocuments,
  registerSource,
  nextRegister,
  writes = [],
  deletes = [],
}) {
  const register = JSON.parse(registerSource);
  const affectedPaths = [...new Set([...writes.map((item) => item.path), ...deletes])];
  const previousAssets = new Map();
  for (const path of affectedPaths) {
    assertInside(publicRoot, path);
    await assertCanonicalPath(publicRoot, path, !await fileExists(path));
    previousAssets.set(path, await fileExists(path) ? await readFile(path) : null);
  }

  const stamp = historyStamp();
  for (const prepared of preparedDocuments) await backupPreparedDocument(prepared, stamp);
  const registerBackup = join(privateRoot, 'studio-history', stamp, relative(projectRoot, rightsRegisterPath));
  assertInside(privateRoot, registerBackup);
  await mkdir(dirname(registerBackup), { recursive: true });
  await assertCanonicalPath(privateRoot, registerBackup, true);
  await copyFile(rightsRegisterPath, registerBackup);
  for (const [path, previous] of previousAssets) {
    if (previous) await backupGalleryAsset(path, stamp);
  }

  const writtenDocuments = [];
  try {
    for (const asset of writes) await atomicWriteBinary(asset.path, asset.bytes);
    for (const prepared of preparedDocuments) {
      await atomicWrite(prepared.path, prepared.source);
      writtenDocuments.push(prepared);
    }
    await atomicWrite(rightsRegisterPath, `${JSON.stringify(nextRegister, null, 2)}\n`);
    const writtenPaths = new Set(writes.map((item) => item.path));
    for (const path of deletes) {
      if (!writtenPaths.has(path)) await rm(path, { force: true });
    }
  } catch (error) {
    for (const [path, previous] of previousAssets) {
      if (previous) await atomicWriteBinary(path, previous);
      else await rm(path, { force: true });
    }
    for (const prepared of writtenDocuments.reverse()) await atomicWrite(prepared.path, prepared.previous);
    await atomicWrite(rightsRegisterPath, registerSource);
    throw error;
  }
  return register;
}

function decodeAudioAsset(payload) {
  const formats = {
    'audio/mpeg': { extension: 'mp3', valid: (bytes) => bytes.subarray(0, 3).toString('ascii') === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) },
    'audio/mp4': { extension: 'm4a', valid: (bytes) => bytes.subarray(4, 8).toString('ascii') === 'ftyp' },
    'audio/x-m4a': { extension: 'm4a', valid: (bytes) => bytes.subarray(4, 8).toString('ascii') === 'ftyp' },
    'audio/ogg': { extension: 'ogg', valid: (bytes) => bytes.subarray(0, 4).toString('ascii') === 'OggS' },
    'audio/wav': { extension: 'wav', valid: (bytes) => bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WAVE' },
    'audio/x-wav': { extension: 'wav', valid: (bytes) => bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WAVE' },
  };
  const format = formats[payload.mimeType];
  if (!format || typeof payload.data !== 'string' || payload.data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/u.test(payload.data)) {
    throw new StudioError(422, 'Audio data or format is invalid.');
  }
  const bytes = Buffer.from(payload.data, 'base64');
  if (bytes.length < 12 || bytes.length > 20 * 1024 * 1024 || !format.valid(bytes)) {
    throw new StudioError(bytes.length > 20 * 1024 * 1024 ? 413 : 422, 'Audio file is too large or does not match its declared format.');
  }
  if (!Number.isFinite(payload.durationSeconds) || payload.durationSeconds <= 0 || payload.durationSeconds > 24 * 60 * 60) {
    throw new StudioError(422, 'Audio duration is invalid.');
  }
  const seconds = Math.round(payload.durationSeconds);
  const minutes = Math.floor(seconds / 60);
  return { bytes, extension: format.extension, duration: `${minutes}:${String(seconds % 60).padStart(2, '0')}` };
}

function parseJsonSource(source, label) {
  try {
    return JSON.parse(source);
  } catch {
    throw new StudioError(422, `${label} is not valid JSON.`);
  }
}

function localizedMusicText(value, label) {
  return {
    zh: requiredText(value?.zh, `Chinese ${label}`),
    en: requiredText(value?.en, `English ${label}`),
  };
}

function normalizeSuggestedRooms(value) {
  if (!Array.isArray(value)) throw new StudioError(422, 'Suggested rooms must be an array.');
  const rooms = value.map((room) => ensureSlug(room, 'suggested room'));
  if (new Set(rooms).size !== rooms.length) throw new StudioError(422, 'Suggested rooms cannot contain duplicates.');
  return rooms;
}

function musicMetadata(payload) {
  const id = ensureSlug(payload.id, 'track id');
  if (!['self-created', 'licensed'].includes(payload.rights)) {
    throw new StudioError(422, 'Only self-created or licensed music may enter public/.');
  }
  const metadata = {
    id,
    rights: payload.rights,
    creator: requiredText(payload.creator, 'Creator'),
    title: localizedMusicText(payload.title, 'track title'),
    artist: localizedMusicText(payload.artist, 'artist'),
    rightsNote: localizedMusicText(payload.rightsNote, 'rights note'),
    use: localizedMusicText(payload.use, 'public use'),
    suggestedRooms: normalizeSuggestedRooms(payload.suggestedRooms),
  };
  const copyFailure = publicCopyFailure(JSON.stringify(metadata));
  if (copyFailure) throw new StudioError(422, `Public-copy rule failed: ${copyFailure.label}.`, copyFailure);
  return metadata;
}

function validateMusicLibrary(library) {
  if (!library || library.schemaVersion !== 1 || !Array.isArray(library.tracks)) {
    throw new StudioError(422, 'music.json must use schemaVersion 1 with a tracks array.');
  }
  const ids = new Set();
  const paths = new Set();
  for (const track of library.tracks) {
    if (!track || typeof track !== 'object') throw new StudioError(422, 'music.json contains an invalid track.');
    const id = ensureSlug(track.id, 'stored track id');
    if (ids.has(id)) throw new StudioError(422, `music.json contains duplicate track id ${id}.`);
    ids.add(id);
    if (
      typeof track.src !== 'string'
      || !/^\/music\/[a-z0-9]+(?:-[a-z0-9]+)*\.(?:m4a|mp3|ogg|wav)$/u.test(track.src)
    ) {
      throw new StudioError(422, `Track ${id} has an unsafe or unsupported public path.`);
    }
    if (paths.has(track.src)) throw new StudioError(422, `music.json contains duplicate source ${track.src}.`);
    paths.add(track.src);
    if (!['self-created', 'licensed'].includes(track.rights)) throw new StudioError(422, `Track ${id} has unsupported rights.`);
    localizedMusicText(track.title, `${id} title`);
    localizedMusicText(track.artist, `${id} artist`);
    localizedMusicText(track.rightsNote, `${id} rights note`);
    normalizeSuggestedRooms(track.suggestedRooms);
  }
  return library;
}

function musicAssetPath(publicPath) {
  if (
    typeof publicPath !== 'string'
    || !/^\/music\/[a-z0-9]+(?:-[a-z0-9]+)*\.(?:m4a|mp3|ogg|wav)$/u.test(publicPath)
  ) {
    throw new StudioError(422, 'Music references an unsupported or unsafe public asset path.');
  }
  const path = join(publicRoot, publicPath.replace(/^\/+/, ''));
  assertInside(publicRoot, path);
  return path;
}

async function readMusicSources() {
  const [librarySource, registerSource] = await Promise.all([
    readFile(musicLibraryPath, 'utf8'),
    readFile(rightsRegisterPath, 'utf8'),
  ]);
  const library = validateMusicLibrary(parseJsonSource(librarySource, 'music.json'));
  const register = parseJsonSource(registerSource, 'rights-register.json');
  if (!Array.isArray(register.publicAssets)) throw new StudioError(422, 'rights-register.json requires publicAssets.');
  return { librarySource, registerSource, library, register };
}

async function readMusicLibraryRecord() {
  const { librarySource, library, register } = await readMusicSources();
  const registerByPath = new Map(register.publicAssets.map((item) => [item.path, item]));
  const tracks = [];
  for (const track of library.tracks) {
    const rights = registerByPath.get(track.src);
    if (!rights || rights.kind !== 'audio') throw new StudioError(422, `${track.src} is missing its audio rights-register entry.`);
    const path = musicAssetPath(track.src);
    if (!await fileExists(path)) throw new StudioError(422, `${track.src} is missing from public/music/.`);
    await assertCanonicalPath(publicRoot, path);
    const details = await stat(path);
    tracks.push({
      ...track,
      creator: requiredText(rights.creator, `${track.id} creator`),
      use: localizedMusicText(rights.use, `${track.id} public use`),
      sha256: requiredText(rights.sha256, `${track.id} checksum`),
      sizeBytes: details.size,
    });
  }
  return {
    schemaVersion: 1,
    tracks,
    revision: hash(librarySource),
    relativePath: relative(projectRoot, musicLibraryPath),
  };
}

async function commitMusicLibraryTransaction({
  librarySource,
  nextLibrary,
  registerSource,
  nextRegister,
  writes = [],
  deletes = [],
}) {
  const affectedPaths = [...new Set([...writes.map((item) => item.path), ...deletes])];
  const previousAssets = new Map();
  for (const path of affectedPaths) {
    assertInside(publicRoot, path);
    await assertCanonicalPath(publicRoot, path, !await fileExists(path));
    previousAssets.set(path, await fileExists(path) ? await readFile(path) : null);
  }

  const stamp = historyStamp();
  for (const sourcePath of [musicLibraryPath, rightsRegisterPath]) {
    const backup = join(privateRoot, 'studio-history', stamp, relative(projectRoot, sourcePath));
    assertInside(privateRoot, backup);
    await mkdir(dirname(backup), { recursive: true });
    await assertCanonicalPath(privateRoot, backup, true);
    await copyFile(sourcePath, backup);
  }
  for (const [path, previous] of previousAssets) {
    if (previous) await backupGalleryAsset(path, stamp);
  }

  try {
    for (const asset of writes) await atomicWriteBinary(asset.path, asset.bytes);
    await atomicWrite(musicLibraryPath, `${JSON.stringify(nextLibrary, null, 2)}\n`);
    await atomicWrite(rightsRegisterPath, `${JSON.stringify(nextRegister, null, 2)}\n`);
    const writtenPaths = new Set(writes.map((item) => item.path));
    for (const path of deletes) {
      if (!writtenPaths.has(path)) await rm(path, { force: true });
    }
  } catch (error) {
    for (const [path, previous] of previousAssets) {
      if (previous) await atomicWriteBinary(path, previous);
      else await rm(path, { force: true });
    }
    await atomicWrite(musicLibraryPath, librarySource);
    await atomicWrite(rightsRegisterPath, registerSource);
    throw error;
  }
}

async function importMusicTrack(payload) {
  const metadata = musicMetadata(payload);
  const audio = decodeAudioAsset(payload);
  const { librarySource, registerSource, library, register } = await readMusicSources();
  if (payload.expectedRevision !== hash(librarySource)) throw new StudioError(409, 'The music library changed after it was opened. Reload before importing.');
  if (library.tracks.some((track) => track.id === metadata.id)) throw new StudioError(409, `Track id ${metadata.id} already exists.`);

  const publicPath = `/music/${metadata.id}.${audio.extension}`;
  const path = musicAssetPath(publicPath);
  await mkdir(dirname(path), { recursive: true });
  if (await fileExists(path)) throw new StudioError(409, `${publicPath} already exists. Choose another track id.`);
  await assertCanonicalPath(publicRoot, path, true);
  if (register.publicAssets.some((item) => item.path === publicPath)) throw new StudioError(409, `${publicPath} already exists in the rights register.`);

  const sha256 = hash(audio.bytes);
  const nextLibrary = {
    schemaVersion: 1,
    tracks: [...library.tracks, {
      id: metadata.id,
      src: publicPath,
      title: metadata.title,
      artist: metadata.artist,
      rights: metadata.rights,
      rightsNote: metadata.rightsNote,
      suggestedRooms: metadata.suggestedRooms,
    }],
  };
  const nextRegister = {
    ...register,
    updatedAt: new Date().toISOString().slice(0, 10),
    publicAssets: [...register.publicAssets, {
      path: publicPath,
      sha256,
      kind: 'audio',
      rights: metadata.rights,
      title: metadata.title,
      creator: metadata.creator,
      use: metadata.use,
    }],
  };
  await commitMusicLibraryTransaction({
    librarySource,
    nextLibrary,
    registerSource,
    nextRegister,
    writes: [{ path, bytes: audio.bytes }],
  });
  return readMusicLibraryRecord();
}

async function updateMusicTrack(payload) {
  const metadata = musicMetadata(payload);
  const { librarySource, registerSource, library, register } = await readMusicSources();
  if (payload.expectedRevision !== hash(librarySource)) throw new StudioError(409, 'The music library changed after it was opened. Reload before saving.');
  const trackIndex = library.tracks.findIndex((track) => track.id === metadata.id);
  if (trackIndex < 0) throw new StudioError(404, `Track ${metadata.id} was not found.`);
  const current = library.tracks[trackIndex];
  const registerIndex = register.publicAssets.findIndex((item) => item.path === current.src);
  if (registerIndex < 0) throw new StudioError(422, `${current.src} is missing its rights-register entry.`);

  const tracks = [...library.tracks];
  tracks[trackIndex] = {
    ...current,
    title: metadata.title,
    artist: metadata.artist,
    rights: metadata.rights,
    rightsNote: metadata.rightsNote,
    suggestedRooms: metadata.suggestedRooms,
  };
  const publicAssets = [...register.publicAssets];
  publicAssets[registerIndex] = {
    ...publicAssets[registerIndex],
    kind: 'audio',
    rights: metadata.rights,
    title: metadata.title,
    creator: metadata.creator,
    use: metadata.use,
  };
  await commitMusicLibraryTransaction({
    librarySource,
    nextLibrary: { schemaVersion: 1, tracks },
    registerSource,
    nextRegister: { ...register, updatedAt: new Date().toISOString().slice(0, 10), publicAssets },
  });
  return readMusicLibraryRecord();
}

async function deleteMusicTrack(payload) {
  const id = ensureSlug(payload.id, 'track id');
  const { librarySource, registerSource, library, register } = await readMusicSources();
  if (payload.expectedRevision !== hash(librarySource)) throw new StudioError(409, 'The music library changed after it was opened. Reload before deleting.');
  const track = library.tracks.find((item) => item.id === id);
  if (!track) throw new StudioError(404, `Track ${id} was not found.`);
  const path = musicAssetPath(track.src);
  if (!await fileExists(path)) throw new StudioError(422, `${track.src} is already missing from public/music/.`);
  await assertCanonicalPath(publicRoot, path);

  await commitMusicLibraryTransaction({
    librarySource,
    nextLibrary: { schemaVersion: 1, tracks: library.tracks.filter((item) => item.id !== id) },
    registerSource,
    nextRegister: {
      ...register,
      updatedAt: new Date().toISOString().slice(0, 10),
      publicAssets: register.publicAssets.filter((item) => item.path !== track.src),
    },
    deletes: [path],
  });
  return readMusicLibraryRecord();
}

async function importGalleryImage(payload) {
  const translationKey = ensureSlug(payload.translationKey, 'translation key');
  const fileSlug = ensureSlug(payload.fileSlug, 'file slug');
  const assetSlug = ensureSlug(payload.assetSlug, 'asset slug');
  const mediaIndex = payload.mediaIndex === undefined || payload.mediaIndex === null ? null : Number(payload.mediaIndex);
  if (mediaIndex !== null && (!Number.isInteger(mediaIndex) || mediaIndex < 0)) throw new StudioError(422, 'Gallery media index is invalid.');
  if (!['self-created', 'licensed'].includes(payload.rights)) throw new StudioError(422, 'Only self-created or licensed gallery images may enter public/.');
  const creator = requiredText(payload.creator, 'Creator');
  const localized = {};
  for (const language of languageNames) {
    localized[language] = {
      title: requiredText(payload.title?.[language], `${language} title`),
      use: requiredText(payload.use?.[language], `${language} use`),
      alt: requiredText(payload.alt?.[language], `${language} alt text`),
      caption: typeof payload.caption?.[language] === 'string' ? payload.caption[language].trim() : '',
    };
  }
  const copyFailure = publicCopyFailure(JSON.stringify(localized));
  if (copyFailure) throw new StudioError(422, `Public-copy rule failed: ${copyFailure.label}.`, copyFailure);

  if (!Array.isArray(payload.derivatives) || payload.derivatives.length < 1 || payload.derivatives.length > 3) {
    throw new StudioError(422, 'Gallery import requires one to three responsive derivatives.');
  }
  const derivatives = payload.derivatives.map(decodeWebpDerivative).sort((left, right) => left.width - right.width);
  if (new Set(derivatives.map((item) => item.width)).size !== derivatives.length) throw new StudioError(422, 'Derivative widths must be unique.');
  if (derivatives.reduce((total, item) => total + item.bytes.length, 0) > 8 * 1024 * 1024) {
    throw new StudioError(413, 'Derived gallery images exceed 8 MiB.');
  }

  const pair = await findPair('gallery', translationKey);
  if (!pair.zh || !pair.en) throw new StudioError(422, 'Gallery asset import requires both language records.');
  if (pair.zh.fileSlug !== fileSlug || pair.en.fileSlug !== fileSlug) throw new StudioError(422, 'Gallery file slug does not match the selected record.');
  for (const language of languageNames) {
    if (payload.expectedRevisions?.[language] !== pair[language].revision) throw new StudioError(409, `${language} gallery record changed before asset import.`);
    if (mediaIndex !== null && pair[language].metadata.media?.[mediaIndex]?.type !== 'image') {
      throw new StudioError(422, `${language} selected media is not an image.`);
    }
  }
  const replacedPublicPaths = mediaIndex === null
    ? []
    : [...new Set([...languageNames].flatMap((language) => galleryMediaPublicPaths(pair[language].metadata.media[mediaIndex])))];
  const replacedPaths = replacedPublicPaths.map((publicPath) => galleryAssetPath(publicPath, fileSlug));

  const directory = join(publicRoot, 'gallery', fileSlug);
  assertInside(publicRoot, directory);
  await mkdir(directory, { recursive: true });
  await assertCanonicalPath(publicRoot, directory);
  const assets = derivatives.map((derivative) => {
    const publicPath = `/gallery/${fileSlug}/${assetSlug}-${derivative.width}w.webp`;
    const path = join(publicRoot, publicPath.replace(/^\/+/, ''));
    assertInside(publicRoot, path);
    return {
      ...derivative,
      path,
      publicPath,
      sha256: hash(derivative.bytes),
    };
  });
  for (const asset of assets) {
    if (await fileExists(asset.path) && !replacedPaths.includes(asset.path)) throw new StudioError(409, `${asset.publicPath} already exists. Choose another asset slug.`);
    await assertCanonicalPath(publicRoot, asset.path, true);
  }

  const registerSource = await readFile(rightsRegisterPath, 'utf8');
  const register = JSON.parse(registerSource);
  const registeredPaths = new Set((register.publicAssets || []).map((item) => item.path));
  for (const asset of assets) {
    if (registeredPaths.has(asset.publicPath) && !replacedPublicPaths.includes(asset.publicPath)) throw new StudioError(409, `${asset.publicPath} already exists in the rights register.`);
  }
  const registerAssets = assets.map((asset) => ({
    path: asset.publicPath,
    sha256: asset.sha256,
    kind: 'image',
    rights: payload.rights,
    title: {
      zh: `${localized.zh.title} · ${asset.width}px`,
      en: `${localized.en.title} · ${asset.width}px`,
    },
    creator,
    use: { zh: localized.zh.use, en: localized.en.use },
  }));
  const nextRegister = {
    ...register,
    updatedAt: new Date().toISOString().slice(0, 10),
    publicAssets: [
      ...(register.publicAssets || []).filter((item) => !replacedPublicPaths.includes(item.path)),
      ...registerAssets,
    ],
  };

  const primary = assets.at(-1);
  const sources = assets.map((asset) => ({ src: asset.publicPath, width: asset.width, height: asset.height, type: 'image/webp' }));
  const preparedDocuments = [];
  for (const language of languageNames) {
    const document = pair[language];
    const media = {
      type: 'image',
      src: primary.publicPath,
      alt: localized[language].alt,
      ...(localized[language].caption ? { caption: localized[language].caption } : {}),
      width: primary.width,
      height: primary.height,
      sources,
    };
    preparedDocuments.push(await prepareDocumentSave({
      collection: 'gallery',
      language,
      fileSlug,
      expectedRevision: document.revision,
      frontmatter: frontmatterWithGalleryMedia(document, media, mediaIndex),
      body: document.body,
    }));
  }

  await commitGalleryAssetTransaction({
    preparedDocuments,
    registerSource,
    nextRegister,
    writes: assets,
    deletes: replacedPaths,
  });

  return {
    pair: await findPair('gallery', translationKey),
    assets: assets.map((asset) => ({ path: asset.publicPath, width: asset.width, height: asset.height, sha256: asset.sha256 })),
  };
}

async function listGalleryAssets(translationKeyValue) {
  const translationKey = ensureSlug(translationKeyValue, 'translation key');
  const pair = await findPair('gallery', translationKey);
  if (!pair.zh || !pair.en) throw new StudioError(422, 'Gallery asset management requires both language records.');
  const register = JSON.parse(await readFile(rightsRegisterPath, 'utf8'));
  const registerByPath = new Map((register.publicAssets || []).map((item) => [item.path, item]));
  const length = Math.max(pair.zh.metadata.media?.length || 0, pair.en.metadata.media?.length || 0);
  const media = Array.from({ length }, (_, index) => {
    const zh = pair.zh.metadata.media?.[index] || null;
    const en = pair.en.metadata.media?.[index] || null;
    const paths = [...new Set([...galleryMediaPublicPaths(zh), ...galleryMediaPublicPaths(en)])];
    const rights = paths.map((path) => registerByPath.get(path)).filter(Boolean);
    return {
      index,
      type: zh?.type || en?.type || 'unknown',
      src: zh?.src || en?.src || '',
      width: zh?.width || en?.width || null,
      height: zh?.height || en?.height || null,
      duration: zh?.duration || en?.duration || '',
      sources: zh?.sources || en?.sources || [],
      alt: { zh: zh?.alt || '', en: en?.alt || '' },
      caption: { zh: zh?.caption || '', en: en?.caption || '' },
      paths,
      rights,
      synchronized: Boolean(zh && en && zh.type === en.type && zh.src === en.src),
    };
  });
  return { pair, media };
}

async function deleteGalleryAsset(payload) {
  const translationKey = ensureSlug(payload.translationKey, 'translation key');
  const fileSlug = ensureSlug(payload.fileSlug, 'file slug');
  const mediaIndex = Number(payload.mediaIndex);
  if (!Number.isInteger(mediaIndex) || mediaIndex < 0) throw new StudioError(422, 'Gallery media index is invalid.');
  const pair = await findPair('gallery', translationKey);
  if (!pair.zh || !pair.en) throw new StudioError(422, 'Gallery asset removal requires both language records.');
  if (pair.zh.fileSlug !== fileSlug || pair.en.fileSlug !== fileSlug) throw new StudioError(422, 'Gallery file slug does not match the selected record.');
  for (const language of languageNames) {
    if (payload.expectedRevisions?.[language] !== pair[language].revision) throw new StudioError(409, `${language} gallery record changed before asset removal.`);
    if (!pair[language].metadata.media?.[mediaIndex]) throw new StudioError(422, `${language} selected media does not exist.`);
  }
  const publicPaths = [...new Set([...languageNames].flatMap((language) => galleryMediaPublicPaths(pair[language].metadata.media[mediaIndex])))];
  if (publicPaths.length === 0) throw new StudioError(422, 'Selected Gallery media does not reference a local asset.');
  const paths = publicPaths.map((publicPath) => galleryAssetPath(publicPath, fileSlug));
  const registerSource = await readFile(rightsRegisterPath, 'utf8');
  const register = JSON.parse(registerSource);
  const nextRegister = {
    ...register,
    updatedAt: new Date().toISOString().slice(0, 10),
    publicAssets: (register.publicAssets || []).filter((item) => !publicPaths.includes(item.path)),
  };
  const preparedDocuments = [];
  for (const language of languageNames) {
    const document = pair[language];
    preparedDocuments.push(await prepareDocumentSave({
      collection: 'gallery',
      language,
      fileSlug,
      expectedRevision: document.revision,
      frontmatter: frontmatterWithGalleryMedia(document, null, mediaIndex),
      body: document.body,
    }));
  }
  await commitGalleryAssetTransaction({
    preparedDocuments,
    registerSource,
    nextRegister,
    deletes: paths,
  });
  return listGalleryAssets(translationKey);
}

async function importGalleryAudio(payload) {
  const translationKey = ensureSlug(payload.translationKey, 'translation key');
  const fileSlug = ensureSlug(payload.fileSlug, 'file slug');
  const assetSlug = ensureSlug(payload.assetSlug, 'asset slug');
  if (!['self-created', 'licensed'].includes(payload.rights)) throw new StudioError(422, 'Only self-created or licensed audio may enter public/.');
  const creator = requiredText(payload.creator, 'Creator');
  const localized = {};
  for (const language of languageNames) {
    localized[language] = {
      title: requiredText(payload.title?.[language], `${language} title`),
      use: requiredText(payload.use?.[language], `${language} use`),
      alt: requiredText(payload.alt?.[language], `${language} audio description`),
      caption: typeof payload.caption?.[language] === 'string' ? payload.caption[language].trim() : '',
    };
  }
  const copyFailure = publicCopyFailure(JSON.stringify(localized));
  if (copyFailure) throw new StudioError(422, `Public-copy rule failed: ${copyFailure.label}.`, copyFailure);
  const audio = decodeAudioAsset(payload);
  const pair = await findPair('gallery', translationKey);
  if (!pair.zh || !pair.en) throw new StudioError(422, 'Gallery audio import requires both language records.');
  if (pair.zh.fileSlug !== fileSlug || pair.en.fileSlug !== fileSlug) throw new StudioError(422, 'Gallery file slug does not match the selected record.');
  for (const language of languageNames) {
    if (payload.expectedRevisions?.[language] !== pair[language].revision) throw new StudioError(409, `${language} gallery record changed before audio import.`);
  }

  const publicPath = `/gallery/${fileSlug}/${assetSlug}.${audio.extension}`;
  const path = galleryAssetPath(publicPath, fileSlug);
  await mkdir(dirname(path), { recursive: true });
  if (await fileExists(path)) throw new StudioError(409, `${publicPath} already exists. Choose another asset slug.`);
  await assertCanonicalPath(publicRoot, path, true);
  const registerSource = await readFile(rightsRegisterPath, 'utf8');
  const register = JSON.parse(registerSource);
  if ((register.publicAssets || []).some((item) => item.path === publicPath)) throw new StudioError(409, `${publicPath} already exists in the rights register.`);
  const sha256 = hash(audio.bytes);
  const nextRegister = {
    ...register,
    updatedAt: new Date().toISOString().slice(0, 10),
    publicAssets: [...(register.publicAssets || []), {
      path: publicPath,
      sha256,
      kind: 'audio',
      rights: payload.rights,
      title: { zh: localized.zh.title, en: localized.en.title },
      creator,
      use: { zh: localized.zh.use, en: localized.en.use },
    }],
  };
  const preparedDocuments = [];
  for (const language of languageNames) {
    const document = pair[language];
    preparedDocuments.push(await prepareDocumentSave({
      collection: 'gallery',
      language,
      fileSlug,
      expectedRevision: document.revision,
      frontmatter: frontmatterWithGalleryMedia(document, {
        type: 'audio',
        src: publicPath,
        alt: localized[language].alt,
        ...(localized[language].caption ? { caption: localized[language].caption } : {}),
        duration: audio.duration,
        sources: [],
      }),
      body: document.body,
    }));
  }
  await commitGalleryAssetTransaction({
    preparedDocuments,
    registerSource,
    nextRegister,
    writes: [{ path, bytes: audio.bytes }],
  });
  return {
    pair: await findPair('gallery', translationKey),
    asset: { path: publicPath, duration: audio.duration, sha256 },
  };
}

function runProjectScript(script, timeoutMs = 120_000) {
  if (activeProjectCommand) throw new StudioError(409, `Project command ${activeProjectCommand} is still running.`);
  activeProjectCommand = script;
  return new Promise((resolveValidation) => {
    const command = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    const child = spawn(command, ['run', script], { cwd: projectRoot, env: process.env });
    let output = '';
    const append = (chunk) => { output = `${output}${chunk}`.slice(-120_000); };
    child.stdout.on('data', append);
    child.stderr.on('data', append);
    const timeout = setTimeout(() => child.kill('SIGTERM'), timeoutMs);
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      activeProjectCommand = null;
      clearTimeout(timeout);
      resolveValidation(result);
    };
    child.on('error', (error) => finish({ ok: false, code: null, signal: null, output: `${output}\n${error.message}` }));
    child.on('close', (code, signal) => finish({ ok: code === 0, code, signal, output }));
  });
}

async function buildLinkReport(result) {
  const buildReachedLinkGate = result.ok || /Built-link check failed:/u.test(result.output);
  if (!buildReachedLinkGate) {
    return {
      available: false,
      pages: 0,
      checkedReferences: 0,
      issues: [],
      message: '构建尚未到达站内链接检查阶段。',
    };
  }
  try {
    return {
      available: true,
      ...await auditBuiltLinks({ projectRoot, outputRoot: publicDist }),
      message: '',
    };
  } catch (error) {
    return {
      available: false,
      pages: 0,
      checkedReferences: 0,
      issues: [],
      message: error instanceof Error ? error.message : '无法读取本次构建的链接检查结果。',
    };
  }
}

async function handleApi(request, response, url, origin) {
  if (request.method === 'OPTIONS') {
    if (!origin) return failure(response, 403, 'Origin is not allowed.', null);
    response.writeHead(204, {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Headers': 'Content-Type, X-Archive-Studio-Token',
      'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS',
      Vary: 'Origin',
    });
    return response.end();
  }
  if (!origin) return failure(response, 403, 'Origin is not allowed.', null);

  if (url.pathname === '/api/studio/session' && request.method === 'GET') {
    return json(response, 200, {
      ok: true,
      token: sessionToken,
      projectName: 'Stefan Pao · The Nocturnal Archive',
      collections,
    }, origin);
  }
  if (!hasSession(request)) return failure(response, 403, 'Studio session token is missing or invalid.', origin);
  const mutatesContent = ['PUT', 'DELETE'].includes(request.method)
    || (request.method === 'POST' && !['/api/studio/validate', '/api/studio/build-preview'].includes(url.pathname));
  if (activeProjectCommand && mutatesContent) {
    throw new StudioError(409, `Project command ${activeProjectCommand} is running. Content changes are temporarily locked.`);
  }

  if (url.pathname === '/api/studio/entries' && request.method === 'GET') {
    return json(response, 200, { ok: true, entries: await collectEntries() }, origin);
  }
  if (url.pathname === '/api/studio/now' && request.method === 'GET') {
    return json(response, 200, { ok: true, record: await readNowRecord(), draft: await readNowDraft() }, origin);
  }
  if (url.pathname === '/api/studio/now' && request.method === 'PUT') {
    return json(response, 200, { ok: true, record: await saveNowData(await readJsonBody(request)) }, origin);
  }
  if (url.pathname === '/api/studio/now-draft' && request.method === 'PUT') {
    return json(response, 200, { ok: true, draft: await writeNowDraft(await readJsonBody(request)) }, origin);
  }
  if (url.pathname === '/api/studio/now-draft' && request.method === 'DELETE') {
    await deleteNowDraft();
    return json(response, 200, { ok: true }, origin);
  }
  if (url.pathname === '/api/studio/timeline' && request.method === 'GET') {
    return json(response, 200, { ok: true, record: await readTimelineRecord(), draft: await readTimelineDraft() }, origin);
  }
  if (url.pathname === '/api/studio/timeline' && request.method === 'PUT') {
    return json(response, 200, { ok: true, record: await saveTimelineData(await readJsonBody(request)) }, origin);
  }
  if (url.pathname === '/api/studio/timeline-draft' && request.method === 'PUT') {
    return json(response, 200, { ok: true, draft: await writeTimelineDraft(await readJsonBody(request)) }, origin);
  }
  if (url.pathname === '/api/studio/timeline-draft' && request.method === 'DELETE') {
    await deleteTimelineDraft();
    return json(response, 200, { ok: true }, origin);
  }
  if (url.pathname === '/api/studio/contact-inbox' && request.method === 'GET') {
    return json(response, 200, { ok: true, inbox: await readContactInbox(url.searchParams.get('status') || '') }, origin);
  }
  if (url.pathname === '/api/studio/contact-message' && request.method === 'PUT') {
    await updateContactMessage(await readJsonBody(request));
    return json(response, 200, { ok: true }, origin);
  }
  if (url.pathname === '/api/studio/contact-message' && request.method === 'DELETE') {
    await deleteContactMessage(await readJsonBody(request));
    return json(response, 200, { ok: true }, origin);
  }
  if (url.pathname === '/api/studio/contact-retry-email' && request.method === 'POST') {
    await retryContactEmail(await readJsonBody(request));
    return json(response, 200, { ok: true }, origin);
  }
  if (url.pathname === '/api/studio/contact-export' && request.method === 'POST') {
    return json(response, 200, { ok: true, export: await exportContactMessages() }, origin);
  }
  if (url.pathname === '/api/studio/analytics' && request.method === 'GET') {
    return json(response, 200, { ok: true, overview: await readAnalyticsOverview(url.searchParams.get('days') || 30) }, origin);
  }
  if (url.pathname === '/api/studio/analytics' && request.method === 'DELETE') {
    return json(response, 200, { ok: true, cleanup: await purgeExpiredAnalytics(await readJsonBody(request)) }, origin);
  }
  if (url.pathname === '/api/studio/analytics-export' && request.method === 'POST') {
    return json(response, 200, { ok: true, export: await exportAnalytics() }, origin);
  }
  if (url.pathname === '/api/studio/git-review' && request.method === 'GET') {
    return json(response, 200, { ok: true, review: await gitReview() }, origin);
  }
  if (url.pathname === '/api/studio/git-commit' && request.method === 'POST') {
    return json(response, 200, { ok: true, ...await recordGitVersion(await readJsonBody(request)) }, origin);
  }
  if (url.pathname === '/api/studio/entry' && request.method === 'GET') {
    const pair = await findPair(url.searchParams.get('collection'), url.searchParams.get('translationKey'));
    const draft = await readDraft(pair.collection, pair.translationKey);
    return json(response, 200, { ok: true, pair, draft }, origin);
  }
  if (url.pathname === '/api/studio/entry' && request.method === 'PUT') {
    return json(response, 200, { ok: true, document: await saveDocument(await readJsonBody(request)) }, origin);
  }
  if (url.pathname === '/api/studio/pair' && request.method === 'PUT') {
    return json(response, 200, { ok: true, pair: await saveContentPair(await readJsonBody(request)) }, origin);
  }
  if (url.pathname === '/api/studio/create' && request.method === 'POST') {
    return json(response, 201, { ok: true, pair: await createPair(await readJsonBody(request)) }, origin);
  }
  if (url.pathname === '/api/studio/draft' && request.method === 'PUT') {
    return json(response, 200, { ok: true, draft: await writeDraft(await readJsonBody(request)) }, origin);
  }
  if (url.pathname === '/api/studio/draft' && request.method === 'DELETE') {
    await deleteDraft(url.searchParams.get('collection'), url.searchParams.get('translationKey'));
    return json(response, 200, { ok: true }, origin);
  }
  if (url.pathname === '/api/studio/validate' && request.method === 'POST') {
    const result = await runProjectScript('check');
    return json(response, 200, result, origin);
  }
  if (url.pathname === '/api/studio/build-preview' && request.method === 'POST') {
    previewReady = false;
    const result = await runProjectScript('build', 180_000);
    const linkReport = await buildLinkReport(result);
    previewReady = result.ok;
    return json(response, 200, { ...result, baseUrl: `http://${host}:${port}`, linkReport }, origin);
  }
  if (url.pathname === '/api/studio/music' && request.method === 'GET') {
    return json(response, 200, { ok: true, library: await readMusicLibraryRecord() }, origin);
  }
  if (url.pathname === '/api/studio/music' && request.method === 'POST') {
    return json(response, 201, { ok: true, library: await importMusicTrack(await readJsonBody(request, 28 * 1024 * 1024)) }, origin);
  }
  if (url.pathname === '/api/studio/music' && request.method === 'PUT') {
    return json(response, 200, { ok: true, library: await updateMusicTrack(await readJsonBody(request)) }, origin);
  }
  if (url.pathname === '/api/studio/music' && request.method === 'DELETE') {
    return json(response, 200, { ok: true, library: await deleteMusicTrack(await readJsonBody(request)) }, origin);
  }
  if (url.pathname === '/api/studio/assets/gallery' && request.method === 'GET') {
    return json(response, 200, { ok: true, ...await listGalleryAssets(url.searchParams.get('translationKey')) }, origin);
  }
  if (url.pathname === '/api/studio/assets/gallery' && request.method === 'DELETE') {
    return json(response, 200, { ok: true, ...await deleteGalleryAsset(await readJsonBody(request)) }, origin);
  }
  if (url.pathname === '/api/studio/assets/gallery-image' && ['POST', 'PUT'].includes(request.method)) {
    return json(response, 201, { ok: true, ...await importGalleryImage(await readJsonBody(request, 12 * 1024 * 1024)) }, origin);
  }
  if (url.pathname === '/api/studio/assets/gallery-audio' && request.method === 'POST') {
    return json(response, 201, { ok: true, ...await importGalleryAudio(await readJsonBody(request, 28 * 1024 * 1024)) }, origin);
  }
  return failure(response, 404, 'Studio API route was not found.', origin);
}

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

async function publicPreviewPath(url) {
  if (!previewReady || url.pathname === '/' || url.pathname.startsWith('/assets/')) return null;
  let requested;
  try { requested = decodeURIComponent(url.pathname).replace(/^\/+/, ''); }
  catch { throw new StudioError(400, 'Preview path is invalid.'); }
  let path = join(publicDist, requested);
  assertInside(publicDist, path);
  if (await fileExists(path) && (await stat(path)).isDirectory()) path = join(path, 'index.html');
  else if (!await fileExists(path) && !extname(path)) path = join(path, 'index.html');
  if (!await fileExists(path) || !(await stat(path)).isFile()) return null;
  assertInside(publicDist, path);
  return path;
}

async function servePublicPreview(response, path) {
  response.writeHead(200, {
    'Content-Type': contentTypes[extname(path)] || 'application/octet-stream',
    'Cache-Control': path.endsWith('.html') ? 'no-store' : 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'no-referrer',
  });
  createReadStream(path).pipe(response);
}

async function serveStatic(response, url) {
  if (apiOnly) return failure(response, 404, 'Studio UI is served by Vite in development.', null);
  const requested = url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\/+/, '');
  let path = join(studioDist, requested);
  assertInside(studioDist, path);
  if (!await fileExists(path) || !(await stat(path)).isFile()) path = join(studioDist, 'index.html');
  if (!await fileExists(path)) return failure(response, 503, 'Studio UI has not been built. Run npm run build in studio.', null);
  response.writeHead(200, {
    'Content-Type': contentTypes[extname(path)] || 'application/octet-stream',
    'Cache-Control': path.endsWith('index.html') ? 'no-store' : 'public, max-age=31536000, immutable',
    'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
  });
  createReadStream(path).pipe(response);
}

const server = createServer(async (request, response) => {
  const origin = validateOrigin(request);
  try {
    if (!isLoopbackRequest(request) || !hasSafeHost(request)) {
      return failure(response, 403, 'Archive Studio only accepts local requests.', null);
    }
    const url = new URL(request.url || '/', `http://${request.headers.host}`);
    if (url.pathname.startsWith('/api/studio/')) return await handleApi(request, response, url, origin);
    const previewPath = await publicPreviewPath(url);
    if (previewPath) return await servePublicPreview(response, previewPath);
    return await serveStatic(response, url);
  } catch (error) {
    if (error instanceof StudioError) return failure(response, error.status, error.message, origin, error.details);
    console.error(error);
    return failure(response, 500, 'Archive Studio encountered an internal error.', origin, process.env.ARCHIVE_STUDIO_TEST === '1' ? String(error?.stack || error) : undefined);
  }
});

server.listen(port, host, () => {
  console.log(`Archive Studio API listening on http://${host}:${port}`);
  if (!apiOnly) console.log(`Archive Studio UI: http://${host}:${port}`);
});
