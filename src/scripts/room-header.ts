type ArchiveTheme = 'night' | 'day' | 'system';

import { containTabFocus, focusFirstInScope, focusScope } from './focus-scope';
import { applyEffectsQuality, type EffectsPreference } from './effects-policy';

function initializeRoomHeaders() {
  document.querySelectorAll<HTMLElement>('[data-room-header]').forEach((header) => {
    if (header.dataset.initialized === 'true') return;
    header.dataset.initialized = 'true';

    const html = document.documentElement;
    const menuButton = header.querySelector<HTMLButtonElement>('[data-room-menu-toggle]');
    const primaryNav = header.querySelector<HTMLElement>('[data-room-primary-nav]');
    const controlButton = header.querySelector<HTMLButtonElement>('[data-control-toggle]');
    const controlCenter = header.querySelector<HTMLElement>('[data-control-center]');
    const controlCloseButton = header.querySelector<HTMLButtonElement>('[data-control-close]');
    const controlBackdrop = header.querySelector<HTMLButtonElement>('[data-control-backdrop]');
    const themeButton = header.querySelector<HTMLButtonElement>('[data-theme-toggle]');
    const themeIcon = header.querySelector<HTMLElement>('[data-theme-icon]');
    const themeLabel = header.querySelector<HTMLElement>('[data-theme-label]');
    const effectsButton = header.querySelector<HTMLButtonElement>('[data-effects-toggle]');
    const effectsIcon = header.querySelector<HTMLElement>('[data-effects-icon]');
    const effectsLabel = header.querySelector<HTMLElement>('[data-effects-label]');
    const musicButton = header.querySelector<HTMLButtonElement>('[data-music-toggle]');
    const musicPopover = header.querySelector<HTMLElement>('[data-music-popover]');
    const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const systemLight = window.matchMedia('(prefers-color-scheme: light)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const desktopNavigation = window.matchMedia('(min-width: 981px)');
    const compactExperience = window.matchMedia('(max-width: 980px)');
    const coarsePointer = window.matchMedia('(pointer: coarse)');
    const hoverlessPointer = window.matchMedia('(hover: none)');

    let theme: ArchiveTheme = html.dataset.theme === 'day' || html.dataset.theme === 'system'
      ? html.dataset.theme
      : 'night';
    let effects: EffectsPreference = html.dataset.effects === 'rich' || html.dataset.effects === 'quiet'
      ? html.dataset.effects
      : 'auto';

    const renderedTheme = () => theme === 'system' ? (systemLight.matches ? 'day' : 'night') : theme;
    const themeText = (value: ArchiveTheme) => themeButton?.dataset[value] ?? value;
    const effectsText = (value: EffectsPreference) => effectsButton?.dataset[value] ?? value;

    const applyTheme = (nextTheme: ArchiveTheme, persist = true) => {
      theme = nextTheme;
      html.dataset.theme = theme;
      if (themeLabel) themeLabel.textContent = themeText(theme);
      if (themeIcon) themeIcon.textContent = theme === 'night' ? '☾' : theme === 'day' ? '☼' : '◑';
      if (themeButton) {
        themeButton.dataset.themeState = theme;
        themeButton.setAttribute('aria-label', `${themeButton.dataset.labelBase ?? 'Theme'}: ${themeText(theme)}`);
      }
      if (themeMeta) themeMeta.content = renderedTheme() === 'day' ? '#efede9' : '#070811';
      if (persist) try { localStorage.setItem('archive-theme', theme); } catch {}
    };

    const applyEffects = (nextEffects: EffectsPreference, persist = true) => {
      effects = nextEffects;
      html.dataset.effects = effects;
      applyEffectsQuality(effects);
      if (effectsLabel) effectsLabel.textContent = effectsText(effects);
      if (effectsIcon) effectsIcon.textContent = effects === 'rich' ? '✺' : effects === 'quiet' ? '·' : '✦';
      if (effectsButton) {
        effectsButton.dataset.effectsState = effects;
        effectsButton.setAttribute('aria-label', `${effectsButton.dataset.labelBase ?? 'Effects'}: ${effectsText(effects)}`);
      }
      if (persist) try { localStorage.setItem('archive-effects', effects); } catch {}
    };

    const setMusicOpen = (open: boolean) => {
      musicButton?.setAttribute('aria-expanded', String(open));
      musicPopover?.setAttribute('aria-hidden', String(!open));
      musicPopover?.classList.toggle('is-open', open);
    };

    const setControlOpen = (open: boolean, returnFocus = false) => {
      controlButton?.setAttribute('aria-expanded', String(open));
      controlCenter?.setAttribute('aria-hidden', String(!open));
      controlCenter?.classList.toggle('is-open', open);
      html.classList.toggle('control-open', open);
      if (!open) setMusicOpen(false);
      if (open && controlCenter) focusScope(controlCenter);
      if (!open && returnFocus) controlButton?.focus();
    };

    const setMenuOpen = (open: boolean, returnFocus = false) => {
      menuButton?.setAttribute('aria-expanded', String(open));
      primaryNav?.classList.toggle('is-open', open);
      html.classList.toggle('room-menu-open', open);
      if (primaryNav) {
        if (desktopNavigation.matches) {
          primaryNav.removeAttribute('aria-hidden');
          primaryNav.inert = false;
        } else {
          primaryNav.setAttribute('aria-hidden', String(!open));
          primaryNav.inert = !open;
        }
      }
      if (open) setControlOpen(false);
      if (open && primaryNav && !desktopNavigation.matches) focusFirstInScope(primaryNav);
      if (!open && returnFocus) menuButton?.focus();
    };

    menuButton?.addEventListener('click', () => setMenuOpen(menuButton.getAttribute('aria-expanded') !== 'true'));
    controlButton?.addEventListener('click', () => {
      const nextOpen = controlButton.getAttribute('aria-expanded') !== 'true';
      if (nextOpen) setMenuOpen(false);
      setControlOpen(nextOpen);
    });
    controlCloseButton?.addEventListener('click', () => setControlOpen(false, true));
    controlBackdrop?.addEventListener('click', () => setControlOpen(false, true));
    themeButton?.addEventListener('click', () => {
      const order: ArchiveTheme[] = ['night', 'day', 'system'];
      applyTheme(order[(order.indexOf(theme) + 1) % order.length]);
    });
    effectsButton?.addEventListener('click', () => {
      const order: EffectsPreference[] = ['auto', 'rich', 'quiet'];
      applyEffects(order[(order.indexOf(effects) + 1) % order.length]);
    });
    musicButton?.addEventListener('click', () => setMusicOpen(musicButton.getAttribute('aria-expanded') !== 'true'));
    document.addEventListener('archive:command-open', () => {
      setControlOpen(false);
      setMenuOpen(false);
    });

    primaryNav?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setMenuOpen(false)));
    header.querySelectorAll<HTMLElement>('[data-language-link]').forEach((link) => link.addEventListener('click', () => {
      const target = link.dataset.targetLanguage;
      if (target) try { localStorage.setItem('archive-language', target); } catch {}
    }));

    document.addEventListener('keydown', (event) => {
      if (controlButton?.getAttribute('aria-expanded') === 'true' && controlCenter) {
        if (event.key === 'Tab') {
          containTabFocus(controlCenter, event);
          return;
        }
        if (event.key === 'Escape') {
          event.preventDefault();
          setControlOpen(false, true);
          return;
        }
      }
      if (menuButton?.getAttribute('aria-expanded') === 'true' && primaryNav) {
        if (event.key === 'Tab') {
          containTabFocus(primaryNav, event);
          return;
        }
        if (event.key === 'Escape') {
          event.preventDefault();
          setMenuOpen(false, true);
          return;
        }
      }
    });
    document.addEventListener('pointerdown', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (controlButton?.getAttribute('aria-expanded') === 'true' && !target?.closest('.archive-control')) setControlOpen(false);
    }, { passive: true });
    desktopNavigation.addEventListener('change', () => setMenuOpen(false));
    systemLight.addEventListener('change', () => { if (theme === 'system') applyTheme(theme, false); });
    [reducedMotion, compactExperience, coarsePointer, hoverlessPointer].forEach((query) => {
      query.addEventListener('change', () => { if (effects === 'auto') applyEffects(effects, false); });
    });

    applyTheme(theme, false);
    applyEffects(effects, false);
    setMenuOpen(false);
  });
}

initializeRoomHeaders();
export {};
