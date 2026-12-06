from pathlib import Path

from playwright.sync_api import sync_playwright


BASE_URL = "http://127.0.0.1:4321"
ARTIFACTS = Path(__file__).parent / "artifacts"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def visible_entries(page) -> int:
    return page.locator("[data-project-entry]:visible").count()


def wait_for_subhall(page) -> None:
    page.locator("html:not(.subhall-pending)").wait_for(state="attached")
    loader = page.locator("[data-subhall-loading]")
    if loader.count():
        loader.wait_for(state="detached")


def desktop_checks(browser) -> list[str]:
    context = browser.new_context(viewport={"width": 1440, "height": 900})
    page = context.new_page()
    errors: list[str] = []
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
    page.goto(f"{BASE_URL}/zh/projects/")
    page.wait_for_load_state("networkidle")
    wait_for_subhall(page)

    require(page.locator("h1").inner_text() == "项目馆藏", "Chinese projects title is missing")
    require(visible_entries(page) == 8, f"Expected eight public projects, got {visible_entries(page)}")
    require(page.locator("[data-project-filter]").count() == 5, "Project filter set is incomplete")
    require(page.locator(".projects-disclosure").count() == 0, "System-style disclosure copy is still visible")
    require("本页遵循公开披露边界" not in page.locator("body").inner_text(), "Forbidden disclosure sentence is still rendered")

    page.locator('[data-project-filter="impact"]').click()
    page.wait_for_timeout(850)
    require(visible_entries(page) == 3, f"Impact filter should expose three projects, got {visible_entries(page)}")
    require(page.locator('[data-project-filter="impact"]').get_attribute("aria-pressed") == "true", "Impact filter state is not announced")
    require(page.locator("text=抑郁症沟通培训").is_visible(), "Impact project is missing after filtering")
    require(not page.locator("text=库存管理系统").is_visible(), "Engineering project leaked into impact filter")

    page.locator('[data-project-filter="all"]').click()
    page.wait_for_timeout(850)
    require(visible_entries(page) == 8, "All filter did not restore every project")
    page.screenshot(path=str(ARTIFACTS / "phase-b-projects-nightfall.png"), full_page=True)

    page.goto(f"{BASE_URL}/zh/projects/cursed-canvas/")
    page.wait_for_load_state("networkidle")
    wait_for_subhall(page)
    require(page.locator("h1").inner_text() == "被诅咒的画布", "Project detail title is missing")
    require(page.locator(".project-dossier__content h2").count() == 3, "Project narrative does not expose three public content sections")
    require(page.locator(".project-evidence").is_visible(), "Project evidence section is missing")
    require(page.locator(".room-header__language").get_attribute("href") == "/en/projects/cursed-canvas/", "Bilingual detail link does not preserve the project")
    canonical = page.locator('link[rel="canonical"]').get_attribute("href")
    require(canonical == "https://stefanpao.com/zh/projects/cursed-canvas/", f"Canonical project URL is incorrect: {canonical}")
    page.screenshot(path=str(ARTIFACTS / "phase-b-cursed-canvas-detail.png"), full_page=True)

    page.goto(f"{BASE_URL}/en/projects/community-clinic-registration/")
    page.wait_for_load_state("networkidle")
    wait_for_subhall(page)
    require(page.locator("h1").inner_text() == "Community Clinic Registration System", "English project deep link failed")
    require("MVP" in page.locator(".project-dossier__label").inner_text(), "MVP status is missing from the English record")
    require(not errors, f"Desktop console errors: {errors}")
    context.close()
    return ["eight project records", "accessible category filters", "bilingual project deep links", "project evidence", "public copy guard"]


def daybreak_checks(browser) -> list[str]:
    context = browser.new_context(viewport={"width": 1440, "height": 900})
    page = context.new_page()
    page.add_init_script("localStorage.setItem('archive-theme', 'day')")
    page.goto(f"{BASE_URL}/zh/projects/")
    page.wait_for_load_state("networkidle")
    wait_for_subhall(page)
    require(page.locator("html").get_attribute("data-theme") == "day", "Daybreak preference was not restored")
    page.screenshot(path=str(ARTIFACTS / "phase-b-projects-daybreak.png"), full_page=True)
    context.close()
    return ["Daybreak project archive"]


def mobile_checks(browser) -> list[str]:
    context = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True)
    page = context.new_page()
    errors: list[str] = []
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
    page.goto(f"{BASE_URL}/zh/projects/")
    page.wait_for_load_state("networkidle")
    wait_for_subhall(page)
    overflow = page.evaluate("document.documentElement.scrollWidth - innerWidth")
    require(overflow == 0, f"Mobile projects page overflows horizontally by {overflow}px")
    require(visible_entries(page) == 8, "Mobile project list is incomplete")

    page.locator("[data-room-menu-toggle]").click()
    page.wait_for_timeout(700)
    require(page.locator("[data-room-primary-nav]").is_visible(), "Mobile room navigation did not open")
    require(page.locator("[data-room-primary-nav] a").count() == 5, "Mobile room navigation is incomplete")
    page.locator("[data-room-menu-toggle]").click()
    page.wait_for_timeout(500)

    page.locator('[data-project-filter="in-progress"]').click()
    page.wait_for_timeout(850)
    require(visible_entries(page) == 2, "Mobile in-progress filter should expose two projects")
    page.screenshot(path=str(ARTIFACTS / "phase-b-projects-mobile.png"), full_page=True)

    page.goto(f"{BASE_URL}/zh/projects/community-clinic-registration/")
    page.wait_for_load_state("networkidle")
    wait_for_subhall(page)
    detail_overflow = page.evaluate("document.documentElement.scrollWidth - innerWidth")
    require(detail_overflow == 0, f"Mobile project detail overflows horizontally by {detail_overflow}px")
    require(page.locator(".project-dossier__content").is_visible(), "Mobile project content is missing")
    require(not errors, f"Mobile console errors: {errors}")
    context.close()
    return ["mobile project navigation", "mobile filtering", "mobile detail layout"]


with sync_playwright() as playwright:
    chrome = playwright.chromium.launch(
        headless=True,
        executable_path="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    )
    checks = desktop_checks(chrome) + daybreak_checks(chrome) + mobile_checks(chrome)
    chrome.close()
    print("PASS")
    for check in checks:
        print(f"- {check}")
