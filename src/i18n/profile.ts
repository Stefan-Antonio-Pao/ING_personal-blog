import type { Language } from './ui';
import timelineData from '../data/timeline.json';

type ProfileDirection = {
  index: string;
  title: string;
  description: string;
  evidence: string;
  href: string;
};

export type ProfileTimelineItem = {
  period: string;
  title: string;
  context: string;
  description: string;
  category: 'site' | 'projects' | 'learning' | 'roles';
  href?: string;
};

function localizedTimeline(language: Language): ProfileTimelineItem[] {
  return timelineData.entries.map((entry) => ({
    ...entry[language],
    category: entry.category as ProfileTimelineItem['category'],
    ...(entry.href ? { href: entry.href } : {}),
  }));
}

type ProfileCopy = {
  code: string;
  title: string;
  lead: string;
  formal: string;
  humorous: string;
  identityLabel: string;
  facts: Array<{ label: string; value: string; note: string }>;
  directionLabel: string;
  directionTitle: string;
  directions: ProfileDirection[];
  methodLabel: string;
  methodTitle: string;
  methods: Array<{ verb: string; title: string; description: string }>;
  timelineLabel: string;
  timelineTitle: string;
  timeline: ProfileTimelineItem[];
  capabilityLabel: string;
  capabilityTitle: string;
  capabilities: Array<{ area: string; items: string[]; proof: string }>;
  afterHoursLabel: string;
  afterHoursTitle: string;
  contactLabel: string;
  contactTitle: string;
  contactDescription: string;
  email: string;
  github: string;
  emailLabel: string;
  githubLabel: string;
  resumeLabel: string;
  resumeTitle: string;
  resumeStatus: string;
  resumeNote: string;
  resumeChineseLabel: string;
  resumeEnglishLabel: string;
  printLabel: string;
};

