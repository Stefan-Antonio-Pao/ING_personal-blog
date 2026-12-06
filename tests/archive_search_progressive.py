from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_archive_search() -> None:
    room = read("src/components/ArchiveRoom.astro")
    style = read("src/styles/archive-lab.css")
    guide = read("docs/archive-lab-maintenance.zh-CN.md")

    require('class="archive-search" data-responsive-glass hidden' in room, "Archive search field is visible before enhancement")
    require('class="archive-toolbar" hidden' in room, "Archive filter toolbar is visible before enhancement")
    require("searchControls.hidden = toolbar.hidden = false" in room, "Archive controls are never revealed")
    require("if (!query || !list || !sort || !searchControls || !toolbar || filters.length === 0) return" in room, "Archive search does not fail closed when required controls are missing")

    require(style.count("repeat(7, minmax") >= 2, "Archive seven filters do not retain a stable desktop and mobile grid")
    require('class="archive-records" data-archive-records' in room, "Archive server record sequence is missing")
    require("list?.children" in room and "<li data-kind={record.kind}" in room, "Archive records retain redundant per-item enhancement markers")
    require("localStorage" not in room and "sessionStorage" not in room and "document.cookie" not in room, "Archive search persists visitor queries")

    for marker in (
        "服务端始终按默认顺序输出",
        "脚本完成行为绑定后显示",
        "完整索引与记录总数",
        "不产生孤立的第二行按钮",
        "不写入 Cookie",
    ):
        require(marker in guide, f"Archive search maintenance guide lacks {marker}")


if __name__ == "__main__":
    check_archive_search()
    print("Archive search progressive-enhancement checks passed.")
