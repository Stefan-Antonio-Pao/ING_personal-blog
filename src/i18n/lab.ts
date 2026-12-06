import type { Language } from './ui';

type LabCopy = {
  archiveCode: string;
  title: string;
  lead: string;
  countLabel: string;
  statusLabel: string;
  status: Record<'live' | 'prototype' | 'archived', string>;
  dateLabel: string;
  controlLabel: string;
  compatibilityLabel: string;
  sourceLabel: string;
  performanceWarning: string;
  empty: string;
  loader: {
    staticLabel: string;
    inlineNote: string;
    onDemandNote: string;
    start: string;
    starting: string;
    ready: string;
    failure: string;
    noScript: string;
  };
  bench: {
    curveLabel: string;
    durationLabel: string;
    durationUnit: string;
    replay: string;
    pause: string;
    resume: string;
    start: string;
    finish: string;
    currentCurve: string;
    curves: Array<{ key: string; label: string; value: string; note: string }>;
    sourceTitle: string;
    sourceDescription: string;
    noScript: string;
  };
};

export const labCopy: Record<Language, LabCopy> = {
  zh: {
    archiveCode: 'INTERACTION LAB · 09',
    title: '实验',
    lead: '这里保存可以直接操作的交互试验。每项记录都标明日期、状态、控制方式、运行负载与兼容范围。',
    countLabel: '可用实验',
    statusLabel: '状态',
    status: { live: '可用', prototype: '试验中', archived: '已归档' },
    dateLabel: '记录日期',
    controlLabel: '控制方式',
    compatibilityLabel: '兼容快照',
    sourceLabel: '查看参数',
    performanceWarning: '这个实验需要较多图形资源。启动后可随时返回当前页面。',
    empty: '目前没有公开实验。',
    loader: {
      staticLabel: '静态预览',
      inlineNote: '交互控件正在载入。',
      onDemandNote: '交互模块将在主动启动后载入。',
      start: '启动实验',
      starting: '正在载入交互模块…',
      ready: '实验已启动。',
      failure: '交互模块载入失败；静态预览仍可阅读。',
      noScript: '当前显示静态预览；启用 JavaScript 后可以操作实验。',
    },
    bench: {
      curveLabel: '缓动曲线',
      durationLabel: '持续时间',
      durationUnit: '毫秒',
      replay: '重播',
      pause: '暂停',
      resume: '继续',
      start: '起点',
      finish: '终点',
      currentCurve: '当前参数',
      curves: [
        { key: 'cinematic', label: '电影式', value: 'cubic-bezier(.22,.72,.18,1)', note: '缓慢起步，平稳制动。' },
        { key: 'spring', label: '轻弹性', value: 'cubic-bezier(.16,1.18,.24,1)', note: '抵达前产生一次轻微回弹。' },
        { key: 'snappy', label: '短促', value: 'cubic-bezier(.2,.82,.22,1)', note: '快速响应，收尾清晰。' },
      ],
      sourceTitle: '曲线参数',
      sourceDescription: '主站组件从同一组设计令牌读取这些参数。',
      noScript: '启用 JavaScript 后可调整曲线并重播轨道。',
    },
  },
  en: {
    archiveCode: 'INTERACTION LAB · 09',
    title: 'Lab',
    lead: 'This room keeps interaction studies that can be operated directly. Every record includes its date, status, controls, runtime load, and compatibility range.',
    countLabel: 'Available experiments',
    statusLabel: 'Status',
    status: { live: 'Live', prototype: 'In progress', archived: 'Archived' },
    dateLabel: 'Recorded',
    controlLabel: 'Controls',
    compatibilityLabel: 'Compatibility snapshot',
    sourceLabel: 'View parameters',
    performanceWarning: 'This experiment uses additional graphics resources. You can return to this page at any time.',
    empty: 'No public experiments are available yet.',
    loader: {
      staticLabel: 'Static preview',
      inlineNote: 'The interactive controls are loading.',
      onDemandNote: 'The interactive module loads only after you start it.',
      start: 'Start experiment',
      starting: 'Loading the interactive module…',
      ready: 'The experiment is ready.',
      failure: 'The interactive module failed to load; the static preview remains available.',
      noScript: 'This is the static preview. Enable JavaScript to operate the experiment.',
    },
    bench: {
      curveLabel: 'Easing curve',
      durationLabel: 'Duration',
      durationUnit: 'milliseconds',
      replay: 'Replay',
      pause: 'Pause',
      resume: 'Resume',
      start: 'Start',
      finish: 'Finish',
      currentCurve: 'Current value',
      curves: [
        { key: 'cinematic', label: 'Cinematic', value: 'cubic-bezier(.22,.72,.18,1)', note: 'A measured start with a smooth brake.' },
        { key: 'spring', label: 'Light spring', value: 'cubic-bezier(.16,1.18,.24,1)', note: 'One restrained overshoot near arrival.' },
        { key: 'snappy', label: 'Snappy', value: 'cubic-bezier(.2,.82,.22,1)', note: 'Quick response with a clean finish.' },
      ],
      sourceTitle: 'Curve parameters',
      sourceDescription: 'Site components read these values from the same design tokens.',
      noScript: 'Enable JavaScript to adjust the curve and replay the track.',
    },
  },
};
