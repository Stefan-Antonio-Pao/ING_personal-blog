import rawLibrary from '../data/music.json';
import type { Language } from '../i18n/ui';

export type MusicRights = 'self-created' | 'licensed';

export type MusicTrack = {
  id: string;
  src: string;
  title: Record<Language, string>;
  artist: Record<Language, string>;
  rights: MusicRights;
  rightsNote: Record<Language, string>;
  suggestedRooms: string[];
};

export type LocalizedMusicTrack = {
  id: string;
  src: string;
  title: string;
  artist: string;
  suggestedRooms: string[];
};

type MusicLibrary = {
  schemaVersion: number;
  tracks: MusicTrack[];
};

const supportedAudio = /\.(?:m4a|mp3|ogg|wav)$/iu;
const publicMusicPath = /^\/music\/[a-z0-9][a-z0-9/_-]*\.(?:m4a|mp3|ogg|wav)$/u;

function fail(message: string): never {
  throw new Error(`Invalid music library: ${message}`);
}

function requiredText(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) fail(`${field} must be a non-empty string`);
  return value.trim();
}

function parseLibrary(value: unknown): MusicLibrary {
  if (!value || typeof value !== 'object') fail('root must be an object');
  const candidate = value as { schemaVersion?: unknown; tracks?: unknown };
  if (candidate.schemaVersion !== 1) fail('schemaVersion must be 1');
  if (!Array.isArray(candidate.tracks)) fail('tracks must be an array');

  const seen = new Set<string>();
  const tracks = candidate.tracks.map((entry, index) => {
    if (!entry || typeof entry !== 'object') fail(`tracks[${index}] must be an object`);
    const track = entry as Partial<MusicTrack>;
    const id = requiredText(track.id, `tracks[${index}].id`);
    if (!/^[a-z0-9][a-z0-9-]*$/u.test(id)) fail(`${id} has an invalid id`);
    if (seen.has(id)) fail(`${id} is duplicated`);
    seen.add(id);

    const src = requiredText(track.src, `${id}.src`);
    if (!supportedAudio.test(src) || !publicMusicPath.test(src)) fail(`${id}.src must be a supported file below /music/`);
    if (track.rights !== 'self-created' && track.rights !== 'licensed') fail(`${id}.rights must be self-created or licensed`);
    if (!Array.isArray(track.suggestedRooms) || track.suggestedRooms.some((room) => typeof room !== 'string')) {
      fail(`${id}.suggestedRooms must be a string array`);
    }

    return {
      id,
      src,
      title: {
        zh: requiredText(track.title?.zh, `${id}.title.zh`),
        en: requiredText(track.title?.en, `${id}.title.en`),
      },
      artist: {
        zh: requiredText(track.artist?.zh, `${id}.artist.zh`),
        en: requiredText(track.artist?.en, `${id}.artist.en`),
      },
      rights: track.rights,
      rightsNote: {
        zh: requiredText(track.rightsNote?.zh, `${id}.rightsNote.zh`),
        en: requiredText(track.rightsNote?.en, `${id}.rightsNote.en`),
      },
      suggestedRooms: [...track.suggestedRooms],
    };
  });

  return { schemaVersion: 1, tracks };
}

export const musicLibrary = parseLibrary(rawLibrary);

export function localizedMusicTracks(language: Language): LocalizedMusicTrack[] {
  return musicLibrary.tracks.map((track) => ({
    id: track.id,
    src: track.src,
    title: track.title[language],
    artist: track.artist[language],
    suggestedRooms: track.suggestedRooms,
  }));
}
