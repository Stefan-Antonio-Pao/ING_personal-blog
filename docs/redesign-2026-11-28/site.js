'use strict';

const params = new URLSearchParams(location.search);
const lang = params.get('lang') === 'en' ? 'en' : 'zh';
const pick = (zh, en) => lang === 'zh' ? zh : en;
const routes = new Set(['home', 'projects', 'project', 'notes', 'article', 'media', 'about', 'missing']);
const requestedPage = params.get('page') || 'home';
const page = routes.has(requestedPage) ? requestedPage : 'missing';
const projects = window.PROJECTS[lang];
const escape = (value) => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const link = (next, fields = {}) => 'site.html?' + new URLSearchParams({ page: next, lang, ...fields }).toString();
const queryLink = (next, fields = {}) => escape(link(next, fields));
const activeSection = ({ project: 'projects', article: 'notes', media: 'notes' })[page] || page;
const identity = 'Stefan Pao';
const nav = [
  ['projects', pick('项目', 'Projects')],
  ['notes', pick('笔记', 'Notes')],
  ['about', pick('关于', 'About')],
];
const heading = {
  home: pick('作品与笔记', 'Portfolio & Notes'),
  projects: pick('项目', 'Projects'),
  notes: pick('笔记', 'Notes'),
  about: pick('关于', 'About'),
};
const intro = pick(
  '我在温州肯恩大学读计算机科学。这里记录我做过的项目、设计过程和写作。',
  'I study Computer Science at Wenzhou-Kean University. This site collects the projects I’ve made, the decisions behind them, and my writing.',
);
const media = {
  'children-shopping-instruction': {
    file: 'shopping-lesson.png', className: 'lesson',
    alt: pick('儿童购物教学网站的纸币认知课程截图', 'A banknote lesson on the shopping instruction website'),
  },
  'lumiread': {
    className: 'reading',
    alt: pick('光语伴读应用图标', 'LumiRead app icon'),
  },
  'cursed-canvas': {
    className: 'game',
    alt: pick('被诅咒的画布项目图标', 'The Cursed Canvas project icon'),
  },
};
const iconPositions = {
  'cursed-canvas': '0% 0%',
  'depression-communication-training': '50% 0%',
  'children-shopping-instruction': '100% 0%',
  'lumiread': '0% 50%',
  'inventory-system': '50% 50%',
  'dive-into-web': '100% 50%',
  'autism-music-box': '0% 100%',
  'community-clinic-registration': '50% 100%',
};
const areas = {
  'children-shopping-instruction': 'learning', 'lumiread': 'learning',
  'depression-communication-training': 'learning', 'dive-into-web': 'learning',
  'cursed-canvas': 'games', 'autism-music-box': 'games',
  'inventory-system': 'tools', 'community-clinic-registration': 'tools',
};
const filters = {
  all: pick('全部', 'All'),
  learning: pick('教育与训练', 'Education & training'),
  games: pick('游戏与互动', 'Games & interaction'),
  tools: pick('软件工具', 'Software tools'),
};
const stateLabel = {
  complete: pick('已完成', 'Completed'),
  'in-progress': pick('验证中', 'In progress'),
  mvp: pick('MVP 验证中', 'MVP in progress'),
};
const shortDescriptions = {
  'children-shopping-instruction': pick('把认钱、付款和购物拆成分步练习。', 'Step-by-step practice in recognizing money, paying, and shopping.'),
  'lumiread': pick('在 Android 设备上离线提供绘本伴读。', 'An Android prototype for reading picture books offline.'),
  'cursed-canvas': pick('在名画构成的世界里探索、解谜和对话。', 'A text adventure through worlds built from famous paintings.'),
};
const notes = [
  {
    type: 'writing',
    title: pick('先把购物拆成几步', 'Breaking shopping into smaller steps'),
    excerpt: pick('从纸币认知到模拟付款，课程怎样安排每一步。', 'How the course moves from recognizing banknotes to practicing payment.'),
    route: 'article',
  },
  {
    type: 'media',
    title: pick('绣球花', 'Hydrangeas'),
    excerpt: pick('绿叶间的粉紫色绣球花。', 'Pink and purple hydrangeas among green leaves.'),
    route: 'media',
  },
];
const noteTypes = { all: pick('全部', 'All'), writing: pick('文章', 'Articles'), media: pick('影像与声音', 'Images & audio') };

