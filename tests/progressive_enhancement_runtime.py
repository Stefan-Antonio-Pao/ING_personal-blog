from __future__ import annotations

import os

from playwright.sync_api import Page, sync_playwright

from browser_runtime import BROWSER_NAME, launch_browser


BASE_URL = os.environ.get("ARCHIVE_TEST_URL", "http://127.0.0.1:4321")


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def computed_state(page: Page, selector: str) -> dict[str, str]:
    return page.locator(selector).evaluate(
        """(element) => {
          const style = getComputedStyle(element);
          return {
            display: style.display,
            opacity: style.opacity,
            visibility: style.visibility,
            transform: style.transform,
          };
        }"""
    )


def check_static_home(page: Page, language: str) -> None:
    page.goto(f"{BASE_URL}/{language}/", wait_until="networkidle")
    require(not page.locator("html").evaluate("(element) => element.classList.contains('js')"), "No-JS document gained the js class")

    loading = computed_state(page, ".loading-scene")
    opening = computed_state(page, ".opening-scene")
    header = computed_state(page, ".archive-header")
    main = computed_state(page, "[data-archive-main]")

    require(loading["display"] == "none", f"Homepage loader blocks the static document: {loading}")
    require(opening["display"] == "none", f"Homepage opening scene blocks the static document: {opening}")
    require(header["visibility"] == "visible" and header["opacity"] == "1", f"Static homepage header is hidden: {header}")
    require(main["visibility"] == "visible" and main["opacity"] == "1", f"Static homepage content is hidden: {main}")
    require(page.locator("[data-primary-nav]").is_visible(), "Static homepage primary navigation is not available")
    require(page.locator("#archive-overview h2").is_visible(), "Static homepage introduction is not readable")
    require(page.locator("#archive-contact").is_visible(), "Static homepage footer is not readable")
    require(page.locator(".section-progress").evaluate("(element) => getComputedStyle(element).display") == "none", "No-JS page exposes inert section controls")

    dimensions = page.evaluate("() => ({ height: document.documentElement.scrollHeight, viewport: innerHeight })")
    require(dimensions["height"] > dimensions["viewport"] * 2, f"Static homepage does not expose its full document flow: {dimensions}")
    page.evaluate("() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, document.documentElement.scrollHeight); }")
    page.wait_for_timeout(100)
    require(page.evaluate("() => scrollY") > 0, "Static homepage remains scroll-locked")


with sync_playwright() as playwright:
    browser = launch_browser(playwright)
    context = browser.new_context(java_script_enabled=False, viewport={"width": 1440, "height": 900})
    page = context.new_page()

    check_static_home(page, "zh")
    check_static_home(page, "en")

    page.goto(f"{BASE_URL}/zh/projects/", wait_until="networkidle")
    require(not page.locator("[data-subhall-loading]").is_visible(), "Sub-hall loader blocks a no-JS document")
    require(page.locator("[data-project-entry]").count() == 8, "No-JS project archive lost records")
    require(page.locator("[data-project-entry]:visible").count() == 8, "No-JS project archive hides records")
    require(not page.locator("[data-project-primary-filters]").is_visible(), "No-JS project archive exposes inert primary filters")
    require(not page.locator("[data-project-browse]").is_visible(), "No-JS project archive exposes inert facet controls")

    page.goto(f"{BASE_URL}/zh/contact/", wait_until="networkidle")
    require(page.locator('a[href="mailto:stefanpao@outlook.com"]').is_visible(), "No-JS contact page lacks the email fallback")
    require(page.locator('[data-contact-form] button[type="submit"]').is_disabled(), "No-JS contact form exposes a submission path that requires JavaScript")

    context.close()

    mobile = browser.new_context(java_script_enabled=False, viewport={"width": 390, "height": 844})
    mobile_page = mobile.new_page()
    check_static_home(mobile_page, "zh")
    widths = mobile_page.evaluate(
        "() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth, body: document.body.scrollWidth })"
    )
    require(widths["document"] <= widths["viewport"] + 1, f"No-JS homepage overflows the mobile viewport: {widths}")
    require(widths["body"] <= widths["viewport"] + 1, f"No-JS homepage body overflows the mobile viewport: {widths}")
    mobile.close()

    browser.close()

print(f"Progressive-enhancement runtime checks passed in {BROWSER_NAME}.")
