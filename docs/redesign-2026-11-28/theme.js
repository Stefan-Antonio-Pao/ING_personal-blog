'use strict';

(() => {
  const key = 'stefan-pao-redesign-theme';
  const query = new URL(location.href).searchParams.get('theme');
  const system = matchMedia('(prefers-color-scheme: dark)');
  const supported = (theme) => theme === 'light' || theme === 'dark';
  let preference;
  try { preference = localStorage.getItem(key); } catch {}

  function save(theme) {
    preference = theme;
    try { localStorage.setItem(key, theme); } catch {}
  }

  function apply() {
    const theme = supported(preference) ? preference : system.matches ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    for (const control of document.querySelectorAll('[data-theme-toggle]')) {
      control.textContent = theme === 'dark' ? control.dataset.light : control.dataset.dark;
    }
  }

  if (supported(query)) save(query);
  apply();
  document.addEventListener('DOMContentLoaded', apply, { once: true });
  system.addEventListener('change', apply);
  document.addEventListener('click', (event) => {
    if (!event.target.closest('[data-theme-toggle]')) return;
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    save(next);
    const address = new URL(location.href);
    address.searchParams.delete('theme');
    try { history.replaceState(null, '', address); } catch {}
    apply();
  });
})();
