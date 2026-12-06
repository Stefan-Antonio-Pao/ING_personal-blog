export type Language = 'zh' | 'en';

export type MetadataFieldType = 'text' | 'textarea' | 'select' | 'date' | 'number' | 'boolean' | 'tags' | 'revisions' | 'sources';

export type MetadataField = {
  key: string;
  label: string;
  labelEn: string;
  type: MetadataFieldType;
  required?: boolean;
  bilingual?: boolean;
  options?: string[];
  min?: number;
  max?: number;
  step?: number;
  visibleWhen?: {
    key: string;
    equals: string;
  };
};

export type CollectionInfo = {
  label: string;
  labelEn: string;
  template: string | null;
  templateVariants?: Array<{ value: string; label: string; labelEn: string }>;
  hasBody: boolean;
  fields: MetadataField[];
};

export type Session = {
  token: string;
  projectName: string;
  collections: Record<string, CollectionInfo>;
};

export type EntryLanguageSummary = {
  slug: string;
  title: string;
  publicationStatus: string;
  disclosure: string;
  updatedAt: string;
  revision: string;
};

export type EntrySummary = {
  id: string;
  collection: string;
  translationKey: string;
  zh: EntryLanguageSummary | null;
  en: EntryLanguageSummary | null;
};

export type StudioDocument = {
  collection: string;
  language: Language;
  slug: string;
  fileSlug: string;
  translationKey: string;
  title: string;
  publicationStatus: string;
  disclosure: string;
  updatedAt: string;
  frontmatter: string;
  body: string;
  metadata: Record<string, unknown>;
  revision: string;
  relativePath: string;
};

export type ContentPair = {
  collection: string;
  translationKey: string;
  zh: StudioDocument | null;
  en: StudioDocument | null;
};

export type DraftDocument = Pick<StudioDocument, 'language' | 'fileSlug' | 'frontmatter' | 'body' | 'revision'>;

export type Draft = {
  version: number;
  collection: string;
  translationKey: string;
  savedAt: string;
  documents: Partial<Record<Language, DraftDocument>>;
};

export type PairResponse = {
  pair: ContentPair;
  draft: Draft | null;
};

export type ValidationResult = {
  ok: boolean;
  code: number | null;
  signal: string | null;
  output: string;
};

export type LinkAuditIssue = {
  kind: 'missing-target' | 'missing-anchor' | 'invalid-url' | 'invalid-encoding' | 'escaped-root';
  source: string;
  sourceRoute: string;
  target: string;
  message: string;
};

export type LinkAuditReport = {
  available: boolean;
  pages: number;
  checkedReferences: number;
  issues: LinkAuditIssue[];
  message: string;
};

export type BuildPreviewResult = ValidationResult & {
  baseUrl: string;
  linkReport: LinkAuditReport;
};

export type GalleryAssetDerivative = {
  width: number;
  height: number;
  mimeType: 'image/webp';
  data: string;
};

export type GalleryAssetImportPayload = {
  translationKey: string;
  fileSlug: string;
  expectedRevisions: Partial<Record<Language, string>>;
  mediaIndex?: number;
  assetSlug: string;
  rights: 'self-created' | 'licensed';
  creator: string;
  title: Record<Language, string>;
  use: Record<Language, string>;
  alt: Record<Language, string>;
  caption: Partial<Record<Language, string>>;
  derivatives: GalleryAssetDerivative[];
};

export type GalleryAssetImportResult = {
  pair: ContentPair;
  assets: Array<{ path: string; width: number; height: number; sha256: string }>;
};

export type GalleryRightsRecord = {
  path: string;
  sha256: string;
  kind: string;
  rights: 'self-created' | 'licensed' | 'generated-for-site';
  title: Record<Language, string>;
  creator: string;
  use: Record<Language, string>;
};

export type GalleryManagedMedia = {
  index: number;
  type: 'image' | 'audio' | 'unknown';
  src: string;
  width: number | null;
  height: number | null;
  duration: string;
  sources: Array<{ src: string; width: number; height: number; type: 'image/webp' }>;
  alt: Record<Language, string>;
  caption: Record<Language, string>;
  paths: string[];
  rights: GalleryRightsRecord[];
  synchronized: boolean;
};

export type GalleryAssetLibrary = {
  pair: ContentPair;
  media: GalleryManagedMedia[];
};

export type GalleryAssetDeletePayload = {
  translationKey: string;
  fileSlug: string;
  mediaIndex: number;
  expectedRevisions: Partial<Record<Language, string>>;
};

export type GalleryAudioImportPayload = {
  translationKey: string;
  fileSlug: string;
  expectedRevisions: Partial<Record<Language, string>>;
  assetSlug: string;
  rights: 'self-created' | 'licensed';
  creator: string;
  title: Record<Language, string>;
  use: Record<Language, string>;
  alt: Record<Language, string>;
  caption: Partial<Record<Language, string>>;
  mimeType: 'audio/mpeg' | 'audio/mp4' | 'audio/x-m4a' | 'audio/ogg' | 'audio/wav' | 'audio/x-wav';
  durationSeconds: number;
  data: string;
};

export type GalleryAudioImportResult = {
  pair: ContentPair;
  asset: { path: string; duration: string; sha256: string };
};

