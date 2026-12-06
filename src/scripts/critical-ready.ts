/** Stylesheets precede module execution. Fonts may finish briefly after it. */
export function criticalReady(timeout = 250): Promise<void> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(resolve, timeout);
    void (document.fonts?.ready ?? Promise.resolve()).catch(() => undefined).then(() => {
      window.clearTimeout(timer);
      resolve();
    });
  });
}
