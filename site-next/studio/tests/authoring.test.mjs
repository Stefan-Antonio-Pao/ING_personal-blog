import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { test } from 'node:test';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { createWorkspaceStore, readJson, sha256, writeJson } from '../workspace.mjs';

const exec = promisify(execFile);
const script = new URL('../server.mjs', import.meta.url);

const timeline = layout => layout.profileModules.find(module => module.kind === 'timeline');

test('Workspace restores legacy revisions and reads their project options and profile timeline from copy', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'nocturnal-studio-legacy-'));
  try {
    const content = new URL('../../src/content/', import.meta.url);
    const copy = await readJson(new URL('page-copy.json', content));
    copy.zh['projects.filterLearning'] = '旧版学习项目';
    copy.en['projects.statusComplete'] = 'Finished';
    copy.zh['profile.timelineSiteText'] = '旧版的时间线记录';
    const seed = {
      copy,
      projects: await readJson(new URL('projects-data.json', content)),
      notes: { zh: {}, en: {} },
    };
    const revision = sha256(JSON.stringify(seed));
    const legacyRecord = { revision, savedAt: '2000-01-01T00:00:00Z', ...seed };
    const revisionFile = join(directory, 'revisions', revision + '.json');
    await mkdir(join(directory, 'revisions'));
    await writeJson(revisionFile, legacyRecord);
    await writeJson(join(directory, 'workspace.json'), { revision });

    const store = createWorkspaceStore(directory, seed);
    await store.initialize();
    const migrated = await store.current();
    assert.equal(migrated.revision, revision);
    assert.deepEqual(await readJson(revisionFile), legacyRecord);
    assert.equal(migrated.projectOptions.categories.find(({ id }) => id === 'learning').zh, '旧版学习项目');
    assert.equal(migrated.projectOptions.statuses.find(({ id }) => id === 'complete').en, 'Finished');
    assert.equal(timeline(migrated.pageLayout).items[0].text.zh, '旧版的时间线记录');
    assert.equal(timeline(migrated.pageLayout).items[0].datetime, '2026-07');

    const oldTab = structuredClone(migrated);
    delete oldTab.pageLayout;
    oldTab.copy.zh['profile.timelineSiteText'] = '旧版页面保存的时间线修改';
    const oldTabSave = await store.update(oldTab);
    assert.equal(timeline(oldTabSave.pageLayout).items[0].text.zh, '旧版页面保存的时间线修改');

    const edited = structuredClone(oldTabSave);
    edited.projectOptions.statuses.find(({ id }) => id === 'complete').en = 'Done';
    timeline(edited.pageLayout).items[0].text.zh = '布局编辑后保存的时间线';
    const updated = await store.update(edited);
    const compatibilitySave = await store.update({ ...updated, pageLayout: undefined,
      copy: { ...updated.copy, zh: { ...updated.copy.zh, 'profile.timelineSiteText': '旧字段的新尝试' } } });
    assert.deepEqual(compatibilitySave.pageLayout, updated.pageLayout);
    assert.equal((await store.history()).at(-1).revision, revision);
    const restored = await store.restore(revision, compatibilitySave.revision);
    assert.deepEqual(restored.projectOptions, migrated.projectOptions);
    assert.deepEqual((await store.current()).pageLayout, migrated.pageLayout);
    const restoredNew = await store.restore(updated.revision, revision);
    assert.deepEqual(restoredNew.projectOptions, edited.projectOptions);
    assert.deepEqual(restoredNew.pageLayout, edited.pageLayout);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('Workspace normalizes older layouts and preserves featured notes when an older editor saves', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'nocturnal-studio-featured-notes-'));
  try {
    const content = new URL('../../src/content/', import.meta.url);
    const store = createWorkspaceStore(directory, {
      copy: await readJson(new URL('page-copy.json', content)),
      projects: await readJson(new URL('projects-data.json', content)),
      notes: { zh: {}, en: {} },
    });
    await store.initialize();
    const initial = await store.current();
    const { revision: initialRevision, savedAt, ...legacy } = structuredClone(initial);
    delete legacy.pageLayout.featuredNotes;
    delete legacy.pageLayout.featuredNotesTitle;
    const legacyRevision = sha256(JSON.stringify(legacy));
    const legacyFile = join(directory, 'revisions', legacyRevision + '.json');
    await writeJson(legacyFile, { revision: legacyRevision, savedAt, ...legacy });
    const before = await readFile(legacyFile);
    const migrated = await store.restore(legacyRevision, initialRevision);
    assert.equal(migrated.revision, legacyRevision);
    assert.deepEqual(migrated.pageLayout, initial.pageLayout);
    assert.deepEqual(migrated.pageLayout.featuredNotes, []);
    assert.deepEqual(migrated.pageLayout.featuredNotesTitle, { zh: '精选内容', en: 'Featured content' });
    assert.deepEqual(await readFile(legacyFile), before);

    const draft = structuredClone(migrated);
    for (const lang of ['zh', 'en']) draft.notes[lang]['public-note'] = note(lang, 'public-note', true);
    draft.notes.zh['draft-note'] = note('zh', 'draft-note', false);
    draft.pageLayout.featuredNotes = ['draft-note', 'public-note'];
    draft.pageLayout.featuredNotesTitle = { zh: '推荐阅读', en: 'Selected reading' };
    const saved = await store.update(draft);
    assert.deepEqual(saved.pageLayout, draft.pageLayout);
    for (const options of [
      { featuredNotes: ['public-note', 'public-note'] },
      { featuredNotes: ['missing-note'] },
      { featuredNotesTitle: { zh: ' ', en: 'Selected reading' } },
    ]) {
      await assert.rejects(store.update({ ...saved, pageLayout: { ...saved.pageLayout, ...options } }), { status: 400 });
    }

    const oldEditor = structuredClone(saved);
    delete oldEditor.pageLayout.featuredNotes;
    delete oldEditor.pageLayout.featuredNotesTitle;
    assert.equal((await store.update(oldEditor)).revision, saved.revision);
    delete oldEditor.notes.zh['draft-note'];
    const removed = await store.update(oldEditor);
    assert.deepEqual(removed.pageLayout.featuredNotes, ['public-note']);
    assert.deepEqual(removed.pageLayout.featuredNotesTitle, saved.pageLayout.featuredNotesTitle);
    const restored = await store.restore(saved.revision, removed.revision);
    assert.deepEqual(restored.pageLayout, saved.pageLayout);
    assert.ok(Object.hasOwn(restored.notes.zh, 'draft-note'));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('Workspace migrates résumé defaults and restores selections without rewriting old revisions', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'nocturnal-studio-resume-'));
  try {
    const content = new URL('../../src/content/', import.meta.url);
    const defaults = new URL('../resume-defaults.json', import.meta.url);
    const original = new URL('../../../src/data/public-resume.json', import.meta.url);
    assert.deepEqual(await readFile(defaults), await readFile(original));
    const canonical = await readJson(defaults);
    const store = createWorkspaceStore(directory, {
      copy: await readJson(new URL('page-copy.json', content)),
      projects: await readJson(new URL('projects-data.json', content)),
      notes: { zh: {}, en: {} },
    });
    await store.initialize();
    const initial = await store.current();
    const { revision: initialRevision, savedAt, resumes, resumePortraits, ...legacy } = initial;
    const legacyRevision = sha256(JSON.stringify(legacy));
    const legacyFile = join(directory, 'revisions', legacyRevision + '.json');
    await writeJson(legacyFile, { revision: legacyRevision, savedAt, ...legacy });
    const before = await readFile(legacyFile);
    const migrated = await store.restore(legacyRevision, initialRevision);
    assert.equal(migrated.revision, legacyRevision);
    assert.deepEqual(migrated.resumes, resumes);
    assert.deepEqual(migrated.resumePortraits, resumePortraits);
    assert.deepEqual(await readFile(legacyFile), before);
    for (const lang of ['zh', 'en']) {
      assert.equal(migrated.resumes[lang].mode, 'original');
      assert.equal(migrated.resumes[lang].content.name, canonical[lang].name);
      assert.deepEqual(migrated.resumes[lang].content.contact, canonical.contact);
      assert.equal(migrated.resumes[lang].content.projects[0].period, '');
      assert.equal(migrated.resumes[lang].content.education[0].meta, '');
    }

    const draft = structuredClone(migrated);
    draft.resumes.zh.mode = 'edited';
    draft.resumes.zh.content.summary = '';
    draft.resumes.en.mode = 'uploaded';
    assert.equal(draft.resumes.en.upload, null);
    const edited = await store.update(draft);
    assert.deepEqual(edited.resumes, draft.resumes);
    assert.equal((await store.update({ ...edited, resumes: undefined })).revision, edited.revision);
    const invalid = structuredClone(edited);
    invalid.resumes.en.upload = { id: '../workspace.json', filename: 'resume.pdf', bytes: 1 };
    await assert.rejects(store.update(invalid), { status: 400 });
    assert.deepEqual((await store.restore(legacyRevision, edited.revision)).resumes, resumes);
    assert.deepEqual((await store.restore(edited.revision, legacyRevision)).resumes, edited.resumes);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('Workspace migrates the portrait library and preserves independent résumé selections on older saves', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'nocturnal-studio-portraits-'));
  try {
    const content = new URL('../../src/content/', import.meta.url);
    const store = createWorkspaceStore(directory, {
      copy: await readJson(new URL('page-copy.json', content)),
      projects: await readJson(new URL('projects-data.json', content)),
      notes: { zh: {}, en: {} },
    });
    await store.initialize();
    const initial = await store.current();
    const { revision: initialRevision, savedAt, resumePortraits, ...legacy } = structuredClone(initial);
    delete legacy.resumes.zh.portraitId;
    delete legacy.resumes.en.portraitId;
    const legacyRevision = sha256(JSON.stringify(legacy));
    const legacyFile = join(directory, 'revisions', legacyRevision + '.json');
    await writeJson(legacyFile, { revision: legacyRevision, savedAt, ...legacy });
    const before = await readFile(legacyFile);
    const migrated = await store.restore(legacyRevision, initialRevision);
    assert.equal(migrated.revision, legacyRevision);
    assert.deepEqual(migrated.resumePortraits, resumePortraits);
    assert.deepEqual(migrated.resumes, initial.resumes);
    assert.deepEqual(await readFile(legacyFile), before);

    const draft = structuredClone(migrated);
    const first = { id: 'a'.repeat(64), filename: '中文照片.png', bytes: 1500 };
    const second = { id: 'b'.repeat(64), filename: 'English portrait.webp', bytes: 1800 };
    draft.resumePortraits = [first, second];
    draft.resumes.zh.portraitId = first.id;
    draft.resumes.en.portraitId = second.id;
    const saved = await store.update(draft);
    assert.deepEqual(saved.resumePortraits, draft.resumePortraits);

    const oldClient = structuredClone(saved);
    delete oldClient.resumePortraits;
    delete oldClient.resumes.zh.portraitId;
    delete oldClient.resumes.en.portraitId;
    assert.equal((await store.update(oldClient)).revision, saved.revision);
    await assert.rejects(store.update({ ...saved, resumePortraits: [first] }), { status: 400 });
    await assert.rejects(store.update({ ...saved, resumePortraits: [first, second, first] }), { status: 400 });

    const cleared = structuredClone(saved);
    cleared.resumes.zh.portraitId = null;
    const clearedSave = await store.update(cleared);
    assert.equal(clearedSave.resumes.zh.portraitId, null);
    assert.equal(clearedSave.resumes.en.portraitId, second.id);
    const restored = await store.restore(saved.revision, clearedSave.revision);
    assert.deepEqual(restored.resumes, saved.resumes);
    assert.deepEqual(restored.resumePortraits, saved.resumePortraits);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('Workspace deletes one historical revision and keeps concurrent history reads available', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'nocturnal-studio-history-'));
  try {
    const content = new URL('../../src/content/', import.meta.url);
    const store = createWorkspaceStore(directory, {
      copy: await readJson(new URL('page-copy.json', content)),
      projects: await readJson(new URL('projects-data.json', content)),
      notes: { zh: {}, en: {} },
    });
    await store.initialize();
    const initial = await store.current();
    const oldDraft = structuredClone(initial);
    oldDraft.copy.zh['home.intro'] = '历史删除验收版本';
    const saved = await store.update(oldDraft);
    const activeDraft = structuredClone(saved);
    activeDraft.copy.zh['home.intro'] = '历史删除验收的当前版本';
    const active = await store.update(activeDraft);
    const pointer = join(directory, 'workspace.json');
    const before = await readFile(pointer);

    await assert.rejects(store.deleteRevision(saved.revision, initial.revision), { status: 409 });
    await assert.rejects(store.deleteRevision(active.revision, active.revision), { status: 409 });
    await assert.rejects(store.deleteRevision([saved.revision], active.revision), { status: 404 });
    const [history] = await Promise.all([
      store.deleteRevision(saved.revision, active.revision),
      ...Array.from({ length: 8 }, () => store.history()),
    ]);
    assert.deepEqual(new Set(history.map(record => record.revision)), new Set([initial.revision, active.revision]));
    assert.deepEqual(await readFile(pointer), before);
    await assert.rejects(readFile(join(directory, 'revisions', saved.revision + '.json')), { code: 'ENOENT' });
    await assert.rejects(store.restore(saved.revision, active.revision), { status: 404 });
    assert.equal((await store.current()).revision, active.revision);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('Studio builds, verifies and approves only the public bilingual draft content', { timeout: 30_000 }, async () => {
  const directory = await mkdtemp(join(tmpdir(), 'nocturnal-studio-test-'));
  const child = spawn(process.execPath, [script.pathname], {
    env: { ...process.env, STUDIO_DATA: directory, STUDIO_PORT: '0', STUDIO_PREVIEW_PORT: '0',
      STUDIO_SYNC_SSH: '', STUDIO_SYNC_ROOT: '', STUDIO_SYNC_ORIGIN: '' },
  });
  const exited = once(child, 'exit');
  let log = '';
  let diagnostics = '';
  child.stderr.on('data', bytes => { diagnostics += bytes; });
  try {
    const [studio, preview] = await new Promise((resolve, reject) => {
      child.stdout.on('data', bytes => {
        log += bytes;
        const match = log.match(/Archive Studio (http:\/\/127\.0\.0\.1:\d+)\s+Preview (http:\/\/127\.0\.0\.1:\d+)/);
        if (match) resolve(match.slice(1));
      });
      child.once('error', reject);
      child.once('exit', code => reject(new Error('Studio exited ' + code + '\n' + diagnostics)));
    });

    async function api(path, method, value, expected = 200) {
      const response = await fetch(studio + '/api/' + path, {
        method,
        headers: method === 'GET' ? {} : { 'Content-Type': 'application/json', 'X-Studio-Action': '1' },
        body: value ? JSON.stringify(value) : undefined,
      });
      const result = await response.json();
      assert.equal(response.status, expected, JSON.stringify(result));
      return result;
    }

    assert.equal((await fetch(studio)).status, 200);
    assert.equal((await fetch(studio + '/favicon.svg')).status, 200);
    const original = await api('workspace', 'GET');
    async function pdf(url) {
      const response = await fetch(url);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('Content-Type'), 'application/pdf');
      if (new URL(url).pathname === '/api/resume/pdf') assert.match(response.headers.get('Content-Disposition'), /^attachment\b/);
      return Buffer.from(await response.arrayBuffer());
    }
    async function uploadResume(bytes, name, expected = 200) {
      const response = await fetch(studio + '/api/resume/upload?name=' + encodeURIComponent(name), {
        method: 'POST', body: bytes, headers: { 'X-Studio-Action': '1', 'Content-Type': 'application/pdf' },
      });
      const result = await response.json();
      assert.equal(response.status, expected, JSON.stringify(result));
      return result;
    }
    const originalZh = await pdf(studio + '/api/resume/pdf?lang=zh');
    const originalEn = await pdf(studio + '/api/resume/pdf?lang=en');
    assert.deepEqual(originalZh, await readFile(new URL('../../public/downloads/resume/stefan-pao-resume-zh.pdf', import.meta.url)));
    assert.deepEqual(originalEn, await readFile(new URL('../../public/downloads/resume/stefan-pao-resume-en.pdf', import.meta.url)));
    await uploadResume(Buffer.from('unreadable'), 'invalid.pdf', 415);
    await uploadResume(Buffer.from('%PDF-1.7\ninvalid body'), 'invalid.pdf', 422);
    const enUpload = await uploadResume(originalZh, '上传测试简历.pdf');
    const inactiveUpload = await uploadResume(originalEn, '未选用简历.pdf');
    assert.deepEqual(enUpload, { id: sha256(originalZh), filename: '上传测试简历.pdf', bytes: originalZh.length });
    assert.deepEqual(await pdf(studio + '/api/resume/pdf?id=' + enUpload.id), originalZh);
    const pendingContent = structuredClone(original.resumes.en.content);
    pendingContent.name = 'Unsaved résumé test';
    const renderedPdf = await api('resume/render', 'POST', { lang: 'en', content: pendingContent });
    const previewBytes = await pdf(studio + '/api/resume/pdf?id=' + renderedPdf.id);
    assert.notDeepEqual(previewBytes, originalEn);
    assert.equal(renderedPdf.id, sha256(previewBytes));
    async function uploadPortrait(bytes, name) {
      const response = await fetch(studio + '/api/resume/portrait?name=' + encodeURIComponent(name), {
        method: 'POST', body: bytes, headers: { 'X-Studio-Action': '1', 'Content-Type': 'application/octet-stream' },
      });
      const result = await response.json();
      assert.equal(response.status, 200, JSON.stringify(result));
      return result;
    }
    const inset = await sharp({ create: { width: 400, height: 100, channels: 3, background: 'navy' } }).png().toBuffer();
    const portraitSource = await sharp({ create: { width: 1200, height: 480, channels: 4, background: 'transparent' } })
      .composite([{ input: inset, gravity: 'centre' }]).png().toBuffer();
    const portrait = await uploadPortrait(portraitSource, '测试照片.png');
    const unusedImage = await sharp({ create: { width: 48, height: 32, channels: 3, background: 'gold' } }).webp().toBuffer();
    const unusedPortrait = await uploadPortrait(unusedImage, '未选照片.webp');
    const portraitUrl = '/api/resume/portrait?id=' + portrait.id;
    const portraitResponse = await fetch(studio + portraitUrl);
    assert.equal(portraitResponse.status, 200);
    assert.equal(portraitResponse.headers.get('Content-Type'), 'image/jpeg');
    const normalized = Buffer.from(await portraitResponse.arrayBuffer());
    assert.equal(sha256(normalized), portrait.id);
    assert.equal(normalized.length, portrait.bytes);
    assert.equal(portrait.filename, '测试照片.png');
    const image = sharp(normalized);
    const { format, width, height, hasAlpha, exif } = await image.metadata();
    assert.deepEqual({ format, width, height, hasAlpha, exif }, { format: 'jpeg', width: 900, height: 360, hasAlpha: false, exif: undefined });
    const corner = await image.extract({ left: 0, top: 0, width: 1, height: 1 }).raw().toBuffer();
    assert.ok(corner.every(channel => channel >= 250));
    await api('resume/portrait?id=../workspace.json', 'GET', undefined, 404);
    await api('resume/render', 'POST', { lang: 'en', content: pendingContent, portraitId: 'f'.repeat(64) }, 422);
    const unsavedPortraitPdf = await api('resume/render', 'POST', { lang: 'en', content: pendingContent, portraitId: portrait.id });
    const unsavedPortraitBytes = await pdf(studio + '/api/resume/pdf?id=' + unsavedPortraitPdf.id);
    assert.match(unsavedPortraitBytes.toString('latin1'), /\/Subtype\s*\/Image/);
    assert.doesNotMatch(previewBytes.toString('latin1'), /\/Subtype\s*\/Image/);
    assert.equal((await api('workspace', 'GET')).revision, original.revision);
    assert.deepEqual((await api('workspace', 'GET')).resumePortraits, []);
    await api('resume/pdf?id=../workspace.json', 'GET', undefined, 404);
    assert.deepEqual(original.pageLayout.homeSections, ['featured', 'notes']);
    assert.deepEqual(original.pageLayout.featuredProjects, ['children-shopping-instruction', 'lumiread', 'cursed-canvas']);
    assert.deepEqual(original.pageLayout.featuredNotes, []);
    assert.deepEqual(original.pageLayout.featuredNotesTitle, { zh: '精选内容', en: 'Featured content' });
    assert.deepEqual(original.pageLayout.profileModules.map(module => module.kind), ['approach', 'contact', 'timeline', 'now', 'privacy', 'colophon']);
    assert.deepEqual(original.projectOptions.categories.map(option => option.id), ['learning', 'games', 'tools']);
    assert.deepEqual(original.projectOptions.statuses.map(option => option.id), ['complete', 'in-progress', 'mvp']);
    const copyGroups = Object.values(original.copyGroups).flat();
    assert.ok(!copyGroups.includes('projects.filterLearning'));
    assert.ok(!copyGroups.includes('projects.statusComplete'));
    assert.ok(!Object.hasOwn(original.copyGroups, '首页'));
    assert.ok(!Object.hasOwn(original.copyGroups, '个人档案'));
    const draft = structuredClone(original);
    draft.resumePortraits = [portrait, unusedPortrait];
    draft.resumes.zh.mode = 'edited';
    draft.resumes.zh.content.name = '简历发布验收';
    draft.resumes.zh.content.title = '';
    draft.resumes.zh.content.summary = '';
    draft.resumes.zh.upload = inactiveUpload;
    draft.resumes.zh.portraitId = portrait.id;
    draft.resumes.en.mode = 'uploaded';
    draft.resumes.en.upload = enUpload;
    draft.resumes.en.portraitId = unusedPortrait.id;
    const publicImage = await upload('tan');
    const privateImage = await upload('green');
    const slug = 'studio-published-project-smoke';
    const privateProjectSlug = 'studio-private-project-smoke';
    const noteSlug = 'studio-published-note-smoke';
    const secondNote = 'studio-z-featured-note-smoke';
    const unselectedNote = 'studio-ordinary-note-smoke';
    const privateSlug = 'studio-private-note-smoke';
    const category = { id: 'category-studio-smoke', zh: '制作器测试类别', en: 'Studio test category' };
    const unusedCategory = { id: 'category-unused-smoke', zh: '暂未公开的测试分类', en: 'Unpublished test category' };
    const progress = { id: 'status-studio-smoke', zh: '制作器测试进度', en: 'Studio test progress' };
    draft.projectOptions.categories.push(unusedCategory, category);
    draft.projectOptions.statuses.push(progress);
    draft.projectOptions.categories.find(({ id }) => id === 'tools').en = 'Software projects';
    draft.pageLayout.featuredProjects = [slug, privateProjectSlug, 'lumiread'];
    draft.pageLayout.featuredNotes = [secondNote, privateSlug, noteSlug];
    draft.pageLayout.featuredNotesTitle = { zh: '首页推荐文章', en: 'Selected writing' };
    draft.pageLayout.homeSections = ['notes', 'featured'];
    const custom = { id: 'studio-profile-text', kind: 'text', visible: true,
      title: { zh: '新增档案模块', en: 'Custom profile module' }, body: { zh: '模块正文验收', en: 'Custom profile body' } };
    const hidden = { id: 'studio-unpublished-text', kind: 'text', visible: false,
      title: { zh: '隐藏的档案模块', en: 'Hidden profile module' }, body: { zh: '', en: '' } };
    const item = { id: 'studio-timeline-item', datetime: '2026-11-29',
      date: { zh: '2026 年 11 月 29 日', en: '29 November 2026' },
      text: { zh: '制作器时间线验收', en: 'Custom timeline milestone' } };
    draft.pageLayout.profileModules.unshift(custom, hidden);
    draft.pageLayout.profileModules.find(module => module.kind === 'privacy').visible = false;
    timeline(draft.pageLayout).items = [item];

    async function upload(background) {
      const source = await sharp({ create: { width: 12, height: 12, channels: 3, background } }).png().toBuffer();
      const response = await fetch(studio + '/api/asset?name=swatch.png', { method: 'POST', body: source, headers: { 'X-Studio-Action': '1' } });
      assert.equal(response.status, 200);
      const { src, width, height } = await response.json();
      return { src, width, height };
    }

    const key = Object.keys(draft.copy.zh).find(name => name.startsWith('home.') && name.includes('intro'));
    assert.ok(key, 'Expected an editable home intro');
    draft.copy.zh[key] = '制作器文案验收样本';
    for (const lang of ['zh', 'en']) {
      const project = {
        language: lang, slug, translationKey: slug, title: 'Studio publication test',
        teaser: 'Standalone validation fixture.', summary: 'Project publication from a review snapshot.',
        status: progress.id, category: category.id, years: ['2026'], period: '2026', role: 'Test',
        order: 9000, disclosure: 'public', publicationStatus: 'published', updated: '2026-11-29',
        sections: [{ id: 'result', title: 'Result', paragraphs: ['Built from the Studio workspace.'] }],
        links: [], evidence: [], icon: { ...publicImage, alt: 'Test icon' },
      };
      draft.projects[lang].push(project, { ...project, slug: privateProjectSlug, translationKey: privateProjectSlug,
        disclosure: 'private', publicationStatus: 'draft', icon: { ...privateImage, alt: 'Draft icon' } });
      const lineEndingFixture = '\n\nFirst soft line\n**Next soft line**\nHard-ended line  \nFourth line\n\nNext stanza.';
      const article = note(lang, noteSlug, true) + lineEndingFixture;
      draft.notes[lang][noteSlug] = lang === 'zh' ? article.replace('kind: article\n', 'kind: article\npreserveLineBreaks: true\n') : article;
      draft.notes[lang][secondNote] = note(lang, secondNote, true);
      draft.notes[lang][unselectedNote] = note(lang, unselectedNote, true);
      draft.notes[lang][privateSlug] = note(lang, privateSlug, false) + '\n![Draft image](' + privateImage.src + ')\n';
    }

    const denied = await fetch(studio + '/api/workspace', {
      method: 'PUT', body: JSON.stringify(draft), headers: { 'Content-Type': 'application/json' },
    });
    assert.equal(denied.status, 403);
    const invalid = structuredClone(draft);
    invalid.projectOptions.categories.pop();
    assert.match((await api('workspace', 'PUT', invalid, 400)).error, /有效的项目分类/);
    invalid.projectOptions.categories.push({ ...category, id: 'all' });
    assert.match((await api('workspace', 'PUT', invalid, 400)).error, /项目分类设置有误/);
    invalid.projectOptions.categories = draft.projectOptions.categories;
    invalid.projects.en.find(project => project.slug === slug).status = 'missing-progress';
    assert.match((await api('workspace', 'PUT', invalid, 400)).error, /有效的项目进度/);
    const invalidLayout = structuredClone(draft);
    invalidLayout.pageLayout.homeSections.push('featured');
    assert.match((await api('workspace', 'PUT', invalidLayout, 400)).error, /首页栏目设置/);
    invalidLayout.pageLayout.homeSections.pop();
    invalidLayout.pageLayout.featuredProjects.push('missing-project');
    assert.match((await api('workspace', 'PUT', invalidLayout, 400)).error, /精选项目/);

    const incomplete = structuredClone(draft);
    incomplete.pageLayout.profileModules.find(module => module.id === hidden.id).visible = true;
    const unfinishedProfile = await api('workspace', 'PUT', incomplete);
    const unfinishedRequest = { revision: unfinishedProfile.revision };
    assert.match((await api('preview', 'POST', unfinishedRequest, 422)).error, /中英文标题和正文/);
    incomplete.revision = unfinishedProfile.revision;
    incomplete.pageLayout.profileModules.find(module => module.id === hidden.id).visible = false;
    timeline(incomplete.pageLayout).items[0].text.en = ' ';
    const unfinishedTimeline = await api('workspace', 'PUT', incomplete);
    assert.match((await api('preview', 'POST', { revision: unfinishedTimeline.revision }, 422)).error, /中英文日期和内容/);

    const incompleteResume = structuredClone(draft);
    incompleteResume.revision = unfinishedTimeline.revision;
    incompleteResume.resumes.zh.content.name = ' ';
    const missingName = await api('workspace', 'PUT', incompleteResume);
    assert.match((await api('preview', 'POST', { revision: missingName.revision }, 422)).error, /中文简历的姓名/);
    incompleteResume.revision = missingName.revision;
    incompleteResume.resumes.zh.content.name = draft.resumes.zh.content.name;
    incompleteResume.resumes.en.upload = null;
    const missingPdf = await api('workspace', 'PUT', incompleteResume);
    assert.match((await api('preview', 'POST', { revision: missingPdf.revision }, 422)).error, /请上传要发布的英文简历 PDF/);

    const saved = await api('workspace', 'PUT', { ...draft, revision: missingPdf.revision });
    assert.notEqual(saved.revision, original.revision);
    assert.deepEqual(saved.projectOptions, draft.projectOptions);
    assert.deepEqual(saved.pageLayout, draft.pageLayout);
    assert.deepEqual(saved.resumes, draft.resumes);
    assert.deepEqual(saved.resumePortraits, draft.resumePortraits);
    assert.equal((await api('workspace', 'PUT', { ...saved, projectOptions: undefined, pageLayout: undefined })).revision, saved.revision);
    await api('workspace', 'PUT', draft, 409);
    const candidate = await api('preview', 'POST', { revision: saved.revision });
    assert.equal(candidate.approved, false);
    assert.deepEqual(candidate.notes.zh, [noteSlug, secondNote, unselectedNote].sort());
    assert.ok(candidate.projects.en.includes(slug));

    const asset = await fetch(preview + publicImage.src);
    assert.equal(asset.status, 200);
    const zhResume = await pdf(preview + '/downloads/resume/stefan-pao-resume-zh.pdf');
    assert.notDeepEqual(zhResume, originalZh);
    assert.notDeepEqual(zhResume, originalEn);
    assert.match(zhResume.toString('latin1'), /\/Subtype\s*\/Image/);
    assert.deepEqual(await pdf(preview + '/downloads/resume/stefan-pao-resume-en.pdf'), originalZh);
    assert.equal((await fetch(preview + '/api/resume/pdf?id=' + renderedPdf.id)).status, 404);
    assert.equal((await fetch(preview + portraitUrl)).status, 404);
    const home = await (await fetch(preview + '/zh/')).text();
    assert.match(home, /制作器文案验收样本/);
    for (const lang of ['zh', 'en']) {
      const homepage = lang === 'zh' ? home : await (await fetch(preview + '/en/')).text();
      const featuredLinks = [...homepage.matchAll(/href="\/(?:zh|en)\/projects\/([^/"]+)\/"/g)].map(match => match[1]);
      assert.deepEqual(featuredLinks, [slug, 'lumiread']);
      const featuredNoteLinks = [...homepage.matchAll(/href="\/(?:zh|en)\/posts\/([^/"]+)\/"/g)].map(match => match[1]);
      assert.deepEqual(featuredNoteLinks, [secondNote, noteSlug]);
      assert.match(homepage, new RegExp('id="home-notes">' + draft.pageLayout.featuredNotesTitle[lang] + '</h2>'));
      assert.ok(homepage.indexOf('id="home-notes"') >= 0 && homepage.indexOf('id="home-notes"') < homepage.indexOf('id="selected"'));
      const profile = await (await fetch(preview + '/' + lang + '/profile/')).text();
      assert.ok(profile.includes(custom.title[lang]) && profile.includes(custom.body[lang]));
      assert.ok(profile.includes(item.date[lang]) && profile.includes(item.text[lang]));
      assert.ok(profile.includes('datetime="2026-11-29"'));
      assert.ok(profile.indexOf(custom.title[lang]) < profile.indexOf(item.text[lang]));
      assert.ok(!profile.includes(hidden.title[lang]) && !profile.includes(original.copy[lang]['profile.privacyText']));
      const catalogue = await (await fetch(preview + '/' + lang + '/projects/')).text();
      assert.ok(catalogue.includes('data-filter="' + category.id + '"'));
      assert.ok(catalogue.includes('data-category="' + category.id + '"'));
      assert.ok(catalogue.includes(category[lang]));
      assert.ok(catalogue.includes(progress[lang]));
      assert.ok(!catalogue.includes(unusedCategory[lang]));
      const projectPage = await (await fetch(preview + '/' + lang + '/projects/' + slug + '/')).text();
      assert.match(projectPage, /Studio publication test/);
      assert.ok(projectPage.includes(progress[lang]));
    }
    assert.match(await (await fetch(preview + '/en/projects/')).text(), /Software projects/);
    const standardMarkdown = await (await fetch(preview + '/en/posts/' + noteSlug + '/')).text();
    const preservedMarkdown = await (await fetch(preview + '/zh/posts/' + noteSlug + '/')).text();
    assert.match(standardMarkdown, /Markdown review/);
    assert.match(standardMarkdown, /<p>First soft line\s+<strong>Next soft line<\/strong>\s+Hard-ended line<br>\s*Fourth line<\/p>/);
    assert.match(preservedMarkdown, /<p>First soft line<br>\s*<strong>Next soft line<\/strong><br>\s*Hard-ended line<br>\s*Fourth line<\/p>\s*<p>Next stanza\.<\/p>/);
    assert.equal((await fetch(preview + '/en/posts/' + privateSlug + '/')).status, 404);
    assert.equal((await fetch(preview + privateImage.src)).status, 404);
    const request = { id: candidate.id, sha256: candidate.sha256 };
    await api('sync', 'POST', request, 409);
    await api('approve', 'POST', { ...request, sha256: '0'.repeat(64) }, 409);
    assert.equal((await api('approve', 'POST', request)).approved, true);
    const download = await fetch(studio + '/api/download?id=' + candidate.id);
    assert.equal(download.status, 200);
    const archive = join(directory, 'candidate.tar.gz');
    await writeFile(archive, Buffer.from(await download.arrayBuffer()));
    const entries = (await exec('tar', ['-tzf', archive])).stdout;
    assert.ok(entries.includes(publicImage.src.slice(1)));
    assert.ok(!entries.includes(privateImage.src.slice(1)));
    assert.ok(!entries.includes(privateSlug));
    const resumeEntries = entries.split('\n').filter(name => name.endsWith('.pdf')).sort();
    assert.deepEqual(resumeEntries, ['downloads/resume/stefan-pao-resume-en.pdf', 'downloads/resume/stefan-pao-resume-zh.pdf']);
    assert.ok(!entries.includes(portrait.id) && !entries.includes(unusedPortrait.id));

    const restored = await api('restore', 'POST', { revision: original.revision, currentRevision: saved.revision });
    assert.equal(restored.revision, original.revision);
    assert.deepEqual(restored.projectOptions, original.projectOptions);
    assert.deepEqual(restored.pageLayout, original.pageLayout);
    assert.deepEqual(restored.resumes, original.resumes);
    assert.deepEqual(restored.resumePortraits, original.resumePortraits);
    assert.equal(restored.candidate, null);
    await api('sync', 'POST', request, 409);

    const oldVersion = { revision: saved.revision, currentRevision: original.revision };
    const deniedDeletion = await fetch(studio + '/api/history', {
      method: 'DELETE', body: JSON.stringify(oldVersion), headers: { 'Content-Type': 'application/json' },
    });
    assert.equal(deniedDeletion.status, 403);
    await api('history', 'DELETE', { ...oldVersion, currentRevision: saved.revision }, 409);
    await api('history', 'DELETE', { ...oldVersion, revision: original.revision }, 409);
    const [pruned] = await Promise.all([
      api('history', 'DELETE', oldVersion),
      ...Array.from({ length: 8 }, () => api('workspace', 'GET')),
    ]);
    assert.deepEqual(Object.keys(pruned), ['history']);
    assert.ok(pruned.history.some(record => record.revision === original.revision));
    assert.ok(!pruned.history.some(record => record.revision === saved.revision));
    await api('history', 'DELETE', oldVersion, 404);
    await api('restore', 'POST', oldVersion, 404);
    assert.equal((await api('workspace', 'GET')).revision, original.revision);
    assert.equal((await readJson(join(directory, 'candidates/current.json'))).id, candidate.id);
    const release = await readFile(join(directory, 'candidates', candidate.id, 'work/output', candidate.packageName, 'release.tar.gz'));
    assert.equal(sha256(release), candidate.sha256);
    for (const asset of [publicImage, privateImage]) {
      const name = asset.src.split('/').at(-1);
      assert.equal(sha256(await readFile(join(directory, 'uploads', name))), name.split('.')[0]);
    }
  } finally {
    child.kill();
    await exited;
    await rm(directory, { recursive: true, force: true });
  }
});

function note(lang, slug, visible) {
  return [
    '---', 'language: ' + lang, 'translationKey: ' + slug, 'slug: ' + slug,
    'title: Markdown review', 'summary: A Studio preview fixture', 'kind: article',
    'publishedAt: "2026-11-29"', 'publicationStatus: ' + (visible ? 'published' : 'draft'),
    'disclosure: ' + (visible ? 'public' : 'private'), '---', '', '## Markdown review', '', 'This is a test.',
  ].join('\n');
}
