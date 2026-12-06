import { createPageBuilder } from './page-builder.js';
import { createResumeEditor } from './resume-editor.js';

const library = document.querySelector('#library');
const editor = document.querySelector('#editor');
const release = document.querySelector('#release');
const dialog = document.querySelector('#dialog');
const dialogContent = document.querySelector('#dialog-content');
const historyConfirmation = document.querySelector('#history-confirmation');
const statusLine = document.querySelector('#draft-status');
const feedback = document.querySelector('#feedback');
const saveButton = document.querySelector('#save-button');
const historyButton = document.querySelector('#history-button');
const undoButton = document.querySelector('#undo-button');
const redoButton = document.querySelector('#redo-button');

const languages = ['zh', 'en'];
const languageNames = { zh: '中文', en: 'English' };
const projectOptionGroups = {
  categories: { label: '分类', field: 'category' },
  statuses: { label: '进度', field: 'status' },
};
const publicationStatuses = {
  draft: '仅保留草稿',
  published: '下次发布时公开',
  archived: '下次发布时下架',
};
const publicationHints = {
  draft: '这项内容只保存在工作台，下次生成的网站预览和发布的版本都不会显示它。',
  published: '这项内容会出现在网站预览里。确认并同步到服务器后，访客就能看到。',
  archived: '下次发布的网站会移除这项内容，工作台仍会保留记录。',
};
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const dateFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' });
const historyDate = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Shanghai' });
let hintCount = 0;

const state = {
  workspace: null,
  pane: 'copy',
  group: '',
  page: 'home',
  selected: { projects: '', notes: '' },
  language: { projects: 'zh', notes: 'zh' },
  dirty: false,
  busy: '',
  rawNote: false,
};
const edits = { current: '', saved: '', input: null, undo: [], redo: [] };
const editLimit = 30;

function element(tag, className = '', content) {
  const result = document.createElement(tag);
  if (className) result.className = className;
  if (content !== undefined) result.textContent = content;
  return result;
}

function button(label, action, className = '') {
  const result = element('button', className, label);
  result.type = 'button';
  result.addEventListener('click', action);
  return result;
}

function stack(className, ...children) {
  const result = element('div', className);
  result.append(...children);
  return result;
}

function section(label, ...children) {
  const result = element('section', 'edit-section');
  result.append(element('h3', '', label), ...children);
  return result;
}

function notify(message, error = false) {
  feedback.hidden = !message;
  feedback.textContent = message;
  feedback.classList.toggle('is-error', error);
}

