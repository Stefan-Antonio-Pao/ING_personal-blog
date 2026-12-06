'use strict';

(() => {
  const rail = document.querySelector('[data-glass-segments]');
  const results = document.querySelector('[data-filter-results]');
  if (!rail || !results) return;

  const segments = [...rail.querySelectorAll('a[data-glass-segment][data-filter]')];
  const available = new Set(segments.map(segment => segment.dataset.filter));
  const items = [...results.querySelectorAll('[data-category]')];
  const empty = document.querySelector('[data-filter-empty]');
  const count = rail.querySelector('[data-filter-count]');
  const language = document.querySelector('[data-language-link]');
  const isNotes = available.has('writing') && available.has('media');
  let currentFilter;

  function filterFromAddress() {
    const query = new URLSearchParams(location.search);
    const filter = query.get('filter');
    if (available.has(filter)) return filter;
    if (filter === null && isNotes) {
      const type = query.get('type');
      if (type === 'article') return 'writing';
      if (type === 'multimedia') return 'media';
    }
    return 'all';
  }

  function updateFilter() {
    const selected = filterFromAddress();
    if (currentFilter === selected) return;
    const focusedItem = document.activeElement?.closest('[data-category]');
    let shown = 0;
    for (const item of items) {
      const visible = selected === 'all' || item.dataset.category === selected;
      item.hidden = !visible;
      if (visible) shown += 1;
    }

    let currentSegment;
    for (const segment of segments) {
      if (segment.dataset.filter === selected) {
        segment.setAttribute('aria-current', 'true');
        currentSegment = segment;
      } else {
        segment.removeAttribute('aria-current');
      }
    }

    if (count) {
      const template = shown === 1 ? count.dataset.singular : count.dataset.plural;
      count.textContent = template.replace('{count}', shown);
    }
    if (empty) empty.hidden = shown !== 0;
    if (language) {
      const alternate = new URL(language.href);
      if (selected === 'all') alternate.searchParams.delete('filter');
      else alternate.searchParams.set('filter', selected);
      language.href = alternate.href;
    }
    if (focusedItem?.hidden) currentSegment?.focus({ preventScroll: true });
    if (currentFilter !== undefined) rail.dispatchEvent(new Event('filterchange', { bubbles: true }));
    currentFilter = selected;
  }

  rail.addEventListener('click', event => {
    const segment = event.target.closest('a[data-glass-segment][data-filter]');
    if (!segment || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();

    const next = new URL(location.href);
    const filter = segment.dataset.filter;
    if (filter === 'all') next.searchParams.delete('filter');
    else next.searchParams.set('filter', filter);
    if (isNotes) next.searchParams.delete('type');
    if (next.href !== location.href) history.pushState(null, '', next);
    updateFilter();
  });

  window.addEventListener('popstate', updateFilter);
  updateFilter();
})();
