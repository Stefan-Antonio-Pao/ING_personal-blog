type StoredMusicState = {
  trackId: string;
  currentTime: number;
  wasPlaying: boolean;
};

type PlayerStatus = 'empty' | 'playing' | 'paused' | 'resume' | 'unavailable';

const sessionKey = 'archive-music-session-v1';
const volumeKey = 'archive-music-volume-v1';

function safeStoredState(): StoredMusicState | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(sessionKey) || 'null') as Partial<StoredMusicState> | null;
    if (!value || typeof value.trackId !== 'string' || typeof value.currentTime !== 'number' || typeof value.wasPlaying !== 'boolean') return null;
    return {
      trackId: value.trackId,
      currentTime: Math.max(0, value.currentTime),
      wasPlaying: value.wasPlaying,
    };
  } catch {
    return null;
  }
}

function safeStoredVolume(): number {
  try {
    const value = Number(localStorage.getItem(volumeKey));
    return Number.isFinite(value) && value >= 0 && value <= 1 ? value : 0.72;
  } catch {
    return 0.72;
  }
}

function initializeMusicPlayers() {
  document.querySelectorAll<HTMLElement>('[data-music-player]').forEach((player) => {
    if (player.dataset.initialized === 'true') return;
    player.dataset.initialized = 'true';

    const audio = player.querySelector<HTMLAudioElement>('[data-music-audio]');
    const tracks = [...player.querySelectorAll<HTMLButtonElement>('[data-music-track]')];
    const status = player.querySelector<HTMLElement>('[data-music-status]');
    const position = player.querySelector<HTMLElement>('[data-music-position]');
    const title = player.querySelector<HTMLElement>('[data-music-title]');
    const artist = player.querySelector<HTMLElement>('[data-music-artist]');
    const playButton = player.querySelector<HTMLButtonElement>('[data-music-play]');
    const playIcon = player.querySelector<HTMLElement>('[data-music-play-icon]');
    const previousButton = player.querySelector<HTMLButtonElement>('[data-music-previous]');
    const nextButton = player.querySelector<HTMLButtonElement>('[data-music-next]');
    const volumeInput = player.querySelector<HTMLInputElement>('[data-music-volume]');
    const controls = player.querySelector<HTMLElement>('[data-music-controls]');

    if (!audio || tracks.length === 0) {
      if (status) status.textContent = player.dataset.statusEmpty || '';
      return;
    }
    if (!playButton || !volumeInput || !controls) {
      if (status) status.textContent = player.dataset.statusUnavailable || '';
      return;
    }

    const mediaSession = 'mediaSession' in navigator ? navigator.mediaSession : null;
    const setMediaAction = (
      action: Parameters<MediaSession['setActionHandler']>[0],
      handler: Parameters<MediaSession['setActionHandler']>[1],
    ) => {
      if (!mediaSession) return;
      try { mediaSession.setActionHandler(action, handler); } catch {}
    };

    let activeIndex = 0;
    let pendingSeek = 0;
    let restoredPlayingIntent = false;
    let lastPersistedAt = 0;

    const statusText = (state: PlayerStatus) => player.dataset[`status${state[0].toUpperCase()}${state.slice(1)}`] || '';
    const activeTrack = () => tracks[activeIndex];
    const activeTrackId = () => activeTrack()?.dataset.trackId || '';

    const setStatus = (state: PlayerStatus) => {
      if (!status) return;
      const label = statusText(state);
      const trackTitle = activeTrack()?.dataset.trackTitle || '';
      status.textContent = state === 'empty' || state === 'unavailable' ? label : `${label} · ${trackTitle}`;
      player.dataset.playbackState = state;
    };

    const updateTransport = () => {
      const playing = !audio.paused && !audio.ended;
      playButton.setAttribute('aria-pressed', String(playing));
      playButton.setAttribute('aria-label', playing ? playButton.dataset.labelPause || '' : playButton.dataset.labelPlay || '');
      if (playIcon) playIcon.textContent = playing ? 'Ⅱ' : '▶';
      player.classList.toggle('is-playing', playing);
    };

    const updateTrackDisplay = () => {
      const track = activeTrack();
      if (!track) return;
      tracks.forEach((button, index) => {
        const current = index === activeIndex;
        button.classList.toggle('is-current', current);
        if (current) button.setAttribute('aria-current', 'true');
        else button.removeAttribute('aria-current');
      });
      if (position) position.textContent = `${String(activeIndex + 1).padStart(2, '0')} / ${String(tracks.length).padStart(2, '0')}`;
      if (title) title.textContent = track.dataset.trackTitle || '';
      if (artist) artist.textContent = track.dataset.trackArtist || '';
      if (mediaSession && 'MediaMetadata' in window) {
        try {
          mediaSession.metadata = new MediaMetadata({
            title: track.dataset.trackTitle || '',
            artist: track.dataset.trackArtist || '',
            album: 'Stefan Pao · The Nocturnal Archive',
          });
        } catch {}
      }
    };

    const persist = (wasPlaying = restoredPlayingIntent || (!audio.paused && !audio.ended)) => {
      try {
        const state: StoredMusicState = {
          trackId: activeTrackId(),
          currentTime: Number.isFinite(audio.currentTime) ? audio.currentTime : 0,
          wasPlaying,
        };
        sessionStorage.setItem(sessionKey, JSON.stringify(state));
      } catch {}
    };

    const applyPendingSeek = () => {
      if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
      audio.currentTime = Math.min(pendingSeek, Math.max(0, audio.duration - 0.25));
      pendingSeek = 0;
    };

    const loadTrack = (index: number, seek = 0) => {
      activeIndex = (index + tracks.length) % tracks.length;
      pendingSeek = Math.max(0, seek);
      const source = activeTrack()?.dataset.trackSrc || '';
      if (audio.getAttribute('src') !== source) {
        audio.src = source;
        audio.load();
      } else if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) {
        applyPendingSeek();
      }
      updateTrackDisplay();
      updateTransport();
    };

    const startPlayback = async () => {
      try {
        await audio.play();
        restoredPlayingIntent = false;
        setStatus('playing');
        updateTransport();
        persist(true);
      } catch {
        restoredPlayingIntent = false;
        setStatus('unavailable');
        updateTransport();
        persist(false);
      }
    };

    const pausePlayback = () => {
      audio.pause();
      restoredPlayingIntent = false;
      setStatus('paused');
      updateTransport();
      persist(false);
    };

    const chooseTrack = (index: number, shouldPlay: boolean, seek = 0) => {
      audio.pause();
      loadTrack(index, seek);
      if (shouldPlay) void startPlayback();
      else {
        setStatus('paused');
        persist(false);
      }
    };

    const restored = safeStoredState();
    const restoredIndex = restored ? tracks.findIndex((track) => track.dataset.trackId === restored.trackId) : -1;
    restoredPlayingIntent = Boolean(restored?.wasPlaying);
    audio.volume = safeStoredVolume();
    volumeInput.value = String(audio.volume);
    loadTrack(restoredIndex >= 0 ? restoredIndex : 0, restoredIndex >= 0 ? restored?.currentTime || 0 : 0);
    setStatus(restoredPlayingIntent ? 'resume' : 'paused');

    playButton.addEventListener('click', () => {
      if (audio.paused || audio.ended) void startPlayback();
      else pausePlayback();
    });
    previousButton?.addEventListener('click', () => chooseTrack(activeIndex - 1, !audio.paused));
    nextButton?.addEventListener('click', () => chooseTrack(activeIndex + 1, !audio.paused));
    tracks.forEach((track, index) => track.addEventListener('click', () => chooseTrack(index, true)));

    volumeInput.addEventListener('input', () => {
      const next = Number(volumeInput.value);
      audio.volume = Number.isFinite(next) ? Math.min(1, Math.max(0, next)) : 0.72;
      try { localStorage.setItem(volumeKey, String(audio.volume)); } catch {}
      persist();
    });

    audio.addEventListener('loadedmetadata', applyPendingSeek);
    audio.addEventListener('play', () => {
      restoredPlayingIntent = false;
      setStatus('playing');
      updateTransport();
    });
    audio.addEventListener('pause', () => {
      if (restoredPlayingIntent) return;
      if (!audio.ended) setStatus('paused');
      updateTransport();
    });
    audio.addEventListener('timeupdate', () => {
      const now = performance.now();
      if (now - lastPersistedAt < 1_000) return;
      lastPersistedAt = now;
      persist();
    });
    audio.addEventListener('ended', () => chooseTrack(activeIndex + 1, true));
    audio.addEventListener('error', () => {
      setStatus('unavailable');
      updateTransport();
      persist(false);
    });

    setMediaAction('play', () => void startPlayback());
    setMediaAction('pause', pausePlayback);
    setMediaAction('previoustrack', () => chooseTrack(activeIndex - 1, !audio.paused));
    setMediaAction('nexttrack', () => chooseTrack(activeIndex + 1, !audio.paused));

    window.addEventListener('pagehide', () => persist(), { once: true });
    controls.hidden = false;
  });
}

initializeMusicPlayers();
document.addEventListener('astro:page-load', initializeMusicPlayers);

export {};