async function request(path, method = 'GET', body, contentType = 'application/json') {
  const headers = { Accept: 'application/json' };
  if (method !== 'GET') {
    headers['X-Studio-Action'] = '1';
    headers['Content-Type'] = contentType;
  }
  const response = await fetch(path, {
    method,
    headers,
    body: body === undefined ? undefined : contentType === 'application/json' ? JSON.stringify(body) : body,
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || '工作台请求失败');
  return payload;
}

function refreshUndoControls() {
  undoButton.disabled = Boolean(state.busy) || !edits.undo.length;
  redoButton.disabled = Boolean(state.busy) || !edits.redo.length;
}

function refreshControls() {
  statusLine.textContent = state.busy || (state.workspace ? state.dirty ? '有未保存的修改' : '草稿已保存' : '未连接');
  saveButton.disabled = !state.workspace || !state.dirty || Boolean(state.busy);
  historyButton.disabled = !state.workspace || Boolean(state.busy);
  refreshUndoControls();
  library.inert = Boolean(state.busy);
  editor.inert = !state.workspace || Boolean(state.busy);
  editor.setAttribute('aria-busy', String(Boolean(state.busy)));
  renderRelease();
}

async function run(label, work) {
  if (state.busy) return;
  state.busy = label;
  notify('');
  refreshControls();
  try {
    await work();
  } catch (error) {
    notify(error.message || '操作失败，请重试。', true);
  } finally {
    state.busy = '';
    refreshControls();
  }
}

function dirty(input = null) {
  const snapshot = JSON.stringify(editableContent(state.workspace));
  if (snapshot === edits.current) return;
  if (input && input === edits.input && snapshot === edits.undo.at(-1)) {
    edits.undo.pop();
    input = null;
  } else if (!input || input !== edits.input) {
    edits.undo.push(edits.current);
    if (edits.undo.length > editLimit) edits.undo.shift();
  }
  edits.current = snapshot;
  edits.input = input;
  edits.redo.length = 0;
  const changed = edits.current !== edits.saved;
  if (state.dirty !== changed) {
    state.dirty = changed;
    refreshControls();
  } else refreshUndoControls();
}

function restoreEdit(from, to, message) {
  if (state.busy || !from.length) return;
  to.push(edits.current);
  edits.current = from.pop();
  edits.input = null;
  Object.assign(state.workspace, JSON.parse(edits.current));
  state.dirty = edits.current !== edits.saved;
  notify(message);
  render();
}

function adopt(workspace, keepEdits = false) {
  state.workspace = workspace;
  state.dirty = false;
  edits.saved = edits.current = JSON.stringify(editableContent(workspace));
  edits.input = null;
  if (!keepEdits) {
    edits.undo.length = 0;
    edits.redo.length = 0;
  }
  if (!Object.hasOwn(workspace.copyGroups, state.group)) state.group = Object.keys(workspace.copyGroups)[0];
  render();
}

function editableContent({ copy, projects, notes, projectOptions, pageLayout, resumes, resumePortraits }) {
  return { copy, projects, notes, projectOptions, pageLayout, resumes, resumePortraits };
}

async function saveChanges() {
  if (!state.dirty) return;
  const { revision } = state.workspace;
  adopt(await request('/api/workspace', 'PUT', { revision, ...editableContent(state.workspace) }), true);
}

function newDate() {
  return dateFormatter.format(new Date());
}

function selectedGroup() {
  return Object.entries(state.workspace.copyGroups).find(([key]) => key === state.group);
}

function projectSlugs() {
  const all = languages.flatMap(lang => state.workspace.projects[lang]);
  const rows = new Map();
  for (const project of all) if (!rows.has(project.slug)) rows.set(project.slug, project.title || project.slug);
  return rows;
}

function slugProjects(slug) {
  return Object.fromEntries(languages.map(lang => [lang, state.workspace.projects[lang].find(project => project.slug === slug)]));
}

function noteSlugs() {
  const rows = new Map();
  for (const lang of languages) {
    for (const [slug, text] of Object.entries(state.workspace.notes[lang])) {
      if (!rows.has(slug)) rows.set(slug, scalar(frontmatter(text).lines, 'title') || slug);
    }
  }
  return rows;
}

function selectPane(pane) {
  state.pane = pane;
  renderLibrary();
  renderEditor();
}

function selectedButton(label, action, active) {
  const result = button(label, action, 'index-button');
  if (active) result.setAttribute('aria-current', 'true');
  return result;
}

function renderLibrary() {
  library.replaceChildren();
  if (!state.workspace) return;

  const modes = element('nav', 'workspace-modes');
  modes.setAttribute('aria-label', '工作区');
  for (const [name, label] of Object.entries({ pages: '页面布局', copy: '全站文案', projects: '项目档案', notes: '文章与作品' })) {
    modes.append(selectedButton(label, () => selectPane(name), state.pane === name));
  }

  const items = stack('index-items');
  if (state.pane === 'pages') {
    for (const [page, label] of Object.entries({ home: '首页', profile: '个人档案' })) {
      items.append(selectedButton(label, () => {
        state.page = page;
        selectPane('pages');
        library.querySelector('.index-items [aria-current]').focus();
      }, state.page === page));
    }
  } else if (state.pane === 'copy') {
    for (const [name] of Object.entries(state.workspace.copyGroups)) {
      items.append(selectedButton(name, () => {
        state.group = name;
        renderLibrary();
        renderEditor();
      }, state.group === name));
    }
  } else {
    const isProjects = state.pane === 'projects';
    const rows = isProjects ? projectSlugs() : noteSlugs();
    if (!rows.has(state.selected[state.pane])) state.selected[state.pane] = rows.keys().next().value || '';
    const addLabel = isProjects ? '新建项目' : '新建作品';
    items.append(button(addLabel, () => newEntry(isProjects), 'index-add'));
    for (const [slug, title] of rows) {
      items.append(selectedButton(title, () => {
        state.selected[state.pane] = slug;
        state.rawNote = false;
        renderLibrary();
        renderEditor();
      }, state.selected[state.pane] === slug));
    }
  }
  library.append(modes, items);
}

function field(label, initial, setter, options = {}) {
  const frame = element('label', 'field');
  frame.append(element('span', 'field-label', label));
  const input = options.rows ? element('textarea') : element('input');
  if (options.rows) input.rows = options.rows;
  else input.type = options.type || 'text';
  input.value = initial ?? '';
  if (options.lang) input.lang = options.lang;
  if (options.className) input.className = options.className;
  if (options.required) input.required = true;
  if (options.readOnly) input.readOnly = true;
  input.addEventListener('input', () => {
    setter(input.value);
    if (options.markDirty !== false) dirty(input);
  });
  input.addEventListener('blur', () => { if (edits.input === input) edits.input = null; });
  frame.append(input);
  return frame;
}

function selection(label, choices, current, setter, markDirty = true) {
  const frame = element('label', 'field');
  frame.append(element('span', 'field-label', label));
  const select = element('select');
  for (const [id, label] of Object.entries(choices)) {
    const option = element('option', '', label);
    option.value = id;
    select.append(option);
  }
  select.value = current;
  select.addEventListener('change', () => {
    setter(select.value);
    if (markDirty) dirty();
  });
  frame.append(select);
  return frame;
}

function fieldHint(field, text) {
  const hint = element('p', 'hint field-hint', text);
  hint.id = 'field-hint-' + ++hintCount;
  field.querySelector('input, select, textarea').setAttribute('aria-describedby', hint.id);
  return stack('field-with-hint', field, hint);
}

function publicationField(initial, setter) {
  const current = Object.hasOwn(publicationStatuses, initial) ? initial : 'draft';
  const control = selection('在网站上显示', publicationStatuses, current, value => {
    setter(value);
    frame.querySelector('.field-hint').textContent = publicationHints[value];
  });
  const frame = fieldHint(control, publicationHints[current]);
  return frame;
}

function optionChoices(options) {
  return Object.fromEntries(options.map(({ id, zh, en }) => [id, zh.trim() || en.trim() || '未命名选项']));
}

function editorHeading(title, extra) {
  const heading = stack('editor-heading', element('h2', '', title));
  if (extra) heading.append(extra);
  editor.append(heading);
}

function renderCopy() {
  const [name, keys] = selectedGroup() || ['全站文案', []];
  editorHeading(name);
  const results = stack('copy-list');
  const searchLabel = element('label', 'field copy-search');
  const search = element('input');
  search.type = 'search';
  search.placeholder = '搜索这一组文案';
  search.setAttribute('aria-label', '搜索这一组文案');
  searchLabel.append(search);
  function fillResults() {
    const query = search.value.trim().toLowerCase();
    const matches = keys.filter(key =>
      [key, ...languages.map(lang => state.workspace.copy[lang][key])].some(text => String(text).toLowerCase().includes(query)),
    );
    results.replaceChildren();
    for (const key of matches) {
      const area = stack('copy-entry', element('h3', '', key));
      const token = key === 'nav.homeLabel' ? '{name}' : key.endsWith('.countSingular') || key.endsWith('.countPlural') ? '{count}' : '';
      if (token) area.append(element('p', 'copy-hint', '请保留 ' + token + '。'));
      const pair = stack('pair');
      for (const lang of languages) {
        const value = state.workspace.copy[lang][key];
        const lettersPerLine = lang === 'zh' ? 22 : 38;
        const rows = value.length <= lettersPerLine ? 1 : Math.min(8, Math.max(3, Math.ceil(value.length / lettersPerLine)));
        pair.append(field(languageNames[lang], value, next => {
          state.workspace.copy[lang][key] = next;
        }, { rows, lang }));
      }
      area.append(pair);
      results.append(area);
    }
    if (!matches.length) results.append(element('p', 'empty', '没有匹配的文案。'));
  }
  search.addEventListener('input', fillResults);
  fillResults();
  editor.append(searchLabel, results);
}

function editLanguages(pane) {
  const group = stack('language-switch');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', '编辑语言');
  for (const lang of languages) {
    const switcher = button(languageNames[lang], () => {
      state.language[pane] = lang;
      renderEditor();
      editor.querySelector('[data-lang="' + lang + '"]').focus();
    });
    switcher.dataset.lang = lang;
    switcher.setAttribute('aria-pressed', String(state.language[pane] === lang));
    group.append(switcher);
  }
  return group;
}

function sharedProjectDraft(slug, lang, order) {
  const { categories, statuses } = state.workspace.projectOptions;
  return {
    language: lang, translationKey: slug, slug, title: '', teaser: '', summary: '',
    category: categories[0].id, status: (statuses.find(item => item.id === 'in-progress') || statuses[0]).id,
    order, period: '', years: [newDate().slice(0, 4)], role: '',
    updated: newDate(), disclosure: 'private', publicationStatus: 'draft', sections: [], links: [], evidence: [],
    iconPosition: '',
  };
}

function ensureProject(pair, slug, lang) {
  if (pair[lang]) return pair[lang];
  const other = pair[lang === 'zh' ? 'en' : 'zh'];
  const draft = sharedProjectDraft(slug, lang, other.order);
  for (const key of ['category', 'status', 'years', 'iconPosition', 'icon']) draft[key] = other[key];
  draft.links = other.links.map(link => ({ label: '', url: link.url }));
  state.workspace.projects[lang].push(draft);
  pair[lang] = draft;
  return draft;
}

function assetUpload(label, accept, setter) {
  const wrapper = element('label', 'file-field');
  const input = element('input', 'file-input');
  input.type = 'file';
  input.accept = accept;
  wrapper.append(element('span', '', label), input);
  input.addEventListener('change', () => {
    const file = input.files[0];
    if (!file) return;
    void run('正在保存素材…', async () => {
      const uploaded = await request('/api/asset?name=' + encodeURIComponent(file.name), 'POST', file, file.type || 'application/octet-stream');
      setter(uploaded);
      dirty();
      renderEditor();
      notify('素材已加入草稿。');
    });
  });
  return wrapper;
}

function imageEditor(label, current, setter, upload) {
  let alt = current?.alt || '';
  const controls = [assetUpload(upload, '.jpg,.jpeg,.png,.webp,.avif', value => setter({
    src: value.src,
    width: value.width,
    height: value.height,
    alt,
  }))];
  if (current) {
    controls.unshift(element('p', 'asset-path', current.src), field('替代文字', current.alt, value => {
      alt = value;
      setter({ ...current, alt: value });
    }));
    controls.push(button('移除素材', () => {
      setter(undefined);
      dirty();
      renderEditor();
    }, 'subtle'));
  }
  return section(label, ...controls);
}

function arrayEditor(label, records, settings) {
  const root = section(label);
  for (const [index, record] of records.entries()) {
    const group = stack('record-fields', ...settings.fields(record, index));
    group.append(button('移除这项', () => {
      settings.remove(index);
      dirty();
      renderEditor();
    }, 'subtle'));
    root.append(group);
  }
  root.append(button(settings.addLabel, () => {
    settings.add();
    dirty();
    renderEditor();
  }, 'outline'));
  return root;
}

function renderProject() {
  const slug = state.selected.projects;
  const manageOptions = button('管理分类与进度', editProjectOptions, 'outline manage-options');
  if (!slug) {
    editorHeading('项目档案');
    editor.append(element('p', 'empty', '从左侧新建项目。'), manageOptions);
    return;
  }
  const lang = state.language.projects;
  const pair = slugProjects(slug);
  const current = pair[lang];
  const reference = current || pair[lang === 'zh' ? 'en' : 'zh'];
  const title = current?.title || reference.title || slug;
  editorHeading(title, recordActions('projects', slug, title));
  editor.append(element('p', 'record-id', slug));

  function updateShared(key, value) {
    for (const project of Object.values(pair)) {
      if (project) {
        project[key] = structuredClone(value);
        project.updated = newDate();
      }
    }
  }

  const workflow = publicationField(reference.publicationStatus, value => {
    if (value === 'published') {
      for (const locale of languages) ensureProject(pair, slug, locale);
    }
    updateShared('publicationStatus', value);
    updateShared('disclosure', value === 'published' ? 'public' : 'private');
  });
  if (!current) {
    editor.append(section('翻译', element('p', 'empty', '这个语言版本还没有草稿。'), button(lang === 'zh' ? '新增中文稿' : '新增英文稿', () => {
      ensureProject(pair, slug, lang);
      dirty();
      renderEditor();
    }, 'outline')), manageOptions);
    return;
  }
  function update(key, value) {
    current[key] = value;
    current.updated = newDate();
  }
  const general = stack('field-grid',
    field('项目名称', current.title, value => update('title', value), { lang }),
    field('时间范围', current.period, value => update('period', value), { lang }),
    field('我在项目中的角色', current.role, value => update('role', value), { lang }),
    field('项目卡片上的一句话介绍', current.teaser, value => update('teaser', value), { lang }),
  );
  const { categories, statuses } = state.workspace.projectOptions;
  const metadata = stack('field-grid',
    selection('项目分类', optionChoices(categories), current.category, value => updateShared('category', value)),
    selection('项目进度', optionChoices(statuses), current.status, value => updateShared('status', value)),
    fieldHint(field('项目列表顺序', current.order, value => updateShared('order', value === '' ? current.order : Number(value)), { type: 'number' }), '数字越小，项目越靠前。'),
    fieldHint(field('项目年份', current.years.join(', '), value => updateShared('years', value.split(/[,，\s]+/u).map(item => item.trim()).filter(Boolean))), '有多个年份时用逗号隔开，例如 2024, 2025。'),
  );
  const content = arrayEditor('详细内容', current.sections, {
    fields(item) {
      return [
        stack('field-grid', field('小节标题', item.title, value => { item.title = value; }, { lang }),
          fieldHint(field('小节链接名称', item.id, value => { item.id = value; }), '用于从目录直接跳到这个小节。')),
        field('正文段落', item.paragraphs.join('\n\n'), value => {
          item.paragraphs = value.split(/\n\s*\n/).map(paragraph => paragraph.trim()).filter(Boolean);
        }, { rows: 4, lang }),
      ];
    },
    addLabel: '新增小节',
    add() {
      let number = current.sections.length + 1;
      while (current.sections.some(item => item.id === 'section-' + number)) number++;
      current.sections.push({ id: 'section-' + number, title: '', paragraphs: [] });
    },
    remove(index) { current.sections.splice(index, 1); },
  });
  const links = arrayEditor('项目链接', current.links, {
    fields(item, index) {
      return [stack('field-grid', field('链接名称', item.label, value => { item.label = value; }, { lang }),
        field('链接地址（中英共用）', item.url, value => {
          for (const project of Object.values(pair)) if (project?.links[index]) project.links[index].url = value;
        }, { type: 'url' }))];
    },
    addLabel: '新增链接',
    add() { for (const project of Object.values(pair)) project?.links.push({ label: '', url: '' }); },
    remove(index) { for (const project of Object.values(pair)) project?.links.splice(index, 1); },
  });
  const evidence = arrayEditor('资料与成果', current.evidence, {
    fields(item) {
      return [stack('field-grid',
        field('名称', item.label, value => { item.label = value; }, { lang }),
        field('说明', item.value, value => { item.value = value; }, { lang }))];
    },
    addLabel: '新增资料',
    add() { current.evidence.push({ label: '', value: '' }); },
    remove(index) { current.evidence.splice(index, 1); },
  });
  editor.append(
    section('基本信息', general, field('项目简介', current.summary, value => update('summary', value), { rows: 3, lang })),
    section('分类、进度与发布', stack('editor-tools', manageOptions), metadata, workflow),
    content, links, evidence,
    imageEditor('作品配图', current.image, value => update('image', value), '上传作品配图'),
    imageEditor('项目图标（中英共用）', current.icon, value => updateShared('icon', value), '上传项目图标'),
  );
}

function frontmatter(raw) {
  const text = raw.replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '');
  const match = /^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(text);
  return match ? { lines: match[1].split('\n'), body: text.slice(match[0].length) } : { lines: [], body: text };
}

