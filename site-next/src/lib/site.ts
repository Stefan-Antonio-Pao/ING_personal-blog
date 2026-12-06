import type { Lang } from '../content';

export const origin = 'https://stefanpao.com';
export const email = 'stefanpao@outlook.com';
export const github = 'https://github.com/Stefan-Antonio-Pao';
export const filing = '沪ICP备2026034980号-1';
export const siteIcon = '/favicon.svg?v=3';

export const oppositeLang = (lang: Lang): Lang => lang === 'zh' ? 'en' : 'zh';
export const languageTag = (lang: Lang) => lang === 'zh' ? 'zh-CN' : 'en';
export const pathFor = (lang: Lang, page = '') => `/${lang}/${page ? `${page}/` : ''}`;
export const absolute = (path: string) => new URL(path, origin).href;
