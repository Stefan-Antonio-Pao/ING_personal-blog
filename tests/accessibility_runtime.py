from __future__ import annotations

import mimetypes
import os
from pathlib import Path
from urllib.parse import unquote, urlparse

from playwright.sync_api import BrowserContext, Page, sync_playwright

from browser_runtime import BROWSER_NAME, launch_browser


ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
AXE_SOURCE = ROOT / "node_modules/axe-core/axe.min.js"
BASE_URL = "http://127.0.0.1:4321"
VIEWPORTS = {
    "desktop": {"width": 1440, "height": 900},
    "reflow-320": {"width": 320, "height": 800},
}
WCAG_TAGS = ("wcag2a", "wcag2aa", "wcag21aa", "wcag22aa")


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def public_routes() -> tuple[str, ...]:
    routes: list[str] = []
    for path in sorted(DIST.glob("*/**/index.html")):
        relative = path.relative_to(DIST)
        if relative.parts[0] not in {"zh", "en"}:
            continue
        route = "/" + "/".join(relative.parts[:-1]) + "/"
        routes.append(route)
    return tuple(routes)


def selected_routes() -> tuple[str, ...]:
    configured = os.environ.get("ARCHIVE_A11Y_ROUTES", "").strip()
    if not configured:
        return public_routes()
    return tuple(route.strip() for route in configured.split(",") if route.strip())


def selected_viewports() -> dict[str, dict[str, int]]:
    configured = os.environ.get("ARCHIVE_A11Y_VIEWPORTS", "").strip()
    if not configured:
        return VIEWPORTS
    names = tuple(name.strip() for name in configured.split(",") if name.strip())
    unknown = sorted(set(names) - set(VIEWPORTS))
    require(not unknown, f"Unknown ARCHIVE_A11Y_VIEWPORTS values: {', '.join(unknown)}")
    return {name: VIEWPORTS[name] for name in names}


def install_dist_router(context: BrowserContext) -> None:
    def serve_dist(route) -> None:
        request_path = unquote(urlparse(route.request.url).path)
        if request_path.endswith("/"):
            request_path += "index.html"
        target = (DIST / request_path.lstrip("/")).resolve()
        if DIST.resolve() not in target.parents or not target.is_file():
            route.fulfill(status=404, body="Not found")
            return
        content_type = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
        route.fulfill(path=str(target), content_type=content_type)

    context.route(f"{BASE_URL}/**", serve_dist)


def new_context(browser, viewport: dict[str, int]) -> BrowserContext:
    context = browser.new_context(viewport=viewport, reduced_motion="reduce")
    install_dist_router(context)
    context.add_init_script(path=str(AXE_SOURCE))
    return context


def wait_until_ready(page: Page, route: str) -> None:
    page.goto(f"{BASE_URL}{route}", wait_until="domcontentloaded")
    if route in {"/zh/", "/en/"} or "?view=archive" in route:
        page.locator(
            '[data-archive-experience][data-state="ready"], '
            '[data-archive-experience][data-state="entered"]'
        ).wait_for(state="attached")
    else:
        page.locator("html:not(.subhall-pending)").wait_for(state="attached")
        loader = page.locator("[data-subhall-loading]")
        if loader.count():
            loader.evaluate("(element) => element.remove()")
        # The reduced-motion stylesheet resolves the loader hand-off in 120 ms.
        # Audit the stable page, not a partially transparent transition frame.
        page.wait_for_timeout(180)


def run_axe(page: Page, label: str) -> list[dict[str, object]]:
    require(page.evaluate("typeof window.axe === 'object'"), f"axe-core was not available for {label}")
    result = page.evaluate(
        """async (tags) => {
          const result = await window.axe.run(document, {
            runOnly: { type: 'tag', values: tags },
            resultTypes: ['violations'],
          });
          return result.violations.map((violation) => ({
            id: violation.id,
            impact: violation.impact,
            help: violation.help,
            helpUrl: violation.helpUrl,
            nodes: violation.nodes.slice(0, 6).map((node) => ({
              target: node.target,
              html: node.html,
              summary: node.failureSummary,
            })),
            totalNodes: violation.nodes.length,
          }));
        }""",
        list(WCAG_TAGS),
    )
    return result


