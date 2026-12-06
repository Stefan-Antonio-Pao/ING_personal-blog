from __future__ import annotations

import mimetypes
import os
from pathlib import Path
from urllib.parse import unquote, urlparse

from playwright.sync_api import BrowserContext, Page, sync_playwright

from browser_runtime import BROWSER_NAME, launch_browser


ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
BASE_URL = "http://127.0.0.1:4321"
VIEWPORTS = {
    "desktop": {"width": 1440, "height": 900},
    "mobile-390": {"width": 390, "height": 844},
}
SCREENSHOT_ROOT = os.environ.get("ARCHIVE_UI_SCREENSHOT_DIR", "").strip()


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def public_routes() -> tuple[str, ...]:
    routes: list[str] = []
    for path in sorted(DIST.glob("*/**/index.html")):
        relative = path.relative_to(DIST)
        if relative.parts[0] not in {"zh", "en"}:
            continue
        routes.append("/" + "/".join(relative.parts[:-1]) + "/")
    return tuple(routes)


def selected_routes() -> tuple[str, ...]:
    configured = os.environ.get("ARCHIVE_UI_ROUTES", "").strip()
    if configured:
        return tuple(route.strip() for route in configured.split(",") if route.strip())
    return public_routes()


def selected_viewports() -> dict[str, dict[str, int]]:
    configured = os.environ.get("ARCHIVE_UI_VIEWPORTS", "").strip()
    if not configured:
        return VIEWPORTS
    names = tuple(name.strip() for name in configured.split(",") if name.strip())
    unknown = sorted(set(names) - set(VIEWPORTS))
    require(not unknown, f"Unknown ARCHIVE_UI_VIEWPORTS values: {', '.join(unknown)}")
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


def wait_until_ready(page: Page, route: str) -> None:
    page.goto(f"{BASE_URL}{route}", wait_until="networkidle")
    if route in {"/zh/", "/en/"}:
        page.locator(
            '[data-archive-experience][data-state="ready"], '
            '[data-archive-experience][data-state="entered"]'
        ).wait_for(state="attached")
        return
    page.locator("html:not(.subhall-pending)").wait_for(state="attached")
    loader = page.locator("[data-subhall-loading]")
    if loader.count():
        loader.evaluate("(element) => element.remove()")
    page.wait_for_timeout(180)


