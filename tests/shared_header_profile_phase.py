from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_shared_source() -> None:
    site_header = (ROOT / "src/components/SiteHeader.astro").read_text(encoding="utf-8")
    archive = (ROOT / "src/components/ArchiveExperience.astro").read_text(encoding="utf-8")
    room = (ROOT / "src/components/RoomHeader.astro").read_text(encoding="utf-8")
    controller = (ROOT / "src/scripts/room-header.ts").read_text(encoding="utf-8")
    experience = (ROOT / "src/scripts/experience.ts").read_text(encoding="utf-8")
    layout = (ROOT / "src/layouts/BaseLayout.astro").read_text(encoding="utf-8")
    loading = (ROOT / "src/components/SubhallLoading.astro").read_text(encoding="utf-8")
    ui = (ROOT / "src/i18n/ui.ts").read_text(encoding="utf-8")
    control_routes = (ROOT / "src/data/control-routes.ts").read_text(encoding="utf-8")
    styles = "\n".join((ROOT / f"src/styles/{name}.css").read_text(encoding="utf-8") for name in ("global", "home-experience", "profile"))
    room_styles = (ROOT / "src/styles/room-header.css").read_text(encoding="utf-8")
    room_specific_styles = "\n".join(
        (ROOT / path).read_text(encoding="utf-8")
        for path in (
            "src/styles/archive-lab.css",
            "src/styles/contact.css",
            "src/styles/gallery.css",
            "src/styles/library.css",
            "src/styles/now-timeline.css",
            "src/styles/privacy.css",
            "src/styles/research.css",
        )
    )

    require('<SiteHeader language={language} activeRoom="archive" mode="archive" />' in archive, "Main hall does not use the shared site header")
    require('<SiteHeader language={language}' in room and 'mode="room"' in room, "Sub-halls do not use the shared site header")
    for marker in ("archive-seal", "archive-nav", "archive-control", "control-trigger", "control-center", "data-theme-toggle", "data-effects-toggle", "data-music-toggle"):
        require(marker in site_header, f"Shared header lacks {marker}")
    for marker in ("applyTheme", "applyEffects", "setControlOpen", "setMenuOpen", "archive-theme", "archive-effects"):
        require(marker in controller, f"Sub-hall header controller lacks {marker}")
    require("room-header.css" in layout, "Canonical sub-hall header stylesheet is not loaded last")
    require(".room-header { --glass-x" not in styles, "Global CSS still contains the retired parallel room-header shell")
    require(
        ".room-header{position:sticky" not in styles
        and ".room-header { position: sticky" not in styles
        and ".room-header{position:sticky" not in room_specific_styles
        and ".room-header { position: sticky" not in room_specific_styles,
        "A room stylesheet still assigns its own header material",
    )
    require(
        ".site-header .control-center .room-header__language" in room_styles
        and ".inner-page .site-header .control-center .room-header__language" not in room_styles,
        "The language control still has a sub-hall-only layout",
    )
    require("inner-page-texture" in layout and "inner-page-texture" in styles, "Sub-halls lack the shared archive texture")
    require("z-index:0" in styles.split(".inner-page-texture", 1)[1].split("}", 1)[0], "Shared texture is still layered over sub-hall controls")
    require("SubhallLoading" in layout and "subhall-loading" in room_styles, "Sub-halls lack the shared loading transition")
    require("subhall-pending" in layout and "subhall-pending" in loading, "Sub-hall loading does not gate content until resources are ready")
    critical_ready = (ROOT / "src/scripts/critical-ready.ts").read_text(encoding="utf-8")
    require("data-subhall-loading-value" in loading and "criticalReady()" in loading and "document.fonts" in critical_ready and "timeout = 250" in critical_ready, "Sub-hall loading lacks bounded font readiness")
    require("ControlRouteIcon" in site_header and "control-route-icon" in room_styles, "Control routes lack the shared semantic icon system")
    require(".room-header nav {" not in styles and ".room-header nav{" not in styles, "A broad room-header nav selector can still leak primary-navigation spacing into Control")
    require(".room-header nav a" not in styles, "A broad room-header nav-link selector can still restyle Control routes")
    require(".room-header > .archive-nav" in styles, "Room-header navigation styling is not scoped to the primary navigation")
    require('class="control-center__routes-grid"' in site_header, "Other Spaces still relies on an anonymous layout")
    require('class="control-center__routes-title"' in site_header, "Other Spaces title lacks an explicit full-row element")
    require(site_header.count('class="control-center__route-group"') == 2, "Other Spaces lacks its two explicit route groups")
    require(site_header.count("control-center__route-group-title") == 2, "Other Spaces lacks its two standalone group titles")
    require(site_header.count("control-center__route--search") == 1, "Other Spaces must contain exactly one full-width Search route")
    require('data-control-route="search"' in site_header, "Search lacks its canonical Control route marker")
    require('data-control-route-group="content"' in site_header and 'data-control-route-group="site"' in site_header, "Other Spaces lacks canonical route-group markers")
    require("controlRouteGroups.content.map" in site_header and "controlRouteGroups.site.map" in site_header, "Other Spaces is not rendered from the shared route register")
    expected_control_routes = ("archive", "topics", "timeline", "research", "now", "library", "lab", "contact", "privacy", "colophon", "changelog")
    for route in expected_control_routes:
        require(f"path: '/{route}/'" in control_routes, f"Other Spaces register lacks the {route} route")
    require(control_routes.count("path: '/") == len(expected_control_routes), "Other Spaces register contains a missing or duplicate secondary route")
    require(control_routes.index("path: '/timeline/'") < control_routes.index("path: '/research/'"), "Timeline is not placed in the first visible content row")
    require(control_routes.index("path: '/contact/'") < control_routes.index("path: '/privacy/'"), "Contact is not placed first in Contact and Site")
    routes_shell = styles.split(".control-center__routes {", 1)[1].split("}", 1)[0]
    require("display:flex" in routes_shell and "flex-direction:column" in routes_shell, "Other Spaces title and controls are not forced into separate vertical rows")
    require("control-center__backdrop" in site_header and "data-control-backdrop" in controller and "data-control-backdrop" in experience, "Control sidebar lacks its shared backdrop behavior")
    require("position: fixed" in room_styles.split(".site-header .control-center {", 1)[1].split("}", 1)[0], "Control centre is still a header dropdown")
    require(".site-header .control-center__route-group-grid" in room_styles and "grid-template-columns: repeat(4, minmax(0, 1fr))" in room_styles and "grid-auto-rows: minmax(3.55rem, auto)" in room_styles, "Content Spaces does not use the compact four-column desktop rail layout")
    require(".site-header .control-center__route-group-grid--site" in room_styles and "grid-template-columns: repeat(4, minmax(0, 1fr))" in room_styles.split(".site-header .control-center__route-group-grid--site", 1)[1].split("}", 1)[0], "Contact and Site does not keep all four routes in the visible desktop row")
    require(".site-header .control-center__routes-title" in room_styles and "width: 100%" in room_styles.split(".site-header .control-center__routes-title", 1)[1].split("}", 1)[0], "Other Spaces title is not isolated as a full row")
    search_rule = room_styles.split(".site-header .control-center__routes-grid .control-center__route--search", 1)[1].split("}", 1)[0]
    require("padding-inline: 1rem" in search_rule, "Search does not retain its full-width row treatment")
    require("@media (max-width: 980px)" in room_styles and "grid-template-columns: repeat(2, minmax(0, 1fr))" in room_styles, "Other Spaces lacks its two-column narrow-screen layout")
    require("@media (min-width: 621px) and (max-height: 900px)" in room_styles, "Control lacks the laptop-height layout that keeps Timeline and Contact reachable")
    require("['社会公益', 'AI 教育', '游戏设计与开发']" in ui, "Chinese direction-orbit labels are not localized")
    require("blur(3.8rem)" in room_styles and "-webkit-backdrop-filter" in room_styles, "Control centre readability treatment is incomplete")
    require("?view=archive#archive-overview" in site_header and "directArchiveEntry" in experience, "Sub-hall Archive link does not enter the main hall directly")
    require("--quiet-cyan: #9a5f50" in styles, "Daybreak project accents still use the night cyan")


