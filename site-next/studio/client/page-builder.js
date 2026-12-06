const languages = { zh: '中文', en: 'English' };
const profileModules = {
  approach: { name: '我怎么做项目', fields: [
    ['profile.approachTitle', '模块标题'], ['profile.approach', '正文', 3], ['profile.education', '教育背景'],
  ] },
  contact: { name: '联系与简历', fields: [
    ['profile.contactLink', '顶部按钮文字'], ['profile.resumeChinese', '中文简历链接文字'], ['profile.resumeEnglish', '英文简历链接文字'],
  ] },
  timeline: { name: '时间线', fields: [['profile.timeline', '时间线标题']] },
  now: { name: '近况', fields: [['profile.now', '模块标题'], ['profile.nowText', '正文', 3]] },
  privacy: { name: '隐私与数据', fields: [
    ['profile.privacyTitle', '模块标题'], ['profile.privacyText', '隐私说明', 3], ['profile.analytics', '访问统计说明', 2],
  ] },
  colophon: { name: '制作与权利', fields: [
    ['profile.colophon', '模块标题'], ['profile.colophonText', '制作说明', 3], ['profile.rights', '版权说明', 3],
  ] },
  text: { name: '自定义文字' },
};
const homeModules = {
  featured: { name: '精选项目', fields: [['home.featured', '栏目标题'], ['home.allProjectsLink', '全部项目链接文字']] },
  notes: { name: '精选内容', fields: [['home.postsIntro', '栏目介绍', 3], ['home.postsLink', '全部内容链接文字']] },
};
const emptyText = () => ({ zh: '', en: '' });
const published = record => record.publicationStatus === 'published' && record.disclosure === 'public';

