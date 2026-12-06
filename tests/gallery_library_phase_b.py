from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_gallery(language: str) -> None:
    page = (ROOT / f"dist/{language}/gallery/index.html").read_text(encoding="utf-8")
    require("data-gallery-room" in page, f"{language} Gallery still uses the generic placeholder")
    require(page.count("data-gallery-filter=") == 5, f"{language} Gallery filter set is incomplete")
    require("data-gallery-filters hidden" in page, f"{language} Gallery exposes filters before their behavior is available")
    require("data-gallery-filter-status" in page, f"{language} Gallery lacks a dedicated result announcement")
    require("data-gallery-empty" in page, f"{language} Gallery lacks an honest empty state")
    require("data-gallery-entry" not in page.split("<script", 1)[0], f"{language} Gallery exposes a private fixture")
    require("data-inner-interaction" in page, f"{language} Gallery lacks the shared cursor")
    require("data-responsive-glass" in page, f"{language} Gallery lacks responsive glass")


def check_library(language: str) -> None:
    page = (ROOT / f"dist/{language}/library/index.html").read_text(encoding="utf-8")
    require("data-library-room" in page, f"{language} Library still uses the generic placeholder")
    require(page.count("data-library-kind=") == 6, f"{language} Library medium filters are incomplete")
    require(page.count("data-library-status=") == 5, f"{language} Library status filters are incomplete")
    require("data-library-controls hidden" in page, f"{language} Library exposes filters before their behavior is available")
    require("data-library-filter-status" in page, f"{language} Library lacks a dedicated result announcement")
    require("data-library-empty" in page, f"{language} Library lacks an honest empty state")
    require("data-library-entry data-" not in page, f"{language} Library exposes a private fixture")
    require("data-inner-interaction" in page, f"{language} Library lacks the shared cursor")


def check_sources() -> None:
    config = (ROOT / "src/content.config.ts").read_text(encoding="utf-8")
    gallery_detail = (ROOT / "src/pages/[lang]/gallery/[slug].astro").read_text(encoding="utf-8")
    gallery_room = (ROOT / "src/components/GalleryRoom.astro").read_text(encoding="utf-8")
    library_room = (ROOT / "src/components/LibraryRoom.astro").read_text(encoding="utf-8")

    require("const gallery = defineCollection" in config and "const library = defineCollection" in config, "Gallery or Library collection is missing")
    require("Reference-only media cannot be public" in config, "Gallery rights publication guard is missing")
    require("Published gallery work requires media" in config, "Gallery media publication guard is missing")
    require("galleryImageSource" in config and "sources: z.array(galleryImageSource)" in config, "Gallery responsive image sources are missing from the content schema")
    generic_path = ROOT / "src/pages/[lang]/[room].astro"
    if generic_path.exists():
        room_union = generic_path.read_text(encoding="utf-8").split("type Room =", 1)[1].split(";", 1)[0]
        require("'gallery'" not in room_union and "'library'" not in room_union, "Generic route still owns Gallery or Library")
    require("data-gallery-stage" in gallery_detail and "tabindex=" in gallery_detail, "Gallery keyboard navigation target is not focusable")
    require("stage?.addEventListener('keydown'" in gallery_detail and "pointerType !== 'touch'" in gallery_detail, "Gallery detail lacks reachable keyboard or touch navigation")
    require("audio.pause()" in gallery_detail, "Gallery detail does not pause audio after leaving a medium")
    require("hidden={index !== 0}" not in gallery_detail, "Gallery detail hides most media without JavaScript")
    require("srcset={preview.sources.length" in gallery_room, "Gallery list does not use responsive image derivatives")
    require("filters.hidden = false" in gallery_room and "entries.length === 0" in gallery_room, "Gallery filters do not follow progressive enhancement")
    require('aria-controls="gallery-sequence"' in gallery_room and 'aria-live="polite"' in gallery_room, "Gallery filter accessibility state is incomplete")
    require("srcset={media.sources.length" in gallery_detail, "Gallery detail does not use responsive image derivatives")
    require("room.dataset.libraryEnhanced = 'true'" in library_room and "controls.hidden = false" in library_room, "Library filters do not follow progressive enhancement")
    require('aria-live="polite"' in library_room and 'aria-controls="library-ledger"' in library_room, "Library filter accessibility state is incomplete")
    require((ROOT / "docs/templates/gallery.zh.md").is_file(), "Chinese Gallery template is missing")
    require((ROOT / "docs/templates/library.en.md").is_file(), "English Library template is missing")


if __name__ == "__main__":
    check_gallery("zh")
    check_gallery("en")
    check_library("zh")
    check_library("en")
    check_sources()
    print("Gallery and Library Phase B checks passed.")