function navigation() {
  return nav.map(([route, label]) => `<a href="${queryLink(route)}"${route === activeSection ? ' aria-current="page"' : ''}>${label}</a>`).join('');
}

function header() {
  const opposite = lang === 'zh' ? 'en' : 'zh';
  const languageQuery = Object.fromEntries(params);
  delete languageQuery.theme;
  delete languageQuery.glass;
  return `
    <a class="skip" href="#main">${pick('跳至正文', 'Skip to content')}</a>
    <header class="header" data-glass-track><span class="header-material glass-surface" aria-hidden="true"></span><div class="site-bound">
      <a class="brand" href="${queryLink('home')}" aria-label="${pick('Stefan Pao 首页', 'Stefan Pao home')}">${identity}</a>
      <nav class="desktop-nav" aria-label="${pick('主导航', 'Main navigation')}">${navigation()}</nav>
      <div class="header-actions">
        <button class="theme-toggle" type="button" data-theme-toggle data-light="${pick('浅色', 'Light')}" data-dark="${pick('深色', 'Dark')}">${pick('深色', 'Dark')}</button>
        <a class="language" hreflang="${opposite}" href="${queryLink(page, { ...languageQuery, lang: opposite })}">${pick('English', '中文')}</a>
        <details class="mobile-menu"${params.get('menu') === 'open' ? ' open' : ''}><summary>${pick('菜单', 'Menu')}</summary>
          <nav class="glass-surface" data-glass-track aria-label="${pick('主导航', 'Main navigation')}">${navigation()}</nav>
        </details>
      </div>
    </div></header>`;
}

function footer() {
  return `<footer class="site-footer"><div class="site-bound footer-inner">
    <span>${identity}</span><div class="footer-links">
      <a href="${queryLink('about')}#contact">${pick('联系', 'Contact')}</a>
      <a href="https://github.com/Stefan-Antonio-Pao">GitHub ↗</a></div>
  </div></footer>`;
}

const arrow = '<span aria-hidden="true">↗</span>';
const action = (route, label, quiet = false) => `<a class="action${quiet ? ' action--quiet' : ''}" href="${queryLink(route)}">${label} ${arrow}</a>`;
const pageHeading = (title, description) => `<header class="page-heading"><h1>${title}</h1><p class="lead">${description}</p></header>`;
const crumb = (route, title) => `<a class="breadcrumb" href="${queryLink(route)}"><span aria-hidden="true">←</span> ${title}</a>`;
const projectURL = (project) => queryLink('project', { id: project.slug });
const projectLinkLabel = (label) => pick({
  'GitHub Repository': '查看源代码',
  'Live Website': '打开项目网站',
  'Live Demo': '打开演示',
}[label] || label, label);

function projectVisual(project) {
  const visual = media[project.slug];
  if (!visual) return '';
  const icon = !visual.file;
  return `<div class="feature-image feature-image--${visual.className}${icon ? ' feature-image--icon' : ''}">
    ${icon ? projectIcon(project) : `<img src="assets/${visual.file}" alt="${escape(visual.alt)}">`}
  </div>`;
}

function projectIcon(project) {
  return `<span class="project-icon project-icon--illustrated" aria-hidden="true" style="--icon-position: ${iconPositions[project.slug]}"></span>`;
}

function projectTile(project, featured = false) {
  const title = escape(project.title);
  const description = escape(shortDescriptions[project.slug] || project.subtitle);
  return `<a class="project-tile" href="${projectURL(project)}">
    ${projectIcon(project)}
    <${featured ? 'h3' : 'h2'}>${title}</${featured ? 'h3' : 'h2'}>
    <span class="meta project-tile__status">${escape(project.years.join('–'))} · ${stateLabel[project.status]}</span>
    <p>${description}</p>
  </a>`;
}

