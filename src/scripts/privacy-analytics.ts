type AnalyticsEvent =
  | 'page_view'
  | 'home_enter'
  | 'navigation'
  | 'music_toggle'
  | 'search_result'
  | 'preference_change'
  | 'resource_error'
  | 'performance_bucket';

type AnalyticsPayload = Record<string, string> & { event: AnalyticsEvent; locale: string; path: string };
type PrivacyNavigator = Navigator & { globalPrivacyControl?: boolean; userAgentData?: { brands?: Array<{ brand: string }> } };
type PerformanceMetric = 'page_load' | 'lcp' | 'inp' | 'cls';
type PerformanceBucket = 'good' | 'needs-improvement' | 'poor';
type LargestPaintEntry = PerformanceEntry & { startTime: number };
type LayoutShiftEntry = PerformanceEntry & { value: number; hadRecentInput: boolean };
type InteractionEntry = PerformanceEntry & { duration: number; interactionId: number };

function initializePrivacyAnalytics() {
  const body = document.body;
  if (!body || body.dataset.analyticsEnabled !== 'true' || body.dataset.analyticsInitialized === 'true') return;
  body.dataset.analyticsInitialized = 'true';

  const privacyNavigator = navigator as PrivacyNavigator;
  if (navigator.doNotTrack === '1' || privacyNavigator.globalPrivacyControl === true) return;

  const endpoint = new URL(body.dataset.analyticsEndpoint || '/api/analytics', location.origin);
  if (endpoint.origin !== location.origin) return;

  const locale = document.documentElement.lang === 'zh' ? 'zh' : 'en';
  const path = location.pathname;
  const version = body.dataset.siteVersion || 'unknown';
  const sentResourceErrors = new Set<string>();
  const sentPerformance = new Set<PerformanceMetric>();

  const send = (event: AnalyticsEvent, details: Record<string, string> = {}) => {
    const payload: AnalyticsPayload = { event, locale, path, ...details };
    const json = JSON.stringify(payload);
    try {
      if (navigator.sendBeacon(endpoint, new Blob([json], { type: 'application/json' }))) return;
    } catch {}
    void fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: json,
      credentials: 'omit',
      keepalive: true,
    }).catch(() => undefined);
  };

  const browserFamily = () => {
    const brands = privacyNavigator.userAgentData?.brands?.map(({ brand }) => brand.toLowerCase()).join(' ') || '';
    const agent = navigator.userAgent.toLowerCase();
    if (brands.includes('chrom') || /(?:chrome|crios|edg|opr)\//u.test(agent)) return 'chromium';
    if (agent.includes('firefox/') || agent.includes('fxios/')) return 'firefox';
    if (agent.includes('safari/') && !agent.includes('chrome/')) return 'safari';
    return 'other';
  };

  const deviceGroup = () => {
    const width = Math.min(screen.width || innerWidth, innerWidth);
    if (width < 720) return 'mobile';
    if (width < 1100) return 'tablet';
    return 'desktop';
  };

  const performanceBucket = (metric: PerformanceMetric, value: number): PerformanceBucket => {
    const thresholds: Record<PerformanceMetric, [number, number]> = {
      page_load: [2_000, 4_000],
      lcp: [2_500, 4_000],
      inp: [200, 500],
      cls: [0.1, 0.25],
    };
    const [good, poor] = thresholds[metric];
    return value <= good ? 'good' : value <= poor ? 'needs-improvement' : 'poor';
  };

  const sendPerformance = (metric: PerformanceMetric, value: number) => {
    if (!Number.isFinite(value) || value < 0 || sentPerformance.has(metric)) return;
    sentPerformance.add(metric);
    send('performance_bucket', { metric, bucket: performanceBucket(metric, value) });
  };

  const navigationTarget = (href: string) => {
    const url = new URL(href, location.href);
    if (url.origin !== location.origin) return 'other';
    const segments = url.pathname.split('/').filter(Boolean);
    const room = segments[1] || 'archive';
    const allowed = new Set(['archive', 'projects', 'writing', 'gallery', 'profile', 'research', 'now', 'timeline', 'library', 'lab', 'topics', 'contact', 'search', 'privacy']);
    return allowed.has(room) ? room : 'other';
  };

  const dispatchPageView = () => send('page_view', {
    theme: ['night', 'day', 'system'].includes(document.documentElement.dataset.theme || '') ? document.documentElement.dataset.theme! : 'night',
    effects: ['auto', 'rich', 'quiet'].includes(document.documentElement.dataset.effects || '') ? document.documentElement.dataset.effects! : 'auto',
    device: deviceGroup(),
    browser: browserFamily(),
    version,
  });

  const scheduleIdle = (window as unknown as { requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number }).requestIdleCallback;
  if (scheduleIdle) {
    scheduleIdle.call(window, dispatchPageView, { timeout: 1_500 });
  } else {
    setTimeout(dispatchPageView, 500);
  }

  const observers: PerformanceObserver[] = [];
  const supportedEntries = new Set(globalThis.PerformanceObserver?.supportedEntryTypes || []);
  let latestLcp = 0;
  let clsValue = 0;
  let clsWindowValue = 0;
  let clsWindowStart = 0;
  let clsWindowLast = 0;
  const interactions = new Map<number, number>();

  const observe = (type: string, callback: PerformanceObserverCallback, settings: PerformanceObserverInit = { type, buffered: true }) => {
    if (!globalThis.PerformanceObserver || !supportedEntries.has(type)) return false;
    try {
      const observer = new PerformanceObserver(callback);
      observer.observe(settings);
      observers.push(observer);
      return true;
    } catch {
      return false;
    }
  };

  const lcpSupported = observe('largest-contentful-paint', (list) => {
    for (const entry of list.getEntries() as LargestPaintEntry[]) latestLcp = Math.max(latestLcp, entry.startTime);
  });
  const clsSupported = observe('layout-shift', (list) => {
    for (const entry of list.getEntries() as LayoutShiftEntry[]) {
      if (entry.hadRecentInput) continue;
      if (entry.startTime - clsWindowLast < 1_000 && entry.startTime - clsWindowStart < 5_000) {
        clsWindowValue += entry.value;
      } else {
        clsWindowValue = entry.value;
        clsWindowStart = entry.startTime;
      }
      clsWindowLast = entry.startTime;
      clsValue = Math.max(clsValue, clsWindowValue);
    }
  });
  const inpSupported = observe('event', (list) => {
    for (const entry of list.getEntries() as InteractionEntry[]) {
      if (!entry.interactionId) continue;
      interactions.set(entry.interactionId, Math.max(interactions.get(entry.interactionId) || 0, entry.duration));
    }
  }, { type: 'event', buffered: true, durationThreshold: 40 } as PerformanceObserverInit);

  const flushPerformance = () => {
    if (lcpSupported && latestLcp > 0) sendPerformance('lcp', latestLcp);
    if (clsSupported) sendPerformance('cls', clsValue);
    if (inpSupported && interactions.size) {
      const durations = [...interactions.values()].sort((left, right) => right - left);
      sendPerformance('inp', durations[Math.min(Math.floor(durations.length / 50), durations.length - 1)]);
    }
  };

  const reportPageLoad = () => {
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const value = navigation?.loadEventEnd || navigation?.domComplete || 0;
    if (value > 0) sendPerformance('page_load', value);
  };
  if (document.readyState === 'complete') {
    queueMicrotask(reportPageLoad);
  } else {
    window.addEventListener('load', () => setTimeout(reportPageLoad, 0), { once: true });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPerformance();
  });
  window.addEventListener('pagehide', () => {
    flushPerformance();
    observers.forEach((observer) => observer.disconnect());
  }, { once: true });

  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target.closest('[data-enter-archive]')) send('home_enter');
    if (target.closest('[data-music-toggle]')) send('music_toggle');

    const link = target.closest<HTMLAnchorElement>('a[href]');
    if (link && !link.hasAttribute('download')) send('navigation', { target: navigationTarget(link.href) });

    if (target.closest('[data-theme-toggle]')) {
      queueMicrotask(() => {
        const theme = document.documentElement.dataset.theme;
        if (theme === 'night' || theme === 'day' || theme === 'system') send('preference_change', { preference: `theme-${theme}` });
      });
    }
    if (target.closest('[data-effects-toggle]')) {
      queueMicrotask(() => {
        const effects = document.documentElement.dataset.effects;
        if (effects === 'auto' || effects === 'rich' || effects === 'quiet') send('preference_change', { preference: `effects-${effects}` });
      });
    }
  }, { passive: true });

  document.addEventListener('archive:search-result', (event) => {
    if (!(event instanceof CustomEvent) || (event.detail?.result !== 'hit' && event.detail?.result !== 'empty')) return;
    send('search_result', { result: event.detail.result });
  });

  window.addEventListener('error', (event) => {
    const element = event.target instanceof Element ? event.target : null;
    if (!element) return;
    const tag = element.tagName.toLowerCase();
    const resource = tag === 'img' || tag === 'picture' ? 'image'
      : tag === 'script' ? 'script'
      : tag === 'link' ? 'style'
      : tag === 'audio' ? 'audio'
      : tag === 'video' ? 'video'
      : 'other';
    if (sentResourceErrors.has(resource)) return;
    sentResourceErrors.add(resource);
    send('resource_error', { resource });
  }, true);
}

initializePrivacyAnalytics();

export {};
