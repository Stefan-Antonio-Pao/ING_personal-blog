/** CSS animations also need a visibility boundary: hidden elements still animate. */
const scenes = document.querySelectorAll<HTMLElement>('[data-archive-section], .project-index__art, .identity-plate');
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      (entry.target as HTMLElement).dataset.ambientVisible = String(entry.isIntersecting);
    }
  });
  scenes.forEach((scene) => observer.observe(scene));
}
