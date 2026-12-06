from __future__ import annotations

import os

from playwright.sync_api import sync_playwright

from browser_runtime import BROWSER_NAME, launch_browser


BASE_URL = os.environ.get("ARCHIVE_TEST_URL", "http://127.0.0.1:4321")
ROUTES = (
    "/zh/?view=archive#archive-overview",
    "/en/projects/",
    "/zh/lab/",
    "/en/topics/",
    "/zh/contact/",
    "/en/writing/",
)


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


with sync_playwright() as playwright:
    browser = launch_browser(playwright)
    context = browser.new_context(viewport={"width": 1280, "height": 800})
    context.add_init_script(
        """() => {
          globalThis.__archiveCspViolations = [];
          document.addEventListener('securitypolicyviolation', (event) => {
            globalThis.__archiveCspViolations.push({
              blockedURI: event.blockedURI,
              effectiveDirective: event.effectiveDirective,
              violatedDirective: event.violatedDirective,
              sourceFile: event.sourceFile,
              lineNumber: event.lineNumber,
            });
          });
        }"""
    )
    page = context.new_page()
    page_errors: list[str] = []
    console_errors: list[str] = []
    page.on("pageerror", lambda error: page_errors.append(str(error)))
    page.on(
        "console",
        lambda message: console_errors.append(message.text)
        if message.type == "error" and "content security policy" in message.text.lower()
        else None,
    )

    for route in ROUTES:
        page_errors.clear()
        console_errors.clear()
        page.goto(f"{BASE_URL}{route}", wait_until="networkidle")
        if route.startswith("/zh/?"):
            page.locator('[data-archive-experience][data-state="entered"]').wait_for(timeout=12_000)
        else:
            page.locator("main").wait_for(state="visible", timeout=12_000)
        require(
            page.evaluate("() => document.documentElement.classList.contains('js')"),
            f"Preflight script did not execute under CSP on {route}",
        )
        violations = page.evaluate("() => globalThis.__archiveCspViolations ?? []")
        require(not violations, f"CSP violations on {route}: {violations}")
        require(not page_errors, f"Runtime errors on {route}: {page_errors}")
        require(not console_errors, f"CSP console errors on {route}: {console_errors}")

    page.goto(f"{BASE_URL}/en/topics/", wait_until="networkidle")
    page.locator('[data-topic-view="graph"]').click()
    page.locator('[data-topic-view-panel="graph"]').wait_for(state="visible")
    page.locator('[data-graph-zoom="in"]').click()
    page.locator("[data-control-toggle]").click()
    page.locator("[data-control-center].is-open").wait_for()
    page.locator('[data-theme-toggle]').hover()
    page.wait_for_timeout(300)
    violations = page.evaluate("() => globalThis.__archiveCspViolations ?? []")
    require(not violations, f"CSP blocked interactive style updates: {violations}")
    require(not page_errors, f"Interactive CSP check raised errors: {page_errors}")
    require(not console_errors, f"Interactive CSP check logged errors: {console_errors}")

    context.close()
    browser.close()

print(f"CSP runtime checks passed in {BROWSER_NAME}.")