export function createPageBuilder({ element, stack, button, field, selection, dirty, rerender, confirmRemoval, noteInfo, renderResume }) {
  const expanded = new Set(['home-featured', 'home-notes', 'profile-timeline']);

  function change(focusKey, fallback) {
    dirty();
    rerender();
    const target = document.getElementById(focusKey);
    if (target && !target.disabled) target.focus();
    else if (fallback) document.getElementById(fallback)?.focus();
  }

  function bilingual(label, read, write, rows, id) {
    const group = element('fieldset', 'builder-fields');
    const inputs = Object.entries(languages).map(([lang, name]) =>
      field(name, read(lang), value => write(lang, value), { rows, lang }));
    if (id) inputs[0].querySelector('input, textarea').id = id;
    group.append(element('legend', '', label), stack('pair', ...inputs));
    return group;
  }

  function copyFields(copy, fields) {
    return fields.map(([key, label, rows]) =>
      bilingual(label, lang => copy[lang][key], (lang, value) => { copy[lang][key] = value; }, rows));
  }

  function editDetails(key, label, ...children) {
    const details = element('details', 'builder-details');
    const summary = element('summary', '', label);
    details.open = expanded.has(key);
    summary.addEventListener('click', () => {
      if (details.open) expanded.delete(key);
      else expanded.add(key);
    });
    details.addEventListener('toggle', () => {
      if (!details.isConnected) return;
      if (details.open) expanded.add(key);
      else expanded.delete(key);
    });
    details.append(summary, stack('builder-body', ...children));
    return details;
  }

  function card(id, title, note, controls, ...children) {
    const box = element('section', 'builder-card');
    const heading = element('h3', '', title);
    heading.id = id;
    heading.tabIndex = -1;
    box.setAttribute('aria-labelledby', id);
    box.append(stack('builder-bar', stack('builder-name', heading, ...(note ? [element('span', 'hint', note)] : [])), controls), ...children);
    return box;
  }

  function moveButtons(items, index, label, focusKey) {
    return [[-1, '上移'], [1, '下移']].map(([direction, action]) => {
      const destination = index + direction;
      const id = focusKey + (direction < 0 ? '-move-up' : '-move-down');
      const control = button(action, () => {
        [items[index], items[destination]] = [items[destination], items[index]];
        change(id, focusKey);
      }, 'subtle');
      control.id = id;
      control.disabled = destination < 0 || destination >= items.length;
      control.setAttribute('aria-label', action + label);
      return control;
    });
  }

  function picker(label, choices, actionLabel, add, id) {
    let picked = '';
    const addButton = button(actionLabel, () => add(picked), 'outline');
    addButton.disabled = true;
    const select = selection(label, { '': '请选择', ...choices }, '', value => {
      picked = value;
      addButton.disabled = !value;
    }, false);
    const input = select.querySelector('select');
    input.id = id;
    input.disabled = !Object.keys(choices).length;
    return stack('builder-picker', select, addButton);
  }

  function featuredEditor(records, featured, key, noun) {
    const titles = new Map(records.zh.map(record => [record.slug, record.title || record.slug]));
    for (const record of records.en) {
      if (!titles.has(record.slug)) titles.set(record.slug, record.title || record.slug);
    }
    const english = new Set(records.en.filter(published).map(record => record.slug));
    const publicSlugs = new Set(records.zh.filter(record => published(record) && english.has(record.slug)).map(record => record.slug));
    const pickerId = 'featured-' + key + '-picker';
    const list = element('ul', 'builder-list');
    for (const [index, slug] of featured.entries()) {
      const title = titles.get(slug) || slug;
      const focusKey = 'featured-' + key + '-item-' + slug;
      const name = element('span', '', title);
      name.id = focusKey;
      name.tabIndex = -1;
      const row = element('li', 'builder-list-row');
      const remove = button('移出', () => {
        featured.splice(index, 1);
        change(pickerId);
      }, 'subtle');
      remove.setAttribute('aria-label', '移出' + title);
      const caption = publicSlugs.has(slug) ? [] : [element('p', 'hint', noun + '公开后才会出现在首页。')];
      row.append(stack('builder-name', name, ...caption),
        stack('builder-actions', ...moveButtons(featured, index, title, focusKey), remove));
      list.append(row);
    }
    const choices = Object.fromEntries([...publicSlugs].filter(slug => !featured.includes(slug)).map(slug => [slug, titles.get(slug)]));
    const controls = picker('从公开' + noun + '中选择', choices, '加入精选', slug => {
      featured.push(slug);
      change('featured-' + key + '-item-' + slug);
    }, pickerId);
    const extras = featured.length ? [list] : [element('p', 'hint', '目前没有精选' + noun + '。')];
    if (!Object.keys(choices).length) extras.push(element('p', 'hint', '没有其他可加入的公开' + noun + '。'));
    return stack('builder-featured', ...extras, controls);
  }

  function renderHome(workspace) {
    const { copy, projects, notes, pageLayout: { homeSections, featuredProjects, featuredNotes, featuredNotesTitle } } = workspace;
    const noteRecords = Object.fromEntries(Object.entries(notes).map(([lang, entries]) => [lang,
      Object.entries(entries).map(([slug, markdown]) => ({ slug, ...noteInfo(markdown) }))]));
    const hidden = Object.keys(homeModules).filter(key => !homeSections.includes(key));
    const intro = card('home-intro', '首页开场', '', stack('builder-actions'), editDetails('home-intro', '编辑开场文案',
      ...copyFields(copy, [['home.intro', '开场介绍', 3], ['home.projectsLink', '项目按钮文字']])));
    return stack('page-builder', intro, element('h3', 'builder-subhead', '首页模块'),
      ...[...homeSections, ...hidden].map((key, index) => {
        const { name, fields } = homeModules[key];
        const showing = index < homeSections.length;
        const focusKey = 'home-' + key;
        const toggle = button(showing ? '隐藏' : '显示', () => {
          if (showing) homeSections.splice(index, 1);
          else {
            homeSections.push(key);
            expanded.add(focusKey);
          }
          change(focusKey);
        }, 'outline');
        toggle.setAttribute('aria-label', (showing ? '隐藏' : '显示') + name);
        const controls = stack('builder-actions', ...(showing ? moveButtons(homeSections, index, name, focusKey) : []), toggle);
        const featured = key === 'featured' ? [featuredEditor(projects, featuredProjects, 'project', '项目')] : [
          featuredEditor(noteRecords, featuredNotes, 'note', '内容'),
          bilingual('栏目标题', lang => featuredNotesTitle[lang], (lang, value) => { featuredNotesTitle[lang] = value; }),
        ];
        return card(focusKey, name, showing ? '' : '已隐藏', controls,
          editDetails(focusKey, '编辑' + name + '和文案', ...featured, ...copyFields(copy, fields)));
      }));
  }

  function timelineEditor(items) {
    const rows = items.map((item, index) => {
      const focusKey = 'timeline-item-' + item.id;
      const title = element('h4', '', item.date.zh.trim() || '新经历');
      title.id = focusKey;
      title.tabIndex = -1;
      const remove = button('删除', () => {
        items.splice(index, 1);
        const next = items[index] || items[index - 1];
        change(next ? 'timeline-item-' + next.id : 'add-timeline-item');
      }, 'subtle');
      remove.setAttribute('aria-label', '删除第 ' + (index + 1) + ' 条经历');
      return stack('builder-entry', stack('builder-bar', title, stack('builder-actions',
        ...moveButtons(items, index, '第 ' + (index + 1) + ' 条经历', focusKey), remove)),
      bilingual('日期或时间范围', lang => item.date[lang], (lang, value) => {
        if (item.date[lang] !== value) delete item.datetime;
        item.date[lang] = value;
        if (lang === 'zh') title.textContent = value.trim() || '新经历';
      }, undefined, focusKey + '-input'),
      bilingual('经历说明', lang => item.text[lang], (lang, value) => { item.text[lang] = value; }, 3));
    });
    const append = button('新增经历', () => {
      const id = 'event-' + crypto.randomUUID();
      items.push({ id, date: emptyText(), text: emptyText() });
      change('timeline-item-' + id + '-input');
    }, 'outline');
    append.id = 'add-timeline-item';
    return stack('builder-timeline', ...rows, append);
  }

  function renderProfile({ copy, pageLayout: { profileModules: modules }, resumes, resumePortraits }) {
    const choices = Object.fromEntries(Object.entries(profileModules).filter(([kind]) => kind === 'text' ||
      !modules.some(module => module.kind === kind)).map(([kind, { name }]) => [kind, name]));
    const add = picker('模块类型', choices, '添加模块', kind => {
      const module = { id: kind === 'text' ? 'text-' + crypto.randomUUID() : kind, kind, visible: true };
      if (kind === 'text') Object.assign(module, { title: emptyText(), body: emptyText() });
      if (kind === 'timeline') module.items = [];
      modules.push(module);
      expanded.add('profile-' + module.id);
      change('profile-' + module.id);
    }, 'profile-module-picker');
    const intro = card('profile-intro', '个人资料', '', stack('builder-actions'), editDetails('profile-intro', '编辑标题、简介和头像说明',
      ...copyFields(copy, [['profile.title', '页面标题'], ['profile.intro', '个人简介', 3],
        ['profile.projectsLink', '项目按钮文字'], ['profile.portraitAlt', '头像的替代文字']])));
    const resume = resumes ? [card('profile-resume', '个人简历', '', stack('builder-actions'),
      editDetails('profile-resume', '编辑或上传中英文简历', renderResume(resumes, resumePortraits)))] : [];
    const sections = modules.map((module, index) => {
      const { id, kind, visible } = module;
      const { name, fields } = profileModules[kind];
      const focusKey = 'profile-' + id;
      const toggle = button(visible ? '隐藏' : '显示', () => {
        module.visible = !visible;
        change(focusKey);
      }, 'outline');
      toggle.setAttribute('aria-label', (visible ? '隐藏' : '显示') + name);
      const remove = button('删除', () => confirmRemoval(module.title?.zh.trim() || name, () => {
        modules.splice(index, 1);
        expanded.delete(focusKey);
        const next = modules[index] || modules[index - 1];
        change(next ? 'profile-' + next.id : 'profile-module-picker');
      }), 'subtle');
      remove.setAttribute('aria-label', '删除' + name);
      const content = fields ? copyFields(copy, fields) : [
        bilingual('模块标题', lang => module.title[lang], (lang, value) => {
          module.title[lang] = value;
          if (lang === 'zh') document.getElementById(focusKey).textContent = value.trim() || name;
        }),
        bilingual('正文', lang => module.body[lang], (lang, value) => { module.body[lang] = value; }, 4),
      ];
      if (kind === 'timeline') content.push(timelineEditor(module.items));
      return card(focusKey, module.title?.zh.trim() || name, visible ? '' : '已隐藏',
        stack('builder-actions', ...moveButtons(modules, index, name, focusKey), toggle, remove),
        editDetails(focusKey, kind === 'timeline' ? '编辑时间线' : '编辑模块内容', ...content));
    });
    return stack('page-builder', intro, ...resume,
      stack('builder-intro', element('h3', 'builder-subhead', '档案模块'),
        element('p', 'hint', '中英文共用模块和顺序。隐藏模块会保留内容。'), add),
      ...sections);
  }

  return (page, workspace) => page === 'home' ? renderHome(workspace) : renderProfile(workspace);
}
