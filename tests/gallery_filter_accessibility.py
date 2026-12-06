from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_gallery_filter() -> None:
    room = read("src/components/GalleryRoom.astro")
    copy = read("src/i18n/gallery.ts")
    style = read("src/styles/gallery.css")
    guide = read("docs/gallery-library-maintenance.zh-CN.md")

    require("data-gallery-filters hidden" in room, "Gallery filters are visible before enhancement")
    require("if (!filters || entries.length === 0) return" in room, "Empty Gallery exposes unnecessary filters")
    require("filters.hidden = false" in room, "Gallery filters are never revealed")
    require(".gallery-filters[hidden]{display:none}" in style, "Gallery filter hidden state can be overridden by layout CSS")

    require('id="gallery-sequence"' in room, "Gallery sequence lacks a stable control target")
    require('aria-controls="gallery-sequence"' in room, "Gallery filter buttons do not identify their target")
    require('role="status"' in room and 'aria-live="polite"' in room and 'aria-atomic="true"' in room, "Gallery result announcement is incomplete")
    require('class="gallery-sequence" id="gallery-sequence"' in room and 'class="gallery-sequence" aria-live=' not in room, "Gallery announces the entire work sequence")

    require("data-gallery-filter-empty" in room and "empty.dataset.galleryFilterEmpty" in room, "Gallery lacks a distinct no-match state")
    require("filterResultCount" in copy and "filterEmpty" in copy, "Gallery filter copy is not bilingual")
    require("localStorage" not in room and "sessionStorage" not in room and "document.cookie" not in room, "Gallery persists disposable filter state")

    for marker in (
        "服务端始终输出全部公开作品",
        "脚本完成行为绑定",
        "已有作品但筛选无匹配",
        "非等高作品序列本身不设置",
        "不写入浏览器持久存储",
    ):
        require(marker in guide, f"Gallery maintenance guide lacks {marker}")


if __name__ == "__main__":
    check_gallery_filter()
    print("Gallery filter accessibility checks passed.")
