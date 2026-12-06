from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_library_filter() -> None:
    room = read("src/components/LibraryRoom.astro")
    copy = read("src/i18n/library.ts")
    style = read("src/styles/library.css")
    guide = read("docs/gallery-library-maintenance.zh-CN.md")

    require("data-library-controls hidden" in room, "Library filters are visible before enhancement")
    require("if (!controls || entries.length === 0) return" in room, "Empty Library exposes unnecessary filter controls")
    require("controls.hidden = false" in room, "Library filters are never revealed after behavior is ready")
    require("room.dataset.libraryEnhanced = 'true'" in room, "Library does not expose its enhanced state")
    require(".library-controls[hidden]{display:none!important}" in style, "Library filter hidden state can be overridden by layout CSS")

    require('id="library-ledger"' in room, "Library ledger lacks a stable control target")
    require('aria-controls="library-ledger"' in room, "Library filter buttons do not identify their target")
    require('role="status"' in room and 'aria-live="polite"' in room and 'aria-atomic="true"' in room, "Library result announcement is incomplete")
    require('class="library-ledger" id="library-ledger"' in room and 'class="library-ledger" aria-live=' not in room, "Library announces the entire result list")

    require("data-library-filter-empty" in room, "Library lacks a distinct no-match message")
    require("empty.dataset.libraryFilterEmpty" in room, "Library does not apply the no-match message")
    require("filterResultCount" in copy and "filterEmpty" in copy, "Library filter copy is not bilingual")

    require("localStorage" not in room and "sessionStorage" not in room and "document.cookie" not in room, "Library persists disposable filter state")

    for marker in (
        "服务端始终输出全部公开记录",
        "脚本成功绑定后显示",
        "组合筛选没有结果",
        "不把整个书架列表设为实时播报区域",
        "不写入 Cookie",
    ):
        require(marker in guide, f"Library maintenance guide lacks {marker}")


if __name__ == "__main__":
    check_library_filter()
    print("Library filter accessibility checks passed.")