def audit_route(page: Page, route: str, viewport_name: str) -> list[str]:
    wait_until_ready(page, route)
    result = page.evaluate(
        """({ isInner, minimumCopySize }) => {
          const visible = (element) => {
            const style = getComputedStyle(element);
            const box = element.getBoundingClientRect();
            return style.display !== 'none' && style.visibility !== 'hidden' &&
              Number(style.opacity) > 0.04 && box.width > 0 && box.height > 0;
          };
          const describe = (element) => {
            const bits = [element.tagName.toLowerCase()];
            if (element.id) bits.push(`#${element.id}`);
            if (element.classList.length) bits.push(`.${[...element.classList].slice(0, 3).join('.')}`);
            return `${bits.join('')} ${JSON.stringify((element.textContent || '').trim().slice(0, 72))}`;
          };
          const failures = [];
          const root = document.documentElement;
          const body = document.body;
          const viewport = root.clientWidth;

          if (root.scrollWidth > viewport + 1 || body.scrollWidth > viewport + 1) {
            failures.push(`page horizontal overflow: viewport=${viewport}, html=${root.scrollWidth}, body=${body.scrollWidth}`);
          }

          if (!isInner) return failures;

          const shells = document.querySelectorAll('[data-room-shell]');
          const mains = document.querySelectorAll('[data-room-shell] > .room-main');
          const heroes = document.querySelectorAll('[data-room-hero]');
          const routeTitles = document.querySelectorAll('[data-room-hero] [data-route-title]');
          if (shells.length !== 1) failures.push(`expected one shared room shell, found ${shells.length}`);
          if (mains.length !== 1) failures.push(`expected one shared room main, found ${mains.length}`);
          if (heroes.length !== 1) failures.push(`expected one shared room hero, found ${heroes.length}`);
          if (routeTitles.length !== 1) failures.push(`expected one shared route title, found ${routeTitles.length}`);

          for (const element of routeTitles) {
            const box = element.getBoundingClientRect();
            if (!visible(element)) {
              const style = getComputedStyle(element);
              failures.push(`route title is not visible: display=${style.display}, visibility=${style.visibility}, opacity=${style.opacity}, box=${box.width.toFixed(1)}x${box.height.toFixed(1)} at ${describe(element)}`);
            }
            if (box.left < -1 || box.right > viewport + 1) {
              failures.push(`route title leaves viewport: left=${box.left.toFixed(1)}, right=${box.right.toFixed(1)}, viewport=${viewport}`);
            }
          }

          const readable = [...document.querySelectorAll(
            '.room-main [data-readable-copy], .room-main .room-copy, .room-main .room-prose, .room-main .prose, .room-main [class*="__prose"]'
          )].filter(visible);
          if (!readable.length) failures.push('no shared readable-copy element is visible');
          for (const element of readable) {
            const style = getComputedStyle(element);
            const fontSize = Number.parseFloat(style.fontSize);
            const lineHeight = Number.parseFloat(style.lineHeight);
            if (fontSize + .01 < minimumCopySize) {
              failures.push(`shared readable copy below ${minimumCopySize}px: ${fontSize}px at ${describe(element)}`);
            }
            if (Number.isFinite(lineHeight) && lineHeight / fontSize < 1.55) {
              failures.push(`shared readable copy line-height below 1.55: ${(lineHeight / fontSize).toFixed(2)} at ${describe(element)}`);
            }
          }

          for (const element of [...document.querySelectorAll('.room-main [data-readable-label]')].filter(visible)) {
            const style = getComputedStyle(element);
            const fontSize = Number.parseFloat(style.fontSize);
            const lineHeight = Number.parseFloat(style.lineHeight);
            if (fontSize + .01 < 14) {
              failures.push(`readable label below 14px: ${fontSize}px at ${describe(element)}`);
            }
            if (Number.isFinite(lineHeight) && lineHeight / fontSize < 1.45) {
              failures.push(`readable label line-height below 1.45: ${(lineHeight / fontSize).toFixed(2)} at ${describe(element)}`);
            }
          }

          for (const element of [...document.querySelectorAll('.room-main [data-ui-copy]')].filter(visible)) {
            const style = getComputedStyle(element);
            const fontSize = Number.parseFloat(style.fontSize);
            if (fontSize + .01 < 10.5) {
              failures.push(`UI copy below 10.5px: ${fontSize}px at ${describe(element)}`);
            }
          }

          const interactiveText = [...document.querySelectorAll(
            '.room-main :is(a, button, summary, select), .room-main :is(a, button, summary, select) *'
          )].filter((element) => {
            if (!visible(element) || element.closest('[aria-hidden="true"]')) return false;
            const directText = [...element.childNodes]
              .filter((node) => node.nodeType === Node.TEXT_NODE)
              .map((node) => node.textContent || '')
              .join(' ')
              .trim();
            return directText.length >= 2 && /[\\p{L}\\p{N}]/u.test(directText);
          });
          for (const element of interactiveText) {
            const style = getComputedStyle(element);
            const fontSize = Number.parseFloat(style.fontSize);
            const lineHeight = Number.parseFloat(style.lineHeight);
            if (fontSize + .01 < 11) {
              failures.push(`interactive text below 11px: ${fontSize}px at ${describe(element)}`);
            }
            if (fontSize < 18 && Number.isFinite(lineHeight) && lineHeight / fontSize < 1.3) {
              failures.push(`interactive text line-height below 1.3: ${(lineHeight / fontSize).toFixed(2)} at ${describe(element)}`);
            }
          }

          const proseCandidates = [...document.querySelectorAll(
            '.room-main p:not(.section-kicker):not(.room-kicker):not([data-readable-copy]):not([data-readable-label]):not([data-ui-copy]), .room-main blockquote:not([data-readable-copy])'
          )].filter((element) => visible(element) && (element.textContent || '').trim().length >= 34);
          for (const element of proseCandidates) {
            const style = getComputedStyle(element);
            const fontSize = Number.parseFloat(style.fontSize);
            const lineHeight = Number.parseFloat(style.lineHeight);
            if (fontSize + .01 < 14) {
              failures.push(`meaningful prose below 14px: ${fontSize}px at ${describe(element)}`);
            }
            if (Number.isFinite(lineHeight) && lineHeight / fontSize < 1.45) {
              failures.push(`meaningful prose line-height below 1.45: ${(lineHeight / fontSize).toFixed(2)} at ${describe(element)}`);
            }
          }
          return failures.slice(0, 24);
        }""",
        {
            "isInner": route not in {"/zh/", "/en/"},
            "minimumCopySize": 16 if viewport_name == "mobile-390" else 16,
        },
    )
    if SCREENSHOT_ROOT:
        output = Path(SCREENSHOT_ROOT)
        output.mkdir(parents=True, exist_ok=True)
        route_name = route.strip("/").replace("/", "-") or "root"
        page.screenshot(path=str(output / f"{viewport_name}-{route_name}.png"), full_page=True)
    return [f"{viewport_name} {route}: {failure}" for failure in result]


require(DIST.is_dir(), "dist/ is missing; run npm run build before the UI-system audit")
routes = selected_routes()
viewports = selected_viewports()
require(routes, "No bilingual public routes were found in dist/")

failures: list[str] = []
with sync_playwright() as playwright:
    browser = launch_browser(playwright)
    for viewport_name, viewport in viewports.items():
        context = browser.new_context(viewport=viewport, reduced_motion="reduce")
        install_dist_router(context)
        page = context.new_page()
        for route in routes:
            failures.extend(audit_route(page, route, viewport_name))
        context.close()
    browser.close()

if failures:
    raise AssertionError("\n".join(failures))

print(
    f"Shared UI and readability audit passed {len(routes)} routes at "
    f"{', '.join(viewports)} in {BROWSER_NAME}."
)
