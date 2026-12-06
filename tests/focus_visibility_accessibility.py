from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_source() -> None:
    layout = (ROOT / "src/layouts/BaseLayout.astro").read_text(encoding="utf-8")
    focus_styles = (ROOT / "src/styles/focus-visibility.css").read_text(encoding="utf-8")
    command = (ROOT / "src/components/CommandPalette.astro").read_text(encoding="utf-8")
    header = (ROOT / "src/components/SiteHeader.astro").read_text(encoding="utf-8")
    redirect = (ROOT / "src/pages/index.astro").read_text(encoding="utf-8")
    accessibility = (ROOT / "docs/accessibility-compatibility-maintenance.zh-CN.md").read_text(encoding="utf-8")
    terminology = (ROOT / "docs/website-redesign-terminology-review.zh-CN.md").read_text(encoding="utf-8")

    require("focus-visibility.css" in layout, "Base layout does not load the shared focus indicator")
    require(layout.index("focus-visibility.css") > layout.index("content-link-preview.css"), "Focus indicator is not the final shared style import")
    require(':focus-visible:not([tabindex="-1"])' in focus_styles, "Shared focus indicator does not cover every keyboard-focusable element")
    require("outline: 2px solid var(--accent) !important" in focus_styles, "Shared focus perimeter is not 2 CSS pixels")
    require("outline-offset: 3px !important" in focus_styles, "Shared focus perimeter lacks separation from the control")
    require("var(--accent)" in focus_styles, "Focus color does not follow the established room token")
    require("@media (forced-colors: active)" in focus_styles and "outline-color: Highlight !important" in focus_styles, "Forced-colors focus is unsupported")
    require("scroll-padding-top: calc(var(--header-height) + 1rem)" in focus_styles, "Sticky header can obscure document focus targets")
    for backdrop in (command.split("command-palette__backdrop", 1)[1], header.split("control-center__backdrop", 1)[1]):
        element = backdrop.split("</button>", 1)[0]
        require('tabindex="-1"' in element, "A pointer backdrop remains in the Tab order")
    require("a:focus-visible" in redirect and "forced-colors: active" in redirect, "Language redirect fallback lacks a visible focus state")
    require("## 键盘焦点呈现" in accessibility and "2 CSS px" in accessibility, "Focus maintenance rules are incomplete")
    require("focus-indicator" in terminology, "Focus indicator terminology is undocumented")


def check_build(language: str, route: str) -> None:
    page = (ROOT / f"dist/{language}/{route}/index.html").read_text(encoding="utf-8")
    require("focus-visibility" not in page, f"{language}/{route} unexpectedly exposes a source stylesheet name")
    require('class="command-palette__backdrop" type="button" data-command-close' in page, f"{language}/{route} lacks the shared command backdrop")
    command_backdrop = page.split('class="command-palette__backdrop"', 1)[1].split("</button>", 1)[0]
    require('aria-hidden="true"' in command_backdrop and 'tabindex="-1"' in command_backdrop, f"{language}/{route} command backdrop is keyboard-focusable")


def check_built_css() -> None:
    css = "\n".join(path.read_text(encoding="utf-8") for path in (ROOT / "dist/_astro").glob("*.css"))
    require("outline:2px solid var(--accent)!important" in css, "Built CSS lacks the shared focus perimeter")
    require("outline-offset:3px!important" in css, "Built CSS lacks the shared focus offset")
    require("scroll-padding-top:calc(var(--header-height) + 1rem)" in css, "Built CSS lacks sticky-header focus clearance")
    require("forced-colors:active" in css and "outline-color:highlight!important" in css, "Built CSS lacks forced-colors focus support")


if __name__ == "__main__":
    check_source()
    check_built_css()
    for language in ("zh", "en"):
        for route in ("archive", "projects", "writing", "gallery", "profile", "timeline", "contact"):
            check_build(language, route)
    print("Shared focus visibility checks passed.")
