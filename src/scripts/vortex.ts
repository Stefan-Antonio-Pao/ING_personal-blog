import { createRenderer } from './render-scheduler';
type VortexStrand = {
  angle: number;
  radial: number;
  span: number;
  bend: number;
  phase: number;
  speed: number;
  width: number;
  alpha: number;
  temperature: number;
};

type VortexConnection = { saveData?: boolean };

import { resolveEffectsQuality, type EffectsPreference, type EffectsQuality } from './effects-policy';

function seededValue(index: number, salt: number) {
  const value = Math.sin(index * 91.913 + salt * 173.127) * 43758.5453;
  return value - Math.floor(value);
}

function initializeVortex() {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-vortex-canvas]');
  if (!canvas || canvas.dataset.initialized === 'true') return;
  canvas.dataset.initialized = 'true';

  const context = canvas.getContext('2d');
  if (!context) return;
  const vortexCanvas = canvas;
  const vortexFrame = vortexCanvas.closest<HTMLElement>('[data-vortex-frame]');
  const drawingContext = context;
  const html = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const systemLight = window.matchMedia('(prefers-color-scheme: light)');
  const connection = (navigator as Navigator & { connection?: VortexConnection }).connection;

  let width = 1;
  let height = 1;
  let strands: VortexStrand[] = [];
  let inView = false;
  let sceneTime = 0;
  const experience = vortexCanvas.closest<HTMLElement>('[data-archive-experience]');
  const renderer = createRenderer(draw, {
    active: () => inView && (!experience || experience.dataset.state === 'entered'),
    fps: () => effectsQuality() === 'core-art' ? 30 : 60,
  });
  let hoverTarget = 0;
  let hoverStrength = 0;
  let pointerRatioX = .5;
  let pointerRatioY = .47;
  let rotationClock = 0;

  function renderedTheme() {
    return html.dataset.theme === 'day' || (html.dataset.theme === 'system' && systemLight.matches)
      ? 'day'
      : 'night';
  }

  function motionIsReduced() {
    return html.dataset.effects !== 'rich' && reducedMotion.matches;
  }

  function effectsPreference(): EffectsPreference {
    return html.dataset.effects === 'rich' || html.dataset.effects === 'quiet'
      ? html.dataset.effects
      : 'auto';
  }

  function effectsQuality(): EffectsQuality {
    const quality = html.dataset.effectsQuality;
    if (quality === 'cinematic' || quality === 'balanced' || quality === 'core-art') return quality;
    return resolveEffectsQuality(effectsPreference());
  }

  function strandCount() {
    const preference = effectsPreference();
    if (preference === 'rich') return 110;
    if (preference === 'quiet') return 42;
    if (motionIsReduced() || connection?.saveData || effectsQuality() === 'core-art') return 50;
    return 72;
  }

  function rebuild() {
    strands = Array.from({ length: strandCount() }, (_, index) => ({
      angle: seededValue(index, 1) * Math.PI * 2,
      radial: Math.pow(seededValue(index, 2), .72),
      span: 1.55 + seededValue(index, 3) * 2.75,
      bend: (seededValue(index, 4) - .5) * .16,
      phase: seededValue(index, 5) * Math.PI * 2,
      speed: .000025 + seededValue(index, 6) * .000035,
      width: .3 + seededValue(index, 7) * 1.15,
      alpha: .11 + seededValue(index, 8) * .49,
      temperature: seededValue(index, 9),
    }));
    vortexCanvas.dataset.strandCount = String(strands.length);
    vortexCanvas.dataset.effectsQuality = effectsQuality();
    renderer.invalidate();
  }

  function resize() {
    const bounds = vortexCanvas.getBoundingClientRect();
    width = Math.max(1, bounds.width);
    height = Math.max(1, bounds.height);
    const quality = effectsQuality();
    const ratioLimit = quality === 'cinematic' ? 1.5 : quality === 'balanced' ? 1.3 : 1.15;
    const ratio = Math.min(window.devicePixelRatio || 1, ratioLimit);
    vortexCanvas.width = Math.round(width * ratio);
    vortexCanvas.height = Math.round(height * ratio);
    drawingContext.setTransform(ratio, 0, 0, ratio, 0, 0);
    renderer.invalidate();
  }

  function strandColor(strand: VortexStrand, day: boolean) {
    if (day) return strand.temperature > .68 ? '102, 61, 35' : '154, 94, 55';
    if (strand.temperature > .78) return '123, 211, 235';
    if (strand.temperature > .36) return '188, 210, 255';
    return '228, 236, 255';
  }

  function strandPath(strand: VortexStrand, time: number) {
    const centerX = width * (.5 + (pointerRatioX - .5) * hoverStrength * .022);
    const centerY = height * (.47 + (pointerRatioY - .47) * hoverStrength * .022);
    const scale = Math.min(width, height);
    const coreRadius = scale * .045;
    const outerRadius = scale * .475;
    const radiusRange = outerRadius - coreRadius;
    const rotation = rotationClock * strand.speed;
    const turbulence = Math.sin(time * (.00017 + hoverStrength * .00008) + strand.phase) * (.055 + hoverStrength * .025);
    const startRadius = coreRadius + Math.pow(strand.radial, .62) * radiusRange;
    const nearCore = 1 - strand.radial;
    const steps = 24;

    const path = new Path2D();
    for (let step = 0; step <= steps; step += 1) {
      const progress = step / steps;
      const taper = Math.sin(progress * Math.PI);
      const inward = Math.pow(progress, .78);
      const ripple = Math.sin(progress * Math.PI * (1.5 + strand.radial * 1.8) + strand.phase + time * .0002);
      const inwardReach = .68 + nearCore * .14;
      const radius = startRadius
        - (startRadius - coreRadius) * inwardReach * inward
        + (progress - .5) * strand.bend * radiusRange * taper
        + ripple * scale * (.004 + strand.radial * .007) * taper;
      const angle = strand.angle
        + rotation
        + progress * strand.span * (1.05 + nearCore * .28)
        + turbulence * taper
        + Math.sin(progress * Math.PI * 1.5 + strand.phase) * .022;
      const x = centerX + Math.cos(angle) * radius;
      const y = centerY + Math.sin(angle) * radius * .96;
      if (step === 0) path.moveTo(x, y);
      else path.lineTo(x, y);
    }

    return path;
  }

  function paintStrand(strand: VortexStrand, path: Path2D, day: boolean, glow: boolean) {
    const nearCore = 1 - strand.radial;
    const color = strandColor(strand, day);
    const themeOpacity = day ? .66 : 1;
    const opacity = strand.alpha * (.42 + nearCore * .66) * themeOpacity * (1 + hoverStrength * .26);
    drawingContext.strokeStyle = `rgba(${color}, ${glow ? opacity * .11 : opacity})`;
    drawingContext.lineWidth = glow ? strand.width * (5.2 + hoverStrength * 1.5) : strand.width * (1 + hoverStrength * .18);
    drawingContext.lineCap = 'round';
    drawingContext.lineJoin = 'round';
    drawingContext.stroke(path);
  }

  function draw(_time: number, elapsed: number) {
    // The signature work keeps its calm rotation in every tier, while visible.
    sceneTime += elapsed;
    const time = sceneTime;
    drawingContext.clearRect(0, 0, width, height);
    hoverStrength += (hoverTarget - hoverStrength) * .019;
    if (Math.abs(hoverTarget - hoverStrength) < .001) hoverStrength = hoverTarget;
    const organicSpeed = .88 + (1 - Math.cos(time * .00055)) * .16;
    rotationClock += elapsed * organicSpeed * (1 + hoverStrength * 1.7);
    vortexCanvas.dataset.hoverStrength = hoverStrength.toFixed(3);
    vortexCanvas.dataset.rotationClock = rotationClock.toFixed(2);
    const day = renderedTheme() === 'day';
    drawingContext.globalCompositeOperation = day ? 'source-over' : 'lighter';
    const paths = strands.map((strand) => strandPath(strand, time));
    strands.forEach((strand, index) => paintStrand(strand, paths[index], day, true));
    strands.forEach((strand, index) => paintStrand(strand, paths[index], day, false));
    if (hoverStrength > .015) {
      const centerX = width * (.5 + (pointerRatioX - .5) * hoverStrength * .022);
      const centerY = height * (.47 + (pointerRatioY - .47) * hoverStrength * .022);
      const radius = Math.min(width, height) * (.28 + Math.sin(time * .0012) * .008);
      const gradient = drawingContext.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius * 1.65);
      const color = day ? '151, 87, 49' : '170, 196, 255';
      gradient.addColorStop(0, `rgba(${color}, ${hoverStrength * .075})`);
      gradient.addColorStop(.38, `rgba(${color}, ${hoverStrength * .04})`);
      gradient.addColorStop(1, `rgba(${color}, 0)`);
      drawingContext.fillStyle = gradient;
      drawingContext.beginPath();
      drawingContext.arc(centerX, centerY, radius * 1.8, 0, Math.PI * 2);
      drawingContext.fill();
    }
    drawingContext.globalCompositeOperation = 'source-over';
    return true;
  }

  vortexFrame?.addEventListener('pointerenter', () => {
    hoverTarget = 1;
    vortexFrame.classList.add('is-vortex-hovering');
    renderer.invalidate();
  });
  vortexFrame?.addEventListener('pointermove', (event) => {
    const bounds = vortexFrame.getBoundingClientRect();
    pointerRatioX = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    pointerRatioY = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
    vortexFrame.style.setProperty('--vortex-x', `${(pointerRatioX * 100).toFixed(1)}%`);
    vortexFrame.style.setProperty('--vortex-y', `${(pointerRatioY * 100).toFixed(1)}%`);
  }, { passive: true });
  vortexFrame?.addEventListener('pointerleave', () => {
    hoverTarget = 0;
    pointerRatioX = .5;
    pointerRatioY = .47;
    vortexFrame.classList.remove('is-vortex-hovering');
    vortexFrame.style.setProperty('--vortex-x', '50%');
    vortexFrame.style.setProperty('--vortex-y', '47%');
    renderer.invalidate();
  });

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(vortexCanvas);
  reducedMotion.addEventListener('change', rebuild);
  systemLight.addEventListener('change', rebuild);
  const visibility = new IntersectionObserver((entries) => {
    inView = entries.some((entry) => entry.isIntersecting);
    renderer.invalidate();
  });
  visibility.observe(vortexCanvas);
  if (experience) new MutationObserver(renderer.invalidate).observe(experience, { attributes: true, attributeFilter: ['data-state'] });
  new MutationObserver((mutations) => {
    if (mutations.some((mutation) => mutation.attributeName === 'data-effects' || mutation.attributeName === 'data-effects-quality')) {
      rebuild();
      resize();
    } else renderer.invalidate();
  }).observe(html, { attributes: true, attributeFilter: ['data-effects', 'data-effects-quality', 'data-theme'] });

  rebuild();
  resize();
  renderer.invalidate();
}

initializeVortex();