function scalar(lines, key) {
  const line = lines.find(value => value.startsWith(key + ':'));
  if (!line) return '';
  const value = line.slice(key.length + 1).trim();
  if (value.startsWith('"')) {
    try { return JSON.parse(value) || ''; } catch { return value; }
  }
  if (value.startsWith("'") && value.endsWith("'")) return value.slice(1, -1).replaceAll("''", "'");
  return value;
}

function fieldObject(lines, key) {
  const value = scalar(lines, key);
  if (value.startsWith('{')) {
    try { return JSON.parse(value); } catch { return null; }
  }
  const start = lines.findIndex(line => line.startsWith(key + ':'));
  if (start < 0 || value) return null;
  const nested = [];
  for (const line of lines.slice(start + 1)) {
    if (!/^\s+/.test(line)) break;
    nested.push(line.trimStart());
  }
  const src = scalar(nested, 'src');
  if (!src) return null;
  return key === 'image'
    ? { src, alt: scalar(nested, 'alt'), width: Number(scalar(nested, 'width')), height: Number(scalar(nested, 'height')) }
    : { src, type: scalar(nested, 'type') };
}

function noteText(lines, body) {
  return '---\n' + lines.join('\n') + '\n---\n' + body;
}

function patchNote(raw, updates) {
  const { lines, body } = frontmatter(raw);
  for (const [key, value] of Object.entries(updates)) {
    const found = lines.findIndex(line => line.startsWith(key + ':'));
    const next = value === undefined ? [] : [key + ': ' + JSON.stringify(value)];
    if (found < 0) {
      lines.push(...next);
    } else {
      let end = found + 1;
      while (end < lines.length && /^[ \t]+\S/.test(lines[end])) end++;
      lines.splice(found, end - found, ...next);
    }
  }
  return noteText(lines, body);
}

