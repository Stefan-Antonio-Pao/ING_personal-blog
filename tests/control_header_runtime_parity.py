from __future__ import annotations

import os

from playwright.sync_api import Page, sync_playwright

from browser_runtime import BROWSER_NAME, launch_browser


BASE_URL = os.environ.get("ARCHIVE_TEST_URL", "http://127.0.0.1:4321")

ROUTES = (
    "search",
    "allArchives",
    "topics",
    "timeline",
    "research",
    "now",
    "library",
    "lab",
    "contact",
    "privacy",
    "colophon",
    "changelog",
)

GEOMETRY_SELECTORS = (
    ".site-header",
    ".archive-seal",
    "[data-primary-nav]",
    ".archive-control",
    "[data-control-center]",
    ".control-center__head",
    ".archive-utilities",
    ".archive-utilities > .room-header__language",
    ".archive-utilities > .room-header__language .control-center__icon",
    ".archive-utilities > .room-header__language .control-center__copy",
    ".control-center__routes",
    ".control-center__routes-title",
    ".control-center__routes-grid",
    '[data-control-route="search"]',
    '[data-control-route-group="content"]',
    '[data-control-route-group="content"] .control-center__route-group-title',
    '[data-control-route-group="content"] .control-center__route-group-grid',
    '[data-control-route-group="site"]',
    '[data-control-route-group="site"] .control-center__route-group-title',
    '[data-control-route-group="site"] .control-center__route-group-grid',
)


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def rounded_box(page: Page, selector: str) -> dict[str, float]:
    box = page.locator(selector).bounding_box()
    require(box is not None, f"Missing geometry for {selector}")
    return {key: round(float(value), 2) for key, value in box.items()}


def snapshot(page: Page, path: str) -> dict[str, object]:
    page.goto(f"{BASE_URL}{path}", wait_until="networkidle")
    page.wait_for_timeout(1400)
    page.locator("[data-control-toggle]").click()
    page.locator("[data-control-center].is-open").wait_for()
    page.wait_for_timeout(900)

    panel = page.locator("[data-control-center]")
    route_order = panel.locator("[data-control-route]").evaluate_all(
        "(items) => items.map((item) => item.getAttribute('data-control-route'))"
    )
    panel_styles = panel.evaluate(
        """(element) => {
          const value = getComputedStyle(element);
          return {
            position: value.position,
            display: value.display,
            flexDirection: value.flexDirection,
            width: value.width,
            height: value.height,
            padding: value.padding,
            borderRadius: value.borderRadius,
            overflowY: value.overflowY,
            backdropFilter: value.backdropFilter,
          };
        }"""
    )
    language_styles = page.locator(".archive-utilities > .room-header__language").evaluate(
        """(element) => {
          const value = getComputedStyle(element);
          return {
            display: value.display,
            justifyContent: value.justifyContent,
            justifySelf: value.justifySelf,
            minWidth: value.minWidth,
            padding: value.padding,
          };
        }"""
    )
    return {
        "route_order": route_order,
        "panel_styles": panel_styles,
        "language_styles": language_styles,
        "geometry": {selector: rounded_box(page, selector) for selector in GEOMETRY_SELECTORS},
    }


with sync_playwright() as playwright:
    browser = launch_browser(playwright)

    for viewport in ({"width": 1440, "height": 844}, {"width": 1024, "height": 768}):
        page = browser.new_page(viewport=viewport)
        archive = snapshot(page, "/zh/?view=archive#archive-overview")
        project = snapshot(page, "/zh/projects/")

        require(archive["route_order"] == list(ROUTES), f"Main hall route order differs at {viewport}")
        require(project["route_order"] == list(ROUTES), f"Sub-hall route order differs at {viewport}")
        require(archive["panel_styles"] == project["panel_styles"], f"Control panel styles differ at {viewport}")
        require(archive["language_styles"] == project["language_styles"], f"Language control styles differ at {viewport}")
        require(archive["geometry"] == project["geometry"], f"Header or Control geometry differs at {viewport}")
        page.close()

    browser.close()

print(f"Shared header and Control runtime parity checks passed in {BROWSER_NAME}.")
