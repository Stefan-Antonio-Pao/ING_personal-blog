type MountOptions = {
  autoplay?: boolean;
};

export function mountExperiment(root: HTMLElement, options: MountOptions = {}): void {
  if (root.dataset.easingInitialized === 'true') return;
  root.dataset.easingInitialized = 'true';

  const point = root.querySelector<HTMLElement>('[data-easing-point]');
  const track = root.querySelector<HTMLElement>('.easing-observatory__track');
  const curve = root.querySelector<HTMLSelectElement>('[data-easing-curve]');
  const duration = root.querySelector<HTMLInputElement>('[data-easing-duration]');
  const durationOutput = root.querySelector<HTMLOutputElement>('[data-easing-duration-output]');
  const replay = root.querySelector<HTMLButtonElement>('[data-easing-replay]');
  const pause = root.querySelector<HTMLButtonElement>('[data-easing-pause]');
  const value = root.querySelector<HTMLElement>('[data-easing-value]');
  const note = root.querySelector<HTMLElement>('[data-easing-note]');
  const telemetry = root.querySelector<HTMLOutputElement>('[data-easing-telemetry]');
  let animation: Animation | null = null;
  let frame = 0;

  const selectedOption = () => curve?.selectedOptions[0];
  const updateReadout = () => {
    const option = selectedOption();
    if (value) value.textContent = option?.dataset.value ?? '';
    if (note) note.textContent = option?.dataset.note ?? '';
    if (durationOutput) durationOutput.value = duration?.value ?? '0';
  };

  const updateTelemetry = () => {
    const elapsed = Math.round(Number(animation?.currentTime ?? 0));
    const total = Number(duration?.value ?? 0);
    if (telemetry) telemetry.value = `${String(elapsed).padStart(4, '0')} / ${String(total).padStart(4, '0')}`;
    if (animation?.playState === 'running') frame = requestAnimationFrame(updateTelemetry);
  };

  const setPauseLabel = (paused: boolean) => {
    if (!pause) return;
    const label = pause.querySelector('span');
    const icon = pause.querySelector('i');
    if (label) label.textContent = paused ? pause.dataset.resume ?? '' : pause.dataset.pause ?? '';
    if (icon) icon.textContent = paused ? '▶' : 'Ⅱ';
  };

  const play = () => {
    if (!point || !track || !duration) return;
    cancelAnimationFrame(frame);
    animation?.cancel();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const easing = selectedOption()?.dataset.value ?? 'ease';
    const distance = Math.max(0, track.clientWidth - point.offsetWidth - 40);
    animation = point.animate(
      [{ transform: 'translate3d(0, -50%, 0)' }, { transform: `translate3d(${distance}px, -50%, 0)` }],
      { duration: reduced ? 1 : Number(duration.value), easing, fill: 'forwards' },
    );
    root.dataset.playing = 'true';
    setPauseLabel(false);
    updateTelemetry();
    animation.addEventListener('finish', () => {
      root.dataset.playing = 'false';
      if (telemetry) telemetry.value = `${duration.value.padStart(4, '0')} / ${duration.value.padStart(4, '0')}`;
    }, { once: true });
  };

  curve?.addEventListener('change', () => { updateReadout(); play(); });
  duration?.addEventListener('input', updateReadout);
  duration?.addEventListener('change', play);
  replay?.addEventListener('click', play);
  pause?.addEventListener('click', () => {
    if (!animation || animation.playState === 'finished') { play(); return; }
    if (animation.playState === 'paused') {
      animation.play();
      setPauseLabel(false);
      updateTelemetry();
    } else {
      animation.pause();
      setPauseLabel(true);
      cancelAnimationFrame(frame);
    }
  });
  updateReadout();
  if (options.autoplay) play();
}
