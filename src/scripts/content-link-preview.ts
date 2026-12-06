import type { CommandIndexRecord } from '../lib/command-index';
import { loadContentIndex } from './content-index';

const previewMedia = '(hover: hover) and (pointer: fine) and (min-width: 981px)';
const showDelay = 220;

const hrefKey = (href: string) => {
  const url = new URL(href, window.location.origin);
  const pathname = url.pathname.endsWith('/') ? url.pathname : `${url.pathname}/`;
  return `${pathname}${url.hash}`;
};

export function initContentLinkPreviews() {
  document.querySelectorAll<HTMLElement>('[data-content-link-preview]').forEach((preview) => {
    if (preview.dataset.initialized === 'true') return;
    preview.dataset.initialized = 'true';

    const media = window.matchMedia(previewMedia);
    const title = preview.querySelector<HTMLElement>('[data-link-preview-title]');
    const summary = preview.querySelector<HTMLElement>('[data-link-preview-summary]');
    const meta = preview.querySelector<HTMLElement>('[data-link-preview-meta]');
    const date = preview.querySelector<HTMLTimeElement>('[data-link-preview-date]');
    const language = document.documentElement.lang === 'en' ? 'en' : 'zh';
    const endpoint = `/${language}/command-index.json`;
    const originalDescriptions = new WeakMap<HTMLAnchorElement, string | null>();
    let records = new Map<string, CommandIndexRecord>();
    let loadPromise: Promise<void> | null = null;
    let pendingTarget: HTMLAnchorElement | null = null;
    let activeTarget: HTMLAnchorElement | null = null;
    let showTimer = 0;

    const candidateFrom = (target: EventTarget | null) => {
      if (!media.matches || !(target instanceof Element)) return null;
      const anchor = target.closest<HTMLAnchorElement>('main a[href]');
      if (!anchor || anchor.hasAttribute('download') || anchor.closest('[data-no-link-preview]')) return null;
      const destination = new URL(anchor.href, window.location.href);
      if (destination.origin !== window.location.origin) return null;
      return anchor;
    };

    const restoreDescription = (anchor: HTMLAnchorElement | null) => {
      if (!anchor || !originalDescriptions.has(anchor)) return;
      const original = originalDescriptions.get(anchor);
      if (original) anchor.setAttribute('aria-describedby', original);
      else anchor.removeAttribute('aria-describedby');
      originalDescriptions.delete(anchor);
    };

    const hide = () => {
      window.clearTimeout(showTimer);
      pendingTarget = null;
      preview.classList.remove('is-measuring', 'is-visible', 'is-above');
      preview.setAttribute('aria-hidden', 'true');
      restoreDescription(activeTarget);
      activeTarget = null;
    };

    const position = (anchor: HTMLAnchorElement) => {
      preview.classList.add('is-measuring');
      const anchorRect = anchor.getBoundingClientRect();
      const previewRect = preview.getBoundingClientRect();
      const margin = 16;
      const gap = 14;
      const left = Math.min(
        window.innerWidth - previewRect.width - margin,
        Math.max(margin, anchorRect.left + anchorRect.width / 2 - previewRect.width / 2),
      );
      const below = anchorRect.bottom + gap;
      const above = anchorRect.top - previewRect.height - gap;
      const placeAbove = below + previewRect.height > window.innerHeight - margin && above >= margin;
      preview.style.left = `${Math.round(left)}px`;
      preview.style.top = `${Math.round(placeAbove ? above : below)}px`;
      preview.classList.toggle('is-above', placeAbove);
      preview.classList.remove('is-measuring');
      preview.classList.add('is-visible');
    };

    const show = (anchor: HTMLAnchorElement, record: CommandIndexRecord) => {
      hide();
      activeTarget = anchor;
      preview.dataset.kind = record.kind;
      if (title) title.textContent = record.title;
      if (summary) summary.textContent = record.summary;
      if (meta) meta.textContent = `${record.kindLabel} · ${record.status}`;
      if (date) {
        date.dateTime = record.date;
        date.textContent = record.dateLabel;
      }
      originalDescriptions.set(anchor, anchor.getAttribute('aria-describedby'));
      const describedBy = [anchor.getAttribute('aria-describedby'), preview.id].filter(Boolean).join(' ');
      anchor.setAttribute('aria-describedby', describedBy);
      preview.setAttribute('aria-hidden', 'false');
      position(anchor);
    };

    const loadIndex = () => {
      if (loadPromise) return loadPromise;
      loadPromise = loadContentIndex(endpoint)
        .then((value) => {
          records = new Map(value.map((record) => [hrefKey(record.href), record]));
        })
        .catch(() => {
          records.clear();
        });
      return loadPromise;
    };

    const schedule = (anchor: HTMLAnchorElement, delay = showDelay) => {
      if (pendingTarget === anchor || activeTarget === anchor) return;
      window.clearTimeout(showTimer);
      pendingTarget = anchor;
      void loadIndex().then(() => {
        if (pendingTarget !== anchor || !media.matches) return;
        const record = records.get(hrefKey(anchor.href));
        if (!record) {
          pendingTarget = null;
          return;
        }
        showTimer = window.setTimeout(() => {
          if (pendingTarget === anchor) show(anchor, record);
        }, delay);
      });
    };

    document.addEventListener('pointerover', (event) => {
      const anchor = candidateFrom(event.target);
      if (anchor) schedule(anchor);
    }, { passive: true });
    document.addEventListener('pointerout', (event) => {
      const anchor = candidateFrom(event.target);
      if (!anchor) return;
      const relatedAnchor = candidateFrom(event.relatedTarget);
      if (relatedAnchor === anchor) return;
      if (pendingTarget === anchor || activeTarget === anchor) hide();
    }, { passive: true });
    document.addEventListener('focusin', (event) => {
      const anchor = candidateFrom(event.target);
      if (anchor) schedule(anchor, 80);
    });
    document.addEventListener('focusout', (event) => {
      const anchor = candidateFrom(event.target);
      if (anchor && (pendingTarget === anchor || activeTarget === anchor)) hide();
    });
    window.addEventListener('scroll', hide, { passive: true });
    window.addEventListener('resize', hide, { passive: true });
    media.addEventListener('change', hide);
  });
}