export const profileCopy: Record<Language, ProfileCopy> = {
  zh: {
    code: '身份档案 · SP–000',
    title: '个人档案',
    lead: '我在温州肯恩大学学习计算机科学。目前的项目集中于社会公益、AI 教育与游戏开发；工作通常从一个具体使用场景开始，经过原型、测试与复盘逐步完成。',
    formal: '温州肯恩大学计算机科学专业本科生。',
    humorous: '一边文豪式编程写项目，一边调生活参数跑模型，偶尔两边都不收敛的养老人士。',
    identityLabel: '公开身份 / 01',
    facts: [
      { label: '教育', value: '计算机科学', note: '温州肯恩大学 · 2024–至今' },
      { label: '学业', value: '3.936 / 4.0', note: 'GPA · 专业前 5%' },
      { label: '语言', value: 'CET-4 608', note: '全英文授课 · 双语项目经历' },
      { label: '档案', value: '08 项记录', note: '6 项已完成 · 2 项进行中' },
    ],
    directionLabel: '馆藏方向 · 03',
    directionTitle: '目前关注的三个方向',
    directions: [
      { index: '01', title: '社会公益', description: '把技术用于较少被看见、但真实存在的沟通、学习与独立生活需求。', evidence: '查看公益与人本项目', href: '/projects/?group=impact' },
      { index: '02', title: 'AI 教育', description: '以儿童购物教学为当前案例，将语音引导、渐进课程与情境练习用于自闭症儿童的独立生活学习。', evidence: '查看儿童购物教学', href: '/projects/children-shopping-instruction/' },
      { index: '03', title: '游戏设计与开发', description: '目前的游戏项目集中于叙事、空间、规则与 AI 角色的协同设计。', evidence: '查看被诅咒的画布', href: '/projects/cursed-canvas/' },
    ],
    methodLabel: '观察 · 创作 · 回望',
    methodTitle: '我的工作通常经过三个阶段。',
    methods: [
      { verb: '观察', title: '辨认需求', description: '从小众、人本或社会问题中辨认真实需求与限制。' },
      { verb: '创作', title: '形成原型', description: '把新技术、交互和叙事组织成可以实际体验的原型。' },
      { verb: '回望', title: '修正判断', description: '通过测试、反馈、日志与写作修正判断，保留失败和边界。' },
    ],
    timelineLabel: '公开时间线 · 节选',
    timelineTitle: '一些改变方法与方向的坐标',
    timeline: localizedTimeline('zh'),
    capabilityLabel: '能力档案 · 节选',
    capabilityTitle: '能力对应到完成的项目与承担过的角色。',
    capabilities: [
      { area: '软件系统', items: ['Python', 'Java', 'Web', 'SQLite', '离线优先'], proof: '完整开发、状态与数据可靠性、端到端验证' },
      { area: 'AI 与交互', items: ['提示词工程', '本地模型', 'OCR', '对话系统'], proof: 'AI 教育、沟通模拟与叙事角色应用' },
      { area: '测试与复盘', items: ['测试设计', '调试', '日志', '迭代'], proof: '项目测试、用户反馈、缺陷复现与复盘' },
      { area: '沟通协作', items: ['双语写作', '教学', '协作'], proof: '课程助教、双语项目、技术培训与团队协作' },
    ],
    afterHoursLabel: '非正式档案',
    afterHoursTitle: '正式档案之外',
    contactLabel: '联系 / 公开渠道',
    contactTitle: '如果这些方向与你正在思考的问题相交。',
    contactDescription: '欢迎通过邮件讨论项目、研究、学术合作或网站反馈，也可以在 GitHub 查看代码与开发记录。',
    email: 'stefanpao@outlook.com',
    github: 'https://github.com/Stefan-Antonio-Pao',
    emailLabel: '发送邮件',
    githubLabel: '查看 GitHub',
    resumeLabel: '公开简历',
    resumeTitle: '公开简历',
    resumeStatus: '已发布 · 2026.07',
    resumeNote: '中英文通用简历现已开放下载；针对具体岗位或学校的版本可通过邮件联系。',
    resumeChineseLabel: '下载中文简历',
    resumeEnglishLabel: '下载英文简历',
    printLabel: '打印此页',
  },
  en: {
    code: 'IDENTITY RECORD · SP–000',
    title: 'Profile',
    lead: 'I study Computer Science at Wenzhou-Kean University. My current projects focus on social good, AI in education, and game development; each usually begins with a specific use case and develops through prototypes, testing, and reflection.',
    formal: 'I am currently an undergraduate student majoring in Computer Science at Wenzhou Kean University.',
    humorous: 'Writing projects like a novelist, tuning life like a model, and occasionally watching neither converge.',
    identityLabel: 'PUBLIC IDENTITY / 01',
    facts: [
      { label: 'Education', value: 'Computer Science', note: 'Wenzhou-Kean University · 2024–Present' },
      { label: 'Academic', value: '3.936 / 4.0', note: 'GPA · Top 5%' },
      { label: 'Language', value: 'CET-4 608', note: 'English-medium university · bilingual project work' },
      { label: 'Archive', value: '08 Records', note: '6 completed · 2 currently in progress' },
    ],
    directionLabel: 'CURATORIAL DIRECTIONS · 03',
    directionTitle: 'Three current directions',
    directions: [
      { index: '01', title: 'Social Good', description: 'Applying technology to real but underseen needs in communication, learning, and independent living.', evidence: 'View human-centered work', href: '/projects/?group=impact' },
      { index: '02', title: 'AI in Education', description: 'Shopping Instruction for Children uses speech guidance, progressive lessons, and situated practice to support independent-living learning for autistic children.', evidence: 'View Shopping Instruction for Children', href: '/projects/children-shopping-instruction/' },
      { index: '03', title: 'Game Design & Development', description: 'My current game work studies how narrative, space, rules, and AI characters can operate as one system.', evidence: 'View The Cursed Canvas', href: '/projects/cursed-canvas/' },
    ],
    methodLabel: 'OBSERVE · MAKE · REFLECT',
    methodTitle: 'My work usually moves through three stages.',
    methods: [
      { verb: 'Observe', title: 'Observe', description: 'Recognize real needs and constraints in human, social, and underexplored contexts.' },
      { verb: 'Make', title: 'Make', description: 'Organize new technology, interaction, and narrative into an experienceable prototype.' },
      { verb: 'Reflect', title: 'Reflect', description: 'Revise judgment through tests, feedback, logs, and writing while preserving failures and limits.' },
    ],
    timelineLabel: 'PUBLIC TIMELINE · SELECTED',
    timelineTitle: 'Coordinates that changed a method or direction',
    timeline: localizedTimeline('en'),
    capabilityLabel: 'CAPABILITIES · SELECTED',
    capabilityTitle: 'Capabilities connected to completed work and project roles.',
    capabilities: [
      { area: 'Software Systems', items: ['Python', 'Java', 'Web', 'SQLite', 'Offline-first'], proof: 'Full implementation, state and data reliability, end-to-end validation' },
      { area: 'AI & Interaction', items: ['Prompt Engineering', 'Local Models', 'OCR', 'Dialogue Systems'], proof: 'Applications in AI education, communication simulation, and narrative characters' },
      { area: 'Testing & Reflection', items: ['Test Design', 'Debugging', 'Logs', 'Iteration'], proof: 'Project testing, user feedback, defect reproduction, and retrospectives' },
      { area: 'Communication', items: ['Bilingual Writing', 'Teaching', 'Coordination'], proof: 'Teaching assistance, bilingual projects, technical training, and teamwork' },
    ],
    afterHoursLabel: 'AFTER HOURS · UNOFFICIAL',
    afterHoursTitle: 'Outside the formal record',
    contactLabel: 'CONTACT / PUBLIC CHANNELS',
    contactTitle: 'If these directions intersect with a question you are exploring.',
    contactDescription: 'Email is open for conversations about projects, research, academic collaboration, or this website. Code and development records are available on GitHub.',
    email: 'stefanpao@outlook.com',
    github: 'https://github.com/Stefan-Antonio-Pao',
    emailLabel: 'Send an email',
    githubLabel: 'View GitHub',
    resumeLabel: 'PUBLIC RÉSUMÉ',
    resumeTitle: 'Public résumé',
    resumeStatus: 'Published · Jul 2026',
    resumeNote: 'General Chinese and English résumés are available below. Role- or school-specific editions are available by email.',
    resumeChineseLabel: 'Chinese résumé',
    resumeEnglishLabel: 'English résumé',
    printLabel: 'Print this page',
  },
};

export function getProfileCopy(language: Language): ProfileCopy {
  return language === 'zh' ? profileCopy.zh : profileCopy.en;
}
