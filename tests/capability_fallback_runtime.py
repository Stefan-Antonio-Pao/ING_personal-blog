from __future__ import annotations

import os

from playwright.sync_api import sync_playwright

from browser_runtime import BROWSER_NAME, launch_browser


BASE_URL = os.environ.get("ARCHIVE_TEST_URL", "http://127.0.0.1:4321")


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


with sync_playwright() as playwright:
    browser = launch_browser(playwright)
    context = browser.new_context(viewport={"width": 1280, "height": 800}, reduced_motion="reduce")
    context.add_init_script(
        """() => {
          Object.defineProperty(globalThis, 'PerformanceObserver', { value: undefined, configurable: true });
          Object.defineProperty(window, 'requestIdleCallback', { value: undefined, configurable: true });
          try { Object.defineProperty(navigator, 'mediaSession', { value: undefined, configurable: true }); } catch {}
          HTMLCanvasElement.prototype.getContext = () => null;
        }"""
    )
    page = context.new_page()
    errors: list[str] = []
    page.on("pageerror", lambda error: errors.append(str(error)))

    page.goto(f"{BASE_URL}/zh/?view=archive#archive-overview", wait_until="networkidle")
    page.locator('[data-archive-experience][data-state="entered"]').wait_for(timeout=12_000)
    page.locator("[data-archive-main]").wait_for(state="visible", timeout=12_000)
    require(page.locator("[data-archive-main]").is_visible(), f"Homepage content failed without Canvas: {errors}")
    require(page.locator("[data-archive-experience]").get_attribute("data-quality") == "core-art", "Reduced-motion fallback did not select core art")
    require(not errors, f"Homepage raised errors without optional capabilities: {errors}")

    page.locator("[data-control-toggle]").click()
    page.locator("[data-control-center].is-open").wait_for()
    page.wait_for_timeout(250)
    search_route = page.locator('[data-control-route="search"]')
    search_state = search_route.evaluate(
        """(element) => {
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          const panel = element.closest('[data-control-center]');
          const panelRect = panel?.getBoundingClientRect();
          return {
            rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
            display: style.display,
            visibility: style.visibility,
            opacity: style.opacity,
            panel: panelRect ? { x: panelRect.x, y: panelRect.y, width: panelRect.width, height: panelRect.height } : null,
          };
        }"""
    )
    require(search_route.is_visible(), f"Control is unavailable without optional capabilities: {search_state}")
    require(page.locator('[data-control-route="contact"]').count() == 1, "Control route index is incomplete without optional capabilities")
    page.locator("[data-control-close]").click()
    page.locator("[data-control-center]").wait_for(state="hidden")

    page.goto(f"{BASE_URL}/zh/projects/", wait_until="networkidle")
    page.locator("[data-project-browse]").wait_for(state="visible", timeout=12_000)
    require(page.locator("[data-project-entry]:visible").count() == 8, "Projects do not initialize without Canvas")
    require(not errors, f"Projects raised errors without optional capabilities: {errors}")

    page.goto(f"{BASE_URL}/zh/topics/", wait_until="networkidle")
    page.locator('[data-topic-view-panel="list"]').wait_for(state="visible", timeout=12_000)
    require(page.locator('[data-topic-view-panel="list"] article').count() > 0, "Topic list is unavailable when graph Canvas is absent")
    require(not errors, f"Topics raised errors without optional capabilities: {errors}")

    context.close()
    browser.close()

print(f"Optional-capability fallback checks passed in {BROWSER_NAME}.")