function home() {
  const featured = ['children-shopping-instruction', 'lumiread', 'cursed-canvas'].map(slug => projects.find(project => project.slug === slug));
  return `
    <section class="hero">
      <div class="hero-copy">
        <h1>${heading.home}</h1><p class="lead">${intro}</p>
        <div class="actions">${action('projects', pick('看我的项目', 'Explore my projects'))}<a class="text-link" href="${queryLink('about')}">${pick('关于我', 'About me')}</a></div>
      </div>
      <figure class="hero-art">
        <img src="assets/hydrangeas.jpg" alt="${pick('绿叶间的粉紫色绣球花', 'Pink and purple hydrangeas among green leaves')}" width="605" height="605">
      </figure>
    </section>
    <section class="section" aria-labelledby="selected">
      <div class="section-heading"><h2 id="selected">${pick('精选项目', 'Selected projects')}</h2>
        <a class="text-link" href="${queryLink('projects')}">${pick('全部项目', 'All projects')} ${arrow}</a></div>
      <div class="project-grid project-grid--featured">${featured.map(project => projectTile(project, true)).join('')}</div>
    </section>
    <section class="section afterword"><div><h2>${pick('笔记', 'Notes')}</h2>
      <p class="lead">${pick('项目里的设计决策，以及做项目之外想记下的东西。', 'Design decisions from my projects, and things I want to keep outside them.')}</p></div>
      ${action('notes', pick('查看笔记', 'Browse notes'), true)}</section>`;
}

function filterbar(route, groups, current, count) {
  return `<nav class="filterbar glass-surface" data-glass-track data-glass-segments data-result-filter aria-label="${pick('筛选', 'Filters')}">
    <span class="glass-slider" aria-hidden="true"></span>${Object.entries(groups).map(([id, label]) =>
    `<a data-glass-segment data-filter="${id}" href="${queryLink(route, { filter: id })}"${id === current ? ' aria-current="true"' : ''}>${label}</a>`).join('')}<span class="meta" role="status">${count}</span></nav>`;
}

function selectedFilter(groups, search) {
  const filter = search.get('filter');
  return Object.hasOwn(groups, filter) ? filter : 'all';
}

function projectResults(filter, empty) {
  const shown = empty ? [] : projects.filter(project => filter === 'all' || areas[project.slug] === filter);
  return {
    count: pick(`${shown.length} 个项目`, `${shown.length} ${shown.length === 1 ? 'project' : 'projects'}`),
    html: shown.length ? `<div class="project-grid project-grid--catalog">${shown.map(project => projectTile(project)).join('')}</div>` : `<section class="empty"><h2>${pick('没有符合条件的项目', 'No projects match these filters')}</h2>
      <a class="text-link" href="${queryLink('projects')}">${pick('清除筛选', 'Clear filters')}</a></section>`,
  };
}

function projectIndex() {
  const filter = selectedFilter(filters, params);
  const results = projectResults(filter, params.get('state') === 'empty');
  return pageHeading(heading.projects, pick('从教育工具到互动叙事。每个项目都写清我负责的部分和目前的进展。', 'From learning tools to interactive stories, with my role and the current state of each project.')) +
    filterbar('projects', filters, filter, results.count) + `<div id="filter-results">${results.html}</div>`;
}

function projectDetail() {
  const project = projects.find(item => item.slug === (params.get('id') || 'children-shopping-instruction'));
  if (!project) return missing();
  const items = project.sections.map(([title, text], index) => ({
    id: `case-${index + 1}`, title: escape(title), text: escape(text),
  }));
  const links = project.links || [];
  return `
    <header class="case-top">
      <div>${crumb('projects', pick('所有项目', 'All projects'))}<h1>${escape(project.title)}</h1>
        <p class="lead">${escape(project.subtitle)}</p></div>
      <dl class="case-data">
        <div><dt>${pick('我的角色', 'My role')}</dt><dd>${escape(project.role)}</dd></div>
        <div><dt>${pick('时间与状态', 'Period & status')}</dt><dd>${escape(project.period)} · ${stateLabel[project.status]}</dd></div>
      </dl>
    </header>
    ${media[project.slug] ? `<figure class="case-art">${projectVisual(project)}<figcaption>${escape(media[project.slug].alt)}</figcaption></figure>` : ''}
    <div class="case-body">
      ${toc(items)}
      <article class="prose">${sections(items)}
        ${links.length ? `<div class="actions">${links.map(({ label, url }) => `<a class="action action--quiet" href="${escape(url)}">${escape(projectLinkLabel(label))} ${arrow}</a>`).join('')}</div>` : ''}
      </article>
    </div>`;
}

function toc(items) {
  return `<nav class="toc" aria-label="${pick('本页目录', 'On this page')}">
    <strong>${pick('本页', 'On this page')}</strong>
    ${items.map(item => `<a href="#${item.id}">${item.title}</a>`).join('')}
  </nav>`;
}