def check_built_header(language: str, route: str) -> None:
    page = (ROOT / f"dist/{language}/{route}/index.html").read_text(encoding="utf-8")
    require('class="archive-header room-header site-header"' in page, f"{language}/{route} lacks the shared header shell")
    require('class="archive-nav"' in page, f"{language}/{route} lacks the centered primary navigation")
    require('class="archive-control"' in page, f"{language}/{route} lacks the control area")
    require('data-control-center' in page, f"{language}/{route} lacks the control center")
    require('data-theme-toggle' in page and 'data-effects-toggle' in page and 'data-music-toggle' in page, f"{language}/{route} lacks global preferences")
    require(f'href="/{language}/?view=archive#archive-overview"' in page, f"{language}/{route} Archive link does not enter the main hall")
    require('class="inner-page-texture"' in page, f"{language}/{route} lacks the shared archive texture")
    require('data-subhall-loading' in page, f"{language}/{route} lacks the shared loading transition")
    require('class="subhall-pending"' in page, f"{language}/{route} does not start behind the full-page loading gate")
    require('data-subhall-loading-value' in page, f"{language}/{route} lacks the full-page loading progress")
    require('class="control-center__routes-grid"' in page, f"{language}/{route} lacks the canonical Other Spaces grid")
    require('class="control-center__routes-title"' in page, f"{language}/{route} lacks the standalone Other Spaces title")
    require(page.count('class="control-center__route-group"') == 2, f"{language}/{route} lacks the two canonical Other Spaces groups")
    require(page.count("control-center__route-group-title") == 2, f"{language}/{route} lacks the two route group titles")
    require(page.count("control-center__route--search") == 1, f"{language}/{route} lacks the single full-width Search route")
    require(page.count("control-center__route--compact") == 11, f"{language}/{route} lacks the eleven compact Other Spaces routes")
    require(page.count("data-control-route=") == 12, f"{language}/{route} lacks the complete twelve-entry Control route inventory")
    require(page.count('class="control-route-icon"') == 13, f"{language}/{route} lacks the twelve Control route icons and command-palette search icon")
    for expected_route in ("archive", "topics", "research", "now", "timeline", "library", "lab", "contact", "privacy", "colophon", "changelog"):
        require(f'href="/{language}/{expected_route}/"' in page, f"{language}/{route} lacks the {expected_route} Control route")
        route_key = "allArchives" if expected_route == "archive" else expected_route
        require(f'data-control-route="{route_key}"' in page, f"{language}/{route} lacks the {expected_route} Control route marker")
    routes_start = page.index('<nav class="control-center__routes"')
    routes_end = page.index("</nav>", routes_start)
    routes = page[routes_start:routes_end]
    title_position = routes.index('class="control-center__routes-title"')
    grid_position = routes.index('class="control-center__routes-grid"')
    search_position = routes.index("control-center__route--search")
    group_title_position = routes.index("control-center__route-group-title")
    compact_position = routes.index("control-center__route--compact")
    require(title_position < grid_position < search_position < group_title_position < compact_position, f"{language}/{route} renders Other Spaces in the wrong structural order")