function newNote(slug, lang, kind = 'article') {
  return patchNote('\n', {
    language: lang, translationKey: slug, slug, title: '', summary: '', kind,
    publicationStatus: 'draft', disclosure: 'private', publishedAt: newDate(),
  });
}

function renderNote() {
  const slug = state.selected.notes;
  if (!slug) {
    editorHeading('文章与作品');
    editor.append(element('p', 'empty', '从左侧新建文章或多媒体作品。'));
    return;
  }
  const lang = state.language.notes;
  const records = state.workspace.notes[lang];
  const text = Object.hasOwn(records, slug) ? records[slug] : newNote(slug, lang);
  const parsed = frontmatter(text);
  const title = scalar(parsed.lines, 'title') || noteSlugs().get(slug) || slug;
  editorHeading(title, recordActions('notes', slug, title));
  editor.append(element('p', 'record-id', slug));

  function updateText(update) {
    records[slug] = update(Object.hasOwn(records, slug) ? records[slug] : text);
  }

  function updateBoth(fields) {
    for (const locale of languages) {
      const notes = state.workspace.notes[locale];
      const existing = Object.hasOwn(notes, slug) ? notes[slug] : newNote(slug, locale);
      notes[slug] = patchNote(existing, fields);
    }
  }

  const workflow = publicationField(scalar(parsed.lines, 'publicationStatus'), value => {
    updateBoth({ publicationStatus: value, disclosure: value === 'published' ? 'public' : 'private' });
  });
  const importInput = element('input', 'file-input');
  importInput.type = 'file';
  importInput.accept = '.md,.markdown,text/markdown';
  const importLabel = element('label', 'file-field');
  importLabel.append(element('span', '', '导入 Markdown'), importInput);
  importInput.addEventListener('change', () => {
    const file = importInput.files[0];
    if (!file) return;
    void run('正在导入…', async () => {
      const loaded = (await file.text()).replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '');
      const imported = frontmatter(loaded);
      const original = frontmatter(records[slug] || text);
      const source = imported.lines.length ? loaded : noteText(original.lines, '\n' + loaded);
      const inputFields = frontmatter(source).lines;
      const kind = scalar(inputFields, 'kind');
      records[slug] = patchNote(source, {
        language: lang, translationKey: slug, slug,
        publicationStatus: scalar(original.lines, 'publicationStatus') || 'draft',
        disclosure: scalar(original.lines, 'disclosure') || 'private',
        kind: kind === 'multimedia' || kind === 'media' ? 'media' : 'article',
        publishedAt: scalar(inputFields, 'publishedAt').slice(0, 10) || newDate(),
      });
      dirty();
      renderEditor();
      notify(lang === 'zh' ? '已导入中文草稿。' : '已导入英文草稿。');
    });
  });

  const tools = stack('editor-tools', importLabel, button(state.rawNote ? '返回编辑' : '查看源文件', () => {
    state.rawNote = !state.rawNote;
    renderEditor();
  }, 'outline'));
  if (state.rawNote) {
    editor.append(tools, field('Markdown 源文件', text, value => { records[slug] = value; }, {
      rows: 20, lang, className: 'markdown',
    }));
    return;
  }

  const kind = scalar(parsed.lines, 'kind') || 'article';
  const metadata = stack('field-grid',
    selection('类型', { article: '文章', media: '多媒体' }, kind, value => updateBoth({ kind: value })),
    field('发布日期', scalar(parsed.lines, 'publishedAt'), value => updateBoth({ publishedAt: value }), { type: 'date' }),
  );
  const body = field('正文（Markdown）', parsed.body.replace(/^\n/, ''), value => {
    updateText(raw => noteText(frontmatter(raw).lines, '\n' + value));
  }, { rows: 14, lang, className: 'markdown' });
  const lineBreaks = fieldHint(selection('正文换行', { standard: 'Markdown 默认', preserve: '保留手动换行' },
    scalar(parsed.lines, 'preserveLineBreaks') === 'true' ? 'preserve' : 'standard', value => {
      updateText(raw => patchNote(raw, { preserveLineBreaks: value === 'preserve' ? true : undefined }));
    }), '写诗或歌词时可以保留每一行。空行仍用来分段，此设置只影响当前语言。');
  const media = fieldObject(parsed.lines, 'media');
  const mediaSection = section('音频与视频', assetUpload('上传音频或视频', '.mp4,.mp3,.webm,.ogg', value => {
    updateText(raw => patchNote(raw, { media: { src: value.src, type: value.type } }));
    updateBoth({ kind: 'media' });
  }));
  if (media) {
    mediaSection.append(element('p', 'asset-path', media.src), button('移除媒体', () => {
      updateText(raw => patchNote(raw, { media: undefined }));
      dirty();
      renderEditor();
    }, 'subtle'));
  }
  editor.append(
    section('作品信息',
      field('标题', scalar(parsed.lines, 'title'), value => updateText(raw => patchNote(raw, { title: value })), { lang }),
      field('摘要', scalar(parsed.lines, 'summary'), value => updateText(raw => patchNote(raw, { summary: value })), { rows: 3, lang }),
      metadata, workflow),
    section('写作', tools, lineBreaks, body),
    imageEditor('作品配图', fieldObject(parsed.lines, 'image'), value => {
      updateText(raw => patchNote(raw, { image: value }));
    }, '上传作品配图'),
    mediaSection,
  );
}

