from __future__ import annotations

import os
from pathlib import Path

from playwright.sync_api import Page, sync_playwright

from browser_runtime import BROWSER_NAME, launch_browser


ROOT = Path(__file__).resolve().parents[1]
ARTIFACTS = ROOT / "tmp" / "mobile-effects-overlay"
BASE_URL = os.environ.get("ARCHIVE_TEST_URL", "http://127.0.0.1:4321")


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def wait_for_room(page: Page) -> None:
    page.locator("html:not(.subhall-pending)").wait_for(state="attached", timeout=15_000)
    page.wait_for_timeout(350)


def effect_snapshot(page: Page) -> dict[str, object]:
    return page.evaluate(
        """() => {
          const particle = document.querySelector('[data-particle-field]');
          const vortex = document.querySelector('[data-vortex-canvas]');
          return {
            preference: document.documentElement.dataset.effects,
            quality: document.documentElement.dataset.effectsQuality,
            experienceQuality: document.querySelector('[data-archive-experience]')?.dataset.quality,
            particles: Number(particle?.dataset.particleCount ?? 0),
            strands: Number(vortex?.dataset.strandCount ?? 0),
            solarLayers: document.querySelectorAll('.atmosphere__vortex,.atmosphere__flow').length,
            rays: [
              getComputedStyle(document.querySelector('.astrolabe__orbit'), '::before').display,
              getComputedStyle(document.querySelector('.astrolabe__orbit'), '::after').display,
            ],
          };
        }"""
    )


def overlay_box(page: Page, selector: str) -> dict[str, float]:
    return page.locator(selector).evaluate(
        """(element) => {
          const box = element.getBoundingClientRect();
          const viewportWidth = document.documentElement.clientWidth;
          const viewportHeight = document.documentElement.clientHeight;
          return {
            left: box.left,
            top: box.top,
            right: viewportWidth - box.right,
            bottom: viewportHeight - box.bottom,
            width: box.width,
            height: box.height,
            viewportWidth,
            viewportHeight,
          };
        }"""
    )


def require_full_viewport(box: dict[str, float], label: str) -> None:
    tolerance = 1.5
    require(abs(box["left"]) <= tolerance and abs(box["top"]) <= tolerance, f"{label} is offset: {box}")
    require(abs(box["right"]) <= tolerance and abs(box["bottom"]) <= tolerance, f"{label} leaves a gap: {box}")
    require(abs(box["width"] - box["viewportWidth"]) <= tolerance, f"{label} width is not viewport width: {box}")
    require(abs(box["height"] - box["viewportHeight"]) <= tolerance, f"{label} height is not viewport height: {box}")


ARTIFACTS.mkdir(parents=True, exist_ok=True)

