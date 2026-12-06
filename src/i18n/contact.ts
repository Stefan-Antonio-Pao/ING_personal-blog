import type { Language } from './ui';

export const contactTopics = ['project-conversation', 'research-academic', 'collaboration', 'site-feedback', 'personal-message'] as const;
export type ContactTopic = (typeof contactTopics)[number];

type ContactCopy = {
  archiveCode: string;
  title: string;
  lead: string;
  formTitle: string;
  noteFormTitle: string;
  modeLabel: string;
  fullMessageMode: string;
  privateNoteMode: string;
  topic: string;
  topics: Record<ContactTopic, string>;
  name: string;
  nameOptional: string;
  email: string;
  message: string;
  messageHint: string;
  noteMessageHint: string;
  accessContext: string;
  accessMessageHint: string;
  consent: string;
  privacy: string;
  privacyAction: string;
  send: string;
  sendNote: string;
  sending: string;
  success: string;
  noteSuccess: string;
  failure: string;
  rateLimited: string;
  directTitle: string;
  directDescription: string;
  emailAction: string;
  githubAction: string;
};

export const contactCopy: Record<Language, ContactCopy> = {
  zh: {
    archiveCode: 'CORRESPONDENCE · PUBLIC CHANNEL',
    title: '联系',
    lead: '项目交流、研究与学术、合作、网站反馈，或一封朋友来信。你可以使用表单，也可以直接发送邮件。',
    formTitle: '写下一封来信',
    noteFormTitle: '写下一张私密短笺',
    modeLabel: '联系形式',
    fullMessageMode: '完整来信',
    privateNoteMode: '私密短笺',
    topic: '主题',
    topics: {
      'project-conversation': '项目交流',
      'research-academic': '研究与学术',
      collaboration: '合作',
      'site-feedback': '网站反馈',
      'personal-message': '朋友来信',
    },
    name: '称呼',
    nameOptional: '选填',
    email: '邮箱',
    message: '内容',
    messageHint: '20–4000 字符',
    noteMessageHint: '20–360 字符 · 不公开展示',
    accessContext: '申请定向审阅时，请在正文中说明你的身份、机构、审阅目的，以及希望进一步了解的公开项目方向。我会先通过邮箱确认，再决定适合发送的材料。',
    accessMessageHint: '20–4000 字符 · 请说明身份、机构、审阅目的与相关项目方向',
    consent: '我同意将邮箱用于回复本次来信。',
    privacy: '邮箱和来信保存在私有联系服务中，数据库最长保留 365 天。',
    privacyAction: '查看隐私与数据说明',
    send: '发送',
    sendNote: '送出短笺',
    sending: '正在发送',
    success: '来信已存入档案，我会通过邮箱回复。',
    noteSuccess: '短笺已私下送达，我会通过邮箱回复。',
    failure: '来信未能送达，请稍后重试或使用邮箱。',
    rateLimited: '短时间内发送次数较多，请稍后再试。',
    directTitle: '直接联系',
    directDescription: '邮件适合较完整的项目或学术讨论；GitHub 可以查看代码与开发记录。',
    emailAction: '发送邮件',
    githubAction: '查看 GitHub',
  },
  en: {
    archiveCode: 'CORRESPONDENCE · PUBLIC CHANNEL',
    title: 'Contact',
    lead: 'Project conversation, research and academia, collaboration, site feedback, or a personal message. Use the form or email me directly.',
    formTitle: 'Write a message',
    noteFormTitle: 'Write a private note',
    modeLabel: 'Contact format',
    fullMessageMode: 'Full Message',
    privateNoteMode: 'Private Note',
    topic: 'Topic',
    topics: {
      'project-conversation': 'Project Conversation',
      'research-academic': 'Research & Academic',
      collaboration: 'Collaboration',
      'site-feedback': 'Site Feedback',
      'personal-message': 'Personal Message',
    },
    name: 'Name',
    nameOptional: 'Optional',
    email: 'Email Address',
    message: 'Message',
    messageHint: '20–4000 characters',
    noteMessageHint: '20–360 characters · never displayed publicly',
    accessContext: 'For a private review request, state your identity, institution, review purpose, and the public project direction you want to examine further. I will confirm by email before deciding which materials are appropriate to send.',
    accessMessageHint: '20–4000 characters · include identity, institution, review purpose, and relevant project direction',
    consent: 'I agree that my email may be used to reply to this message.',
    privacy: 'Your email and message stay in the private contact service; database records are kept for at most 365 days.',
    privacyAction: 'Read the privacy and data notice',
    send: 'Send Message',
    sendNote: 'Send Private Note',
    sending: 'Sending',
    success: 'Your message has been archived. I will reply by email.',
    noteSuccess: 'Your note was delivered privately. I will reply by email.',
    failure: 'Your message could not be delivered. Please try again or use email.',
    rateLimited: 'Several messages were sent recently. Please try again later.',
    directTitle: 'Direct contact',
    directDescription: 'Email works best for detailed project or academic conversations. GitHub contains code and development records.',
    emailAction: 'Send an email',
    githubAction: 'View GitHub',
  },
};
