import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rename, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { defaultPageLayout, normalizePageLayout, pageLayoutIssue } from '../src/content/page-layout.mjs';
import { defaultProjectOptions, projectOptionListIssue } from '../src/content/project-option-defaults.mjs';
import resumeDefaults from './resume-defaults.json' with { type: 'json' };

export const languages = ['zh', 'en'];
export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const assetPattern = /\/media\/uploads\/[a-f0-9]{64}\.(?:webp|mp4|mp3|webm|ogg)\b/g;
export const sha256 = value => createHash('sha256').update(value).digest('hex');
export const resumeFileLimit = 15 * 1024 * 1024;
const revisionPattern = /^[a-f0-9]{64}$/;
const isRevision = revision => typeof revision === 'string' && revisionPattern.test(revision);
const resumeRecords = ['education', 'projects', 'experience'];
const resumeSections = [...resumeRecords, 'awards', 'skills'];
const resumeContacts = ['email', 'github', 'website'];

export class StudioError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

export async function optionalJson(path) {
  try {
    return await readJson(path);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

export async function writeJson(path, value) {
  const temporary = path + '.' + randomUUID();
  await writeFile(temporary, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 });
  await rename(temporary, path);
}

function pairedDictionary(value) {
  return value && typeof value === 'object' && languages.every(lang => Object.hasOwn(value, lang));
}

function stringDictionary(value) {
  return value && typeof value === 'object' && !Array.isArray(value) &&
    Object.values(value).every(record => typeof record === 'string');
}

function textFields(value, keys) {
  return value && typeof value === 'object' && !Array.isArray(value) && keys.every(key => typeof value[key] === 'string');
}

function selectFields(value, keys) {
  return Object.fromEntries(keys.map(key => [key, value[key]]));
}

function textList(value) {
  return Array.isArray(value) && value.every(text => typeof text === 'string');
}

function copyResumeContent(content) {
  return {
    name: content.name,
    title: content.title,
    summary: content.summary,
    contact: selectFields(content.contact, resumeContacts),
    sections: selectFields(content.sections, resumeSections),
    ...Object.fromEntries(resumeRecords.map(key => [key, content[key].map(record => ({
      title: record.title, period: record.period ?? '', meta: record.meta ?? '', details: [...record.details],
    }))])),
    awards: [...content.awards],
    skills: content.skills.map(skill => selectFields(skill, ['group', 'items'])),
  };
}

export function defaultResumes() {
  return Object.fromEntries(languages.map(lang => [lang, {
    mode: 'original',
    content: copyResumeContent({ ...resumeDefaults[lang], contact: resumeDefaults.contact }),
    upload: null,
    portraitId: null,
  }]));
}

export function validatedResumeContent(content) {
  if (!textFields(content, ['name', 'title', 'summary']) || !textFields(content.contact, resumeContacts) ||
      !textFields(content.sections, resumeSections) || !textList(content.awards) ||
      !Array.isArray(content.skills) || !content.skills.every(skill => textFields(skill, ['group', 'items'])) ||
      !resumeRecords.every(key => Array.isArray(content[key]) && content[key].every(record =>
        textFields(record, ['title', 'period', 'meta']) && textList(record.details)))) {
    throw new StudioError('简历内容格式有误。请重新载入工作区后再试。');
  }
  return copyResumeContent(content);
}

function isResumeFile(file) {
  return file && isRevision(file.id) && typeof file.filename === 'string' && file.filename.trim() &&
    Number.isSafeInteger(file.bytes) && file.bytes > 0 && file.bytes <= resumeFileLimit;
}

function validatedResumePortraits(portraits) {
  if (!Array.isArray(portraits) || !portraits.every(isResumeFile) ||
      new Set(portraits.map(portrait => portrait.id)).size !== portraits.length) {
    throw new StudioError('简历照片库有误。请重新载入工作区后再试。');
  }
  return portraits.map(portrait => selectFields(portrait, ['id', 'filename', 'bytes']));
}

function validatedResumes(resumes, portraitIds, previous) {
  return Object.fromEntries(languages.map(lang => {
    const entry = resumes?.[lang];
    if (!entry || !['original', 'edited', 'uploaded'].includes(entry.mode)) throw new StudioError('请选择有效的简历来源。');
    const { upload } = entry;
    if (upload !== null && !isResumeFile(upload)) {
      throw new StudioError('简历 PDF 的文件信息有误。请重新上传。');
    }
    const portraitId = entry.portraitId === undefined ? previous?.[lang]?.portraitId ?? null : entry.portraitId;
    if (portraitId !== null && !portraitIds.has(portraitId)) {
      throw new StudioError(lang === 'zh'
        ? '请从照片库为中文简历选择照片，或取消当前选择。'
        : '请从照片库为英文简历选择照片，或取消当前选择。');
    }
    return [lang, {
      mode: entry.mode, content: validatedResumeContent(entry.content),
      upload: upload && selectFields(upload, ['id', 'filename', 'bytes']),
      portraitId,
    }];
  }));
}

function validateOptionList(options, label) {
  const issue = projectOptionListIssue(options);
  if (issue === 'empty') throw new StudioError(`请至少保留一项${label}。`);
  if (issue === 'labels') throw new StudioError(`请为每项${label}填写中英文名称。`);
  if (issue === 'ids') throw new StudioError(`${label}设置有误。请重新载入工作区后再试。`);
}

function assertWorkspaceRevision(expected, current) {
  if (!isRevision(expected) || expected !== current) {
    throw new StudioError('工作区已有较新的版本。请重新载入后再操作。', 409);
  }
}

function projectSlugs(projects) {
  return new Set(languages.flatMap(lang => projects[lang].map(project => project.slug)));
}

function withDefaults(record) {
  const { copy, projects } = record;
  let pageLayout = record.pageLayout;
  if (pageLayout === undefined) {
    pageLayout = defaultPageLayout(copy);
    const slugs = projectSlugs(projects);
    pageLayout.featuredProjects = pageLayout.featuredProjects.filter(slug => slugs.has(slug));
  } else if (pageLayout) {
    pageLayout = normalizePageLayout(pageLayout);
  }
  const resumes = record.resumes ?? defaultResumes();
  return {
    ...record, projectOptions: record.projectOptions ?? defaultProjectOptions(copy), pageLayout,
    resumes: Object.fromEntries(languages.map(lang => [lang, { ...resumes[lang], portraitId: resumes[lang].portraitId ?? null }])),
    resumePortraits: record.resumePortraits ?? [],
  };
}

function validatedPageLayout(input, previous, projects, notes) {
  const source = input === undefined ? previous : input;
  if (source === undefined) return undefined;
  const layout = source && normalizePageLayout(source, previous);
  const issue = pageLayoutIssue(layout);
  if (issue) throw new StudioError(issue);
  const slugs = projectSlugs(projects);
  if (layout.featuredProjects.some(slug => !slugs.has(slug))) {
    throw new StudioError('首页的精选项目中有项目已不存在，请重新选择。');
  }
  const hasNote = slug => languages.some(lang => Object.hasOwn(notes[lang], slug));
  const featuredNotes = input?.featuredNotes === undefined ? layout.featuredNotes.filter(hasNote) : layout.featuredNotes;
  if (!featuredNotes.every(hasNote)) throw new StudioError('首页的精选内容中有内容已不存在，请重新选择。');
  const bilingual = value => ({ zh: value?.zh ?? '', en: value?.en ?? '' });
  return {
    featuredProjects: layout.featuredProjects,
    featuredNotes,
    featuredNotesTitle: bilingual(layout.featuredNotesTitle),
    homeSections: layout.homeSections,
    profileModules: layout.profileModules.map(module => {
      const entry = { id: module.id, kind: module.kind, visible: module.visible };
      if (module.kind === 'text') return { ...entry, title: bilingual(module.title), body: bilingual(module.body) };
      if (module.kind === 'timeline') {
        const items = (module.items ?? []).map(item => {
          const datetime = item.datetime?.trim();
          return { id: item.id, date: bilingual(item.date), text: bilingual(item.text), ...(datetime ? { datetime } : {}) };
        });
        return { ...entry, items };
      }
      return entry;
    }),
  };
}

export function createWorkspaceStore(directory, seed) {
  const revisionsPath = join(directory, 'revisions');
  const pointerPath = join(directory, 'workspace.json');

  function validateWorkspace({ copy, projects, notes, projectOptions, pageLayout, resumes, resumePortraits }, previous) {
    if (![copy, projects, notes].every(pairedDictionary)) throw new StudioError('请同时保存中文和英文内容。');
    validateOptionList(projectOptions?.categories, '项目分类');
    validateOptionList(projectOptions.statuses, '项目进度');
    const categoryIds = new Set(projectOptions.categories.map(option => option.id));
    const statusIds = new Set(projectOptions.statuses.map(option => option.id));
    for (const lang of languages) {
      const keys = Object.keys(seed.copy[lang]);
      if (!stringDictionary(copy[lang]) || Object.keys(copy[lang]).length !== keys.length ||
          keys.some(key => !Object.hasOwn(copy[lang], key) || !copy[lang][key].trim())) {
        throw new StudioError('全站文案缺少有效字段。请重新载入工作区。');
      }
      if (!Array.isArray(projects[lang]) || projects[lang].length > 500 ||
          projects[lang].some(item => !item || item.language !== lang || !slugPattern.test(item.slug ?? ''))) {
        throw new StudioError('项目须保留所属语言和有效的链接名称。');
      }
      if (new Set(projects[lang].map(item => item.slug)).size !== projects[lang].length) {
        throw new StudioError('同一种语言下有重复的项目链接名称。');
      }
      for (const project of projects[lang]) {
        const title = typeof project.title === 'string' && project.title.trim() ? project.title : project.slug;
        if (!categoryIds.has(project.category)) throw new StudioError(`请为「${title}」选择有效的项目分类。`);
        if (!statusIds.has(project.status)) throw new StudioError(`请为「${title}」选择有效的项目进度。`);
      }
      if (!stringDictionary(notes[lang]) || Object.keys(notes[lang]).some(slug => !slugPattern.test(slug))) {
        throw new StudioError('文章的链接名称只能使用小写字母、数字和连字符。');
      }
    }
    const layout = validatedPageLayout(pageLayout, previous?.pageLayout, projects, notes);
    const portraits = validatedResumePortraits(resumePortraits);
    return {
      copy: Object.fromEntries(languages.map(lang => [lang, copy[lang]])),
      projects: Object.fromEntries(languages.map(lang => [lang, projects[lang]])),
      notes: Object.fromEntries(languages.map(lang => [lang, notes[lang]])),
      projectOptions: {
        categories: projectOptions.categories.map(({ id, zh, en }) => ({ id, zh, en })),
        statuses: projectOptions.statuses.map(({ id, zh, en }) => ({ id, zh, en })),
      },
      ...(layout === undefined ? {} : { pageLayout: layout }),
      resumes: validatedResumes(resumes, new Set(portraits.map(({ id }) => id)), previous?.resumes),
      resumePortraits: portraits,
    };
  }

  function revisionFile(revision) {
    if (!isRevision(revision)) throw new StudioError('版本不存在。', 404);
    return join(revisionsPath, revision + '.json');
  }

  async function revisionData(revision) {
    const record = await optionalJson(revisionFile(revision));
    if (!record) throw new StudioError('版本不存在。', 404);
    return record;
  }

  async function save(input, previous) {
    const workspace = validateWorkspace(input, previous);
    const revision = sha256(JSON.stringify(workspace));
    const path = join(revisionsPath, revision + '.json');
    const record = await optionalJson(path) ?? { revision, savedAt: new Date().toISOString(), ...workspace };
    await writeJson(path, record);
    await writeJson(pointerPath, { revision });
    return record;
  }

  async function storedCurrent() {
    let pointer = await optionalJson(pointerPath);
    if (!pointer) return save(withDefaults(seed));
    for (;;) {
      const record = await optionalJson(revisionFile(pointer.revision));
      if (record) return record;
      const latest = await optionalJson(pointerPath);
      if (!latest || latest.revision === pointer.revision) throw new StudioError('版本不存在。', 404);
      pointer = latest;
    }
  }

  async function assertStoredCurrent(revision) {
    const record = await storedCurrent();
    assertWorkspaceRevision(revision, record.revision);
    return record;
  }

  async function history() {
    const entries = await readdir(revisionsPath);
    const records = await Promise.all(entries
      .filter(name => name.endsWith('.json') && isRevision(name.slice(0, -5)))
      .map(name => optionalJson(join(revisionsPath, name))));
    return records.filter(Boolean).map(({ revision, savedAt }) => ({ revision, savedAt }))
      .sort((first, second) => second.savedAt.localeCompare(first.savedAt));
  }

  return {
    async initialize() {
      await mkdir(revisionsPath, { recursive: true, mode: 0o700 });
      await storedCurrent();
    },
    async current() {
      return withDefaults(await storedCurrent());
    },
    history,
    async update(input) {
      const current = await assertStoredCurrent(input.revision);
      const projectOptions = input.projectOptions === undefined
        ? current.projectOptions ?? defaultProjectOptions(current.copy)
        : input.projectOptions;
      const resumes = input.resumes === undefined ? current.resumes ?? defaultResumes() : input.resumes;
      const resumePortraits = input.resumePortraits === undefined ? current.resumePortraits ?? [] : input.resumePortraits;
      return withDefaults(await save({ ...input, projectOptions, resumes, resumePortraits }, current));
    },
    async restore(revision, currentRevision) {
      await assertStoredCurrent(currentRevision);
      const record = await revisionData(revision);
      await writeJson(pointerPath, { revision });
      return withDefaults(record);
    },
    async deleteRevision(revision, currentRevision) {
      const target = revisionFile(revision);
      const pointer = await optionalJson(pointerPath);
      assertWorkspaceRevision(currentRevision, pointer?.revision);
      if (revision === currentRevision) throw new StudioError('当前版本不能删除。', 409);
      await unlink(target).catch(error => {
        if (error.code === 'ENOENT') throw new StudioError('版本不存在。', 404);
        throw error;
      });
      return history();
    },
    async assertCurrent(revision) {
      return withDefaults(await assertStoredCurrent(revision));
    },
  };
}