def format_violations(label: str, violations: list[dict[str, object]]) -> str:
    lines = [f"{label}: {len(violations)} WCAG violation(s)"]
    for violation in violations:
        lines.append(
            f"  - [{violation['impact']}] {violation['id']}: {violation['help']} "
            f"({violation['totalNodes']} node(s))"
        )
        lines.append(f"    {violation['helpUrl']}")
        for node in violation["nodes"]:
            target = " > ".join(str(value) for value in node["target"])
            lines.append(f"    target: {target}")
            lines.append(f"    html: {node['html']}")
            lines.append(f"    summary: {node['summary']}")
    return "\n".join(lines)


def check_route(page: Page, route: str, viewport_name: str) -> list[str]:
    wait_until_ready(page, route)
    failures: list[str] = []
    violations = run_axe(page, f"{viewport_name} {route}")
    if violations:
        failures.append(format_violations(f"{viewport_name} {route}", violations))

    if viewport_name == "reflow-320":
        overflow = page.evaluate(
            """() => ({
              viewport: document.documentElement.clientWidth,
              document: document.documentElement.scrollWidth,
              body: document.body.scrollWidth,
            })"""
        )
        if overflow["document"] > overflow["viewport"] + 1 or overflow["body"] > overflow["viewport"] + 1:
            failures.append(f"reflow-320 {route}: page-level horizontal overflow {overflow}")
    return failures


def check_interactive_states(browser) -> list[str]:
    failures: list[str] = []

    desktop = new_context(browser, VIEWPORTS["desktop"])
    page = desktop.new_page()
    for route in ("/zh/?view=archive#archive-overview", "/en/projects/"):
        wait_until_ready(page, route)
        page.locator("[data-control-toggle]").click()
        page.locator("[data-control-center].is-open").wait_for()
        violations = run_axe(page, f"desktop {route} Control open")
        if violations:
            failures.append(format_violations(f"desktop {route} Control open", violations))
    desktop.close()

    mobile = new_context(browser, VIEWPORTS["reflow-320"])
    page = mobile.new_page()
    wait_until_ready(page, "/zh/projects/")
    page.locator("[data-menu-toggle]").click()
    page.locator("[data-primary-nav].is-open").wait_for()
    violations = run_axe(page, "reflow-320 /zh/projects/ mobile navigation open")
    if violations:
        failures.append(format_violations("reflow-320 /zh/projects/ mobile navigation open", violations))
    mobile.close()

    return failures


require(DIST.is_dir(), "dist/ is missing; run npm run build before the accessibility audit")
require(AXE_SOURCE.is_file(), "axe-core is missing; run npm install before the accessibility audit")

routes = selected_routes()
viewports = selected_viewports()
require(routes, "No bilingual public routes were found in dist/")

all_failures: list[str] = []
with sync_playwright() as playwright:
    browser = launch_browser(playwright)
    for viewport_name, viewport in viewports.items():
        context = new_context(browser, viewport)
        page = context.new_page()
        for route in routes:
            all_failures.extend(check_route(page, route, viewport_name))
        context.close()
    if os.environ.get("ARCHIVE_A11Y_STATES", "1") != "0":
        all_failures.extend(check_interactive_states(browser))
    browser.close()

if all_failures:
    raise AssertionError("\n\n".join(all_failures))

states_label = " with shared interactive states" if os.environ.get("ARCHIVE_A11Y_STATES", "1") != "0" else ""
print(
    f"Accessibility runtime audit passed {len(routes)} routes at "
    f"{', '.join(viewports)}{states_label} in {BROWSER_NAME}."
)
