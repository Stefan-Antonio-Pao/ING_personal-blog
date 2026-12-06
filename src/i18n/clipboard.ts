import type { Language } from './ui';

type ClipboardCopy = {
  copyPage: string;
  copyEmail: string;
  copyCode: string;
  pageCopied: string;
  emailCopied: string;
  codeCopied: string;
  failed: string;
};

export const clipboardCopy: Record<Language, ClipboardCopy> = {
  zh: {
    copyPage: '复制页面链接',
    copyEmail: '复制邮箱',
    copyCode: '复制代码',
    pageCopied: '页面链接已复制',
    emailCopied: '邮箱已复制',
    codeCopied: '代码已复制',
    failed: '复制失败，请手动选择内容',
  },
  en: {
    copyPage: 'Copy page link',
    copyEmail: 'Copy email',
    copyCode: 'Copy code',
    pageCopied: 'Page link copied',
    emailCopied: 'Email copied',
    codeCopied: 'Code copied',
    failed: 'Copy failed. Select the content manually.',
  },
};
