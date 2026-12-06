"""Exercise performance boundaries without replacing user-visible interactions."""
from __future__ import annotations

import os
from playwright.sync_api import sync_playwright
from browser_runtime import BROWSER_NAME, launch_browser

BASE_URL = os.environ.get('ARCHIVE_TEST_URL', 'http://127.0.0.1:4382')
PROBE = """(() => {
  window.__draws = {};
  const original = CanvasRenderingContext2D.prototype.clearRect;
  CanvasRenderingContext2D.prototype.clearRect = function(...args) {
    const kind = this.canvas.hasAttribute('data-particle-field') ? 'particles'
      : this.canvas.hasAttribute('data-vortex-canvas') ? 'vortex' : 'cursor';
    window.__draws[kind] = (window.__draws[kind] || 0) + 1;
    return original.apply(this, args);
  };
})();"""

with sync_playwright() as playwright:
    browser = launch_browser(playwright)
    context = browser.new_context(viewport={'width': 1440, 'height': 900})
    context.add_init_script(PROBE)
    context.add_init_script("localStorage.setItem('archive-effects', 'auto')")
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(BASE_URL + '/zh/', wait_until='networkidle')
    page.locator('[data-archive-experience][data-state="ready"]').wait_for()
    page.wait_for_timeout(300)
    assert page.evaluate('() => window.__draws.vortex || 0') == 0, 'Hidden signature work rendered during opening'
    page.locator('[data-enter-archive]').click()
    page.wait_for_timeout(1100)
    page.locator('[data-section-target="signature-work"]').click()
    page.wait_for_timeout(1900)
    page.evaluate('() => { window.__draws = {}; }')
    page.wait_for_timeout(300)
    assert page.evaluate('() => window.__draws.vortex || 0') > 0, 'Visible signature work did not resume'
    page.evaluate("() => window.dispatchEvent(new PageTransitionEvent('pagehide', {persisted: true}))")
    page.evaluate('() => { window.__draws = {}; }')
    page.wait_for_timeout(300)
    assert page.evaluate('() => Object.values(window.__draws).reduce((a, b) => a + b, 0)') == 0, 'Render queue survived pagehide'
    page.evaluate("() => window.dispatchEvent(new PageTransitionEvent('pageshow', {persisted: true}))")
    page.wait_for_timeout(300)
    assert page.evaluate('() => window.__draws.vortex || 0') > 0, 'Cached page lifecycle did not resume'
    page.locator('[data-section-target="archive-now"]').click()
    page.wait_for_timeout(1900)
    page.evaluate('() => { window.__draws = {}; }')
    page.wait_for_timeout(300)
    assert page.evaluate('() => window.__draws.vortex || 0') == 0, 'Offscreen signature work kept rendering'
    assert not errors, errors
    context.close()

    # Holding font responses pending distinguishes a slow resource from a failure.
    context = browser.new_context(viewport={'width': 1440, 'height': 900})
    pending_fonts = []
    context.route('**/*.woff2', lambda route: pending_fonts.append(route))
    page = context.new_page()
    page.goto(BASE_URL + '/zh/', wait_until='domcontentloaded')
    page.locator('[data-archive-experience][data-state="ready"]').wait_for(state='attached', timeout=2500)
    assert pending_fonts, 'Slow-font fixture did not intercept fonts'
    assert page.locator('[data-opening-scene]').is_visible(), 'Slow fonts hid the opening'
    for route in pending_fonts:
        route.abort()
    context.close()

    # Losing just the loading module must also reveal the already-rendered HTML.
    context = browser.new_context()
    blocked_loaders = []
    context.route('**/SubhallLoading*.js', lambda route: blocked_loaders.append(route))
    page = context.new_page()
    page.goto(BASE_URL + '/zh/projects/', wait_until='commit')
    page.locator('html:not(.subhall-pending)').wait_for(state='attached', timeout=3500)
    assert blocked_loaders, 'Missing-module fixture did not intercept the loader'
    assert page.locator('#main-content').is_visible(), 'Blocked loading module hid static content'
    for route in blocked_loaders:
        route.abort()
    context.close()

    context = browser.new_context(viewport={'width': 1440, 'height': 900})
    page = context.new_page()
    requests = []
    page.on('request', lambda request: requests.append(request.url) if request.url.endswith('/command-index.json') else None)
    page.goto(BASE_URL + '/zh/projects/', wait_until='networkidle')
    link = page.locator('main a[href="/zh/projects/lumiread/"]').first
    link.scroll_into_view_if_needed()
    page.wait_for_timeout(500)
    link.hover()
    page.locator('[data-content-link-preview].is-visible').wait_for()
    page.locator('[data-control-toggle]').click()
    page.locator('[data-command-trigger]').first.click()
    page.locator('[data-command-palette].is-open').wait_for()
    page.locator('[data-command-record]').first.wait_for(state='visible')
    assert len(requests) == 1, f'Search and preview downloaded the same index {len(requests)} times'
    page.keyboard.press('Escape')
    assert page.locator('[data-control-toggle]').evaluate('(element) => element === document.activeElement'), 'Command palette lost focus restoration'
    context.close()
    browser.close()
print(f'Performance lifecycle, stalled resources and shared-index checks passed in {BROWSER_NAME}.')
