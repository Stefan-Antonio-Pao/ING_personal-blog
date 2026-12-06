import { createRenderer } from './render-scheduler';
import { drawCursor } from './cursor-renderer';

type TrailPoint = { x: number; y: number; age: number };
type Ripple = { x: number; y: number; age: number };

function initializeInnerInteraction() {
  const layer = document.querySelector<HTMLElement>('[data-inner-interaction]');
  const canvas = layer?.querySelector<HTMLCanvasElement>('[data-inner-interaction-canvas]');
  if (!layer || !canvas || layer.dataset.initialized === 'true') return;
  layer.dataset.initialized = 'true';

  const context = canvas.getContext('2d');
  if (!context) return;

  const html = document.documentElement;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const systemLight = window.matchMedia('(prefers-color-scheme: light)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const trail: TrailPoint[] = [];
  const ripples: Ripple[] = [];
  let pointerX = window.innerWidth / 2;
  let pointerY = window.innerHeight / 2;
  let pointerVisible = false;
  let pointerInteractive = false;
  let pointerPressed = false;
  canvas.dataset.cursorTrailLifetime = '22';

  const isDay = () => html.dataset.theme === 'day' || (html.dataset.theme === 'system' && systemLight.matches);

  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.floor(window.innerWidth * ratio);
    canvas.height = Math.floor(window.innerHeight * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    renderer.invalidate();
  };

  const renderer = createRenderer((_time, elapsed) => {
    layer.style.setProperty('--inner-pointer-x', `${pointerX}px`);
    layer.style.setProperty('--inner-pointer-y', `${pointerY}px`);
    return drawCursor(canvas, context, {
      x: pointerX, y: pointerY, visible: pointerVisible && finePointer.matches,
      interactive: pointerInteractive, pressed: pointerPressed, trail, ripples,
      day: isDay(), quiet: html.dataset.effects === 'quiet',
      allowRipples: !reducedMotion.matches || html.dataset.effects === 'rich',
    }, elapsed);
  }, { active: () => finePointer.matches });

  window.addEventListener('pointermove', (event) => {
    pointerX = event.clientX;
    pointerY = event.clientY;
    pointerVisible = true;
    if (finePointer.matches) {
      trail.push({ x: pointerX, y: pointerY, age: 0 });
      if (trail.length > 22) trail.shift();
    }
    renderer.invalidate();
  }, { passive: true });

  window.addEventListener('pointerover', (event) => {
    const target = event.target instanceof Element ? event.target.closest('a, button, [role="button"]') : null;
    pointerInteractive = Boolean(target);
    renderer.invalidate();
  }, { passive: true });

  window.addEventListener('pointerout', (event) => {
    const related = event.relatedTarget instanceof Element ? event.relatedTarget.closest('a, button, [role="button"]') : null;
    if (!related) pointerInteractive = false;
    renderer.invalidate();
  }, { passive: true });

  window.addEventListener('pointerdown', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target?.closest('[data-responsive-glass], .room-header')) {
      ripples.push({ x: event.clientX, y: event.clientY, age: 0 });
    }
    pointerPressed = true;
    renderer.invalidate();
  }, { passive: true });
  window.addEventListener('pointerup', () => { pointerPressed = false; renderer.invalidate(); }, { passive: true });
  window.addEventListener('pointerleave', () => {
    pointerVisible = false;
    pointerInteractive = false;
    pointerPressed = false;
    renderer.invalidate();
  });
  window.addEventListener('resize', resize, { passive: true });
  finePointer.addEventListener('change', renderer.invalidate);
  systemLight.addEventListener('change', renderer.invalidate);
  reducedMotion.addEventListener('change', renderer.invalidate);
  new MutationObserver(renderer.invalidate).observe(html, { attributes: true, attributeFilter: ['data-theme', 'data-effects'] });

  resize();
  renderer.invalidate();
}

initializeInnerInteraction();
