from __future__ import annotations

import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_source() -> None:
    layout = (ROOT / "src/layouts/BaseLayout.astro").read_text(encoding="utf-8")
    component = (ROOT / "src/components/RouteTransitions.astro").read_text(encoding="utf-8")
    script = (ROOT / "public/scripts/route-transitions.js").read_text(encoding="utf-8")
    styles = (ROOT / "src/styles/route-transitions.css").read_text(encoding="utf-8")
    header = (ROOT / "src/components/SiteHeader.astro").read_text(encoding="utf-8")
    room_styles = (ROOT / "src/styles/room-header.css").read_text(encoding="utf-8")
    rights = json.loads((ROOT / "src/data/rights-register.json").read_text(encoding="utf-8"))

    require("route-transitions.css" in layout and "<RouteTransitions />" in layout, "Base layout lacks the shared route transition layer")
    require(layout.index("<RouteTransitions />") < layout.index("</head>"), "Route transition listener is not registered in the document head")
    require('src="/scripts/route-transitions.js"' in component and "is:inline" in component, "Route transition listener is not a parser-blocking shared script")
    for marker in ("pageswap", "pagereveal", "event.viewTransition", "skipTransition", "event.activation?.entry?.url", "prepareDirectArchive"):
        require(marker in script, f"Route transition script lacks {marker}")
    for marker in ("subhall-pending", "data-subhall-loading", "control-open", "command-open", "room-menu-open"):
        require(marker in script, f"Route transition cleanup lacks {marker}")
    for marker in ("@view-transition", "navigation: auto", "::view-transition-old(root)", "::view-transition-new(root)", "archive-route-title"):
        require(marker in styles, f"Route transition styles lack {marker}")
    require('[data-effects="rich"]' in styles and '[data-effects="quiet"]' in styles, "Route transitions do not respect visual intensity")
    require("prefers-reduced-motion: reduce" in styles, "Route transitions do not respect reduced motion")
    for chrome in ("seal", "navigation", "control"):
        require(f'data-route-chrome="{chrome}"' in header, f"Shared header lacks the {chrome} transition identity")
    require("html.js.subhall-pending .subhall-loading" in room_styles, "Sub-hall loading is not coordinated with route transitions")
    require(any(asset["path"] == "/scripts/route-transitions.js" for asset in rights["publicAssets"]), "External transition script is absent from the public rights register")


def check_build(language: str, route: str) -> None:
    page = (ROOT / f"dist/{language}/{route}/index.html").read_text(encoding="utf-8")
    script_tag = '<script src="/scripts/route-transitions.js"></script>'
    require(script_tag in page, f"{language}/{route} lacks the shared transition script")
    require(page.index(script_tag) < page.index("</head>"), f"{language}/{route} loads route transitions after the document head")
    require("pageswap" not in page and "pagereveal" not in page, f"{language}/{route} duplicates the transition program inline")
    require(f'href="/{language}/timeline/"' in page and f'href="/{language}/contact/"' in page, f"{language}/{route} lost Control routes during transition integration")


if __name__ == "__main__":
    check_source()
    for language in ("zh", "en"):
        for route in ("archive", "projects", "writing", "gallery", "profile", "timeline", "contact"):
            check_build(language, route)
    print("Shared route transition checks passed.")
