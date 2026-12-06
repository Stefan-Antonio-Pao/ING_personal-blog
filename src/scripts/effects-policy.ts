export type EffectsPreference = 'auto' | 'rich' | 'quiet';
export type EffectsQuality = 'cinematic' | 'balanced' | 'core-art';

type NavigatorCapabilities = Navigator & {
  connection?: { saveData?: boolean };
  deviceMemory?: number;
};

function mediaMatches(query: string) {
  return typeof window !== 'undefined' && window.matchMedia(query).matches;
}

/**
 * Resolve the visual budget locally. Auto deliberately starts below Rich and
 * may be downgraded later, but it is never promoted to the explicit Rich tier.
 */
export function resolveEffectsQuality(preference: EffectsPreference): EffectsQuality {
  if (preference === 'rich') return 'cinematic';
  if (preference === 'quiet') return 'core-art';
  if (typeof navigator === 'undefined') return 'core-art';

  const capabilities = navigator as NavigatorCapabilities;
  const compactViewport = mediaMatches('(max-width: 980px)');
  const touchFirst = mediaMatches('(hover: none)') || mediaMatches('(pointer: coarse)');
  const reducedMotion = mediaMatches('(prefers-reduced-motion: reduce)');
  const lowMemory = typeof capabilities.deviceMemory === 'number' && capabilities.deviceMemory <= 4;
  const lowConcurrency = typeof capabilities.hardwareConcurrency === 'number' && capabilities.hardwareConcurrency <= 4;

  if (
    reducedMotion
    || capabilities.connection?.saveData
    || compactViewport
    || touchFirst
    || lowMemory
    || lowConcurrency
  ) return 'core-art';

  return 'balanced';
}

export function applyEffectsQuality(preference: EffectsPreference, experienceRoot?: HTMLElement | null) {
  const quality = resolveEffectsQuality(preference);
  document.documentElement.dataset.effectsQuality = quality;
  if (experienceRoot) experienceRoot.dataset.quality = quality;
  return quality;
}