function openDialog(title, ...children) {
  const heading = element('h2', '', title);
  heading.id = 'dialog-title';
  const dismiss = button('关闭', () => dialog.close(), 'subtle');
  dialogContent.replaceChildren(stack('dialog-heading', heading, dismiss), ...children);
  if (dialog.open) dismiss.focus();
  else dialog.showModal();
}

function recordActions(pane, slug, title) {
  const label = pane === 'projects' ? '删除项目' : '删除作品';
  return stack('record-actions', editLanguages(pane), button(label, () => confirmRecordRemoval(pane, slug, title, label), 'outline danger'));
}

function confirmRecordRemoval(pane, slug, title, label) {
  const isProject = pane === 'projects';
  const featured = state.workspace.pageLayout?.[isProject ? 'featuredProjects' : 'featuredNotes'];
  const featuredIndex = featured?.indexOf(slug) ?? -1;
  const remove = button('确认' + label, () => {
    if (isProject) {
      for (const lang of languages) {
        state.workspace.projects[lang] = state.workspace.projects[lang].filter(project => project.slug !== slug);
      }
    } else {
      for (const lang of languages) delete state.workspace.notes[lang][slug];
    }
    if (featuredIndex >= 0) featured.splice(featuredIndex, 1);
    state.rawNote = false;
    dialog.close();
    dirty();
    render();
    (library.querySelector('.index-items [aria-current]') || library.querySelector('.index-add'))?.focus();
    notify('已从当前草稿移除「' + title + '」。保存草稿后会记录这次修改。');
  }, 'outline danger');
  openDialog(label + '「' + title + '」？',
    element('p', 'hint', '中英文内容会一起从当前草稿移除。' + (featuredIndex >= 0 ? '这条记录也会从首页精选移出。' : '')),
    element('p', 'hint', '可以用顶栏的「撤销」恢复。网站会在下一次同步后更新。'),
    stack('dialog-actions', remove));
}