function sections(items) {
  return items.map(item => `<section id="${item.id}"><h2>${item.title}</h2>${item.text.split(/\n\s*\n/).filter(Boolean).map(line => `<p>${line}</p>`).join('')}</section>`).join('');
}

function notesResults(filter, empty) {
  const shown = empty ? [] : notes.filter(note => filter === 'all' || filter === note.type);
  return {
    count: pick(`${shown.length} 条笔记`, `${shown.length} ${shown.length === 1 ? 'note' : 'notes'}`),
    html: shown.length ? `<div class="note-list">${shown.map(note => `
      <a class="note-row" href="${queryLink(note.route)}"><span class="meta note-type">${noteTypes[note.type]}</span>
        <div><h2>${note.title}</h2><p>${note.excerpt}</p></div>${arrow}</a>`).join('')}</div>` :
      `<section class="empty"><h2>${pick('还没有发布的笔记', 'No published notes yet')}</h2>
        <p>${pick('这里以后会收录文章和影像。你可以先看我做过的项目。', 'This is where I’ll share writing and media. In the meantime, browse my projects.')}</p>
        <a class="text-link" href="${queryLink('projects')}">${pick('查看项目', 'Browse projects')} ${arrow}</a>
      </section>`,
  };
}

function notesIndex() {
  const isEmpty = params.get('state') === 'empty';
  const filter = selectedFilter(noteTypes, params);
  const results = notesResults(filter, isEmpty);
  return pageHeading(heading.notes, pick('项目里的设计决策，以及随手记录的图像和声音。', 'Design decisions, alongside images and sounds I want to keep.')) +
    (isEmpty ? '' : filterbar('notes', noteTypes, filter, results.count)) + `<div id="filter-results">${results.html}</div>`;
}

