const focusableSelector = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function focusableElements(container: HTMLElement) {
  return [...container.querySelectorAll<HTMLElement>(focusableSelector)]
    .filter((element) => !element.hidden && element.offsetParent !== null);
}

export function focusScope(container: HTMLElement) {
  requestAnimationFrame(() => container.focus({ preventScroll: true }));
}

export function focusFirstInScope(container: HTMLElement) {
  requestAnimationFrame(() => {
    const first = focusableElements(container)[0];
    if (first) first.focus({ preventScroll: true });
    else container.focus({ preventScroll: true });
  });
}

export function containTabFocus(container: HTMLElement, event: KeyboardEvent) {
  if (event.key !== 'Tab') return false;
  const elements = focusableElements(container);
  const first = elements[0];
  const last = elements.at(-1);
  const active = document.activeElement;

  if (!first || !last) {
    event.preventDefault();
    container.focus({ preventScroll: true });
    return true;
  }
  if (event.shiftKey && (active === container || active === first || !container.contains(active))) {
    event.preventDefault();
    last.focus();
    return true;
  }
  if (!event.shiftKey && (active === container || active === last || !container.contains(active))) {
    event.preventDefault();
    first.focus();
    return true;
  }
  return false;
}
