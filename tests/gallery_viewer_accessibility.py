from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_viewer() -> None:
    page = read("src/pages/[lang]/gallery/[slug].astro")
    copy = read("src/i18n/gallery.ts")
    guide = read("docs/gallery-library-maintenance.zh-CN.md")

    require("hidden={index !== 0}" not in page, "Gallery hides media before progressive enhancement")
    require("data-gallery-controls hidden" in page, "Gallery controls appear before their behavior is available")
    require("viewer.dataset.galleryEnhanced = 'true'" in page, "Gallery does not mark its enhanced state")
    require("show(0)" in page, "Gallery does not establish one active medium after enhancement")

    for marker in (
        "data-gallery-stage",
        "tabindex=",
        "aria-describedby",
        "data-gallery-position-label",
        'aria-live="polite"',
        "stage?.addEventListener('keydown'",
        "event.preventDefault()",
        "audio, input, select, textarea",
    ):
        require(marker in page, f"Gallery keyboard or assistive behavior lacks {marker}")

    for marker in (
        "event.pointerType !== 'touch'",
        "event.isPrimary",
        "touchStartX",
        "touchStartY",
        "Math.abs(distanceX) > Math.abs(distanceY) * 1.2",
        "pointercancel",
    ):
        require(marker in page, f"Gallery touch handling lacks {marker}")

    require("audio.pause()" in page, "Gallery does not pause hidden audio")
    require("loading={index === 0 ? 'eager' : 'lazy'}" in page, "Gallery image loading priority is not progressive")
    require("fetchpriority={index === 0 ? 'high' : 'auto'}" in page, "Gallery first image lacks explicit fetch priority")
    require(".gallery-view:not([data-gallery-enhanced]) .gallery-view__media" in page, "No-script media sequence lacks layout")
    require("@media print" in page and "display: block !important" in page, "Print output does not restore every medium")
    require("localStorage" not in page and "sessionStorage" not in page, "Gallery viewer persists unnecessary state")

    for marker in ("viewerInstructions", "mediaPosition", "mediaControlsLabel"):
        require(marker in copy, f"Gallery viewer copy lacks {marker}")
    for marker in ("无 JavaScript", "纵向滚动", "暂停已经离开的音频", "打印时恢复完整媒体序列"):
        require(marker in guide, f"Gallery maintenance guide lacks {marker}")


if __name__ == "__main__":
    check_viewer()
    print("Gallery viewer accessibility checks passed.")
