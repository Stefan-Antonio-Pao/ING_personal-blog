export type CursorPoint = { x: number; y: number; age: number };

/** Shared Canvas geometry keeps the home and room cursors in CSS pixels. */
export function drawCursor(
  canvas: HTMLCanvasElement,
  context: CanvasRenderingContext2D,
  state: {
    x: number; y: number; visible: boolean; interactive: boolean; pressed: boolean;
    trail: CursorPoint[]; ripples: CursorPoint[]; day: boolean; quiet: boolean;
    allowRipples: boolean;
  },
  elapsed: number,
) {
  const { x, y, visible, interactive, pressed, trail, ripples } = state;
  const color = state.day ? '120, 71, 67' : '198, 166, 106';
  const step = elapsed / (1000 / 60);
  context.clearRect(0, 0, window.innerWidth, window.innerHeight);
  if (visible && trail.length > 2) {
    const first = trail[0];
    const gradient = context.createLinearGradient(first.x, first.y, x, y);
    gradient.addColorStop(0, `rgba(${color}, 0)`);
    gradient.addColorStop(.52, `rgba(${color}, .16)`);
    gradient.addColorStop(1, `rgba(${color}, .66)`);
    context.beginPath();
    context.moveTo(first.x, first.y);
    for (let index = 1; index < trail.length - 1; index += 1) {
      const point = trail[index];
      const next = trail[index + 1];
      context.quadraticCurveTo(point.x, point.y, (point.x + next.x) / 2, (point.y + next.y) / 2);
    }
    context.lineTo(x, y);
    context.strokeStyle = gradient;
    context.lineWidth = state.quiet ? .72 : 1;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.stroke();
  }
  if (visible) {
    trail.forEach((point) => { point.age += step; });
    while (trail.length && trail[0].age > 22) trail.shift();
  } else trail.length = 0;

  if (!state.allowRipples) ripples.length = 0;
  ripples.forEach((ripple) => {
    ripple.age += step;
    const life = Math.max(0, 1 - ripple.age / 38);
    context.beginPath();
    context.strokeStyle = `rgba(${color}, ${life * .68})`;
    context.lineWidth = Math.max(.6, life * 1.5);
    context.arc(ripple.x, ripple.y, 8 + ripple.age * 1.25, 0, Math.PI * 2);
    context.stroke();
  });
  while (ripples.length && ripples[0].age > 38) ripples.shift();

  if (visible) {
    context.save();
    context.shadowColor = `rgba(${color}, .58)`;
    context.shadowBlur = interactive ? 12 : 8;
    context.beginPath();
    context.strokeStyle = `rgba(${color}, .92)`;
    context.lineWidth = 1.05;
    context.arc(x, y, pressed ? 4.8 : interactive ? 8 : 6.5, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.fillStyle = `rgba(${color}, .96)`;
    context.arc(x, y, 1.45, 0, Math.PI * 2);
    context.fill();
    context.restore();
    if (canvas.dataset.cursorMode !== 'ring-trail') canvas.dataset.cursorMode = 'ring-trail';
    if (canvas.dataset.cursorInteractive !== String(interactive)) canvas.dataset.cursorInteractive = String(interactive);
  }
  return trail.length > 0 || ripples.length > 0;
}
