import type { Language } from './ui';

type ColophonCopy = {
  archiveCode: string;
  title: string;
  lead: string;
  updated: string;
  constructionLabel: string;
  constructionTitle: string;
  constructionRows: Array<{ index: string; title: string; detail: string }>;
  stackLabel: string;
  stackTitle: string;
  stackDescription: string;
  assetsLabel: string;
  assetsTitle: string;
  assetsDescription: string;
  assetColumns: { item: string; use: string; status: string };
  rightsLabels: Record<'self-created' | 'generated-for-site' | 'licensed', string>;
  licensesLabel: string;
  licensesTitle: string;
  licensesDescription: string;
  usageLabel: string;
  usageTitle: string;
  usageItems: string[];
  contactAction: string;
  privacyAction: string;
  returnAction: string;
};

export const colophonCopy: Record<Language, ColophonCopy> = {
  zh: {
    archiveCode: 'COLOPHON · 11',
    title: '制作与权利',
    lead: 'stefanpao.com 由 Astro 生成静态页面。界面由 HTML、CSS 与 Canvas 组成；中英文内容、简历和站点图形分别维护。',
    updated: '台账更新于 2026 年 7 月 23 日',
    constructionLabel: 'CONSTRUCTION RECORD',
    constructionTitle: '这座档案馆如何构成',
    constructionRows: [
      { index: '01', title: '静态页面', detail: 'Astro 在构建时生成中英文页面、RSS、sitemap 与结构化数据。公开文章不依赖远程服务才能阅读。' },
      { index: '02', title: '程序化视觉', detail: '星点、光晕、轨道、玻璃响应和漩涡由 CSS 与 Canvas 绘制；当前视觉文件登记在公开资产台账中。' },
      { index: '03', title: '本地字体', detail: 'Cormorant Garamond 随构建文件一同提供；中文与界面备用字体来自访客操作系统。' },
      { index: '04', title: '双语内容', detail: '中文与英文共享内容结构并各自写作；页面、摘要、导航和元数据均提供对应版本。' },
    ],
    stackLabel: 'TOOLS & TYPE',
    stackTitle: '构建工具与字体',
    stackDescription: '以下版本与许可证对应当前公开版本所使用的项目依赖。',
    assetsLabel: 'PUBLIC ASSET REGISTER',
    assetsTitle: '公开资产台账',
    assetsDescription: '当前公开目录包含站点图标、分享图与两份简历；下方记录每个文件的名称、用途与权利状态。',
    assetColumns: { item: '文件', use: '用途', status: '权利状态' },
    rightsLabels: { 'self-created': 'Stefan Pao 创作', 'generated-for-site': '专为本站生成', licensed: '已获授权' },
    licensesLabel: 'RIGHTS & USAGE',
    licensesTitle: '引用与使用',
    licensesDescription: '页面内容、公开素材与第三方依赖分别适用以下说明。',
    usageLabel: 'USE NOTES',
    usageTitle: '使用说明',
    usageItems: [
      '除另行标注外，本站文字、项目说明与 Stefan Pao 原创视觉内容 © 2026 Stefan Pao。',
      '引用短段文字时，请标注作者与原页面地址。转载完整文章、简历或图像前请先联系。',
      'Astro、TypeScript 与 Cormorant Garamond 继续适用各自列出的开源许可证。',
    ],
    contactAction: '咨询授权或转载',
    privacyAction: '查看隐私与数据',
    returnAction: '返回档案馆',
  },
  en: {
    archiveCode: 'COLOPHON · 11',
    title: 'Colophon & Rights',
    lead: 'stefanpao.com is statically generated with Astro. Its interface is built with HTML, CSS, and Canvas; bilingual content, resumes, and site graphics are maintained separately.',
    updated: 'Register updated 23 July 2026',
    constructionLabel: 'CONSTRUCTION RECORD',
    constructionTitle: 'How the archive is assembled',
    constructionRows: [
      { index: '01', title: 'Static pages', detail: 'Astro generates bilingual pages, RSS, the sitemap, and structured data at build time. Public writing remains readable without a remote content service.' },
      { index: '02', title: 'Procedural visuals', detail: 'Stars, light, orbits, responsive glass, and the vortex are drawn with CSS and Canvas; current visual files appear in the public asset register.' },
      { index: '03', title: 'Local typography', detail: 'Cormorant Garamond ships with the build. Chinese and interface fallback typefaces come from the visitor’s operating system.' },
      { index: '04', title: 'Bilingual content', detail: 'Chinese and English share one content structure and are written independently. Pages, summaries, navigation, and metadata have corresponding versions.' },
    ],
    stackLabel: 'TOOLS & TYPE',
    stackTitle: 'Build tools and typography',
    stackDescription: 'These versions and licenses match the project dependencies used by the current public release.',
    assetsLabel: 'PUBLIC ASSET REGISTER',
    assetsTitle: 'Public asset register',
    assetsDescription: 'The public directory currently contains the site icon, social image, and two resumes. The register lists each file’s name, use, and rights status.',
    assetColumns: { item: 'File', use: 'Use', status: 'Rights status' },
    rightsLabels: { 'self-created': 'Created by Stefan Pao', 'generated-for-site': 'Generated for this site', licensed: 'Licensed' },
    licensesLabel: 'RIGHTS & USAGE',
    licensesTitle: 'Citation and use',
    licensesDescription: 'Page content, public assets, and third-party dependencies follow the notes below.',
    usageLabel: 'USE NOTES',
    usageTitle: 'Usage notes',
    usageItems: [
      'Unless otherwise marked, site writing, project copy, and original visuals by Stefan Pao are © 2026 Stefan Pao.',
      'For short quotations, credit the author and link to the source page. Contact me before republishing a full article, resume, or image.',
      'Astro, TypeScript, and Cormorant Garamond remain available under their listed open-source licenses.',
    ],
    contactAction: 'Licensing or republication enquiry',
    privacyAction: 'Privacy & Data',
    returnAction: 'Return to the Archive',
  },
};
