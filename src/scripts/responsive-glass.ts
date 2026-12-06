import { createRenderer } from './render-scheduler';

const selector = '.archive-action, .utility-button, .control-trigger, .control-center, .archive-header, .room-header, .music-popover, .direction-orbit__item, .poem-leaf, [data-responsive-glass]';
const pending = new Map<HTMLElement, { x: number; y: number; pressed: boolean } | null>();
let active = new Set<HTMLElement>();

const renderer = createRenderer(() => {
  // Finish every geometry read before writing to nested glass surfaces.
  const updates = [...pending].map(([target, point]) => {
    if (!point) return { target, light: null };
    const bounds = target.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (point.x - bounds.left) / Math.max(1, bounds.width)));
    const y = Math.max(0, Math.min(1, (point.y - bounds.top) / Math.max(1, bounds.height)));
    const distance = Math.min(1, Math.hypot(x - .5, y - .5) / .71);
    return { target, light: { x, y, intensity: Math.min(1, (point.pressed ? .84 : .42) + (1 - distance) * .3) } };
  });
  pending.clear();
  for (const { target, light } of updates) {
    if (!light) {
      target.style.setProperty('--glass-intensity', '0');
      continue;
    }
    target.style.setProperty('--glass-x', `${light.x * 100}%`);
    target.style.setProperty('--glass-y', `${light.y * 100}%`);
    target.style.setProperty('--glass-intensity', light.intensity.toFixed(3));
    target.style.setProperty('--glass-shift-x', `${(light.x - .5) * 2}`);
    target.style.setProperty('--glass-shift-y', `${(light.y - .5) * 2}`);
  }
  return false;
});

function update(event: PointerEvent) {
  const next = new Set<HTMLElement>();
  let target = event.target instanceof Element ? event.target.closest<HTMLElement>(selector) : null;
  while (target) {
    next.add(target);
    pending.set(target, { x: event.clientX, y: event.clientY, pressed: event.buttons > 0 });
    target = target.parentElement?.closest<HTMLElement>(selector) ?? null;
  }
  for (const previous of active) if (!next.has(previous)) pending.set(previous, null);
  active = next;
  if (pending.size) renderer.invalidate();
}

function reset() {
  for (const target of active) pending.set(target, null);
  active.clear();
  if (pending.size) renderer.invalidate();
}

for (const type of ['pointerover', 'pointermove', 'pointerdown', 'pointerup'] as const) {
  document.addEventListener(type, update, { passive: true });
}
document.addEventListener('pointerout', (event) => { if (!event.relatedTarget) reset(); }, { passive: true });
document.addEventListener('pointercancel', reset, { passive: true });
window.addEventListener('pagehide', reset);
