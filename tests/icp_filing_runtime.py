from __future__ import annotations

from playwright.sync_api import expect, sync_playwright


BASE_URL = "http://127.0.0.1:4173"
CHROME_PATH = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
FILING_NUMBER = "沪ICP备2026034980号-1"
MIIT_URL = "https://beian.miit.gov.cn/"
ZH_FILING_TEXT = f"ICP 备案号：{FILING_NUMBER}"
EN_FILING_TEXT = f"ICP Filing: {FILING_NUMBER}"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def wait_for_subhall(page) -> None:
    page.locator("html:not(.subhall-pending)").wait_for(state="attached")
    loader = page.locator("[data-subhall-loading]")
    if loader.count():
        loader.wait_for(state="detached")


def wait_for_opening(page) -> None:
    page.locator('[data-archive-experience][data-state="ready"]').wait_for(state="attached")
    scene = page.locator(".opening-scene")
    actions = page.locator("[data-opening-actions]")
    scene.wait_for(state="visible")
    actions.wait_for(state="visible")
    expect(scene).to_have_css("opacity", "1")
    expect(actions).to_have_css("opacity", "1")


def check_opening_filing(page, expected_text: str, viewport_width: int) -> None:
    filing = page.locator(".opening-scene__filing .icp-filing")
    require(filing.count() == 1 and filing.is_visible(), "Opening-scene ICP filing link is not visible")
    require(filing.inner_text() == expected_text, "Opening-scene ICP filing text is incorrect")
    require(filing.get_attribute("href") == MIIT_URL, "Opening-scene ICP filing target is incorrect")
    box = filing.bounding_box()
    actions = page.locator("[data-opening-actions]").bounding_box()
    require(box is not None and actions is not None, "Opening-scene filing or actions have no layout box")
    require(abs((box["x"] + box["width"] / 2) - viewport_width / 2) < 2, "Opening-scene ICP filing link is not centered")
    require(box["y"] >= actions["y"] + actions["height"] + 8, "Opening-scene ICP filing overlaps the primary actions")


def open_archive_footer(page) -> None:
    page.locator("[data-enter-archive]").click()
    page.locator('[data-archive-experience][data-state="entered"]').wait_for(state="attached")
    page.locator(".opening-scene").wait_for(state="hidden")
    page.locator('[data-section-target="archive-contact"]').click()
    page.locator('[data-archive-experience][data-section-transition="true"]').wait_for(state="attached")
    page.locator('[data-archive-experience][data-section-transition="false"]').wait_for(state="attached")
    page.locator("#archive-contact").wait_for(state="visible")


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True, executable_path=CHROME_PATH)

    desktop = browser.new_page(viewport={"width": 1440, "height": 900})
    desktop.goto(f"{BASE_URL}/zh/", wait_until="networkidle")
    wait_for_opening(desktop)
    check_opening_filing(desktop, ZH_FILING_TEXT, 1440)
    open_archive_footer(desktop)
    homepage_link = desktop.locator(".archive-footer__legal .icp-filing")
    require(
        homepage_link.count() == 1 and homepage_link.is_visible(),
        "Homepage final footer must contain one visible ICP filing link",
    )
    require(homepage_link.inner_text() == ZH_FILING_TEXT, "Homepage ICP filing text is incorrect")
    require(homepage_link.get_attribute("href") == MIIT_URL, "Homepage ICP filing target is incorrect")
    box = homepage_link.bounding_box()
    require(box is not None, "Homepage ICP filing link has no layout box")
    require(abs((box["x"] + box["width"] / 2) - 720) < 2, "Homepage ICP filing link is not centered")

    desktop.goto(f"{BASE_URL}/zh/projects/", wait_until="networkidle")
    wait_for_subhall(desktop)
    desktop.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
    inner_link = desktop.locator(".site-filing-footer .icp-filing")
    inner_link.scroll_into_view_if_needed()
    require(inner_link.is_visible(), "Inner-page ICP filing link is not visible at the page bottom")
    require(inner_link.inner_text() == ZH_FILING_TEXT, "Inner-page ICP filing text is incorrect")

    mobile = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True)
    mobile.goto(f"{BASE_URL}/en/", wait_until="networkidle")
    wait_for_opening(mobile)
    check_opening_filing(mobile, EN_FILING_TEXT, 390)
    opening_overflow = mobile.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    require(opening_overflow <= 1, f"Opening-scene ICP filing introduces {opening_overflow}px of horizontal overflow")
    mobile.goto(f"{BASE_URL}/en/profile/", wait_until="networkidle")
    wait_for_subhall(mobile)
    mobile.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
    mobile_link = mobile.locator(".site-filing-footer .icp-filing")
    mobile_link.scroll_into_view_if_needed()
    require(mobile_link.is_visible(), "Mobile ICP filing link is not visible")
    require(mobile_link.inner_text() == EN_FILING_TEXT, "English mobile ICP filing text is incorrect")
    overflow = mobile.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    require(overflow <= 1, f"ICP filing footer introduces {overflow}px of horizontal overflow")

    browser.close()

print("ICP filing runtime checks passed.")