def check_profile_project(language: str) -> None:
    page = (ROOT / f"dist/{language}/profile/index.html").read_text(encoding="utf-8")
    require(f'href="/{language}/projects/children-shopping-instruction/"' in page, f"{language} Profile does not link AI in Education to Shopping Instruction for Children")
    if language == "zh":
        require("查看儿童购物教学" in page, "Chinese Profile lacks the Shopping Instruction evidence label")
        require("查看光语伴读" not in page, "Chinese Profile still uses LumiRead for AI in Education")
        for label in ("计算机科学", "教育", "学业", "语言", "档案", "社会公益", "AI 教育", "游戏设计与开发", "软件系统", "测试与复盘"):
            require(f">{label}<" in page, f"Chinese Profile lacks localized label: {label}")
        for untranslated in ("Social Good", "AI in Education", "Game Design &amp; Development", ">Computer Science<", ">Education<", ">Academic<", ">Language<", ">Archive<"):
            require(untranslated not in page, f"Chinese Profile still exposes untranslated copy: {untranslated}")
        require('data-profile-locale="zh"' in page and 'lang="zh-CN"' in page, "Chinese Profile does not declare its localized rendering contract")
    else:
        require("View Shopping Instruction for Children" in page, "English Profile lacks the Shopping Instruction evidence label")
        require("View LumiRead" not in page, "English Profile still uses LumiRead for AI in Education")


def check_chinese_archive_directions() -> None:
    page = (ROOT / "dist/zh/index.html").read_text(encoding="utf-8")
    for label in ("社会公益", "AI 教育", "游戏设计与开发"):
        require(f">{label}<" in page, f"Chinese archive direction lacks {label}")


if __name__ == "__main__":
    check_shared_source()
    for language in ("zh", "en"):
        for route in ("projects", "writing", "gallery", "profile", "research", "now", "timeline", "library", "lab", "archive", "topics", "contact", "privacy", "colophon", "changelog"):
            check_built_header(language, route)
        check_profile_project(language)
    check_chinese_archive_directions()
    print("Shared header and Profile evidence checks passed.")
