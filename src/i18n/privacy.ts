import type { Language } from './ui';

type PrivacyCopy = {
  archiveCode: string;
  title: string;
  lead: string;
  updated: string;
  statusLabel: string;
  statusEnabled: string;
  statusDisabled: string;
  overview: Array<{ index: string; title: string; description: string }>;
  localLabel: string;
  localTitle: string;
  localDescription: string;
  localRows: Array<{ name: string; purpose: string; duration: string }>;
  analyticsLabel: string;
  analyticsTitle: string;
  analyticsDescription: string;
  analyticsRows: Array<{ name: string; detail: string }>;
  excludedTitle: string;
  excludedItems: string[];
  contactLabel: string;
  contactTitle: string;
  contactDescription: string;
  contactRows: Array<{ name: string; detail: string }>;
  choicesLabel: string;
  choicesTitle: string;
  choices: Array<{ title: string; description: string }>;
  contactAction: string;
  returnAction: string;
};

export const privacyCopy: Record<Language, PrivacyCopy> = {
  zh: {
    archiveCode: 'PRIVACY LEDGER · 10',
    title: '隐私与数据',
    lead: '访问网站不会设置 Cookie。语言、主题和视觉效果选择保存在你的浏览器中；联系信息只用于接收与回复来信。',
    updated: '更新于 2026 年 7 月 23 日',
    statusLabel: '匿名统计状态',
    statusEnabled: '已启用 · 第一方日聚合',
    statusDisabled: '未启用 · 不发送统计请求',
    overview: [
      { index: '01', title: '没有访客身份', description: '统计不创建用户 ID、会话 ID 或浏览器指纹，也不在设备中写入统计标识。' },
      { index: '02', title: '只保留独立计数', description: '服务器按日期分别累计页面、语言、主题和事件次数，不保存能够串联为一次访问的事件记录。' },
      { index: '03', title: '联系内容保持私密', description: '姓名、邮箱和来信进入私有数据库与回复邮箱，不会成为公开内容。' },
    ],
    localLabel: 'ON THIS DEVICE',
    localTitle: '保存在浏览器中的偏好',
    localDescription: '以下键值帮助网站在下次访问时恢复你的选择。清除本站点数据后，它们会一并消失。',
    localRows: [
      { name: 'archive-language', purpose: '界面语言', duration: '直到你清除站点数据' },
      { name: 'archive-theme', purpose: '深夜、晨曦或跟随系统', duration: '直到你清除站点数据' },
      { name: 'archive-effects', purpose: '自动、丰富或宁静效果', duration: '直到你清除站点数据' },
    ],
    analyticsLabel: 'AGGREGATE MEASUREMENT',
    analyticsTitle: '匿名日聚合',
    analyticsDescription: '启用后，浏览器向 stefanpao.com 的同源接口发送有限类别；服务器立即把它们拆成彼此独立的日计数，最长保留 180 天。',
    analyticsRows: [
      { name: '访问', detail: '公开页面路径、语言与网站版本' },
      { name: '显示环境', detail: '主题、效果档位、桌面 / 平板 / 手机、浏览器家族' },
      { name: '使用事件', detail: '进入首页、主要导航、音乐按钮与偏好切换次数' },
      { name: '搜索', detail: '有结果或无结果；不发送搜索内容' },
      { name: '资源错误', detail: '图片、脚本、样式、音频或视频等粗粒度类别；不发送资源地址' },
      { name: '性能', detail: '页面加载、LCP、INP 与 CLS 的良好 / 需改进 / 较差分级；不发送精确数值' },
    ],
    excludedTitle: '统计接口不接收',
    excludedItems: ['完整 IP 或 User-Agent', 'Cookie、访客 ID 或会话 ID', '精确位置与跨站身份', '搜索词、表单文字或其他自由文本', '可还原单次浏览过程的事件明细'],
    contactLabel: 'PRIVATE CORRESPONDENCE',
    contactTitle: '联系表单',
    contactDescription: '提交表单时，你主动提供的内容会进入自托管联系服务，并通过配置的邮件服务发送通知。',
    contactRows: [
      { name: '保存内容', detail: '主题、称呼（选填）、邮箱、来信、语言、提交时间与处理状态' },
      { name: '用途', detail: '接收来信、回复、处理垃圾信息和保留沟通历史' },
      { name: '数据库期限', detail: '自提交起最长 365 天；到期记录由服务清理' },
      { name: '防滥用', detail: 'IP 只在内存中生成按小时变化的 HMAC 限流桶；数据库不保存原始 IP' },
    ],
    choicesLabel: 'YOUR CHOICES',
    choicesTitle: '你的选择',
    choices: [
      { title: '停止匿名统计', description: '浏览器启用 Do Not Track 或 Global Privacy Control 后，前端不会发送统计请求。' },
      { title: '清除本地偏好', description: '使用浏览器的“清除站点数据”功能删除语言、主题和效果选择。' },
      { title: '查阅或删除来信', description: '通过下方邮箱说明来信使用的邮箱与大致提交时间，我会核对并处理。' },
    ],
    contactAction: '提出隐私或删除请求',
    returnAction: '返回档案馆',
  },
  en: {
    archiveCode: 'PRIVACY LEDGER · 10',
    title: 'Privacy & Data',
    lead: 'The site sets no cookies. Language, theme, and visual-effect choices stay in your browser; contact details are used to receive and reply to messages.',
    updated: 'Updated 23 July 2026',
    statusLabel: 'Anonymous measurement',
    statusEnabled: 'Active · first-party daily aggregates',
    statusDisabled: 'Inactive · no analytics requests sent',
    overview: [
      { index: '01', title: 'No visitor identity', description: 'Measurement creates no user ID, session ID, or browser fingerprint, and writes no analytics identifier to the device.' },
      { index: '02', title: 'Independent counts only', description: 'The server counts pages, languages, themes, and events separately by day. It stores no event sequence that could reconstruct a visit.' },
      { index: '03', title: 'Correspondence stays private', description: 'Names, email addresses, and messages enter a private database and reply mailbox. They never become public content.' },
    ],
    localLabel: 'ON THIS DEVICE',
    localTitle: 'Preferences stored in your browser',
    localDescription: 'These values restore your choices on a later visit. Clearing this site’s data removes them.',
    localRows: [
      { name: 'archive-language', purpose: 'Interface language', duration: 'Until you clear site data' },
      { name: 'archive-theme', purpose: 'Nightfall, Daybreak, or System', duration: 'Until you clear site data' },
      { name: 'archive-effects', purpose: 'Auto, Rich, or Quiet effects', duration: 'Until you clear site data' },
    ],
    analyticsLabel: 'AGGREGATE MEASUREMENT',
    analyticsTitle: 'Anonymous daily aggregates',
    analyticsDescription: 'When active, the browser sends a limited set of categories to a same-origin stefanpao.com endpoint. The server immediately separates them into independent daily counts kept for at most 180 days.',
    analyticsRows: [
      { name: 'Visits', detail: 'Public page path, language, and site version' },
      { name: 'Display context', detail: 'Theme, effects level, desktop / tablet / mobile, and browser family' },
      { name: 'Use events', detail: 'Home entry, primary navigation, music control, and preference changes' },
      { name: 'Search', detail: 'Result or no result; the query itself is never sent' },
      { name: 'Resource errors', detail: 'Coarse image, script, style, audio, or video category; no resource URL' },
      { name: 'Performance', detail: 'Good / needs improvement / poor buckets for page load, LCP, INP, and CLS; no exact value' },
    ],
    excludedTitle: 'The analytics endpoint rejects',
    excludedItems: ['Full IP addresses or User-Agent strings', 'Cookies, visitor IDs, or session IDs', 'Precise location or cross-site identity', 'Search queries, form text, or other free text', 'Event-level histories that could reconstruct a visit'],
    contactLabel: 'PRIVATE CORRESPONDENCE',
    contactTitle: 'Contact form',
    contactDescription: 'When you submit the form, the information you provide enters the self-hosted contact service and a notification is sent through the configured mail service.',
    contactRows: [
      { name: 'Stored fields', detail: 'Topic, optional name, email, message, language, submission time, and handling status' },
      { name: 'Purpose', detail: 'Receive and reply to messages, reduce abuse, and retain correspondence history' },
      { name: 'Database retention', detail: 'Up to 365 days from submission; the service removes expired records' },
      { name: 'Abuse prevention', detail: 'The IP is used in memory to create an hourly HMAC rate-limit bucket; the raw IP is not stored' },
    ],
    choicesLabel: 'YOUR CHOICES',
    choicesTitle: 'Your choices',
    choices: [
      { title: 'Stop anonymous measurement', description: 'When Do Not Track or Global Privacy Control is enabled, the frontend sends no analytics requests.' },
      { title: 'Clear local preferences', description: 'Use your browser’s “clear site data” control to remove language, theme, and effects choices.' },
      { title: 'Access or delete a message', description: 'Use the email below and include the address and approximate submission time so I can verify and handle the request.' },
    ],
    contactAction: 'Privacy or deletion request',
    returnAction: 'Return to the Archive',
  },
};
