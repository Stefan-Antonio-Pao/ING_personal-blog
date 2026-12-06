from pathlib import Path

from playwright.sync_api import sync_playwright


BASE_URL = "http://127.0.0.1:4321"
ARTIFACTS = Path(__file__).parent / "artifacts"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def wait_for_opening(page) -> None:
    page.wait_for_load_state("networkidle")
    page.wait_for_function(
        "document.querySelector('[data-archive-experience]')?.dataset.state === 'ready'"
    )


def enter_archive(page) -> None:
    page.locator("[data-enter-archive]").click()
    page.wait_for_function(
        "document.querySelector('[data-archive-experience]')?.dataset.state === 'entered'"
    )
    page.wait_for_timeout(1900)


def desktop_checks(browser) -> list[str]:
    context = browser.new_context(viewport={"width": 1440, "height": 900})
    page = context.new_page()
    console_errors: list[str] = []
    page.on("console", lambda message: console_errors.append(message.text) if message.type == "error" else None)
    page.add_init_script("localStorage.clear()")
    page.goto(f"{BASE_URL}/zh/")
    wait_for_opening(page)

    opening = page.evaluate(
        """() => ({
          state: document.querySelector('[data-archive-experience]').dataset.state,
          htmlOverflow: getComputedStyle(document.documentElement).overflowY,
          bodyOverflow: getComputedStyle(document.body).overflowY,
          viewport: innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          font: getComputedStyle(document.querySelector('.opening-scene h1')).fontFamily
        })"""
    )
    require(opening["state"] == "ready", "Opening scene did not reach ready state")
    require(opening["htmlOverflow"] == "hidden", "Opening scene still exposes a vertical scrollbar")
    require(opening["viewport"] == opening["scrollWidth"], "Opening scene has horizontal overflow")
    require("Cormorant Garamond" in opening["font"], "Art title font did not load")
    page.wait_for_timeout(2600)
    page.screenshot(path=str(ARTIFACTS / "desktop-opening-nightfall.png"))

    enter_archive(page)
    entered = page.evaluate(
        """() => ({
          snap: getComputedStyle(document.documentElement).scrollSnapType,
          entered: document.documentElement.classList.contains('archive-entered'),
          overflow: document.documentElement.scrollWidth - innerWidth
        })"""
    )
    require(entered["entered"], "Entered state class was not applied")
    require("mandatory" in entered["snap"], "Desktop section snapping is not mandatory")
    require(entered["overflow"] == 0, "Desktop archive has horizontal overflow")

    page.locator(".signature-section").scroll_into_view_if_needed()
    page.wait_for_timeout(1500)
    black_hole_animation = page.locator(".signature-frame__void").evaluate(
        "el => getComputedStyle(el).animationName"
    )
    require("black-hole-breathe" in black_hole_animation, "Black-hole motion is missing")
    page.screenshot(path=str(ARTIFACTS / "desktop-signature-nightfall.png"))

    page.locator(".writing-section").scroll_into_view_if_needed()
    page.wait_for_timeout(1500)
    alignment = page.evaluate(
        """() => {
          const leaf = document.querySelector('.poem-leaf').getBoundingClientRect();
          const copy = document.querySelector('.writing-copy').getBoundingClientRect();
          return {
            leafX: leaf.x,
            copyX: copy.x,
            centerDifference: Math.abs((leaf.top + leaf.height / 2) - (copy.top + copy.height / 2))
          };
        }"""
    )
    require(alignment["leafX"] < alignment["copyX"], "Literary artwork is not left of the copy")
    require(alignment["centerDifference"] < 24, "Literary artwork and copy are vertically misaligned")
    page.screenshot(path=str(ARTIFACTS / "desktop-writing-nightfall.png"))

    page.locator("[data-theme-toggle]").click()
    page.wait_for_timeout(900)
    day = page.evaluate(
        """() => ({
          theme: document.documentElement.dataset.theme,
          page: getComputedStyle(document.documentElement).getPropertyValue('--page-bg').trim(),
          accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
          poem: getComputedStyle(document.querySelector('.poem-leaf')).backgroundColor
        })"""
    )
    require(day["theme"] == "day", "Daybreak theme did not activate")
    require(day["page"] == "#c9b99e", "Daybreak base color is not the revised stone tone")
    require(day["accent"] == "#8f512f", "Daybreak accent is not the revised amber tone")
    page.screenshot(path=str(ARTIFACTS / "desktop-writing-daybreak.png"))
    page.locator(".signature-section").scroll_into_view_if_needed()
    page.wait_for_timeout(1200)
    page.screenshot(path=str(ARTIFACTS / "desktop-signature-daybreak.png"))

    require(not console_errors, f"Desktop console errors: {console_errors}")
    context.close()
    return [
        "desktop opening lock and title font",
        "mandatory full-screen snapping",
        "black-hole animation",
        "writing left/right alignment",
        "Nightfall and Daybreak theme tokens",
    ]


def mobile_checks(browser) -> list[str]:
    context = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True)
    page = context.new_page()
    console_errors: list[str] = []
    page.on("console", lambda message: console_errors.append(message.text) if message.type == "error" else None)
    page.add_init_script("localStorage.clear()")
    page.goto(f"{BASE_URL}/zh/")
    wait_for_opening(page)
    opening = page.evaluate(
        """() => ({
          overflow: getComputedStyle(document.documentElement).overflowY,
          horizontal: document.documentElement.scrollWidth - innerWidth
        })"""
    )
    require(opening["overflow"] == "hidden", "Mobile opening scene is not scroll-locked")
    require(opening["horizontal"] == 0, "Mobile opening has horizontal overflow")
    page.wait_for_timeout(2600)
    page.screenshot(path=str(ARTIFACTS / "mobile-opening-nightfall.png"))

    enter_archive(page)
    page.locator("[data-menu-toggle]").click()
    page.wait_for_timeout(600)
    menu = page.evaluate(
        """() => {
          const nav = document.querySelector('[data-primary-nav]');
          const rect = nav.getBoundingClientRect();
          const firstLink = nav.querySelector('a');
          return {
            expanded: document.querySelector('[data-menu-toggle]').getAttribute('aria-expanded'),
            height: rect.height,
            visible: getComputedStyle(nav).visibility,
            fontSize: parseFloat(getComputedStyle(firstLink).fontSize),
            background: getComputedStyle(nav).backgroundImage,
            horizontal: document.documentElement.scrollWidth - innerWidth
          };
        }"""
    )
    require(menu["expanded"] == "true" and menu["visible"] == "visible", "Mobile menu did not open")
    require(menu["height"] > 700, f"Mobile menu is not using the available screen: {menu}")
    require(menu["fontSize"] >= 13, "Mobile menu text remains too small")
    require(menu["horizontal"] == 0, "Mobile menu creates horizontal overflow")
    page.screenshot(path=str(ARTIFACTS / "mobile-menu-nightfall.png"))

    page.keyboard.press("Escape")
    require(
        page.locator("[data-menu-toggle]").get_attribute("aria-expanded") == "false",
        "Escape did not close the mobile menu",
    )
    require(not console_errors, f"Mobile console errors: {console_errors}")
    context.close()
    return ["mobile opening lock", "full-screen readable menu", "Escape close", "mobile overflow"]


with sync_playwright() as playwright:
    chromium = playwright.chromium.launch(
        headless=True,
        executable_path="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    )
    checks = desktop_checks(chromium) + mobile_checks(chromium)
    chromium.close()
    print("PASS")
    for check in checks:
        print(f"- {check}")
