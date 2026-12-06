from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def check_copy_and_controls() -> None:
    copy = read("src/i18n/writing.ts")
    room = read("src/components/WritingRoom.astro")
    for marker in ("首次发布", "最近修订", "笔记状态", "First published", "Recently revised", "Note status"):
        require(marker in copy, f"Writing browse copy lacks: {marker}")
    for marker in (
        "data-writing-browse",
        "data-writing-sort",
        "data-writing-topic",
        "data-writing-published",
        "data-writing-revised",
        "data-writing-topics",
        "data-writing-results",
    ):
        require(marker in room, f"Writing browse controls lack: {marker}")
    require("entries.length > 0" in room, "Writing browse controls render over the public empty state")


def check_state_and_sorting() -> None:
    room = read("src/components/WritingRoom.astro")
    for marker in (
        "new URLSearchParams(window.location.search)",
        "url.searchParams.set('kind', kind)",
        "url.searchParams.set('sort', sort)",
        "url.searchParams.set('topic', topic)",
        "history.replaceState",
        "window.addEventListener('popstate', stateFromUrl)",
    ):
        require(marker in room, f"Writing browse URL state lacks: {marker}")
    require("if (sort === 'maturity') kind = 'note'" in room, "Maturity sorting does not narrow the list to Notes")
    require("maturityRank" in room and "evergreen: 3" in room, "Note maturity order is missing")
    require("sort === 'revised' ? 'writingRevised' : 'writingPublished'" in room, "Publication and revision dates are not sorted independently")
    require("ledger?.append(entry)" in room, "Writing entries are not reordered in the existing ledger")
    require("entry.hidden = !matches" in room, "Writing filters lack a progressive in-page fallback")


def check_docs() -> None:
    guide = read("docs/writing-authoring-guide.zh-CN.md")
    brief = read("docs/website-redesign-design-brief-v2.zh-CN.md")
    terminology = read("docs/website-redesign-terminology-review.zh-CN.md")
    require("不把旧内容修订伪装成新发布" in guide, "Writing guide does not protect publication semantics")
    require("Writing 列表浏览" in brief, "Design brief does not record the completed browse layer")
    require("最近修订 / Recently revised" in terminology, "Terminology review lacks browse naming")


if __name__ == "__main__":
    check_copy_and_controls()
    check_state_and_sorting()
    check_docs()
    print("Writing list filters, sorting, URL state, and fallback checks passed.")
