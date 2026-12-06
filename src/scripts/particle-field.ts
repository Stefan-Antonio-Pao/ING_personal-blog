import { createRenderer } from './render-scheduler';
type Particle = {
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  size: number;
  alpha: number;
  depth: number;
  phase: number;
};

type NavigatorConnection = { saveData?: boolean };

import { resolveEffectsQuality, type EffectsPreference, type EffectsQuality } from './effects-policy';

function initializeParticleField() {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-particle-field]');
  if (!canvas || canvas.dataset.initialized === 'true') return;
  canvas.dataset.initialized = 'true';

  const context = canvas.getContext('2d');
  if (!context) return;
  const particleCanvas = canvas;
  const drawingContext = context;

  const html = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const systemLight = window.matchMedia('(prefers-color-scheme: light)');
  const connection = (navigator as Navigator & { connection?: NavigatorConnection }).connection;
  let particles: Particle[] = [];
  const glowSprites = new Map<string, HTMLCanvasElement>();
  let frameStep = 1;
  let frameTime = 0;
  let preference: EffectsPreference = 'auto';
  let quality: EffectsQuality = 'core-art';
  let day = false;
  let moving = true;
  let flowX = 0;
  let flowY = 0;
  const renderer = createRenderer(animate, { fps: () => effectsQuality() === 'core-art' ? 30 : 60 });
  let pointerX = window.innerWidth / 2;
  let pointerY = window.innerHeight / 2;
  let pointerActive = false;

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

  function particleCount() {
    const preference = effectsPreference();
    const quality = effectsQuality();
    if (preference === 'rich') {
      const area = Math.min(1.2, Math.max(.72, window.innerWidth / 1200));
      return Math.round(200 * area);
    }
    if (preference === 'quiet') return 36;
    if (motionIsReduced() || connection?.saveData || quality === 'core-art') return 52;
    const area = Math.min(1.2, Math.max(.72, window.innerWidth / 1200));
    return Math.round(110 * area);
  }

  function createParticle(): Particle {
    const x = Math.random() * window.innerWidth;
    const y = Math.random() * window.innerHeight;
    return {
      x,
      y,
      velocityX: (Math.random() - .5) * (effectsPreference() === 'rich' ? .28 : .18),
      velocityY: (Math.random() - .5) * (effectsPreference() === 'rich' ? .28 : .18),
      size: .35 + Math.random() * 1.45,
      alpha: .12 + Math.random() * .58,
      depth: .35 + Math.random() * 1.05,
      phase: Math.random() * Math.PI * 2,
    };
  }

  function rebuild() {
    particles = Array.from({ length: particleCount() }, createParticle);
    const preference = effectsPreference();
    const quality = effectsQuality();
    const autoCore = preference === 'auto' && quality === 'core-art';
    particleCanvas.dataset.particleCount = String(particles.length);
    particleCanvas.dataset.effectsTier = preference;
    particleCanvas.dataset.effectsQuality = quality;
    particleCanvas.dataset.driftAmplitude = preference === 'rich' ? '1.72' : preference === 'quiet' ? '0' : autoCore ? '.55' : '.85';
    particleCanvas.dataset.motionSpeed = preference === 'rich' ? '.68' : preference === 'quiet' ? '0' : autoCore ? '.42' : '.56';
    particleCanvas.dataset.particleTrail = 'none';
    particleCanvas.dataset.glowRadius = '8.5';
    renderer.invalidate();
  }

  function resize() {
    const quality = effectsQuality();
    const ratioLimit = quality === 'cinematic' ? 1.5 : quality === 'balanced' ? 1.3 : 1.15;
    const ratio = Math.min(window.devicePixelRatio || 1, ratioLimit);
    particleCanvas.width = Math.floor(window.innerWidth * ratio);
    particleCanvas.height = Math.floor(window.innerHeight * ratio);
    drawingContext.setTransform(ratio, 0, 0, ratio, 0, 0);
    rebuild();
  }

  function updateParticle(particle: Particle, time: number) {
    if (moving) {
      const rich = preference === 'rich';
      const autoCore = preference === 'auto' && quality === 'core-art';
      const motionSpeed = rich ? .68 : autoCore ? .42 : .56;
      const force = rich ? .72 : autoCore ? .42 : .58;
      const field =
        Math.sin(particle.y * .008 + time * .00048 * motionSpeed + particle.phase) +
        Math.cos(particle.x * .006 - time * .00039 * motionSpeed - particle.phase * .7);
      const angle = field * 2.1 + particle.phase * .22;
      particle.velocityX += Math.cos(angle) * .0115 * force * particle.depth * frameStep;
      particle.velocityY += Math.sin(angle) * .0115 * force * particle.depth * frameStep;

      const flowDeltaX = flowX - particle.x;
      const flowDeltaY = flowY - particle.y;
      const flowDistance = Math.max(1, Math.hypot(flowDeltaX, flowDeltaY));
      const flowInfluence = Math.min(1, 300 / flowDistance) * .0075 * force * particle.depth * frameStep;
      particle.velocityX += (-flowDeltaY / flowDistance) * flowInfluence;
      particle.velocityY += (flowDeltaX / flowDistance) * flowInfluence;

      if (pointerActive) {
        const deltaX = pointerX - particle.x;
        const deltaY = pointerY - particle.y;
        const distance = Math.hypot(deltaX, deltaY);
        if (distance > 8 && distance < 380) {
          const influence = (1 - distance / 380) * .038 * force * particle.depth * frameStep;
          particle.velocityX += (-deltaY / distance) * influence;
          particle.velocityY += (deltaX / distance) * influence;
        }
      }

      const speed = Math.hypot(particle.velocityX, particle.velocityY);
      const maximum = rich
        ? .56 + particle.depth * .58
        : autoCore
          ? .28 + particle.depth * .34
          : .42 + particle.depth * .48;
      if (speed > maximum) {
        particle.velocityX = particle.velocityX / speed * maximum;
        particle.velocityY = particle.velocityY / speed * maximum;
      }
      particle.velocityX *= Math.pow(.979, frameStep);
      particle.velocityY *= Math.pow(.979, frameStep);
      particle.x += particle.velocityX * frameStep;
      particle.y += particle.velocityY * frameStep;
    }

    const margin = 16;
    if (particle.x < -margin) particle.x = window.innerWidth + margin;
    if (particle.x > window.innerWidth + margin) particle.x = -margin;
    if (particle.y < -margin) particle.y = window.innerHeight + margin;
    if (particle.y > window.innerHeight + margin) particle.y = -margin;
  }

  function drawParticle(particle: Particle, time: number, day: boolean) {
    const pulse = .62 + Math.sin(time * .0009 + particle.phase) * .38;
    const alpha = particle.alpha * pulse;
    const cool = Math.sin(particle.phase) > -.15;
    const color = day
      ? (cool ? `158, 114, 67` : `190, 126, 92`)
      : (cool ? `189, 184, 255` : `116, 202, 220`);

    drawingContext.beginPath();
    drawingContext.fillStyle = `rgba(${color}, ${alpha})`;
    drawingContext.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    drawingContext.fill();

    if (particle.size > 1.42 && Math.sin(particle.phase) > .45 && preference !== 'quiet') {
      let sprite = glowSprites.get(color);
      if (!sprite) {
        sprite = document.createElement('canvas');
        sprite.width = sprite.height = 64;
        const spriteContext = sprite.getContext('2d');
        if (spriteContext) {
          const glow = spriteContext.createRadialGradient(32, 32, 0, 32, 32, 32);
          glow.addColorStop(0, `rgba(${color}, .18)`);
          glow.addColorStop(1, `rgba(${color}, 0)`);
          spriteContext.fillStyle = glow;
          spriteContext.fillRect(0, 0, 64, 64);
        }
        glowSprites.set(color, sprite);
      }
      const radius = particle.size * 8.5;
      drawingContext.globalAlpha = alpha;
      drawingContext.drawImage(sprite, particle.x - radius, particle.y - radius, radius * 2, radius * 2);
      drawingContext.globalAlpha = 1;
    }
  }
  function animate(_time: number, elapsed: number) {
    preference = effectsPreference();
    quality = effectsQuality();
    day = renderedTheme() === 'day';
    moving = !motionIsReduced() && preference !== 'quiet';
    frameStep = elapsed / (1000 / 60);
    if (moving) frameTime += elapsed;
    const time = frameTime;
    const motionSpeed = preference === 'rich' ? .68 : quality === 'core-art' ? .42 : .56;
    const driftRange = preference === 'rich' ? 1.72 : quality === 'core-art' ? .55 : .85;
    flowX = window.innerWidth * (.5 + Math.sin(time * .00017 * motionSpeed) * (.26 * driftRange));
    flowY = window.innerHeight * (.5 + Math.cos(time * .00013 * motionSpeed) * (.24 * driftRange));
    drawingContext.clearRect(0, 0, window.innerWidth, window.innerHeight);
    particles.forEach((particle) => {
      updateParticle(particle, time);
      drawParticle(particle, time, day);
    });
    return moving;
  }

  window.addEventListener('pointermove', (event) => {
    pointerX = event.clientX;
    pointerY = event.clientY;
    pointerActive = true;
  }, { passive: true });
  window.addEventListener('pointerleave', () => { pointerActive = false; });
  window.addEventListener('resize', resize, { passive: true });
  reducedMotion.addEventListener('change', rebuild);
  systemLight.addEventListener('change', rebuild);

  new MutationObserver((mutations) => {
    if (mutations.some((mutation) => mutation.attributeName === 'data-effects' || mutation.attributeName === 'data-effects-quality')) resize();
    else if (mutations.some((mutation) => mutation.attributeName === 'data-theme')) rebuild();
  }).observe(html, { attributes: true, attributeFilter: ['data-effects', 'data-effects-quality', 'data-theme'] });

  resize();
  renderer.invalidate();
}

initializeParticleField();
