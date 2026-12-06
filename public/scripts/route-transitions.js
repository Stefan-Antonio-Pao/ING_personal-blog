(() => {
  const html = document.documentElement;
  const entrancePattern = /^\/(?:zh|en)\/$/u;
  const isOpeningEntrance = (url) => entrancePattern.test(url.pathname) && url.searchParams.get('view') !== 'archive';

  const announceCurrentRoute = () => {
    const announcer = document.querySelector('[data-route-announcer]');
    if (!(announcer instanceof HTMLElement)) return;
    const template = announcer.dataset.routeAnnouncementTemplate || '{title}';
    announcer.textContent = '';
    requestAnimationFrame(() => {
      announcer.textContent = template.replace('{title}', document.title);
    });
  };

  const closeTransientLayers = () => {
    html.classList.remove('control-open', 'command-open', 'menu-open', 'room-menu-open');
    document.querySelectorAll('[data-control-center], [data-command-palette], [data-music-popover]').forEach((element) => {
      element.classList.remove('is-open');
      element.setAttribute('aria-hidden', 'true');
    });
    document.querySelectorAll('[data-control-toggle], [data-command-trigger], [data-music-toggle], [data-menu-toggle]').forEach((element) => {
      element.setAttribute('aria-expanded', 'false');
    });
    document.querySelectorAll('[data-primary-nav], [data-room-primary-nav]').forEach((element) => {
      element.classList.remove('is-open');
    });
  };

  const markVisibleTitle = () => {
    const title = [...document.querySelectorAll('[data-route-title]')].find((element) => {
      const bounds = element.getBoundingClientRect();
      return bounds.width > 0 && bounds.height > 0 && bounds.bottom > 0 && bounds.top < window.innerHeight;
    });
    if (title instanceof HTMLElement) title.style.viewTransitionName = 'archive-route-title';
    return title;
  };

  const prepareDirectArchive = () => {
    if (!entrancePattern.test(window.location.pathname) || new URLSearchParams(window.location.search).get('view') !== 'archive') return;
    const archive = document.querySelector('[data-archive-experience]');
    if (!(archive instanceof HTMLElement)) return;
    archive.dataset.state = 'entered';
    html.classList.remove('archive-locked');
    html.classList.add('archive-entered');
    archive.querySelector('[data-loading-scene]')?.setAttribute('aria-hidden', 'true');
    archive.querySelector('[data-opening-scene]')?.setAttribute('aria-hidden', 'true');
    archive.querySelector('[data-archive-main]')?.removeAttribute('aria-hidden');
  };

  window.addEventListener('pageswap', (event) => {
    if (!event.viewTransition) return;
    const destination = event.activation?.entry?.url ? new URL(event.activation.entry.url) : null;
    if (destination && isOpeningEntrance(destination)) {
      event.viewTransition.skipTransition();
      return;
    }
    html.classList.add('route-transition-leaving');
    closeTransientLayers();
    const title = markVisibleTitle();
    event.viewTransition.finished.finally(() => {
      if (title instanceof HTMLElement) title.style.viewTransitionName = '';
      html.classList.remove('route-transition-leaving');
    });
  });

  window.addEventListener('pagereveal', (event) => {
    if (!event.viewTransition) return;
    event.viewTransition.finished.finally(announceCurrentRoute);
    const current = new URL(window.location.href);
    if (isOpeningEntrance(current)) {
      event.viewTransition.skipTransition();
      return;
    }
    html.classList.add('route-transition-arriving');
    html.classList.remove('subhall-pending');
    document.querySelector('[data-subhall-loading]')?.remove();
    prepareDirectArchive();
    const title = markVisibleTitle();
    event.viewTransition.finished.finally(() => {
      if (title instanceof HTMLElement) title.style.viewTransitionName = '';
      html.classList.remove('route-transition-arriving');
    });
  });
})();
