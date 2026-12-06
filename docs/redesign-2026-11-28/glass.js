'use strict';

(() => {
  const root = document.documentElement;
  const key = 'stefan-pao-redesign-glass';
  const supported = (mode) => mode === 'light' || mode === 'liquid';
  const query = new URL(location.href).searchParams.get('glass');
  const finePointer = matchMedia('(any-hover: hover) and (any-pointer: fine)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const solidPreferred = matchMedia('(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)');

  let stored;
  try { stored = localStorage.getItem(key); } catch {}
  root.dataset.glass = supported(query) ? query : supported(stored) ? stored : 'light';
  if (supported(query)) {
    try { localStorage.setItem(key, query); } catch {}
  }

  function updateControls() {
    for (const control of document.querySelectorAll('[data-glass-mode]')) {
      control.setAttribute('aria-pressed', String(root.dataset.glass === control.dataset.glassMode));
    }
  }

  function positionSlider(bar, animate = false) {
    const selection = bar.querySelector('[data-glass-segment]:is([aria-current="true"], [aria-pressed="true"])');
    const slider = bar.querySelector('.glass-slider');
    if (!selection || !slider) return;
    const bounds = selection.getBoundingClientRect();
    const rail = bar.getBoundingClientRect();
    if (animate) slider.setAttribute('data-moving', '');
    slider.style.setProperty('--slider-x', `${bounds.left - rail.left}px`);
    slider.style.setProperty('--slider-y', `${bounds.top - rail.top}px`);
    slider.style.setProperty('--slider-width', `${bounds.width}px`);
    slider.style.setProperty('--slider-height', `${bounds.height}px`);
    bar.dataset.sliderReady = '';
  }

  function addRefractionFilters() {
    if (!CSS.supports('backdrop-filter', 'url("#glass-rail-optics") blur(2px)')) return;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'absolute';
    // The two channels of the map bend horizontal and vertical edges separately.
    svg.innerHTML = `<defs>${[['glass-rail-optics', 42], ['glass-slider-optics', 30]].map(([id, strength]) => `
      <filter id="${id}" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feImage href="assets/glass-displacement.svg" x="0%" y="0%" width="100%" height="100%" preserveAspectRatio="none" result="glass-edge"/>
        <feDisplacementMap in="SourceGraphic" in2="glass-edge" scale="${strength}" xChannelSelector="R" yChannelSelector="G"/>
      </filter>`).join('')}</defs>`;
    document.body.prepend(svg);
  }

  document.addEventListener('DOMContentLoaded', () => {
    updateControls();
    addRefractionFilters();
    const observer = new ResizeObserver(entries => {
      for (const { target } of entries) positionSlider(target);
    });
    for (const bar of document.querySelectorAll('[data-glass-segments]')) {
      positionSlider(bar);
      observer.observe(bar);
    }
  }, { once: true });

  document.addEventListener('change', event => {
    if (event.target.matches('[data-glass-segments]')) positionSlider(event.target, true);
  });
  document.addEventListener('click', (event) => {
    const sample = event.target.closest('button[data-glass-segment]');
    if (sample) {
      const bar = sample.closest('[data-glass-segments]');
      if (sample.getAttribute('aria-pressed') === 'true') return;
      bar.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false');
      sample.setAttribute('aria-pressed', 'true');
      bar.querySelector('[role="status"]').textContent = sample.dataset.sampleCount;
      positionSlider(bar, true);
      return;
    }
    const control = event.target.closest('button[data-glass-mode]');
    const mode = control?.dataset.glassMode;
    if (!supported(mode) || root.dataset.glass === mode) return;
    root.dataset.glass = mode;
    try { localStorage.setItem(key, mode); } catch {}
    const address = new URL(location.href);
    address.searchParams.set('glass', mode);
    try { history.replaceState(null, '', address); } catch {}
    updateControls();
  });

  let tracker;
  let material;
  let point;
  let frame = 0;

  function clearReflection() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (material) {
      delete material.dataset.glassActive;
      material.style.removeProperty('--glass-x');
      material.style.removeProperty('--glass-y');
    }
    tracker = material = point = undefined;
  }

  function drawReflection() {
    frame = 0;
    const { left, top, width, height } = material.getBoundingClientRect();
    if (!width || !height) return clearReflection();
    const x = Math.min(width, Math.max(0, point.x - left));
    const y = Math.min(height, Math.max(0, point.y - top));
    material.style.setProperty('--glass-x', `${Math.round(x)}px`);
    material.style.setProperty('--glass-y', `${Math.round(y)}px`);
    material.dataset.glassActive = '';
  }

  function moveReflection(event) {
    if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
    if (!finePointer.matches || reducedMotion.matches || solidPreferred.matches) return;
    const surface = event.target.closest('[data-glass-track]');
    if (!surface || surface !== tracker) {
      clearReflection();
      if (!surface) return;
      tracker = surface;
      material = surface.matches('.glass-surface') ? surface : surface.querySelector('.header-material.glass-surface');
    }
    if (!material) return;
    point = { x: event.clientX, y: event.clientY };
    if (!frame) frame = requestAnimationFrame(drawReflection);
  }

  document.addEventListener('pointerover', moveReflection, { passive: true });
  document.addEventListener('pointermove', moveReflection, { passive: true });
  document.addEventListener('pointerout', (event) => {
    if (!event.relatedTarget) clearReflection();
  }, { passive: true });
  document.addEventListener('pointercancel', clearReflection, { passive: true });
  document.addEventListener('toggle', (event) => {
    if (tracker && event.target instanceof HTMLDetailsElement && !event.target.open && event.target.contains(tracker)) {
      clearReflection();
    }
  }, true);
  window.addEventListener('blur', clearReflection);
  window.addEventListener('scroll', clearReflection, { passive: true });
  for (const preference of [finePointer, reducedMotion, solidPreferred]) {
    preference.addEventListener('change', clearReflection);
  }
})();
