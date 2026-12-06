import { createRenderer } from './render-scheduler';
import { drawCursor } from './cursor-renderer';
import { criticalReady } from './critical-ready';
type ArchiveTheme = 'night' | 'day' | 'system';

type TrailPoint = { x: number; y: number; age: number };
type Ripple = { x: number; y: number; age: number };

import { containTabFocus, focusFirstInScope, focusScope } from './focus-scope';
import {
  applyEffectsQuality,
  type EffectsPreference,
  type EffectsQuality,
} from './effects-policy';

function initializeArchiveExperience() {
  const root = document.querySelector<HTMLElement>('[data-archive-experience]')!;
  if (!root || root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';

  const html = document.documentElement;
  const interactionCanvas = root.querySelector<HTMLCanvasElement>('[data-interaction-canvas]');
  const loadingScene = root.querySelector<HTMLElement>('[data-loading-scene]');
  const loadingLabel = root.querySelector<HTMLElement>('[data-loading-label]');
  const loadingProgress = root.querySelector<HTMLElement>('[data-loading-progress]');
  const loadingTrack = root.querySelector<HTMLElement>('[data-loading-track]');
  const loadingValue = root.querySelector<HTMLElement>('[data-loading-value]');
  const openingScene = root.querySelector<HTMLElement>('[data-opening-scene]');
  const archiveMain = root.querySelector<HTMLElement>('[data-archive-main]');
  const enterButton = root.querySelector<HTMLButtonElement>('[data-enter-archive]');
  const themeButton = root.querySelector<HTMLButtonElement>('[data-theme-toggle]');
  const themeIcon = root.querySelector<HTMLElement>('[data-theme-icon]');
  const themeLabel = root.querySelector<HTMLElement>('[data-theme-label]');
  const effectsButton = root.querySelector<HTMLButtonElement>('[data-effects-toggle]');
  const effectsIcon = root.querySelector<HTMLElement>('[data-effects-icon]');
  const effectsLabel = root.querySelector<HTMLElement>('[data-effects-label]');
  const musicButton = root.querySelector<HTMLButtonElement>('[data-music-toggle]');
  const musicPopover = root.querySelector<HTMLElement>('[data-music-popover]');
  const controlButton = root.querySelector<HTMLButtonElement>('[data-control-toggle]');
  const controlCenter = root.querySelector<HTMLElement>('[data-control-center]');
  const controlCloseButton = root.querySelector<HTMLButtonElement>('[data-control-close]');
  const menuButton = root.querySelector<HTMLButtonElement>('[data-menu-toggle]');
  const primaryNav = root.querySelector<HTMLElement>('[data-primary-nav]');
  const sectionProgress = root.querySelector<HTMLElement>('[data-section-progress]');
  const sectionPortal = root.querySelector<HTMLElement>('[data-section-portal]');
  const archiveSections = Array.from(root.querySelectorAll<HTMLElement>('[data-archive-section]'));
  const sectionButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-section-target]'));
  const typewriter = root.querySelector<HTMLElement>('[data-typewriter]');
  const typewriterText = root.querySelector<HTMLElement>('[data-typewriter-text]');
  const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const systemLight = window.matchMedia('(prefers-color-scheme: light)');
  const desktopNavigation = window.matchMedia('(min-width: 981px)');
  const compactExperience = window.matchMedia('(max-width: 980px)');
  const coarsePointer = window.matchMedia('(pointer: coarse)');
  const hoverlessPointer = window.matchMedia('(hover: none)');
  const directArchiveEntry = new URLSearchParams(window.location.search).get('view') === 'archive';

  let theme = normalizeTheme(html.dataset.theme);
  let effects = normalizeEffects(html.dataset.effects);
  let quality: EffectsQuality = applyEffectsQuality(effects, root);
  let sampleFrames = 0;
  let sampledDuration = 0;
  let pointerX = window.innerWidth / 2;
  let pointerY = window.innerHeight / 2;
  let pointerVisible = false;
  let cursorInteractive = false;
  let cursorPressed = false;
  let parallaxTargetX = 0;
  let parallaxTargetY = 0;
  let parallaxX = 0;
  let parallaxY = 0;
  let activeSection = 0;
  let pagingLocked = false;
  let wheelIntent = 0;
  let pagingTimer = 0;
  let lastWheelAt = 0;
  let sectionTransitionRunning = false;
  let portalRun = 0;
  let sectionAnimationRun = 0;
  let portalAnimations: Animation[] = [];
  let sectionAnimations: Animation[] = [];
  let scrollAnimationFrame = 0;
  let typewriterStarted = false;
  let typewriterTimer = 0;
  const interactionContext = interactionCanvas?.getContext('2d');
  if (interactionCanvas) interactionCanvas.dataset.cursorTrailLifetime = '22';
  const renderer = createRenderer(animate);
  const trail: TrailPoint[] = [];
  const ripples: Ripple[] = [];

  function normalizeTheme(value: string | undefined): ArchiveTheme {
    return value === 'day' || value === 'system' ? value : 'night';
  }

  function normalizeEffects(value: string | undefined): EffectsPreference {
    return value === 'rich' || value === 'quiet' ? value : 'auto';
  }

  function motionIsReduced() {
    return effects === 'quiet' || (effects !== 'rich' && reducedMotion.matches);
  }

  function transitionProfile() {
    if (effects === 'rich') return 'rich';
    if (effects === 'quiet' || reducedMotion.matches) return 'quiet';
    return 'standard';
  }

  function sectionTransitionDuration() {
    const profile = transitionProfile();
    return profile === 'rich' ? 1620 : profile === 'quiet' ? 1120 : 1400;
  }

  function currentRenderedTheme() {
    return theme === 'system' ? (systemLight.matches ? 'day' : 'night') : theme;
  }

  function labelForTheme(value: ArchiveTheme) {
    if (!themeLabel) return '';
    const language = root.dataset.language;
    const labels = language === 'zh'
      ? { night: '深夜', day: '晨曦', system: '跟随系统' }
      : { night: 'Nightfall', day: 'Daybreak', system: 'System' };
    return labels[value];
  }

  function applyTheme(nextTheme: ArchiveTheme, persist = true) {
    theme = nextTheme;
    html.dataset.theme = theme;
    if (themeLabel) themeLabel.textContent = labelForTheme(theme);
    if (themeIcon) themeIcon.textContent = theme === 'night' ? '☾' : theme === 'day' ? '☼' : '◑';
    if (themeButton) themeButton.dataset.themeState = theme;
    themeButton?.setAttribute('aria-label', `${themeButton.getAttribute('aria-label')?.split(':')[0] ?? 'Theme'}: ${labelForTheme(theme)}`);
    if (themeMeta) themeMeta.content = currentRenderedTheme() === 'day' ? '#efede9' : '#070811';
    renderer.invalidate();
    if (persist) {
      try { localStorage.setItem('archive-theme', theme); } catch {}
    }
  }

  function labelForEffects(value: EffectsPreference) {
    if (!effectsButton) return value;
    return effectsButton.dataset[value] ?? value;
  }

  function applyEffects(nextEffects: EffectsPreference, persist = true) {
    effects = nextEffects;
    html.dataset.effects = effects;
    if (effectsLabel) effectsLabel.textContent = labelForEffects(effects);
    if (effectsIcon) effectsIcon.textContent = effects === 'rich' ? '✺' : effects === 'quiet' ? '·' : '✦';
    if (effectsButton) effectsButton.dataset.effectsState = effects;
    quality = applyEffectsQuality(effects, root);
    root.dataset.motionPolicy = motionIsReduced() ? 'reduced' : 'full';
    root.dataset.transitionProfile = transitionProfile();
    renderer.invalidate();
    if (persist) {
      try { localStorage.setItem('archive-effects', effects); } catch {}
    }
  }

  function setLoading(progress: number, label?: string) {
    const safeProgress = Math.max(0, Math.min(100, Math.round(progress)));
    if (loadingProgress) loadingProgress.style.width = `${safeProgress}%`;
    if (loadingTrack) loadingTrack.setAttribute('aria-valuenow', String(safeProgress));
    if (loadingValue) loadingValue.textContent = String(safeProgress).padStart(2, '0');
    if (label && loadingLabel) loadingLabel.textContent = label;
  }

  async function completeLoading() {
    setLoading(18);
    await Promise.resolve();
    setLoading(38, root.dataset.loadingLight);

    await criticalReady();
    setLoading(66, root.dataset.loadingSpace);

    resizeCanvases();
    setLoading(100, root.dataset.loadingReady);

    requestAnimationFrame(() => {
      root.dataset.state = 'ready';
      loadingScene?.setAttribute('aria-hidden', 'true');
      openingScene?.removeAttribute('aria-hidden');
      if (directArchiveEntry) enterArchive();
    });
  }

  function resizeCanvases() {
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.75);
    [interactionCanvas].forEach((canvas) => {
      if (!canvas) return;
      canvas.width = Math.floor(window.innerWidth * pixelRatio);
      canvas.height = Math.floor(window.innerHeight * pixelRatio);
      interactionContext?.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    });
    renderer.invalidate();
  }

  function animate(_time: number, elapsed: number): boolean {
    if (sampleFrames < 90 && root.dataset.state !== 'loading') {
      sampleFrames += 1;
      sampledDuration += elapsed;
      if (sampleFrames === 90 && effects === 'auto' && quality === 'balanced' && !reducedMotion.matches) {
        const averageFrame = sampledDuration / sampleFrames;
        if (averageFrame > 20) {
          quality = 'core-art';
          html.dataset.effectsQuality = quality;
          root.dataset.quality = quality;
        }
      }
    }
    const nextX = parallaxX + (parallaxTargetX - parallaxX) * .055;
    const nextY = parallaxY + (parallaxTargetY - parallaxY) * .055;
    const moving = Math.abs(parallaxTargetX - nextX) > .0001 || Math.abs(parallaxTargetY - nextY) > .0001;
    parallaxX = moving ? nextX : parallaxTargetX;
    parallaxY = moving ? nextY : parallaxTargetY;
    setPointerStyle('--pointer-x', parallaxX.toFixed(4));
    setPointerStyle('--pointer-y', parallaxY.toFixed(4));
    setPointerStyle('--pointer-screen-x', `${pointerX.toFixed(1)}px`);
    setPointerStyle('--pointer-screen-y', `${pointerY.toFixed(1)}px`);
    let cursorMoving = false;
    if (interactionCanvas && interactionContext && finePointer.matches) {
      interactionCanvas.dataset.pointerX = pointerX.toFixed(1);
      interactionCanvas.dataset.pointerY = pointerY.toFixed(1);
      cursorMoving = drawCursor(interactionCanvas, interactionContext, {
        x: pointerX, y: pointerY, visible: pointerVisible, interactive: cursorInteractive,
        pressed: cursorPressed, trail, ripples, day: currentRenderedTheme() === 'day',
        quiet: effects === 'quiet', allowRipples: !motionIsReduced(),
      }, elapsed);
    }
    return moving || cursorMoving || (sampleFrames < 90 && effects === 'auto' && quality === 'balanced');
  }

  const pointerStyles = new Map<string, string>();
  function setPointerStyle(name: string, value: string) {
    if (pointerStyles.get(name) === value) return;
    pointerStyles.set(name, value);
    root.style.setProperty(name, value);
  }

  function enterArchive() {
    if (root.dataset.state !== 'ready') return;
    root.dataset.state = 'entered';
    html.classList.remove('archive-locked');
    html.classList.add('archive-entered');
    openingScene?.setAttribute('aria-hidden', 'true');
    archiveMain?.removeAttribute('aria-hidden');
    window.setTimeout(() => {
      archiveMain?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: motionIsReduced() ? 'auto' : 'smooth' });
    }, motionIsReduced() ? 0 : 760);
  }

  function toggleTheme() {
    const order: ArchiveTheme[] = ['night', 'day', 'system'];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    applyTheme(next);
  }

  function toggleEffects() {
    const order: EffectsPreference[] = ['auto', 'rich', 'quiet'];
    const next = order[(order.indexOf(effects) + 1) % order.length];
    applyEffects(next);
  }

  function toggleMusic() {
    if (!musicButton || !musicPopover) return;
    const expanded = musicButton.getAttribute('aria-expanded') === 'true';
    musicButton.setAttribute('aria-expanded', String(!expanded));
    musicPopover.setAttribute('aria-hidden', String(expanded));
    musicPopover.classList.toggle('is-open', !expanded);
  }

  function setControlOpen(open: boolean, returnFocus = false) {
    if (!controlButton || !controlCenter) return;
    controlButton.setAttribute('aria-expanded', String(open));
    controlCenter.setAttribute('aria-hidden', String(!open));
    controlCenter.classList.toggle('is-open', open);
    html.classList.toggle('control-open', open);
    if (!open && musicButton?.getAttribute('aria-expanded') === 'true') toggleMusic();
    if (open) focusScope(controlCenter);
    if (!open && returnFocus) controlButton.focus();
  }

  function toggleControl() {
    setControlOpen(controlButton?.getAttribute('aria-expanded') !== 'true');
  }

  function setMenuOpen(open: boolean, returnFocus = false) {
    if (!menuButton || !primaryNav) return;
    menuButton.setAttribute('aria-expanded', String(open));
    primaryNav.classList.toggle('is-open', open);
    html.classList.toggle('menu-open', open);
    if (desktopNavigation.matches) {
      primaryNav.removeAttribute('aria-hidden');
      primaryNav.inert = false;
    } else {
      primaryNav.setAttribute('aria-hidden', String(!open));
      primaryNav.inert = !open;
    }
    if (open) {
      setControlOpen(false);
      if (!desktopNavigation.matches) focusFirstInScope(primaryNav);
    }
    if (!open && returnFocus) menuButton.focus();
  }

  function toggleMenu() {
    const open = menuButton?.getAttribute('aria-expanded') !== 'true';
    setMenuOpen(open, !open);
  }

  function supportsSectionPaging() {
    return window.matchMedia('(min-width: 981px) and (min-height: 650px)').matches;
  }

  function setActiveSection(index: number) {
    const previous = activeSection;
    activeSection = Math.max(0, Math.min(archiveSections.length - 1, index));
    root.dataset.activeSection = String(activeSection);
    root.dataset.sectionDirection = activeSection >= previous ? 'forward' : 'backward';
    archiveSections.forEach((section, sectionIndex) => section.classList.toggle('is-section-active', sectionIndex === activeSection));
    sectionButtons.forEach((button, buttonIndex) => {
      const active = buttonIndex === activeSection;
      button.classList.toggle('is-active', active);
      if (active) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
  }

  function documentTop(element: HTMLElement) {
    let top = 0;
    let current: HTMLElement | null = element;
    while (current) {
      top += current.offsetTop;
      current = current.offsetParent as HTMLElement | null;
    }
    return top;
  }

  function cancelAnimationList(animations: Animation[]) {
    animations.forEach((animation) => animation.cancel());
    animations.length = 0;
  }

  function playPortalTransition(direction: 'forward' | 'backward', destination: number) {
    if (!sectionPortal) return 0;
    cancelAnimationList(portalAnimations);
    const run = ++portalRun;
    const sign = direction === 'forward' ? 1 : -1;
    const profile = transitionProfile();
    const intensity = profile === 'rich' ? .48 : profile === 'quiet' ? .26 : .38;
    const duration = sectionTransitionDuration();
    sectionPortal.dataset.portalRun = String(run);
    root.dataset.portalRun = String(run);
    sectionPortal.style.setProperty('--portal-x', `${40 + (destination % 3) * 10}%`);
    sectionPortal.classList.add('is-playing');

    const animate = (
      selector: string,
      keyframes: Keyframe[],
      delay = 0,
      customDuration = duration,
    ) => {
      const element = sectionPortal.querySelector<HTMLElement>(selector);
      if (!element) return;
      portalAnimations.push(element.animate(keyframes, {
        duration: customDuration,
        delay,
        easing: 'cubic-bezier(.22,.78,.2,1)',
        fill: 'both',
      }));
    };

    animate('.section-portal__curtain', [
      { opacity: 0, transform: `translate3d(0,${sign * 58}%,0) skewY(${sign * -4}deg) scaleY(.72)`, offset: 0 },
      { opacity: .46 * intensity, transform: `translate3d(0,${sign * 7}%,0) skewY(${sign * -.8}deg) scaleY(1.025)`, offset: .38 },
      { opacity: .32 * intensity, transform: `translate3d(0,${sign * -2}%,0) skewY(${sign * .3}deg) scaleY(.985)`, offset: .62 },
      { opacity: 0, transform: `translate3d(0,${sign * -62}%,0) skewY(${sign * 4}deg) scaleY(.76)`, offset: 1 },
    ]);

    if (profile !== 'rich') {
      ['.section-portal__shockwave--outer', '.section-portal__shockwave--inner'].forEach((selector, index) => {
        animate(selector, [
          { opacity: 0, transform: 'translate(-50%,-50%) scale(.08)', offset: 0 },
          { opacity: .6 * intensity, transform: 'translate(-50%,-50%) scale(.7)', offset: .28 },
          { opacity: .28 * intensity, transform: `translate(-50%,-50%) scale(${index ? 4.8 : 7.2})`, offset: .7 },
          { opacity: 0, transform: `translate(-50%,-50%) scale(${index ? 7.6 : 10.5})`, offset: 1 },
        ], index * 70, duration * .88);
      });

      ['.section-portal__iris--outer', '.section-portal__iris--middle', '.section-portal__iris--inner'].forEach((selector, index) => {
        animate(selector, [
          { opacity: 0, transform: `translate(-50%,-50%) scale(.04) rotate(${sign * -32}deg)`, offset: 0 },
          { opacity: .56 * intensity, transform: `translate(-50%,-50%) scale(${.66 - index * .07}) rotate(${sign * -7}deg)`, offset: .27 },
          { opacity: .38 * intensity, transform: `translate(-50%,-50%) scale(${1.46 - index * .14}) rotate(${sign * 14}deg)`, offset: .62 },
          { opacity: 0, transform: `translate(-50%,-50%) scale(${2.65 - index * .22}) rotate(${sign * 54}deg)`, offset: 1 },
        ], index * 60, duration * (.92 - index * .04));
      });
    }

    if (profile !== 'rich') {
      animate('.section-portal__core', [
        { opacity: 0, transform: 'translate(-50%,-50%) scale(.08)', offset: 0 },
        { opacity: .58 * intensity, transform: 'translate(-50%,-50%) scale(.88)', offset: .3 },
        { opacity: .42 * intensity, transform: 'translate(-50%,-50%) scale(1.12)', offset: .62 },
        { opacity: 0, transform: 'translate(-50%,-50%) scale(.2)', offset: 1 },
      ]);
    }

    sectionPortal.querySelectorAll<HTMLElement>('.section-portal__streak').forEach((element, index) => {
      portalAnimations.push(element.animate([
        { opacity: 0, transform: 'translate(-50%,-50%) scaleX(.04)', offset: 0 },
        { opacity: .5 * intensity, transform: `translate(-50%,-50%) scaleX(${.68 + index * .09})`, offset: .37 },
        { opacity: .4 * intensity, transform: `translate(-50%,-50%) scaleX(${1.35 + index * .12})`, offset: .64 },
        { opacity: 0, transform: `translate(-50%,-50%) scaleX(${2.5 + index * .18})`, offset: 1 },
      ], { duration: duration * .74, delay: 80 + index * 55, easing: 'cubic-bezier(.16,.72,.24,1)', fill: 'both' }));
    });

    if (profile !== 'rich') {
      animate('.section-portal__constellation', [
        { opacity: 0, transform: `translate(-50%,-50%) scale(.08) rotate(${sign * -44}deg)`, offset: 0 },
        { opacity: .58 * intensity, transform: `translate(-50%,-50%) scale(.82) rotate(${sign * -7}deg)`, offset: .36 },
        { opacity: .34 * intensity, transform: `translate(-50%,-50%) scale(1.85) rotate(${sign * 48}deg)`, offset: .77 },
        { opacity: 0, transform: `translate(-50%,-50%) scale(2.7) rotate(${sign * 88}deg)`, offset: 1 },
      ], 30, duration * .95);
    }
    return run;
  }

  function beginSectionAnimations(previousSection: HTMLElement | undefined, direction: 'forward' | 'backward') {
    cancelAnimationList(sectionAnimations);
    sectionAnimationRun += 1;
    const sign = direction === 'forward' ? 1 : -1;
    const profile = transitionProfile();
    const amplitude = profile === 'rich' ? .82 : profile === 'quiet' ? .38 : .62;
    const duration = sectionTransitionDuration();
    previousSection?.querySelectorAll<HTMLElement>(':scope > *').forEach((element, index) => {
      const twist = (index % 2 === 0 ? -1 : 1) * amplitude;
      sectionAnimations.push(element.animate([
        { opacity: 1, transform: 'perspective(70rem) translate3d(0,0,0) rotateX(0) rotateZ(0) scale(1)', offset: 0 },
        { opacity: .54, transform: `perspective(70rem) translate3d(${twist * .55}rem,${sign * -4.2 * amplitude}rem,${-4.5 * amplitude}rem) rotateX(${sign * 3.8 * amplitude}deg) rotateZ(${twist * .55}deg) scale(${1 - .075 * amplitude})`, offset: .58 },
        { opacity: 0, transform: `perspective(70rem) translate3d(${twist * .85}rem,${sign * -7 * amplitude}rem,${-8 * amplitude}rem) rotateX(${sign * 6 * amplitude}deg) rotateZ(${twist * .8}deg) scale(${1 - .12 * amplitude})`, offset: 1 },
      ], { duration: duration * .56, delay: index * 24, easing: 'cubic-bezier(.22,.7,.2,1)', fill: 'both' }));
    });
    return sectionAnimationRun;
  }

  function playSectionArrival(section: HTMLElement, direction: 'forward' | 'backward') {
    const sign = direction === 'forward' ? 1 : -1;
    const profile = transitionProfile();
    const amplitude = profile === 'rich' ? .82 : profile === 'quiet' ? .38 : .62;
    const duration = sectionTransitionDuration();
    section.querySelectorAll<HTMLElement>(':scope > *').forEach((element, index) => {
      const twist = (index % 2 === 0 ? -1 : 1) * amplitude;
      sectionAnimations.push(element.animate([
        { opacity: 0, transform: `perspective(70rem) translate3d(${twist * -1.25}rem,${sign * 6 * amplitude}rem,${5.5 * amplitude}rem) rotateX(${sign * -4.5 * amplitude}deg) rotateZ(${twist * .72}deg) scale(${1 - .1 * amplitude})`, offset: 0 },
        { opacity: .76, transform: `perspective(70rem) translate3d(${twist * -.28}rem,${sign * 1.2 * amplitude}rem,${1.1 * amplitude}rem) rotateX(${sign * -1.2 * amplitude}deg) rotateZ(${twist * .16}deg) scale(${1 - .025 * amplitude})`, offset: .52 },
        { opacity: 1, transform: 'perspective(70rem) translate3d(0,0,0) rotateX(0) rotateZ(0) scale(1)', offset: 1 },
      ], { duration: duration * .62, delay: 45 + index * 36, easing: 'cubic-bezier(.22,.7,.2,1)', fill: 'both' }));
    });
  }

  function goToSection(index: number, behavior: ScrollBehavior = 'smooth') {
    const next = Math.max(0, Math.min(archiveSections.length - 1, index));
    if (!archiveSections[next]) return;
    if (sectionTransitionRunning && behavior !== 'auto') return;
    setControlOpen(false);
    const previous = activeSection;
    const previousSection = archiveSections[previous];
    const nextSection = archiveSections[next];
    const direction: 'forward' | 'backward' = next >= previous ? 'forward' : 'backward';
    const target = documentTop(nextSection);
    if (next === activeSection && Math.abs(window.scrollY - target) < 2) return;
    setActiveSection(next);
    archiveSections.forEach((section) => section.classList.remove('is-section-leaving', 'is-section-preparing', 'is-section-entering'));
    if (behavior === 'auto') {
      window.cancelAnimationFrame(scrollAnimationFrame);
      html.classList.remove('archive-scrolling');
      window.scrollTo({ top: target, behavior: 'auto' });
      sectionTransitionRunning = false;
      root.dataset.sectionTransition = 'false';
      finishPagingTransition();
      return;
    }

    window.cancelAnimationFrame(scrollAnimationFrame);
    const start = window.scrollY;
    const distance = target - start;
    const startedAt = performance.now();
    const duration = sectionTransitionDuration();
    let maximumScroll = start;
    let minimumScroll = start;
    let entranceStarted = false;
    sectionTransitionRunning = true;
    const transitionRun = playPortalTransition(direction, next);
    const motionRun = beginSectionAnimations(previousSection, direction);
    html.classList.add('archive-scrolling');
    root.dataset.sectionTransition = 'true';
    root.dataset.sectionTarget = target.toFixed(2);
    root.dataset.sectionMaxScroll = start.toFixed(2);
    root.dataset.sectionMinScroll = start.toFixed(2);
    root.style.setProperty('--section-transition-progress', '0');
    if (previousSection !== nextSection) previousSection?.classList.add('is-section-leaving');
    nextSection.classList.add('is-section-preparing');
    const animateScroll = (time: number) => {
      const progress = Math.min(1, (time - startedAt) / duration);
      const eased = progress * progress * progress * (progress * (progress * 6 - 15) + 10);
      root.style.setProperty('--section-transition-progress', progress.toFixed(4));
      if (!entranceStarted && progress >= .3) {
        entranceStarted = true;
        nextSection.classList.remove('is-section-preparing');
        nextSection.classList.add('is-section-entering');
        if (typewriter && nextSection.contains(typewriter)) startTypewriter();
        playSectionArrival(nextSection, direction);
      }
      const scrollPosition = start + distance * eased;
      maximumScroll = Math.max(maximumScroll, scrollPosition);
      minimumScroll = Math.min(minimumScroll, scrollPosition);
      root.dataset.sectionMaxScroll = maximumScroll.toFixed(2);
      root.dataset.sectionMinScroll = minimumScroll.toFixed(2);
      window.scrollTo(0, scrollPosition);
      if (progress < 1) {
        scrollAnimationFrame = requestAnimationFrame(animateScroll);
      } else {
        window.scrollTo(0, target);
        sectionTransitionRunning = false;
        root.dataset.sectionTransition = 'false';
        if (sectionPortal?.dataset.portalRun === String(transitionRun)) {
          cancelAnimationList(portalAnimations);
          sectionPortal.classList.remove('is-playing');
        }
        root.style.setProperty('--section-transition-progress', '1');
        previousSection?.classList.remove('is-section-leaving');
        nextSection.classList.remove('is-section-preparing');
        if (motionRun === sectionAnimationRun) {
          cancelAnimationList(sectionAnimations);
          nextSection.classList.remove('is-section-entering');
        }
        requestAnimationFrame(() => html.classList.remove('archive-scrolling'));
        finishPagingTransition();
      }
    };
    scrollAnimationFrame = requestAnimationFrame(animateScroll);
  }

  function nearestSectionIndex() {
    let nearest = activeSection;
    let nearestDistance = Number.POSITIVE_INFINITY;
    archiveSections.forEach((section, index) => {
      const distance = Math.abs(section.getBoundingClientRect().top);
      if (distance < nearestDistance) {
        nearest = index;
        nearestDistance = distance;
      }
    });
    return nearest;
  }

  function schedulePagingUnlock() {
    window.clearTimeout(pagingTimer);
    const now = performance.now();
    const quietRemaining = 130 - (now - lastWheelAt);
    const delay = Math.max(24, quietRemaining);
    pagingTimer = window.setTimeout(() => {
      const current = performance.now();
      if (sectionTransitionRunning || current - lastWheelAt < 130) {
        schedulePagingUnlock();
        return;
      }
      pagingLocked = false;
      wheelIntent = 0;
      root.dataset.paging = 'false';
    }, delay);
  }

  function resetPagingGesture() {
    window.clearTimeout(pagingTimer);
    pagingLocked = false;
    wheelIntent = 0;
    root.dataset.paging = 'false';
  }

  function commitPagingDirection(direction: number) {
    const origin = nearestSectionIndex();
    const next = Math.max(0, Math.min(archiveSections.length - 1, origin + direction));
    if (next === origin) {
      pagingLocked = false;
      root.dataset.paging = 'false';
      return;
    }
    pagingLocked = true;
    root.dataset.paging = 'true';
    goToSection(next);
  }

  function finishPagingTransition() {
    if (!pagingLocked) return;
    schedulePagingUnlock();
  }

  function handleSectionWheel(event: WheelEvent) {
    if (root.dataset.state !== 'entered' || !supportsSectionPaging() || html.classList.contains('menu-open')) return;
    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    event.preventDefault();
    const now = performance.now();
    const deltaScale = event.deltaMode === WheelEvent.DOM_DELTA_LINE
      ? 16
      : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? window.innerHeight : 1;
    const normalizedDelta = event.deltaY * deltaScale;
    if (pagingLocked) {
      lastWheelAt = now;
      schedulePagingUnlock();
      return;
    }

    lastWheelAt = now;

    if (wheelIntent && Math.sign(wheelIntent) !== Math.sign(normalizedDelta)) wheelIntent = 0;
    wheelIntent += normalizedDelta;
    if (Math.abs(wheelIntent) < 18) return;

    const direction = wheelIntent > 0 ? 1 : -1;
    wheelIntent = 0;
    commitPagingDirection(direction);
  }

  enterButton?.addEventListener('click', enterArchive);
  themeButton?.addEventListener('click', toggleTheme);
  effectsButton?.addEventListener('click', toggleEffects);
  musicButton?.addEventListener('click', toggleMusic);
  controlButton?.addEventListener('click', toggleControl);
  controlCloseButton?.addEventListener('click', () => setControlOpen(false, true));
  root.querySelector<HTMLButtonElement>('[data-control-backdrop]')?.addEventListener('click', () => setControlOpen(false, true));
  document.addEventListener('archive:command-open', () => {
    setControlOpen(false);
    setMenuOpen(false);
  });
  menuButton?.addEventListener('click', toggleMenu);
  sectionButtons.forEach((button, index) => button.addEventListener('click', () => {
    if (sectionTransitionRunning) return;
    resetPagingGesture();
    goToSection(index);
  }));
  primaryNav?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
    setMenuOpen(false);
    setControlOpen(false);
  }));

  root.querySelectorAll<HTMLElement>('[data-language-link], [data-language-route]').forEach((link) => {
    link.addEventListener('click', () => {
      const target = link.dataset.targetLanguage ?? (link.getAttribute('href')?.startsWith('/en/') ? 'en' : 'zh');
      try { localStorage.setItem('archive-language', target); } catch {}
    });
  });

  window.addEventListener('pointermove', (event) => {
    pointerX = event.clientX;
    pointerY = event.clientY;
    pointerVisible = true;
    parallaxTargetX = (event.clientX / window.innerWidth - 0.5) * 2;
    parallaxTargetY = (event.clientY / window.innerHeight - 0.5) * 2;
    if (finePointer.matches) {
      trail.push({ x: pointerX, y: pointerY, age: 0 });
      const maximumTrail = 22;
      if (interactionCanvas) interactionCanvas.dataset.cursorTrailLimit = String(maximumTrail);
      if (trail.length > maximumTrail) trail.shift();
    }
    renderer.invalidate();
  }, { passive: true });

  window.addEventListener('keydown', (event) => {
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
    if (root.dataset.state !== 'entered' || !supportsSectionPaging()) return;
    if (event.key === 'PageDown' || event.key === 'ArrowDown') {
      event.preventDefault();
      if (sectionTransitionRunning) return;
      resetPagingGesture();
      goToSection(activeSection + 1);
    }
    if (event.key === 'PageUp' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (sectionTransitionRunning) return;
      resetPagingGesture();
      goToSection(activeSection - 1);
    }
  });

  window.addEventListener('wheel', handleSectionWheel, { passive: false });
  desktopNavigation.addEventListener('change', () => setMenuOpen(false));

  window.addEventListener('pointerleave', () => {
    pointerVisible = false;
    parallaxTargetX = 0;
    parallaxTargetY = 0;
    cursorInteractive = false;
    cursorPressed = false;
    renderer.invalidate();
  });

  window.addEventListener('pointerdown', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (controlButton?.getAttribute('aria-expanded') === 'true' && !target?.closest('.archive-control')) setControlOpen(false);
    const handledByGlass = target?.closest('.archive-action, .archive-footer__contact, .utility-button, .control-trigger, .control-center, .archive-header, .music-popover, .direction-orbit__item, .poem-leaf');
    if (!handledByGlass) ripples.push({ x: event.clientX, y: event.clientY, age: 0 });
    cursorPressed = true;
    renderer.invalidate();
  }, { passive: true });

  window.addEventListener('pointerup', () => { cursorPressed = false; renderer.invalidate(); }, { passive: true });

  window.addEventListener('pointerover', (event) => {
    const target = event.target instanceof Element ? event.target.closest('a, button, [role="button"]') : null;
    cursorInteractive = Boolean(target?.closest('[data-archive-experience]'));
    renderer.invalidate();
  }, { passive: true });

  window.addEventListener('pointerout', (event) => {
    const related = event.relatedTarget instanceof Element ? event.relatedTarget.closest('a, button, [role="button"]') : null;
    if (!related?.closest('[data-archive-experience]')) cursorInteractive = false;
    renderer.invalidate();
  }, { passive: true });

  function startTypewriter() {
    if (typewriterStarted || !typewriterText) return;
    typewriterStarted = true;
    const fullText = typewriter?.getAttribute('aria-label') ?? typewriterText.textContent?.trim() ?? '';
    const characters = Array.from(fullText);

    const schedule = (callback: () => void, delay: number) => {
      window.clearTimeout(typewriterTimer);
      typewriterTimer = window.setTimeout(callback, delay);
    };

    const beginTyping = () => {
      let index = 0;
      typewriterText.textContent = '';
      typewriter?.classList.remove('is-erasing', 'is-typed');
      typewriter?.classList.add('is-typing');
      if (typewriter) typewriter.dataset.typewriterPhase = 'typing';
      const typeNext = () => {
        typewriterText.textContent += characters[index] ?? '';
        const character = characters[index];
        index += 1;
        if (index < characters.length) {
          schedule(typeNext, /[，。；,.!?！？]/.test(character ?? '') ? 180 : 58);
          return;
        }
        typewriter?.classList.remove('is-typing');
        typewriter?.classList.add('is-typed');
        if (typewriter) typewriter.dataset.typewriterPhase = 'holding';
        schedule(beginErasing, 2300);
      };
      schedule(typeNext, 320);
    };

    const beginErasing = () => {
      let index = characters.length;
      typewriter?.classList.remove('is-typed');
      typewriter?.classList.add('is-erasing');
      if (typewriter) typewriter.dataset.typewriterPhase = 'erasing';
      const eraseNext = () => {
        index -= 1;
        typewriterText.textContent = characters.slice(0, Math.max(0, index)).join('');
        if (index > 0) {
          schedule(eraseNext, 42);
          return;
        }
        typewriter?.classList.remove('is-erasing');
        if (typewriter) typewriter.dataset.typewriterPhase = 'waiting';
        schedule(beginTyping, 620);
      };
      schedule(eraseNext, 42);
    };

    beginTyping();
  }

  window.addEventListener('resize', () => {
    resizeCanvases();
  }, { passive: true });

  finePointer.addEventListener('change', renderer.invalidate);
  systemLight.addEventListener('change', () => applyTheme(theme, false));
  reducedMotion.addEventListener('change', () => applyEffects(effects, false));
  [compactExperience, coarsePointer, hoverlessPointer].forEach((query) => {
    query.addEventListener('change', () => { if (effects === 'auto') applyEffects(effects, false); });
  });

  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) entry.target.classList.add('is-visible');
    });
  }, { threshold: 0.14, rootMargin: '0px 0px -8% 0px' });

  root.querySelectorAll('[data-reveal-section]').forEach((section) => revealObserver.observe(section));

  const sectionObserver = new IntersectionObserver((entries) => {
    if (root.dataset.sectionTransition === 'true') return;
    entries.forEach((entry) => {
      if (!entry.isIntersecting || entry.intersectionRatio < .52) return;
      const index = archiveSections.indexOf(entry.target as HTMLElement);
      if (index >= 0) setActiveSection(index);
    });
  }, { threshold: [.52, .72] });
  archiveSections.forEach((section) => sectionObserver.observe(section));
  if (typewriter) {
    const typewriterObserver = new IntersectionObserver((entries, observer) => {
      if (!entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= .55)) return;
      startTypewriter();
      observer.disconnect();
    }, { threshold: [.55] });
    typewriterObserver.observe(typewriter);
  }
  sectionProgress?.removeAttribute('aria-hidden');
  setActiveSection(0);

  applyTheme(theme, false);
  applyEffects(effects, false);
  setMenuOpen(false);
  resizeCanvases();
  renderer.invalidate();
  void completeLoading();

  window.addEventListener('pagehide', () => {
    cancelAnimationFrame(scrollAnimationFrame);
    cancelAnimationList(portalAnimations);
    cancelAnimationList(sectionAnimations);
    window.clearTimeout(typewriterTimer);
  }, { once: true });
}

initializeArchiveExperience();
