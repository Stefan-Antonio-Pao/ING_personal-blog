from __future__ import annotations

import mimetypes
from pathlib import Path
from urllib.parse import unquote, urlparse

from playwright.sync_api import BrowserContext, Page, sync_playwright

from browser_runtime import BROWSER_NAME, launch_browser


ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
BASE_URL = "http://127.0.0.1:4321"
POINTER = {"x": 1037, "y": 319}
CASES = (
    ("opening", "/zh/", "ready"),
    ("archive", "/zh/?view=archive", "entered"),
)
EFFECTS = ("auto", "rich", "quiet")


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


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


def inspect_pointer_mapping(page: Page) -> dict[str, object]:
    page.mouse.move(POINTER["x"], POINTER["y"])
    page.wait_for_timeout(120)
    return page.evaluate(
        """() => {
          const canvas = document.querySelector('[data-interaction-canvas]');
          const bloom = document.querySelector('.atmosphere__cursor-bloom');
          const rect = canvas.getBoundingClientRect();
          const bloomRect = bloom.getBoundingClientRect();
          const transform = canvas.getContext('2d').getTransform();
          const pointerX = Number(canvas.dataset.pointerX);
          const pointerY = Number(canvas.dataset.pointerY);
          return {
            effects: document.documentElement.dataset.effects,
            viewport: [innerWidth, innerHeight],
            bitmap: [canvas.width, canvas.height],
            rect: [rect.left, rect.top, rect.width, rect.height],
            cssSize: [getComputedStyle(canvas).width, getComputedStyle(canvas).height],
            transform: [transform.a, transform.d],
            pointer: [pointerX, pointerY],
            mapped: [
              rect.left + pointerX * transform.a * rect.width / canvas.width,
              rect.top + pointerY * transform.d * rect.height / canvas.height,
            ],
            bloom: [
              bloomRect.left + bloomRect.width / 2,
              bloomRect.top + bloomRect.height / 2,
            ],
          };
        }"""
    )


require(DIST.is_dir(), "dist/ is missing; run npm run build before the cursor audit")

with sync_playwright() as playwright:
    browser = launch_browser(playwright)
    for device_scale_factor in (1, 1.5, 2):
        for effects in EFFECTS:
            context = browser.new_context(
                viewport={"width": 1440, "height": 900},
                device_scale_factor=device_scale_factor,
            )
            context.add_init_script(
                f"localStorage.setItem('archive-effects', '{effects}')"
            )
            install_dist_router(context)
            page = context.new_page()
            for label, route, state in CASES:
                page.goto(f"{BASE_URL}{route}", wait_until="networkidle")
                page.locator(f'[data-archive-experience][data-state="{state}"]').wait_for()
                result = inspect_pointer_mapping(page)
                viewport = result["viewport"]
                rect = result["rect"]
                pointer = result["pointer"]
                mapped = result["mapped"]
                bloom = result["bloom"]
                prefix = f"{label}, {effects}, DPR {device_scale_factor}: {result}"

                require(result["effects"] == effects, f"Effects mode was not applied: {prefix}")
                require(abs(rect[0]) < 0.5 and abs(rect[1]) < 0.5, f"Canvas is offset: {prefix}")
                require(
                    abs(rect[2] - viewport[0]) < 0.5 and abs(rect[3] - viewport[1]) < 0.5,
                    f"Canvas CSS box does not match the viewport: {prefix}",
                )
                for actual, expected in zip(pointer, POINTER.values()):
                    require(abs(actual - expected) < 1, f"Pointer event coordinates drifted: {prefix}")
                for actual, expected in zip(mapped, POINTER.values()):
                    require(abs(actual - expected) < 1, f"Canvas cursor is rendered away from the pointer: {prefix}")
                for actual, expected in zip(bloom, POINTER.values()):
                    require(abs(actual - expected) < 1, f"Cursor bloom is rendered away from the pointer: {prefix}")
            context.close()
    browser.close()

print(
    "Archive opening and main-hall cursor alignment passed for Auto, Rich, and Quiet "
    f"at DPR 1, 1.5, and 2 in {BROWSER_NAME}."
)
