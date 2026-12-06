import type { Language } from './ui';

export const galleryKinds = ['all', 'photography', 'manuscript', 'drawing', 'sound'] as const;
export type GalleryKindFilter = (typeof galleryKinds)[number];

type GalleryCopy = {
  archiveCode: string;
  title: string;
  lead: string;
  filtersLabel: string;
  filters: Record<GalleryKindFilter, string>;
  kinds: Record<Exclude<GalleryKindFilter, 'all'>, string>;
  view: string;
  empty: string;
  filterEmpty: string;
  returnGallery: string;
  series: string;
  created: string;
  location: string;
  rights: string;
  rightsLabels: Record<'self-created' | 'licensed' | 'reference-only', string>;
  previous: string;
  next: string;
  mediaControlsLabel: string;
  viewerInstructions: string;
  mediaPosition: (current: number, total: number) => string;
  workCount: (count: number) => string;
  filterResultCount: (count: number) => string;
};

export const galleryCopy: Record<Language, GalleryCopy> = {
  zh: {
    archiveCode: 'SENSORY ARCHIVE · GALLERY',
    title: '画廊',
    lead: '摄影、手稿、绘画与声音按系列进入这里。作品之间保留足够的距离，让观看拥有自己的停顿。',
    filtersLabel: '按作品类型筛选',
    filters: { all: '全部', photography: '摄影', manuscript: '手稿', drawing: '绘画', sound: '声音' },
    kinds: { photography: '摄影', manuscript: '手稿', drawing: '绘画', sound: '声音' },
    view: '进入作品',
    empty: '目前没有公开作品。',
    filterEmpty: '当前筛选没有匹配的公开作品。',
    returnGallery: '返回画廊',
    series: '系列',
    created: '创作时间',
    location: '地点',
    rights: '版权',
    rightsLabels: { 'self-created': '本人创作', licensed: '已获授权', 'reference-only': '仅供内部参考' },
    previous: '上一件',
    next: '下一件',
    mediaControlsLabel: '作品媒体',
    viewerInstructions: '聚焦展示区域后可使用左右方向键切换媒体；触控设备可横向滑动。',
    mediaPosition: (current, total) => `第 ${current} 件，共 ${total} 件`,
    workCount: (count) => `${count} 件公开作品`,
    filterResultCount: (count) => `筛选后显示 ${count} 件作品`,
  },
  en: {
    archiveCode: 'SENSORY ARCHIVE · GALLERY',
    title: 'Gallery',
    lead: 'Photography, manuscripts, drawings, and sound enter by series. Each work is given enough room for its own pause.',
    filtersLabel: 'Filter by work type',
    filters: { all: 'All', photography: 'Photography', manuscript: 'Manuscripts', drawing: 'Drawings', sound: 'Sound' },
    kinds: { photography: 'Photography', manuscript: 'Manuscript', drawing: 'Drawing', sound: 'Sound' },
    view: 'Enter work',
    empty: 'No work is currently public.',
    filterEmpty: 'No public work matches the current filter.',
    returnGallery: 'Return to Gallery',
    series: 'Series',
    created: 'Created',
    location: 'Location',
    rights: 'Rights',
    rightsLabels: { 'self-created': 'Created by Stefan Pao', licensed: 'Licensed', 'reference-only': 'Internal reference only' },
    previous: 'Previous',
    next: 'Next',
    mediaControlsLabel: 'Work media',
    viewerInstructions: 'Focus the viewing area and use the left or right arrow key to change media. Swipe horizontally on a touch device.',
    mediaPosition: (current, total) => `Item ${current} of ${total}`,
    workCount: (count) => `${count} public works`,
    filterResultCount: (count) => `${count} works shown after filtering`,
  },
};