export type MusicRights = 'self-created' | 'licensed';

export type MusicTrackRecord = {
  id: string;
  src: string;
  title: Record<Language, string>;
  artist: Record<Language, string>;
  rights: MusicRights;
  rightsNote: Record<Language, string>;
  suggestedRooms: string[];
  creator: string;
  use: Record<Language, string>;
  sha256: string;
  sizeBytes: number;
};

export type MusicLibraryRecord = {
  schemaVersion: 1;
  tracks: MusicTrackRecord[];
  revision: string;
  relativePath: string;
};

export type MusicTrackMetadataPayload = {
  expectedRevision: string;
  id: string;
  rights: MusicRights;
  creator: string;
  title: Record<Language, string>;
  artist: Record<Language, string>;
  rightsNote: Record<Language, string>;
  use: Record<Language, string>;
  suggestedRooms: string[];
};

export type MusicTrackImportPayload = MusicTrackMetadataPayload & {
  mimeType: GalleryAudioImportPayload['mimeType'];
  durationSeconds: number;
  data: string;
};

export type MusicTrackDeletePayload = {
  expectedRevision: string;
  id: string;
};

export type NowSectionKey = 'learning' | 'building' | 'reading';

export type NowEntry = {
  title: string;
  description: string;
  href?: string;
  linkLabel?: string;
};

export type NowSection = {
  key: NowSectionKey;
  index: string;
  label: string;
  status: string;
  entries: NowEntry[];
};

export type NowLocalized = {
  updatedDisplay: string;
  sections: NowSection[];
};

export type NowData = {
  version: 1;
  updatedIso: string;
  zh: NowLocalized;
  en: NowLocalized;
};

export type NowRecord = {
  data: NowData;
  revision: string;
  relativePath: string;
};

export type NowDraft = {
  version: 1;
  savedAt: string;
  revision: string;
  data: NowData;
};

export type NowResponse = {
  record: NowRecord;
  draft: NowDraft | null;
};

export type TimelineCategory = 'site' | 'projects' | 'learning' | 'roles';

export type TimelineLocalizedEntry = {
  period: string;
  title: string;
  context: string;
  description: string;
};

export type TimelineEntry = {
  id: string;
  sortDate: string;
  category: TimelineCategory;
  href?: string;
  zh: TimelineLocalizedEntry;
  en: TimelineLocalizedEntry;
};

export type TimelineData = {
  version: 1;
  range: {
    start: string;
    end: string;
    zhDisplay: string;
    enDisplay: string;
  };
  entries: TimelineEntry[];
};

export type TimelineRecord = {
  data: TimelineData;
  revision: string;
  relativePath: string;
};

export type TimelineDraft = {
  version: 1;
  savedAt: string;
  revision: string;
  data: TimelineData;
};

export type TimelineResponse = {
  record: TimelineRecord;
  draft: TimelineDraft | null;
};

export type GitReviewFile = {
  status: string;
  path: string;
};

export type GitReview = {
  available: boolean;
  message?: string;
  repositoryRoot?: string;
  scope?: string;
  branch?: string;
  head?: string;
  files: GitReviewFile[];
  diff: string;
  stagedDiff: string;
  warnings?: string[];
  revision: string;
  canCommit: boolean;
  commitBlockers: string[];
};

export type GitCommitResult = {
  commit: {
    hash: string;
    shortHash: string;
    message: string;
    summary: string;
  };
  build: {
    ok: true;
    output: string;
  };
  review: GitReview;
};

export type ContactMessageStatus = 'received' | 'reviewing' | 'replied' | 'archived';
export type ContactEmailStatus = 'pending' | 'sent' | 'failed' | 'unconfigured';

export type ContactMessage = {
  id: string;
  createdAt: string;
  locale: Language;
  topic: string;
  name: string;
  email: string;
  message: string;
  status: ContactMessageStatus;
  emailStatus: ContactEmailStatus;
  emailError: string;
};

export type ContactInbox = {
  available: boolean;
  message?: string;
  retentionDays: number;
  smtpConfigured: boolean;
  counts: Record<ContactMessageStatus, number>;
  messages: ContactMessage[];
};

export type AnalyticsPeriod = 7 | 30 | 90 | 180;
export type AnalyticsMetric =
  | 'event'
  | 'page'
  | 'language'
  | 'theme'
  | 'effects'
  | 'device'
  | 'browser'
  | 'version'
  | 'navigation_target'
  | 'search_result'
  | 'preference'
  | 'resource_error'
  | 'performance_page_load'
  | 'performance_lcp'
  | 'performance_inp'
  | 'performance_cls';

export type AnalyticsBreakdownItem = {
  value: string;
  count: number;
};

export type AnalyticsOverview = {
  available: boolean;
  message?: string;
  generatedAt: string;
  rangeDays: AnalyticsPeriod;
  retentionDays: number;
  summary: {
    events: number;
    pageViews: number;
    resourceErrors: number;
    activeDays: number;
  };
  series: Array<{ day: string; count: number }>;
  breakdowns: Partial<Record<AnalyticsMetric, AnalyticsBreakdownItem[]>>;
};

export type ApiFailure = Error & { status?: number; details?: unknown };