function editProjectOptions() {
  const projectOptions = structuredClone(state.workspace.projectOptions);
  const projects = languages.flatMap(lang => state.workspace.projects[lang]);
  const replacements = { categories: new Map(), statuses: new Map() };
  const groups = stack('option-groups');
  groups.setAttribute('role', 'group');
  groups.setAttribute('aria-label', '要管理的选项');
  const form = element('form', 'option-form');
  form.noValidate = true;
  const rows = stack('option-rows');
  const error = element('p', 'form-error');
  error.setAttribute('role', 'alert');
  let active = 'categories';
  let removeId = '';

  for (const [key, { label }] of Object.entries(projectOptionGroups)) {
    const tab = button('项目' + label, () => {
      active = key;
      removeId = '';
      renderOptions();
    }, 'outline');
    tab.dataset.group = key;
    groups.append(tab);
  }

  function renderOptions() {
    for (const tab of groups.children) tab.setAttribute('aria-pressed', String(tab.dataset.group === active));
    const options = projectOptions[active];
    const { label, field: property } = projectOptionGroups[active];
    const assigned = replacements[active];
    apply.disabled = Boolean(removeId);
    add.textContent = '添加' + label;
    rows.replaceChildren();
    for (const [index, option] of options.entries()) {
      const fields = languages.map(lang => field(lang === 'zh' ? '中文名称' : '英文名称', option[lang], value => {
        option[lang] = value;
        error.textContent = '';
      }, { lang, markDirty: false, required: true }));
      const remove = button('删除', () => {
        const used = new Set(projects.filter(project => (assigned.get(project[property]) ?? project[property]) === option.id)
          .map(project => project.slug)).size;
        if (!used) {
          options.splice(index, 1);
          removeId = '';
          renderOptions();
          add.focus();
          return;
        }
        removeId = option.id;
        renderOptions();
        rows.querySelector('select').focus();
      }, 'subtle');
      remove.setAttribute('aria-label', '删除第 ' + (index + 1) + ' 个' + label + '选项');
      remove.disabled = options.length === 1;
      const row = stack('option-row', stack('option-fields', ...fields, remove));
      if (removeId === option.id) {
        const newChoices = optionChoices(options.filter(item => item.id !== option.id));
        let replacement = '';
        const confirm = button('替换并删除', () => {
          for (const [source, target] of assigned) if (target === option.id) assigned.set(source, replacement);
          assigned.set(option.id, replacement);
          options.splice(index, 1);
          removeId = '';
          renderOptions();
          add.focus();
        }, 'outline');
        confirm.disabled = true;
        const replacementField = selection('把这些项目改为', { '': '请选择', ...newChoices }, '', value => {
          replacement = value;
          confirm.disabled = !value;
        }, false);
        const cancel = button('取消删除', () => {
          removeId = '';
          renderOptions();
          rows.children[index].querySelector('button').focus();
        }, 'subtle');
        row.append(stack('option-replacement', element('p', 'hint', '有项目正在使用这个选项，请先为它们选一个替换项。'),
          replacementField, stack('option-actions', cancel, confirm)));
      }
      rows.append(row);
    }
  }

  const add = button('', () => {
    const { field } = projectOptionGroups[active];
    projectOptions[active].push({ id: field + '-' + crypto.randomUUID(), zh: '', en: '' });
    removeId = '';
    renderOptions();
    rows.lastElementChild.querySelector('input').focus();
  }, 'outline');
  const apply = element('button', 'primary', '应用到草稿');
  apply.type = 'submit';
  form.append(element('p', 'hint', '选项供所有项目使用。至少保留一个分类和一个进度。'), groups, rows,
    error, stack('option-actions option-footer', add, apply));
  form.addEventListener('submit', event => {
    event.preventDefault();
    for (const [group, options] of Object.entries(projectOptions)) {
      for (const [index, option] of options.entries()) {
        for (const lang of languages) option[lang] = option[lang].trim();
        const missing = languages.findIndex(lang => !option[lang]);
        if (missing === -1) continue;
        active = group;
        removeId = '';
        renderOptions();
        error.textContent = '请填写每个选项的中文和英文名称。';
        rows.children[index].querySelectorAll('input')[missing].focus();
        return;
      }
    }
    let changed = JSON.stringify(projectOptions) !== JSON.stringify(state.workspace.projectOptions);
    for (const [group, { field }] of Object.entries(projectOptionGroups)) {
      const assigned = replacements[group];
      for (const project of projects) {
        const replacement = assigned.get(project[field]);
        if (!replacement) continue;
        project[field] = replacement;
        project.updated = newDate();
        changed = true;
      }
    }
    dialog.close();
    if (!changed) return;
    state.workspace.projectOptions = projectOptions;
    dirty();
    renderEditor();
    editor.querySelector('.manage-options')?.focus();
    notify('选项已应用到草稿。点击「保存草稿」留在本机。');
  });
  renderOptions();
  openDialog('管理分类与进度', form);
}

