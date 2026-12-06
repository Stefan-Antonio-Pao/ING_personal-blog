import type { Language } from './ui';

type ContentLinkPreviewCopy = {
  recordLabel: string;
};

export const contentLinkPreviewCopy: Record<Language, ContentLinkPreviewCopy> = {
  zh: {
    recordLabel: '公开记录',
  },
  en: {
    recordLabel: 'Public record',
  },
};