function bindFilters() {
  const bar = document.querySelector('[data-result-filter]');
  if (!bar) return;
  const groups = page === 'projects' ? filters : noteTypes;
  const getResults = page === 'projects' ? projectResults : notesResults;
  const languageLink = document.querySelector('.language');

  function updateFilters() {
    const search = new URLSearchParams(location.search);
    const filter = selectedFilter(groups, search);
    const results = getResults(filter, search.get('state') === 'empty');
    for (const segment of bar.querySelectorAll('[data-filter]')) {
      if (segment.dataset.filter === filter) segment.setAttribute('aria-current', 'true');
      else segment.removeAttribute('aria-current');
    }
    bar.querySelector('[role="status"]').textContent = results.count;
    document.querySelector('#filter-results').innerHTML = results.html;
    const alternate = new URL(languageLink.href);
    for (const key of ['filter', 'state']) {
      if (search.has(key)) alternate.searchParams.set(key, search.get(key));
      else alternate.searchParams.delete(key);
    }
    languageLink.href = alternate.href;
    bar.dispatchEvent(new Event('change', { bubbles: true }));
  }

  bar.addEventListener('click', event => {
    const segment = event.target.closest('a[data-filter]');
    if (!segment || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const next = new URL(segment.href);
    const search = new URLSearchParams(location.search);
    if (segment.dataset.filter === selectedFilter(groups, search) && search.get('state') !== 'empty') return;
    for (const key of ['theme', 'glass']) {
      if (search.has(key)) next.searchParams.set(key, search.get(key));
    }
    history.pushState(null, '', next);
    updateFilters();
  });
  window.addEventListener('popstate', updateFilters);
}

const articleParts = [
  {
    id: 'context', title: pick('先看孩子需要做什么', 'Start with what the child needs to do'),
    text: pick('购物时，需要认得手里的钱、看懂价格，还要选择付款方式。课程先用纸币和硬币练习熟悉币值，再让孩子选出对应的金额。', 'Shopping starts with recognizing the money in your hand, reading a price, and choosing how to pay. The course begins with banknotes and coins, then asks children to select the corresponding amount.'),
  },
  {
    id: 'practice', title: pick('把付款放进情境里', 'Practice payment in context'),
    text: pick('下一步加入价格与找零，最后让孩子在模拟购物中把前面的动作串起来。语音和导览角色在需要时提示当前动作。', 'The next step adds prices and change. A simulated shop then brings the actions together, with voice prompts and a guide offering help in context.'),
  },
  {
    id: 'related', title: pick('回到项目记录', 'The project behind it'),
    text: pick('项目页收录了课程覆盖的范围、我的开发和测试职责，以及网站入口。', 'The project page covers the lessons, my development and testing responsibilities, and a link to the website.'),
  },
];

function reading(kind) {
  const note = notes.find(item => item.route === kind);
  const head = `<header class="reading-head">${crumb('notes', pick('所有笔记', 'All notes'))}
    <h1>${note.title}</h1><p class="lead">${note.excerpt}</p><p class="meta">${noteTypes[note.type]} · ${identity}</p></header>`;
  if (kind === 'media' && params.get('state') === 'unavailable') return head + `<section class="empty photo-content">
    <h2>${pick('这张照片暂时无法加载', 'This photo couldn’t load')}</h2><a class="text-link" href="${queryLink('media')}">${pick('重新加载', 'Try again')}</a></section>`;
  if (kind === 'media') return head + `<figure class="photo-content">
    <img src="assets/hydrangeas.jpg" alt="${pick('绿叶间几团粉紫色绣球花', 'Clusters of pink and purple hydrangeas surrounded by green leaves')}" width="605" height="605">
    <figcaption>${pick('绣球花', 'Hydrangeas')}</figcaption>
  </figure>`;
  return head + `<div class="reading-layout">${toc(articleParts)}
    <article class="prose">${sections(articleParts)}<div class="actions"><a class="action action--quiet" href="${queryLink('project', { id: 'children-shopping-instruction' })}">${pick('儿童购物教学', 'Shopping Instruction for Children')} ${arrow}</a></div></article>
  </div>`;
}

function about() {
  return `<section class="about-hero">
    <div><p class="kicker">${heading.about}</p><h1>${identity}</h1>
      <p class="lead">${pick('我在温州肯恩大学读计算机科学，主要做公益、AI 教育和游戏开发相关的项目。', 'I study Computer Science at Wenzhou-Kean University and work on projects in social good, AI education, and game development.')}</p>
      <div class="actions">${action('projects', pick('查看项目', 'Explore projects'))}<a class="text-link" href="#contact">${pick('联系我', 'Get in touch')}</a></div>
    </div>
    <figure class="about-portrait"><img src="assets/stefan-avatar.png" alt="${pick('绣球花背景前戴着眼镜的手绘头像', 'An illustrated portrait with glasses against hydrangeas')}" width="605" height="605">
      <figcaption>${identity}</figcaption></figure>
  </section>
  <div class="about-sections">
    <section aria-labelledby="approach"><h2 id="approach">${pick('我怎么做项目', 'How I work')}</h2>
      <p class="lead">${pick('我通常先弄清楚使用者遇到了什么问题，再做一个能试用的原型。测试里发现的问题，会带回下一轮设计。', 'I start by understanding the problem, then make something people can try. What I learn from testing goes into the next iteration.')}</p>
      <p class="meta about-education">${pick('温州肯恩大学 · 计算机科学本科', 'Wenzhou-Kean University · Computer Science undergraduate')}</p>
    </section>
    <section id="contact" aria-labelledby="contact-title"><h2 id="contact-title">${pick('联系', 'Contact')}</h2>
      <p><a class="text-link" href="mailto:stefanpao@outlook.com">stefanpao@outlook.com</a></p>
      <p><a class="text-link" href="https://github.com/Stefan-Antonio-Pao">GitHub ${arrow}</a></p>
      <p><a class="text-link" href="https://stefanpao.com/downloads/resume/stefan-pao-resume-${lang}.pdf">${pick('中文简历', 'English résumé')} ${arrow}</a></p>
    </section>
  </div>`;
}

function missing() {
  return `<section class="error"><p class="kicker">404</p><h1>${pick('找不到这个页面', 'This page was not found')}</h1>
    <p class="lead">${pick('链接可能已变更。你可以从首页重新开始，也可以直接查看项目。', 'The link may have changed. You can start from the home page or go straight to the projects.')}</p>
    <div class="actions">${action('home', pick('回到首页', 'Back to home'))}${action('projects', pick('查看项目', 'Browse projects'), true)}</div></section>`;
}

const render = { home, projects: projectIndex, project: projectDetail, notes: notesIndex, article: () => reading('article'), media: () => reading('media'), about, missing };
document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
document.querySelector('#site').innerHTML = `${header()}<main id="main" class="site-bound">${render[page]()}</main>${footer()}`;
bindFilters();
const pageTitle = heading[page] || document.querySelector('h1').textContent;
document.title = page === 'home' ? `${identity} · ${pageTitle}` : `${pageTitle} · ${identity}`;
