import type {
  AnalyticsOverview,
  AnalyticsPeriod,
  ContentPair,
  BuildPreviewResult,
  ContactInbox,
  ContactMessage,
  ContactMessageStatus,
  Draft,
  DraftDocument,
  EntrySummary,
  GalleryAssetImportPayload,
  GalleryAssetImportResult,
  GalleryAssetDeletePayload,
  GalleryAssetLibrary,
  GalleryAudioImportPayload,
  GalleryAudioImportResult,
  GitCommitResult,
  GitReview,
  MusicLibraryRecord,
  MusicTrackDeletePayload,
  MusicTrackImportPayload,
  MusicTrackMetadataPayload,
  NowData,
  NowDraft,
  NowRecord,
  NowResponse,
  TimelineData,
  TimelineDraft,
  TimelineRecord,
  TimelineResponse,
  PairResponse,
  Session,
  StudioDocument,
  ValidationResult,
} from './types';

let sessionToken = '';

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(sessionToken ? { 'X-Archive-Studio-Token': sessionToken } : {}),
      ...init.headers,
    },
  });
  const payload = await response.json().catch(() => ({ error: 'Archive Studio returned an unreadable response.' }));
  if (!response.ok) {
    const error = new Error(payload.error || `Archive Studio request failed (${response.status}).`) as Error & { status?: number; details?: unknown };
    error.status = response.status;
    error.details = payload.details;
    throw error;
  }
  return payload as T;
}

export async function startSession(): Promise<Session> {
  const payload = await request<{ ok: true } & Session>('/api/studio/session');
  sessionToken = payload.token;
  return payload;
}

export async function listEntries(): Promise<EntrySummary[]> {
  const payload = await request<{ ok: true; entries: EntrySummary[] }>('/api/studio/entries');
  return payload.entries;
}

export async function loadPair(collection: string, translationKey: string): Promise<PairResponse> {
  const params = new URLSearchParams({ collection, translationKey });
  const payload = await request<{ ok: true } & PairResponse>(`/api/studio/entry?${params}`);
  return payload;
}

export async function savePair(pair: ContentPair): Promise<ContentPair> {
  const documents = Object.fromEntries(
    (['zh', 'en'] as const)
      .filter((language) => pair[language])
      .map((language) => {
        const document = pair[language] as StudioDocument;
        return [language, {
          collection: document.collection,
          language: document.language,
          fileSlug: document.fileSlug,
          expectedRevision: document.revision || null,
          frontmatter: document.frontmatter,
          body: document.body,
        }];
      }),
  );
  const payload = await request<{ ok: true; pair: ContentPair }>('/api/studio/pair', {
    method: 'PUT',
    body: JSON.stringify({
      collection: pair.collection,
      translationKey: pair.translationKey,
      documents,
    }),
  });
  return payload.pair;
}

export async function createPair(collection: string, fileSlug: string, translationKey: string, templateVariant?: string): Promise<ContentPair> {
  const payload = await request<{ ok: true; pair: ContentPair }>('/api/studio/create', {
    method: 'POST',
    body: JSON.stringify({ collection, fileSlug, translationKey, ...(templateVariant ? { templateVariant } : {}) }),
  });
  return payload.pair;
}

export async function saveDraft(collection: string, translationKey: string, documents: Partial<Record<'zh' | 'en', DraftDocument>>): Promise<Draft> {
  const payload = await request<{ ok: true; draft: Draft }>('/api/studio/draft', {
    method: 'PUT',
    body: JSON.stringify({ collection, translationKey, documents }),
  });
  return payload.draft;
}

export async function removeDraft(collection: string, translationKey: string): Promise<void> {
  const params = new URLSearchParams({ collection, translationKey });
  await request('/api/studio/draft?' + params, { method: 'DELETE' });
}

export async function validateProject(): Promise<ValidationResult> {
  return request<ValidationResult>('/api/studio/validate', { method: 'POST', body: '{}' });
}

export async function buildPreview(): Promise<BuildPreviewResult> {
  return request<BuildPreviewResult>('/api/studio/build-preview', { method: 'POST', body: '{}' });
}

export async function importGalleryImage(payload: GalleryAssetImportPayload): Promise<GalleryAssetImportResult> {
  const response = await request<{ ok: true } & GalleryAssetImportResult>('/api/studio/assets/gallery-image', {
    method: payload.mediaIndex === undefined ? 'POST' : 'PUT',
    body: JSON.stringify(payload),
  });
  return { pair: response.pair, assets: response.assets };
}

export async function loadGalleryAssets(translationKey: string): Promise<GalleryAssetLibrary> {
  const params = new URLSearchParams({ translationKey });
  const response = await request<{ ok: true } & GalleryAssetLibrary>(`/api/studio/assets/gallery?${params}`);
  return { pair: response.pair, media: response.media };
}

export async function deleteGalleryAsset(payload: GalleryAssetDeletePayload): Promise<GalleryAssetLibrary> {
  const response = await request<{ ok: true } & GalleryAssetLibrary>('/api/studio/assets/gallery', {
    method: 'DELETE',
    body: JSON.stringify(payload),
  });
  return { pair: response.pair, media: response.media };
}

