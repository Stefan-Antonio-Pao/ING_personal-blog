from __future__ import annotations

import os

from playwright.sync_api import Page, sync_playwright

from browser_runtime import BROWSER_NAME, launch_browser


BASE_URL = os.environ.get("ARCHIVE_TEST_URL", "http://127.0.0.1:4321")


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def visible_records(page: Page) -> list[str]:
    return page.locator("[data-project-entry]:not([hidden]) h2").all_text_contents()


def open_projects(page: Page, suffix: str = "") -> None:
    errors: list[str] = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(f"{BASE_URL}/zh/projects/{suffix}", wait_until="networkidle")
    browse = page.locator("[data-project-browse]")
    browse.wait_for(state="attached")
    page.wait_for_timeout(1200)
    require(not browse.get_attribute("hidden"), f"Project filters did not initialize; page errors: {errors}")


with sync_playwright() as playwright:
    browser = launch_browser(playwright)

    desktop = browser.new_page(viewport={"width": 1440, "height": 900})
    open_projects(desktop)
    initial_records = visible_records(desktop)
    initial_state = desktop.evaluate(
        """() => ({
          url: location.href,
          controls: {
            year: document.querySelector('[data-project-year]')?.value,
            role: document.querySelector('[data-project-role]')?.value,
            status: document.querySelector('[data-project-status]')?.value,
          },
          entries: [...document.querySelectorAll('[data-project-entry]')].map((entry) => ({
            title: entry.querySelector('h2')?.textContent?.trim(),
            hidden: entry.hidden,
            group: entry.dataset.projectGroup,
            years: entry.dataset.projectYears,
            roles: entry.dataset.projectRoles,
            status: entry.dataset.projectStatus,
          })),
        })"""
    )
    require(len(initial_records) == 8, f"Project index does not initially show all eight records: {initial_state}")
    require(desktop.locator("[data-project-count]").inner_text() == "8 项在列", "Initial Chinese result count is incorrect")
    require(desktop.locator(".project-feature__facts > div").count() == 3, "Featured project does not expose year, role, and outcome")
    require(
        all(desktop.locator(".project-ledger__facts").nth(index).locator("span").count() == 3 for index in range(7)),
        "Project ledger entries do not expose period, role, and outcome",
    )

    desktop.locator("[data-project-role]").select_option("ai")
    require(len(visible_records(desktop)) == 3, "AI role filter should show three projects")
    require("role=ai" in desktop.url, "Role filter is not reflected in the URL")

    desktop.locator('[data-project-filter="impact"]').click()
    require(visible_records(desktop) == ["抑郁症沟通培训", "光语伴读"], "Type and role filters do not combine correctly")
    require("type=impact" in desktop.url and "role=ai" in desktop.url, "Combined filters are not reflected in the URL")

    desktop.locator("[data-project-reset]").click()
    require(len(visible_records(desktop)) == 8, "Reset does not restore all project records")
    require("type=" not in desktop.url and "year=" not in desktop.url and "role=" not in desktop.url and "status=" not in desktop.url, "Reset leaves filter parameters in the URL")
    require(desktop.locator("[data-project-reset]").is_disabled(), "Reset should be disabled when no filters are active")

    open_projects(desktop, "?type=engineering&year=2025&role=testing&status=complete")
    require(visible_records(desktop) == ["库存管理系统"], "Direct-link filter restoration is incorrect")

    desktop.evaluate(
        """() => {
          history.pushState({}, '', '?type=impact&year=2026&role=testing&status=complete');
          dispatchEvent(new PopStateEvent('popstate'));
        }"""
    )
    require(
        visible_records(desktop) == ["抑郁症沟通培训", "儿童购物教学", "光语伴读"],
        "popstate does not restore the combined project filters",
    )
    desktop.close()

    mobile = browser.new_page(viewport={"width": 390, "height": 844})
    open_projects(mobile, "?status=mvp")
    require(visible_records(mobile) == ["社区医院体检登记系统"], "Mobile status filter restoration is incorrect")
    page_widths = mobile.evaluate(
        "() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth, body: document.body.scrollWidth })"
    )
    require(page_widths["document"] <= page_widths["viewport"] + 1, f"Project page overflows the mobile viewport: {page_widths}")
    require(page_widths["body"] <= page_widths["viewport"] + 1, f"Project body overflows the mobile viewport: {page_widths}")
    mobile.close()

    browser.close()

print(f"Project faceted browse runtime checks passed in {BROWSER_NAME}.")