with sync_playwright() as playwright:
    browser = launch_browser(playwright)
    context = browser.new_context(
        viewport={"width": 390, "height": 844},
        is_mobile=True,
        has_touch=True,
        device_scale_factor=2,
        reduced_motion="no-preference",
    )
    context.add_init_script(
        """() => {
          localStorage.clear();
          window.__archiveCspViolations = [];
          addEventListener('securitypolicyviolation', (event) => {
            window.__archiveCspViolations.push({
              blockedURI: event.blockedURI,
              effectiveDirective: event.effectiveDirective,
              sourceFile: event.sourceFile,
              lineNumber: event.lineNumber,
              columnNumber: event.columnNumber,
              sample: event.sample,
            });
          });
        }"""
    )
    page = context.new_page()
    errors: list[str] = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on(
        "console",
        lambda message: errors.append(f"{message.text} @ {message.location}") if message.type == "error" else None,
    )

    page.goto(f"{BASE_URL}/zh/?view=archive#archive-overview", wait_until="networkidle")
    page.locator('[data-archive-experience][data-state="entered"]').wait_for(timeout=15_000)
    page.wait_for_timeout(450)

    auto = effect_snapshot(page)
    require(auto["preference"] == "auto", f"First visit did not start in Auto: {auto}")
    require(auto["quality"] == "core-art" and auto["experienceQuality"] == "core-art", f"Mobile Auto is not conservative: {auto}")

    grain = page.locator(".atmosphere__grain")
    grain_before = grain.evaluate(
        "el => ({animation:getComputedStyle(el).animationName, transform:getComputedStyle(el).transform, rect:el.getBoundingClientRect().toJSON()})"
    )
    page.wait_for_timeout(900)
    grain_after = grain.evaluate(
        "el => ({animation:getComputedStyle(el).animationName, transform:getComputedStyle(el).transform, rect:el.getBoundingClientRect().toJSON()})"
    )
    require(grain_before == grain_after, f"Mobile grain still moves or changes tiles: before={grain_before}, after={grain_after}")
    require(grain_before["animation"] == "none", f"Mobile grain animation is still active: {grain_before}")

    page.locator("[data-control-toggle]").click()
    page.locator("[data-control-center].is-open").wait_for()
    page.locator("[data-effects-toggle]").click()
    page.wait_for_function("document.documentElement.dataset.effects === 'rich'")
    rich = effect_snapshot(page)
    page.locator("[data-effects-toggle]").click()
    page.wait_for_function("document.documentElement.dataset.effects === 'quiet'")
    quiet = effect_snapshot(page)

    require(quiet["quality"] == "core-art" and rich["quality"] == "cinematic", f"Explicit effect tiers resolve incorrectly: quiet={quiet}, rich={rich}")
    require(quiet["particles"] <= auto["particles"] <= rich["particles"], f"Particle tiers are not monotonic: quiet={quiet}, auto={auto}, rich={rich}")
    require(quiet["strands"] <= auto["strands"] <= rich["strands"], f"Vortex tiers are not monotonic: quiet={quiet}, auto={auto}, rich={rich}")
    require(rich["solarLayers"] == 0 and all(value == "none" for value in rich["rays"]), f"Rich still contains rotating sun-ray layers: {rich}")

    control = overlay_box(page, "[data-control-center]")
    require_full_viewport(control, "Mobile Control")
    require(not errors, f"Mobile Control runtime errors before screenshot: {errors}")
    page.screenshot(path=str(ARTIFACTS / "390-control.png"))
    errors.clear()
    page.locator("[data-control-close]").click()
    page.locator("[data-control-center]").wait_for(state="hidden")

    page.locator("[data-menu-toggle]").click()
    page.locator("[data-primary-nav].is-open").wait_for()
    page.wait_for_timeout(800)
    menu = overlay_box(page, "[data-primary-nav]")
    require_full_viewport(menu, "Mobile navigation")
    labels = page.locator("[data-primary-nav] > a").all_text_contents()
    require(len(labels) == 5 and all(label.strip() for label in labels), f"Mobile navigation labels are missing: {labels}")
    require(page.locator("[data-primary-nav]").get_attribute("aria-hidden") == "false", "Open mobile navigation remains hidden from accessibility APIs")
    require(page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), "Archive menu creates horizontal overflow")
    require(not errors, f"Mobile navigation runtime errors before screenshot: {errors}")
    page.screenshot(path=str(ARTIFACTS / "390-navigation.png"))
    errors.clear()

    page.goto(f"{BASE_URL}/zh/timeline/", wait_until="networkidle")
    wait_for_room(page)
    require(page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), "Timeline exceeds the 390px viewport")
    filter_box = overlay_box(page, ".timeline-filters")
    require(filter_box["left"] >= 0 and filter_box["right"] >= 0, f"Timeline filters escape the viewport: {filter_box}")
    texture = page.locator(".inner-page-texture").evaluate(
        "el => ({blend:getComputedStyle(el).mixBlendMode, mask:getComputedStyle(el).maskImage, animation:getComputedStyle(el).animationName})"
    )
    require(texture["blend"] == "normal" and texture["mask"] == "none" and texture["animation"] == "none", f"Mobile room texture still uses unstable compositing: {texture}")
    csp_violations = page.evaluate("window.__archiveCspViolations ?? []")
    require(not errors, f"Mobile runtime errors: {errors}; CSP violations: {csp_violations}")
    page.screenshot(path=str(ARTIFACTS / "390-timeline.png"), full_page=True)
    errors.clear()
    context.close()

    narrow = browser.new_context(
        viewport={"width": 320, "height": 800},
        is_mobile=True,
        has_touch=True,
        reduced_motion="reduce",
    )
    narrow.add_init_script("localStorage.clear()")
    narrow_page = narrow.new_page()
    narrow_page.goto(f"{BASE_URL}/zh/timeline/", wait_until="networkidle")
    wait_for_room(narrow_page)
    require(narrow_page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), "Timeline exceeds the 320px reflow viewport")
    narrow_page.locator("[data-room-menu-toggle]").click()
    narrow_page.locator("[data-room-primary-nav].is-open").wait_for()
    narrow_page.wait_for_timeout(800)
    narrow_menu = overlay_box(narrow_page, "[data-room-primary-nav]")
    require_full_viewport(narrow_menu, "320px room navigation")
    require(narrow_page.locator("[data-room-primary-nav] > a:visible").count() == 5, "320px room navigation does not expose all five labels")
    narrow_page.screenshot(path=str(ARTIFACTS / "320-navigation.png"))
    narrow.close()
    browser.close()

print(f"Mobile effects, texture, overlay, and overflow checks passed in {BROWSER_NAME}.")
