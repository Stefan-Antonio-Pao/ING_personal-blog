'use strict';

for (const region of document.querySelectorAll('[data-note-media]')) {
  const asset = region.querySelector('img, audio, video');
  const status = region.querySelector('[role="status"]');
  const showError = () => { status.hidden = false; };
  asset.addEventListener('error', showError, { once: true });
  if ((asset instanceof HTMLImageElement && asset.complete && !asset.naturalWidth) ||
      (asset instanceof HTMLMediaElement && asset.error)) showError();
}