export async function importGalleryAudio(payload: GalleryAudioImportPayload): Promise<GalleryAudioImportResult> {
  const response = await request<{ ok: true } & GalleryAudioImportResult>('/api/studio/assets/gallery-audio', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return { pair: response.pair, asset: response.asset };
}

export async function loadMusicLibrary(): Promise<MusicLibraryRecord> {
  const response = await request<{ ok: true; library: MusicLibraryRecord }>('/api/studio/music');
  return response.library;
}

export async function importMusicTrack(payload: MusicTrackImportPayload): Promise<MusicLibraryRecord> {
  const response = await request<{ ok: true; library: MusicLibraryRecord }>('/api/studio/music', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return response.library;
}

export async function updateMusicTrack(payload: MusicTrackMetadataPayload): Promise<MusicLibraryRecord> {
  const response = await request<{ ok: true; library: MusicLibraryRecord }>('/api/studio/music', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return response.library;
}

export async function deleteMusicTrack(payload: MusicTrackDeletePayload): Promise<MusicLibraryRecord> {
  const response = await request<{ ok: true; library: MusicLibraryRecord }>('/api/studio/music', {
    method: 'DELETE',
    body: JSON.stringify(payload),
  });
  return response.library;
}

export async function loadNow(): Promise<NowResponse> {
  const payload = await request<{ ok: true } & NowResponse>('/api/studio/now');
  return { record: payload.record, draft: payload.draft };
}

export async function saveNow(data: NowData, expectedRevision: string): Promise<NowRecord> {
  const payload = await request<{ ok: true; record: NowRecord }>('/api/studio/now', {
    method: 'PUT',
    body: JSON.stringify({ data, expectedRevision }),
  });
  return payload.record;
}

export async function saveNowDraft(data: NowData, revision: string): Promise<NowDraft> {
  const payload = await request<{ ok: true; draft: NowDraft }>('/api/studio/now-draft', {
    method: 'PUT',
    body: JSON.stringify({ data, revision }),
  });
  return payload.draft;
}

export async function removeNowDraft(): Promise<void> {
  await request('/api/studio/now-draft', { method: 'DELETE' });
}

export async function loadTimeline(): Promise<TimelineResponse> {
  const payload = await request<{ ok: true } & TimelineResponse>('/api/studio/timeline');
  return { record: payload.record, draft: payload.draft };
}

export async function saveTimeline(data: TimelineData, expectedRevision: string): Promise<TimelineRecord> {
  const payload = await request<{ ok: true; record: TimelineRecord }>('/api/studio/timeline', {
    method: 'PUT',
    body: JSON.stringify({ data, expectedRevision }),
  });
  return payload.record;
}

export async function saveTimelineDraft(data: TimelineData, revision: string): Promise<TimelineDraft> {
  const payload = await request<{ ok: true; draft: TimelineDraft }>('/api/studio/timeline-draft', {
    method: 'PUT',
    body: JSON.stringify({ data, revision }),
  });
  return payload.draft;
}

export async function removeTimelineDraft(): Promise<void> {
  await request('/api/studio/timeline-draft', { method: 'DELETE' });
}

export async function loadGitReview(): Promise<GitReview> {
  const payload = await request<{ ok: true; review: GitReview }>('/api/studio/git-review');
  return payload.review;
}

export async function recordGitVersion(expectedRevision: string, message: string): Promise<GitCommitResult> {
  const payload = await request<{ ok: true } & GitCommitResult>('/api/studio/git-commit', {
    method: 'POST',
    body: JSON.stringify({ expectedRevision, message, confirmed: true }),
  });
  return { commit: payload.commit, build: payload.build, review: payload.review };
}

export async function loadContactInbox(status: ContactMessageStatus | 'all' = 'all'): Promise<ContactInbox> {
  const params = status === 'all' ? '' : `?${new URLSearchParams({ status })}`;
  const payload = await request<{ ok: true; inbox: ContactInbox }>(`/api/studio/contact-inbox${params}`);
  return payload.inbox;
}

export async function updateContactStatus(message: ContactMessage, status: ContactMessageStatus): Promise<void> {
  await request('/api/studio/contact-message', {
    method: 'PUT',
    body: JSON.stringify({ id: message.id, status, expectedStatus: message.status }),
  });
}

export async function retryContactEmail(message: ContactMessage): Promise<void> {
  await request('/api/studio/contact-retry-email', {
    method: 'POST',
    body: JSON.stringify({ id: message.id, expectedEmailStatus: message.emailStatus }),
  });
}

export async function deleteContactMessage(message: ContactMessage): Promise<void> {
  await request('/api/studio/contact-message', {
    method: 'DELETE',
    body: JSON.stringify({ id: message.id, expectedCreatedAt: message.createdAt, confirmed: true }),
  });
}

export async function exportContactMessages(): Promise<{ relativePath: string }> {
  const payload = await request<{ ok: true; export: { relativePath: string } }>('/api/studio/contact-export', {
    method: 'POST',
    body: '{}',
  });
  return payload.export;
}

export async function loadAnalyticsOverview(days: AnalyticsPeriod): Promise<AnalyticsOverview> {
  const payload = await request<{ ok: true; overview: AnalyticsOverview }>(`/api/studio/analytics?${new URLSearchParams({ days: String(days) })}`);
  return payload.overview;
}

export async function exportAnalytics(): Promise<{ relativePath: string }> {
  const payload = await request<{ ok: true; export: { relativePath: string } }>('/api/studio/analytics-export', {
    method: 'POST',
    body: '{}',
  });
  return payload.export;
}

export async function purgeExpiredAnalytics(): Promise<{ removed: number }> {
  const payload = await request<{ ok: true; cleanup: { removed: number } }>('/api/studio/analytics', {
    method: 'DELETE',
    body: JSON.stringify({ confirmed: true }),
  });
  return payload.cleanup;
}