function newEntry(isProject) {
  const form = element('form', 'dialog-form');
  const label = element('label', 'field');
  const input = element('input');
  input.name = 'slug';
  input.required = true;
  input.pattern = '[a-z0-9]+(?:-[a-z0-9]+)*';
  input.placeholder = 'my-new-work';
  input.autocomplete = 'off';
  label.append(element('span', 'field-label', '网址末尾的名称'), input);
  const validation = element('p', 'form-error');
  validation.setAttribute('role', 'status');
  const submit = element('button', 'primary', '创建草稿');
  submit.type = 'submit';
  form.append(label, element('p', 'hint', '例如 my-new-work，可以使用小写字母、数字和短横线。'), validation, stack('dialog-actions', submit));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const slug = input.value.trim();
    const rows = isProject ? projectSlugs() : noteSlugs();
    if (!slugPattern.test(slug) || rows.has(slug)) {
      validation.textContent = rows.has(slug) ? '这个网址名称已被使用。' : '请用小写字母、数字和短横线填写网址名称。';
      return;
    }
    const pane = isProject ? 'projects' : 'notes';
    if (isProject) {
      const order = Math.max(0, ...state.workspace.projects.zh.map(item => item.order), ...state.workspace.projects.en.map(item => item.order)) + 1;
      for (const lang of languages) state.workspace.projects[lang].push(sharedProjectDraft(slug, lang, order));
    } else {
      for (const lang of languages) state.workspace.notes[lang][slug] = newNote(slug, lang);
    }
    state.selected[pane] = slug;
    state.language[pane] = 'zh';
    state.rawNote = false;
    dirty();
    dialog.close();
    selectPane(pane);
  });
  openDialog(isProject ? '新建项目' : '新建作品', form);
}

const renderResume = createResumeEditor({
  element, stack, button, field, fieldHint, selection, dirty, rerender: renderEditor,
  uploadPdf(file, apply) {
    void run('正在上传简历…', async () => {
      const upload = await request('/api/resume/upload?name=' + encodeURIComponent(file.name), 'POST', file, 'application/pdf');
      apply(upload);
      dirty();
      renderEditor();
      notify('PDF 已添加到简历草稿。');
    });
  },
  uploadPortraits(files, apply) {
    void run('正在上传肖像…', async () => {
      const failures = [];
      let added = 0;
      for (const file of files) {
        try {
          const portrait = await request('/api/resume/portrait?name=' + encodeURIComponent(file.name), 'POST', file,
            'application/octet-stream');
          if (apply(portrait)) added += 1;
        } catch (error) {
          failures.push(file.name + '（' + error.message + '）');
        }
      }
      dirty();
      renderEditor();
      const result = added ? '已添加 ' + added + ' 张肖像。' : '没有新增肖像。';
      notify(failures.length ? result + ' 上传失败的文件有 ' + failures.join('、') : result, Boolean(failures.length));
    }).then(() => document.getElementById('resume-portrait-library')?.focus());
  },
  renderPdf(lang, content, portraitId, show) {
    void run('正在生成简历 PDF…', async () => {
      show(await request('/api/resume/render', 'POST', { lang, content, portraitId }));
      renderEditor();
      notify('简历 PDF 已生成，可以下载检查。');
    }).then(() => document.querySelector('#resume-preview-' + lang + ' a')?.focus());
  },
});

const renderPageBuilder = createPageBuilder({
  element, stack, button, field, selection, dirty, rerender: renderEditor,
  renderResume,
  noteInfo(markdown) {
    const { lines } = frontmatter(markdown);
    return Object.fromEntries(['title', 'publicationStatus', 'disclosure'].map(key => [key, scalar(lines, key)]));
  },
  confirmRemoval(label, remove) {
    const confirm = button('删除模块', () => {
      dialog.close();
      remove();
    }, 'primary');
    openDialog('删除「' + label + '」？', element('p', 'hint', '如果以后还想展示这段内容，可以先关闭显示。'),
      stack('dialog-actions', confirm));
  },
});

function renderEditor() {
  editor.replaceChildren();
  const renderPane = {
    pages() {
      editorHeading(state.page === 'home' ? '首页' : '个人档案');
      if (state.workspace.pageLayout) editor.append(renderPageBuilder(state.page, state.workspace));
      else editor.append(element('p', 'hint', '页面布局需要新版工作台服务。'));
    },
    copy: renderCopy, projects: renderProject, notes: renderNote,
  };
  if (state.workspace) renderPane[state.pane]();
}

function renderRelease() {
  release.replaceChildren(element('h2', '', '发布'));
  if (!state.workspace) return;
  const candidate = state.workspace.candidate;
  const current = candidate?.revision === state.workspace.revision && !state.dirty;
  const approved = current && Boolean(candidate.approved);
  let stage = '还没有网站预览';
  if (candidate) {
    if (!current) stage = '草稿有新修改，请重新生成预览。';
    else if (candidate.syncedAt) stage = '已同步到服务器';
    else stage = approved ? '已确认，可以同步到服务器。' : '请打开预览，检查网站内容。';
  }
  release.append(element('p', 'release-state', stage));
  if (candidate?.projects?.zh && candidate?.notes?.zh) {
    const scope = candidate.projects.zh.length + ' 个公开项目，' + candidate.notes.zh.length + ' 篇公开作品';
    release.append(element('p', 'release-state', scope));
  }
  if (candidate?.previewUrl) {
    const url = new URL(candidate.previewUrl, location.href);
    if (url.origin === location.origin || (url.protocol === 'http:' && url.hostname === '127.0.0.1')) {
      const anchor = element('a', 'preview-link', '打开网站预览');
      anchor.href = url.href;
      anchor.target = '_blank';
      anchor.rel = 'noopener';
      release.append(anchor);
    }
  }
  if (approved) {
    const archive = element('a', 'preview-link', '下载已确认的发布包');
    archive.href = '/api/download?id=' + encodeURIComponent(candidate.id);
    release.append(archive);
  }

  const preview = button('生成网站预览', () => void run('正在生成网站预览…', async () => {
    await saveChanges();
    state.workspace.candidate = await request('/api/preview', 'POST', { revision: state.workspace.revision });
    notify('网站预览已生成。');
  }), 'outline');
  preview.disabled = Boolean(state.busy);
  release.append(preview);

  const approve = button('确认这版内容', () => void run('正在确认这版内容…', async () => {
    state.workspace.candidate = await request('/api/approve', 'POST', { id: candidate.id, sha256: candidate.sha256 });
    notify('已确认这版内容，可以同步到服务器。');
  }), 'outline');
  approve.disabled = Boolean(state.busy) || !current || approved;
  release.append(approve);

  const sync = button('同步到服务器', () => askSync(candidate), 'primary');
  sync.disabled = Boolean(state.busy) || !approved || Boolean(candidate?.syncedAt);
  release.append(sync);
}

