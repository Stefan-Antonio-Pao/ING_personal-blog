/** One frame queue for decorative renderers; idle scenes do not schedule work. */
type RenderTask = {
  render: (time: number, elapsed: number) => boolean;
  active: () => boolean;
  fps: () => number;
  previous: number;
};

const queued = new Set<RenderTask>();
const registered = new Set<RenderTask>();
let frame = 0;
let suspended = false;

function schedule() {
  if (!frame && queued.size && !suspended && !document.hidden) {
    frame = requestAnimationFrame(flush);
  }
}

function flush(time: number) {
  frame = 0;
  for (const task of [...queued]) {
    if (!task.active()) {
      queued.delete(task);
      task.previous = 0;
      continue;
    }
    const interval = 1000 / task.fps();
    if (task.previous && time - task.previous < interval - 1) continue;
    const elapsed = task.previous ? Math.min(64, time - task.previous) : 1000 / 60;
    task.previous = time;
    queued.delete(task);
    if (task.render(time, elapsed)) queued.add(task);
    else task.previous = 0;
  }
  schedule();
}

export function createRenderer(
  render: RenderTask['render'],
  options: { active?: () => boolean; fps?: () => number } = {},
) {
  const task: RenderTask = {
    render,
    active: options.active ?? (() => true),
    fps: options.fps ?? (() => 60),
    previous: 0,
  };
  registered.add(task);
  return {
    invalidate() {
      queued.add(task);
      schedule();
    },
    stop() {
      queued.delete(task);
      task.previous = 0;
    },
  };
}

document.addEventListener('visibilitychange', () => {
  document.documentElement.toggleAttribute('data-page-hidden', document.hidden);
  cancelAnimationFrame(frame);
  frame = 0;
  for (const task of queued) task.previous = 0;
  schedule();
});
window.addEventListener('pagehide', () => {
  suspended = true;
  cancelAnimationFrame(frame);
  frame = 0;
});
window.addEventListener('pageshow', () => {
  suspended = false;
  document.documentElement.toggleAttribute('data-page-hidden', document.hidden);
  for (const task of registered) {
    task.previous = 0;
    queued.add(task);
  }
  schedule();
});
