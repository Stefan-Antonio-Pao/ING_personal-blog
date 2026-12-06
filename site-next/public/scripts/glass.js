'use strict';

(() => {
  const root = document.documentElement;
  const finePointer = matchMedia('(any-hover: hover) and (any-pointer: fine)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const solidPreferred = matchMedia(
    '(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)',
  );
  const chromium = navigator.userAgentData?.brands.some(({ brand }) => brand === 'Chromium')
    || (navigator.vendor === 'Google Inc.' && /\bChrom(?:e|ium)\//.test(navigator.userAgent));
  const nativeOptics = chromium && CSS.supports('backdrop-filter', 'url("#glass-rail-optics") blur(2px)');
  const sceneOptics = !nativeOptics && CSS.supports('background-image', '-moz-element(#glass-scene)');
  const menu = document.querySelector('.site-menu');

  function positionSlider(bar, animate = false) {
    const selection = bar.querySelector('[data-glass-segment][aria-current="true"]');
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

  function installRefraction() {
    if (root.dataset.glass !== 'liquid' || solidPreferred.matches || root.hasAttribute('data-refraction')) return;
    if (!nativeOptics && !sceneOptics) return;

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('glass-optics');
    // The displacement map encodes horizontal offsets in red and vertical offsets in green.
    svg.innerHTML = `<defs>${[['glass-rail-optics', 42], ['glass-slider-optics', 30]].map(([id, strength]) => `
      <filter id="${id}" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feImage href="/images/glass-displacement.svg" x="0%" y="0%" width="100%" height="100%" preserveAspectRatio="none" result="glass-edge"/>
        <feDisplacementMap in="SourceGraphic" in2="glass-edge" scale="${strength}" xChannelSelector="R" yChannelSelector="G"/>
      </filter>`).join('')}</defs>`;
    document.body.prepend(svg);
    root.dataset.refraction = nativeOptics ? 'native' : 'scene';
  }

  function alignSceneLenses() {
    if (!sceneOptics) return;
    const scene = document.querySelector('#glass-scene');
    const surfaces = [...document.querySelectorAll('.header-material, .menu-popover')];
    if (!scene || !surfaces.length) return;
    let pending = 0;
    function measure() {
      pending = 0;
      if (root.dataset.refraction !== 'scene' || root.dataset.glass !== 'liquid' || solidPreferred.matches) return;
      const bounds = scene.getBoundingClientRect();
      const rectangles = surfaces.map(surface => surface.getBoundingClientRect());
      for (const [index, surface] of surfaces.entries()) {
        const lens = rectangles[index];
        const overlaps = lens.width > 0 && lens.height > 0 && lens.top < bounds.bottom && lens.bottom > bounds.top;
        surface.toggleAttribute('data-scene-lens', overlaps);
        if (!overlaps) continue;
        surface.style.setProperty('--scene-position', `${bounds.left - lens.left}px ${bounds.top - lens.top}px`);
        surface.style.setProperty('--scene-size', `${bounds.width}px ${bounds.height}px`);
      }
    }
    function schedule() {
      if (!pending && root.dataset.glass === 'liquid' && !solidPreferred.matches) pending = requestAnimationFrame(measure);
    }
    const observer = new ResizeObserver(schedule);
    for (const item of [scene, ...surfaces]) observer.observe(item);
    window.addEventListener('scroll', schedule, { passive: true });
    menu?.addEventListener('toggle', schedule);
    document.addEventListener('glasschange', schedule);
    solidPreferred.addEventListener('change', schedule);
    measure();
  }

  document.addEventListener('DOMContentLoaded', () => {
    installRefraction();
    alignSceneLenses();
    const rails = document.querySelectorAll('[data-glass-segments]');
    if (!rails.length) return;
    const observer = new ResizeObserver(entries => {
      for (const { target } of entries) positionSlider(target);
    });
    for (const rail of rails) {
      positionSlider(rail);
      observer.observe(rail);
      rail.addEventListener('filterchange', () => positionSlider(rail, true));
    }
  }, { once: true });

  document.addEventListener('glasschange', installRefraction);
  solidPreferred.addEventListener('change', installRefraction);

  if (menu) {
    document.addEventListener('keydown', event => {
      if (!menu.open || event.key !== 'Escape') return;
      menu.open = false;
      menu.querySelector('summary').focus();
    });
    document.addEventListener('click', event => {
      if (menu.open && !menu.contains(event.target)) menu.open = false;
    });
  }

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
    material = undefined;
  }

  function drawReflection() {
    frame = 0;
    const { left, top, width, height } = material.getBoundingClientRect();
    if (!width || !height) {
      clearReflection();
      return;
    }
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
    const next = surface?.matches('.glass-surface') ? surface : surface?.querySelector('.header-material');
    if (next !== material) {
      clearReflection();
      material = next;
    }
    if (!material) return;
    point = { x: event.clientX, y: event.clientY };
    if (!frame) frame = requestAnimationFrame(drawReflection);
  }

  document.addEventListener('pointerover', moveReflection, { passive: true });
  document.addEventListener('pointermove', moveReflection, { passive: true });
  document.addEventListener('pointerout', event => {
    if (!event.relatedTarget) clearReflection();
  }, { passive: true });
  document.addEventListener('pointercancel', clearReflection, { passive: true });
  menu?.addEventListener('toggle', () => {
    if (!menu.open && material && menu.contains(material)) clearReflection();
  });
  window.addEventListener('blur', clearReflection);
  window.addEventListener('scroll', clearReflection, { passive: true });
  for (const preference of [finePointer, reducedMotion, solidPreferred]) {
    preference.addEventListener('change', clearReflection);
  }
})();