function askSync(candidate) {
  const details = element('p', '', '将确认的公开内容发布到 stefanpao.com。');
  const digest = element('p', 'record-id', candidate.sha256);
  const submit = button('确认同步', () => {
    dialog.close();
    void run('正在同步到服务器…', async () => {
      await request('/api/sync', 'POST', { id: candidate.id, sha256: candidate.sha256 });
      const workspace = await request('/api/workspace');
      adopt(workspace, workspace.revision === state.workspace.revision);
      notify('已同步到 stefanpao.com。');
    });
  }, 'primary');
  openDialog('同步这版公开内容', details, digest, stack('dialog-actions', submit));
}

function render() {
  renderLibrary();
  renderEditor();
  refreshControls();
}

saveButton.addEventListener('click', () => void run('正在保存…', async () => {
  await saveChanges();
  notify('草稿已保存到本机。');
}));

undoButton.addEventListener('click', () => restoreEdit(edits.undo, edits.redo, '已撤销最近的编辑。'));
redoButton.addEventListener('click', () => restoreEdit(edits.redo, edits.undo, '已重做这次编辑。'));

function renderHistoryList(list, status) {
  const records = state.workspace.history || [];
  list.replaceChildren();
  for (const record of records) {
    const revision = typeof record === 'string' ? record : record.revision;
    const savedAt = typeof record === 'string' ? null : record.savedAt;
    const date = savedAt ? new Date(savedAt) : null;
    const label = date && !Number.isNaN(date.valueOf()) ? historyDate.format(date) : revision.slice(0, 12);
    const summary = stack('history-item', stack('history-caption',
      element('span', '', label),
      element('code', '', revision.slice(0, 12)),
    ));
    const restore = button('恢复', () => {
      if (state.dirty && !window.confirm('当前修改尚未保存。恢复这份版本？')) return;
      dialog.close();
      void run('正在恢复草稿…', async () => {
        adopt(await request('/api/restore', 'POST', { revision, currentRevision: state.workspace.revision }));
        notify('已恢复这份草稿。');
      });
    }, 'outline');
    const current = revision === state.workspace.revision;
    if (current) summary.append(element('span', 'hint', '当前版本'));
    else {
      const remove = button('删除', () => confirmHistoryRemoval(revision, label, list, status, summary), 'outline danger');
      summary.append(stack('history-actions', restore, remove));
    }
    list.append(summary);
  }
  if (!records.length) list.append(element('p', 'empty', '保存后可在这里查看草稿版本。'));
}

function openHistory() {
  const list = stack('history-list');
  const status = element('p', 'hint history-status');
  status.setAttribute('role', 'status');
  renderHistoryList(list, status);
  openDialog('版本历史', list, status);
}

function confirmHistoryRemoval(revision, label, list, status, row) {
  const heading = element('h2', '', '删除历史版本？');
  heading.id = 'history-confirmation-title';
  const description = element('p', 'hint', '删除后将无法再通过版本历史恢复这个版本。');
  description.id = 'history-confirmation-description';
  const errorMessage = element('p', 'form-error');
  errorMessage.setAttribute('role', 'alert');
  const cancel = button('取消', () => historyConfirmation.close(), 'subtle');
  cancel.autofocus = true;
  const remove = button('永久删除', () => {
    void run('正在删除历史版本…', async () => {
      cancel.disabled = remove.disabled = true;
      remove.textContent = '正在删除…';
      errorMessage.textContent = '';
      let result;
      try {
        result = await request('/api/history', 'DELETE', { revision, currentRevision: state.workspace.revision });
      } catch (error) {
        errorMessage.textContent = error.message || '删除失败，请重试。';
        cancel.disabled = remove.disabled = false;
        remove.textContent = '永久删除';
        cancel.focus();
        return;
      }
      const scrollTop = dialog.scrollTop;
      const index = Array.from(list.children).indexOf(row);
      state.workspace.history = result.history;
      historyConfirmation.close();
      renderHistoryList(list, status);
      status.textContent = '已删除历史版本。';
      dialog.scrollTop = scrollTop;
      const next = list.children[index]?.querySelector('.danger') || list.children[index - 1]?.querySelector('.danger');
      (next || dialogContent.querySelector('.dialog-heading button')).focus({ preventScroll: true });
    });
  }, 'outline danger');
  historyConfirmation.replaceChildren(stack('dialog-heading', heading), element('p', '', label),
    element('p', 'record-id', revision.slice(0, 12)), description, errorMessage,
    stack('dialog-actions history-actions', cancel, remove));
  historyConfirmation.showModal();
}

historyConfirmation.addEventListener('cancel', event => {
  if (state.busy) event.preventDefault();
});
historyButton.addEventListener('click', openHistory);

window.addEventListener('beforeunload', event => {
  if (state.dirty) {
    event.preventDefault();
    event.returnValue = '';
  }
});

void run('正在读取草稿…', async () => {
  adopt(await request('/api/workspace'));
});
