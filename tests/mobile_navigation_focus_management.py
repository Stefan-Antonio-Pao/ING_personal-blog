from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def check_source() -> None:
    header = read("src/components/SiteHeader.astro")
    require("data-primary-nav" in header and "data-room-primary-nav" in header, "Shared header lacks one primary navigation")
    require('data-route-chrome="navigation"' in header and 'tabindex="-1"' in header, "Primary navigation lacks a stable focus target")
    primary_navigation = header.split("<nav", 1)[1].split("</nav>", 1)[0]
    require(primary_navigation.count("<a ") == 5, "Shared primary navigation no longer contains exactly five entries")

    focus_scope = read("src/scripts/focus-scope.ts")
    require("export function focusFirstInScope" in focus_scope, "Shared focus scope cannot enter mobile navigation")
    require("first.focus({ preventScroll: true })" in focus_scope, "Mobile navigation focus can change the reading position")

    for path, lock_class in (
        ("src/scripts/experience.ts", "menu-open"),
        ("src/scripts/room-header.ts", "room-menu-open"),
    ):
        script = read(path)
        require("focusFirstInScope(primaryNav)" in script, f"{path} does not enter the first mobile navigation link")
        require("containTabFocus(primaryNav, event)" in script, f"{path} does not contain mobile navigation Tab focus")
        require("setMenuOpen(false, true)" in script, f"{path} does not restore the mobile menu trigger")
        require("desktopNavigation.addEventListener('change'" in script, f"{path} does not clear mobile state at the desktop breakpoint")
        require(lock_class in script, f"{path} does not manage the correct scroll lock")

    guide = read("docs/accessibility-compatibility-maintenance.zh-CN.md")
    for marker in ("移动端一级导航", "焦点直接进入第一项一级导航", "视口切回桌面断点", "五个真实链接"):
        require(marker in guide, f"Accessibility guide lacks {marker}")


def check_build() -> None:
    for language in ("zh", "en"):
        for route in ("", "projects/", "writing/", "gallery/", "profile/"):
            page = read(f"dist/{language}/{route}index.html")
            require(page.count("data-primary-nav") == 1, f"{language}/{route} lacks one primary navigation")
            require('data-route-chrome="navigation" tabindex="-1"' in page, f"{language}/{route} navigation lacks its focus target")
            for path in ("projects", "writing", "gallery", "profile"):
                require(f'href="/{language}/{path}/"' in page, f"{language}/{route} navigation lacks {path}")


if __name__ == "__main__":
    check_source()
    check_build()
    print("Mobile primary-navigation focus checks passed.")
