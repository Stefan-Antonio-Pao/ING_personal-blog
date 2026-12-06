'use strict';

(() => {
  const root = document.documentElement;
  const systemTheme = matchMedia('(prefers-color-scheme: dark)');
  const keys = { theme: 'stefanpao-theme', glass: 'stefanpao-glass' };
  const values = { theme: ['light', 'dark'], glass: ['light', 'liquid'] };
  const address = new URL(location.href);

  function readPreference(name) {
    const query = address.searchParams.get(name);
    if (values[name].includes(query)) {
      storePreference(name, query);
      return query;
    }
    try {
      const saved = localStorage.getItem(keys[name]);
      if (values[name].includes(saved)) return saved;
    } catch {
      // The choice still works on the current page when storage is unavailable.
    }
  }

  function storePreference(name, value) {
    try {
      localStorage.setItem(keys[name], value);
    } catch {
      // The current page keeps the selected mode.
    }
  }

  let theme = readPreference('theme');
  let glass = readPreference('glass') ?? 'liquid';

  function applyPreferences() {
    root.dataset.theme = theme ?? (systemTheme.matches ? 'dark' : 'light');
    root.dataset.glass = glass;
  }

  function updateButtons() {
    for (const name of Object.keys(values)) {
      for (const button of document.querySelectorAll(`button[data-${name}-toggle]`)) {
        button.querySelector('[data-preference-value]').textContent = button.dataset[root.dataset[name]];
        button.hidden = false;
      }
    }
  }

  root.dataset.js = '';
  applyPreferences();
  document.addEventListener('DOMContentLoaded', updateButtons, { once: true });
  systemTheme.addEventListener('change', () => {
    applyPreferences();
    updateButtons();
  });

  document.addEventListener('click', event => {
    const button = event.target.closest('button[data-theme-toggle], button[data-glass-toggle]');
    if (!button) return;

    const name = button.hasAttribute('data-theme-toggle') ? 'theme' : 'glass';
    const next = values[name].find(value => value !== root.dataset[name]);
    if (name === 'theme') theme = next;
    else glass = next;
    storePreference(name, next);

    const nextAddress = new URL(location.href);
    if (nextAddress.searchParams.has(name)) {
      nextAddress.searchParams.delete(name);
      history.replaceState(history.state, '', nextAddress);
    }
    applyPreferences();
    updateButtons();
    if (name === 'glass') document.dispatchEvent(new Event('glasschange'));
  });
})();
