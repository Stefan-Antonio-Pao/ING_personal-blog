from __future__ import annotations

import os

from playwright.sync_api import sync_playwright

from browser_runtime import BROWSER_NAME, launch_browser


BASE_URL = os.environ.get("ARCHIVE_TEST_URL", "http://127.0.0.1:4321")


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


EXPECTED_ROUTES = (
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


def open_control(page, route: str) -> None:
    page.goto(f"{BASE_URL}{route}", wait_until="networkidle")
    page.wait_for_timeout(1400)
    page.locator("[data-control-toggle]").click()
    page.locator("[data-control-center].is-open").wait_for()
    page.wait_for_timeout(900)


def is_inside_viewport(locator, height: int) -> bool:
    box = locator.bounding_box()
    return bool(box and box["y"] >= 0 and box["y"] + box["height"] <= height)


def require_complete_inventory(panel, context: str) -> None:
    require(panel.locator(".control-center__route").count() == 12, f"{context} Control does not expose all twelve routes")
    for route in EXPECTED_ROUTES:
        require(panel.locator(f'[data-control-route="{route}"]').count() == 1, f"{context} Control lacks {route}")


def require_primary_routes_visible(panel, viewport_height: int, context: str) -> None:
    for route in ("timeline", "contact"):
        link = panel.locator(f'[data-control-route="{route}"]')
        require(is_inside_viewport(link, viewport_height), f"{context} {route} route is outside the initial Control view")


with sync_playwright() as playwright:
    browser = launch_browser(playwright)

    desktop = browser.new_page(viewport={"width": 1440, "height": 844})
    open_control(desktop, "/zh/projects/")
    panel = desktop.locator("[data-control-center]")
    require_complete_inventory(panel, "Desktop sub-hall")
    require_primary_routes_visible(panel, 844, "Desktop sub-hall")
    desktop.close()

    compact = browser.new_page(viewport={"width": 1024, "height": 500})
    open_control(compact, "/zh/?view=archive#archive-overview")
    panel = compact.locator("[data-control-center]")
    require_complete_inventory(panel, "Compact main hall")
    require_primary_routes_visible(panel, 500, "Compact main hall")
    compact.close()

    mobile = browser.new_page(viewport={"width": 390, "height": 844})
    open_control(mobile, "/zh/projects/")
    panel = mobile.locator("[data-control-center]")
    require_complete_inventory(panel, "Mobile sub-hall")
    contact = panel.locator('[data-control-route="contact"]')
    contact.scroll_into_view_if_needed()
    require(is_inside_viewport(contact, 844), "Mobile Contact cannot be reached by scrolling the Control sidebar")
    mobile.close()

    browser.close()

print(f"Control sidebar route visibility checks passed in {BROWSER_NAME}.")
