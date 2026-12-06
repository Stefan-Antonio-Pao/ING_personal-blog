import nowData from '../data/now.json';
import type { Language } from './ui';

export type NowEntry = {
  title: string;
  description: string;
  href?: string;
  linkLabel?: string;
};

export type NowSection = {
  key: 'learning' | 'building' | 'reading';
  index: string;
  label: string;
  status: string;
  entries: NowEntry[];
};

type NowCopy = {
  archiveCode: string;
  title: string;
  lead: string;
  updatedLabel: string;
  updatedDisplay: string;
  updatedIso: string;
  cadence: string;
  signalLabel: string;
  noteLabel: string;
  noteTitle: string;
  noteDescription: string;
  noteAction: string;
  sections: NowSection[];
};

const archiveCode = `CURRENT SIGNALS · ${nowData.updatedIso.slice(0, 7).replace('-', '.')}`;

export const nowCopy: Record<Language, NowCopy> = {
  zh: {
    archiveCode,
    title: '此刻',
    lead: '最近的学习、开发与阅读。这里随生活和项目变化更新，不设固定频率。',
    updatedLabel: '最后更新',
    updatedDisplay: nowData.zh.updatedDisplay,
    updatedIso: nowData.updatedIso,
    cadence: '低频记录 · 三组近况',
    signalLabel: '当前信号',
    noteLabel: 'PRIVATE CORRESPONDENCE · 04',
    noteTitle: '留下一张私密短笺',
    noteDescription: '不公开展示，不需要账号；与完整来信使用相同的私密保存、邮件同步与删除机制。',
    noteAction: '写短笺',
    sections: nowData.zh.sections as NowSection[],
  },
  en: {
    archiveCode,
    title: 'Now',
    lead: 'Recent learning, building, and reading. This page changes with life and projects, without a fixed publishing schedule.',
    updatedLabel: 'Last updated',
    updatedDisplay: nowData.en.updatedDisplay,
    updatedIso: nowData.updatedIso,
    cadence: 'Low-frequency notes · three signals',
    signalLabel: 'Current signal',
    noteLabel: 'PRIVATE CORRESPONDENCE · 04',
    noteTitle: 'Leave a private note',
    noteDescription: 'Never displayed publicly and no account required. It uses the same private storage, email delivery, and deletion process as a full message.',
    noteAction: 'Write a note',
    sections: nowData.en.sections as NowSection[],
  },
};
