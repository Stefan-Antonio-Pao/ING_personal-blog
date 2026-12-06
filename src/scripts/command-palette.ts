import type { CommandIndexRecord } from '../lib/command-index';
import { loadContentIndex } from './content-index';
import { containTabFocus } from './focus-scope';

const maximumResults = 8;

const normalizeSearch = (value: string, language: string) => value
  .normalize('NFKC')
  .toLocaleLowerCase(language === 'zh' ? 'zh-CN' : 'en-US')
  .trim();

export function initCommandPalettes() {
  document.querySelectorAll<HTMLElement>('[data-command-palette]').forEach((palette) => {
    if (palette.dataset.initialized === 'true') return;
    palette.dataset.initialized = 'true';

    const html = document.documentElement;
    const dialog = palette.querySelector<HTMLElement>('[role="dialog"]');
    const query = palette.querySelector<HTMLInputElement>('[data-command-query]');
    const results = palette.querySelector<HTMLElement>('[data-command-results]');
    const count = palette.querySelector<HTMLElement>('[data-command-count]');
    const sectionLabel = palette.querySelector<HTMLElement>('[data-command-section-label]');
    const empty = palette.querySelector<HTMLElement>('[data-command-empty]');
    const emptyTitle = empty?.querySelector<HTMLElement>('b');
    const fullSearch = palette.querySelector<HTMLAnchorElement>('[data-command-full-search]');
    const random = palette.querySelector<HTMLButtonElement>('[data-command-random]');
    const triggers = [...document.querySelectorAll<HTMLAnchorElement>('[data-command-trigger]')];
    const language = palette.dataset.language ?? 'en';
    const endpoint = palette.dataset.indexEndpoint ?? `/${language}/command-index.json`;
    const countTemplate = palette.dataset.countTemplate ?? '{count}';
    const recentLabel = palette.dataset.recentLabel ?? '';
    const matchLabel = palette.dataset.matchLabel ?? '';
    const loadingLabel = palette.dataset.loadingLabel ?? '';
    const errorLabel = palette.dataset.errorLabel ?? '';
    let recordData: CommandIndexRecord[] = [];
    let recordElements: HTMLAnchorElement[] = [];
    let visibleRecords: HTMLAnchorElement[] = [];
    let activeIndex = 0;
    let returnFocus: HTMLElement | null = null;
    let analyticsTimer = 0;
    let loadPromise: Promise<void> | null = null;
    let loadFailed = false;

    const isOpen = () => palette.classList.contains('is-open');

    const setActive = (index: number, focus = false) => {
      if (!visibleRecords.length) {
        activeIndex = 0;
        return;
      }
      activeIndex = (index + visibleRecords.length) % visibleRecords.length;
      visibleRecords.forEach((record, recordIndex) => {
        const active = recordIndex === activeIndex;
        record.classList.toggle('is-active', active);
        record.setAttribute('aria-current', String(active));
      });
      if (focus) visibleRecords[activeIndex]?.focus();
    };

    const updateFullSearch = () => {
      if (!fullSearch) return;
      const term = query?.value.trim() ?? '';
      const target = new URL(fullSearch.href, window.location.origin);
      if (term) target.searchParams.set('q', term);
      else target.searchParams.delete('q');
      fullSearch.href = `${target.pathname}${target.search}`;
    };

    const apply = () => {
      updateFullSearch();
      if (loadFailed) return;
      if (!recordData.length) {
        if (count) count.textContent = loadingLabel;
        if (empty) empty.hidden = true;
        return;
      }

      const term = normalizeSearch(query?.value ?? '', language);
      const matches = recordElements.filter((record) => !term || (record.dataset.search ?? '').includes(term));
      visibleRecords = matches.slice(0, maximumResults);
      recordElements.forEach((record) => {
        record.hidden = !visibleRecords.includes(record);
        record.classList.remove('is-active');
        record.setAttribute('aria-current', 'false');
      });
      if (sectionLabel) sectionLabel.textContent = term ? matchLabel : recentLabel;
      if (count) count.textContent = countTemplate.replace('{count}', String(matches.length));
      if (empty) empty.hidden = matches.length !== 0;
      setActive(0);
      window.clearTimeout(analyticsTimer);
      if (term) {
        analyticsTimer = window.setTimeout(() => {
          document.dispatchEvent(new CustomEvent('archive:search-result', {
            detail: { result: matches.length ? 'hit' : 'empty' },
          }));
        }, 650);
      }
    };

    const bindRecord = (record: HTMLAnchorElement) => {
      record.addEventListener('pointerenter', () => {
        const visibleIndex = visibleRecords.indexOf(record);
        if (visibleIndex >= 0) setActive(visibleIndex);
      });
      record.addEventListener('focus', () => {
        const visibleIndex = visibleRecords.indexOf(record);
        if (visibleIndex >= 0) setActive(visibleIndex);
      });
    };

    const renderRecords = () => {
      if (!results) return;
      results.replaceChildren();
      recordElements = recordData.map((record, index) => {
        const link = document.createElement('a');
        const coordinate = document.createElement('span');
        const identity = document.createElement('div');
        const meta = document.createElement('small');
        const title = document.createElement('b');
        const date = document.createElement('time');
        const arrow = document.createElement('i');

        link.href = record.href;
        link.dataset.commandRecord = record.id;
        link.dataset.search = record.searchText;
        link.dataset.commandKind = record.kind;
        link.setAttribute('aria-current', 'false');
        coordinate.textContent = String(index + 1).padStart(2, '0');
        meta.textContent = `${record.kindLabel} · ${record.status}`;
        title.textContent = record.title;
        date.dateTime = record.date;
        date.textContent = record.dateLabel;
        arrow.textContent = '↗';
        arrow.setAttribute('aria-hidden', 'true');
        identity.append(meta, title);
        link.append(coordinate, identity, date, arrow);
        bindRecord(link);
        return link;
      });
      results.append(...recordElements);
    };

    const loadIndex = () => {
      if (loadPromise) return loadPromise;
      loadPromise = loadContentIndex(endpoint)
        .then((value) => {
          recordData = value;
          renderRecords();
          if (random) random.disabled = recordData.length === 0;
          apply();
        })
        .catch(() => {
          loadFailed = true;
          if (count) count.textContent = errorLabel;
          if (emptyTitle) emptyTitle.textContent = errorLabel;
          if (empty) empty.hidden = false;
          if (random) random.disabled = true;
        });
      return loadPromise;
    };

    const open = (source?: HTMLElement | null) => {
      if (isOpen()) return;
      const visibleTrigger = triggers.find((trigger) => getComputedStyle(trigger).visibility !== 'hidden');
      if (!visibleTrigger) return;
      const controlTrigger = source?.closest<HTMLElement>('[data-archive-chrome]')?.querySelector<HTMLElement>('[data-control-toggle]');
      returnFocus = source?.closest('[data-control-center]')
        ? controlTrigger ?? visibleTrigger
        : source ?? (document.activeElement instanceof HTMLElement ? document.activeElement : visibleTrigger);
      document.dispatchEvent(new CustomEvent('archive:command-open'));
      palette.classList.add('is-open');
      palette.setAttribute('aria-hidden', 'false');
      triggers.forEach((trigger) => trigger.setAttribute('aria-expanded', 'true'));
      html.classList.add('command-open');
      void loadIndex();
      apply();
      requestAnimationFrame(() => query?.focus());
    };

    const close = (restoreFocus = true) => {
      if (!isOpen()) return;
      palette.classList.remove('is-open');
      palette.setAttribute('aria-hidden', 'true');
      triggers.forEach((trigger) => trigger.setAttribute('aria-expanded', 'false'));
      html.classList.remove('command-open');
      if (restoreFocus) returnFocus?.focus();
    };

    triggers.forEach((trigger) => {
      trigger.addEventListener('click', (event) => {
        event.preventDefault();
        open(trigger);
      });
      trigger.addEventListener('pointerenter', () => { void loadIndex(); }, { once: true });
      trigger.addEventListener('focus', () => { void loadIndex(); }, { once: true });
    });
    palette.querySelectorAll<HTMLButtonElement>('[data-command-close]').forEach((button) => {
      button.addEventListener('click', () => close());
    });
    query?.addEventListener('input', apply);
    random?.addEventListener('click', () => {
      const candidates = recordData.filter((record) => new URL(record.href, window.location.origin).pathname !== window.location.pathname);
      const pool = candidates.length ? candidates : recordData;
      const destination = pool[Math.floor(Math.random() * pool.length)];
      if (destination) window.location.assign(destination.href);
    });

    document.addEventListener('keydown', (event) => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      const typing = target?.matches('input, textarea, select, [contenteditable="true"]');
      const commandKey = (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k';
      const slashKey = event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey;

      if (!isOpen() && (commandKey || slashKey)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        open(target);
        return;
      }
      if (!isOpen()) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        close();
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActive(activeIndex + 1, true);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActive(activeIndex - 1, true);
      } else if (event.key === 'Enter' && document.activeElement === query && visibleRecords[activeIndex]) {
        event.preventDefault();
        visibleRecords[activeIndex].click();
      } else if (event.key === 'Tab' && dialog) {
        containTabFocus(dialog, event);
      }
    }, { capture: true });

    updateFullSearch();
  });
}
