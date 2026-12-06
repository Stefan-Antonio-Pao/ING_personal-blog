from __future__ import annotations

import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def check_source() -> None:
    header = read("src/components/SiteHeader.astro")
    require("CommandPalette" in header and "data-command-trigger" in header, "Shared header lacks the command palette entry")
    require("getArchiveRecords" not in header, "Shared header embeds the full archive index")
    require('href={`/${language}/search/`}' in header, "Control Search lacks its native fallback")

    component = read("src/components/CommandPalette.astro")
    for marker in (
        'role="dialog"',
        'aria-modal="true"',
        "data-command-query",
        "data-command-results",
        "data-command-full-search",
        "data-command-random",
        "data-index-endpoint",
    ):
        require(marker in component, f"Command palette lacks {marker}")

    endpoint = read("src/pages/[lang]/command-index.json.ts")
    for marker in ("getArchiveRecords(language)", "archiveCopy[language].typeLabels", "stale-while-revalidate", "'zh'", "'en'"):
        require(marker in endpoint, f"Static command index lacks {marker}")

    script = read("src/scripts/command-palette.ts")
    for marker in (
        "loadContentIndex(endpoint)",
        "maximumResults = 8",
        "event.metaKey || event.ctrlKey",
        "event.key === '/'",
        "ArrowDown",
        "ArrowUp",
        "Enter",
        "Escape",
        "event.key === 'Tab'",
        "stopImmediatePropagation",
        "Math.random",
        "archive:search-result",
        "document.createElement",
        "textContent",
    ):
        require(marker in script, f"Command palette behavior lacks {marker}")
    require("innerHTML" not in script, "Command results should not use HTML string injection")

    for path in ("src/scripts/experience.ts", "src/scripts/room-header.ts"):
        require("archive:command-open" in read(path), f"{path} does not close competing navigation")
    require("event.defaultPrevented" in read("src/components/ArchiveRoom.astro"), "Archive room can override the global shortcut")

    styles = read("src/styles/command-palette-inline.css")
    require("@media(max-width:" in styles, "Command palette lacks its mobile layout")
    require("prefers-reduced-motion:reduce" in styles, "Command palette lacks reduced-motion handling")


def check_build() -> None:
    expected_count: int | None = None
    for language, title, placeholder in (
        ("zh", "命令面板", "输入标题、主题或技术"),
        ("en", "Command palette", "Enter a title, topic, or technology"),
    ):
        endpoint = ROOT / f"dist/{language}/command-index.json"
        require(endpoint.exists(), f"{language} command index was not built")
        records = json.loads(endpoint.read_text(encoding="utf-8"))
        require(isinstance(records, list) and len(records) >= 18, f"{language} command index is incomplete")
        require(all(record["href"].startswith(f"/{language}/") for record in records), f"{language} command index crosses language boundaries")
        require(all(record["title"] and record["searchText"] for record in records), f"{language} command index contains an empty record")
        if expected_count is None:
            expected_count = len(records)
        else:
            require(len(records) == expected_count, "Bilingual command indexes contain different record counts")

        for route in ("", "projects/", "profile/", "topics/", "timeline/", "contact/"):
            page = read(f"dist/{language}/{route}index.html")
            require(page.count("data-command-palette") == 1, f"{language}/{route} renders more than one command palette")
            require(f'href="/{language}/search/"' in page and "data-command-trigger" in page, f"{language}/{route} lacks the Search fallback")
            require(title in page and placeholder in page, f"{language}/{route} lacks localized command copy")
            require(f'data-index-endpoint="/{language}/command-index.json"' in page, f"{language}/{route} uses the wrong index endpoint")
            require("data-command-record" not in page, f"{language}/{route} embeds archive records instead of loading them")
            require(f'href="/{language}/timeline/"' in page and f'href="/{language}/contact/"' in page, f"{language}/{route} lost Timeline or Contact")

    not_found = read("dist/404.html")
    require('data-local-route="search"' in not_found and "data-random-route" in not_found, "404 lost its native search or random action")


if __name__ == "__main__":
    check_source()
    check_build()
    print("Global command palette and Random Walk checks passed.")
