from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def check_content_model() -> None:
    config = read("src/content.config.ts")
    require("const lab = defineCollection" in config, "Lab collection is missing")
    for field in ("recordedAt", "controls", "sourceHref", "staticCover", "loadPolicy", "performance", "compatibility"):
        require(field in config, f"Lab schema is missing {field}")

    for language in ("zh", "en"):
        entry = read(f"src/content/lab/{language}/easing-observatory.md")
        require("publicationStatus: published" in entry, f"{language} easing experiment is not published")
        require("disclosure: public" in entry, f"{language} easing experiment is not public")
        require("compatibility:" in entry and "controls:" in entry, f"{language} experiment metadata is incomplete")


def check_archive_pages() -> None:
    zh_archive = read("dist/zh/archive/index.html")
    en_archive = read("dist/en/archive/index.html")
    zh_search = read("dist/zh/search/index.html")
    en_search = read("dist/en/search/index.html")

    for page, language in ((zh_archive, "zh"), (en_archive, "en"), (zh_search, "zh"), (en_search, "en")):
        require("data-archive-query" in page, f"{language} archive search input is missing")
        require("data-archive-filter" in page, f"{language} archive type filters are missing")
        require("data-archive-sort" in page, f"{language} archive sort is missing")
        require('class="archive-search" data-responsive-glass hidden' in page, f"{language} archive search is exposed before enhancement")
        require('class="archive-toolbar" hidden' in page, f"{language} archive filters are exposed before enhancement")
        require("data-archive-empty" in page, f"{language} archive empty state is missing")
        require("data-search=" in page, f"{language} static search records are missing")

    require("被诅咒的画布" in zh_archive, "A real Chinese project is missing from All Archives")
    require("The Cursed Canvas" in en_archive, "A real English project is missing from All Archives")
    require("gallery-system-check" not in zh_archive, "Private gallery fixture leaked into All Archives")
    require("library-system-check" not in en_archive, "Private library fixture leaked into All Archives")

    component = read("src/components/ArchiveRoom.astro")
    for behavior in ("event.key === '/'", "event.metaKey || event.ctrlKey", "URLSearchParams", "replaceState", "localeCompare", "searchControls.hidden = toolbar.hidden = false"):
        require(behavior in component, f"Archive interaction is missing {behavior}")


def check_lab_pages() -> None:
    zh_lab = read("dist/zh/lab/index.html")
    en_lab = read("dist/en/lab/index.html")

    require("缓动观测台" in zh_lab, "Chinese easing experiment is missing")
    require("Easing Observatory" in en_lab, "English easing experiment is missing")
    for page, language in ((zh_lab, "zh"), (en_lab, "en")):
        require("data-easing-observatory" in page, f"{language} easing controls are missing")
        require("data-easing-duration" in page, f"{language} duration control is missing")
        require("data-easing-replay" in page, f"{language} replay control is missing")
        require("easing-source" in page, f"{language} source entry is missing")
        require("Chromium 96+" in page and "Safari 15.4+" in page and "Firefox 98+" in page, f"{language} compatibility snapshot is incomplete")

    component = read("src/components/EasingObservatory.astro")
    runtime = read("src/scripts/easing-observatory.ts")
    require("prefers-reduced-motion: reduce" in runtime, "Easing experiment does not respect reduced motion")
    require("point.animate" in runtime, "Easing experiment does not create a replayable animation")
    require("animation?.cancel()" in runtime, "Replay does not reset the previous animation")
    require("<script>" not in component, "Easing experiment runtime is still bundled directly with its markup")


def check_visual_integration() -> None:
    base = read("src/layouts/BaseLayout.astro")
    styles = read("src/styles/archive-lab.css")
    shared_header = read("src/components/SiteHeader.astro")
    control_routes = read("src/data/control-routes.ts")

    require("archive-lab.css" in base, "Archive and Lab styles are not loaded globally")
    require("<ParticleField />" in read("src/components/ArchiveRoom.astro"), "All Archives does not use the shared particle field")
    require("<ParticleField />" in read("src/components/LabRoom.astro"), "Lab does not use the shared particle field")
    require("data-responsive-glass" in read("src/components/ArchiveRoom.astro"), "All Archives does not use responsive glass")
    require("data-responsive-glass" in read("src/components/LabRoom.astro"), "Lab does not use responsive glass")
    require("--lab-electric" in styles and ".lab-room" in styles, "Lab-specific electric visual language is missing")
    require("controlRouteGroups" in shared_header, "Shared control center does not use the canonical route registry")
    require("/search/" in shared_header, "Shared control center does not expose Search")
    for route in ("/archive/", "/research/", "/lab/"):
        require(route in control_routes, f"Canonical control route registry does not expose {route}")


if __name__ == "__main__":
    check_content_model()
    check_archive_pages()
    check_lab_pages()
    check_visual_integration()
    print("All Archives, Search, and Lab Phase checks passed.")
