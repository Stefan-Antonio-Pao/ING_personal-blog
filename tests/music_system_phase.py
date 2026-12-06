from __future__ import annotations

import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_sources() -> None:
    data = json.loads((ROOT / "src/data/music.json").read_text(encoding="utf-8"))
    library = (ROOT / "src/lib/music-library.ts").read_text(encoding="utf-8")
    component = (ROOT / "src/components/MusicPlayer.astro").read_text(encoding="utf-8")
    header = (ROOT / "src/components/SiteHeader.astro").read_text(encoding="utf-8")
    controller = (ROOT / "src/scripts/music-player.ts").read_text(encoding="utf-8")
    styles = (ROOT / "src/styles/global.css").read_text(encoding="utf-8")
    asset_check = (ROOT / "scripts/check-public-assets.mjs").read_text(encoding="utf-8")

    require(data == {"schemaVersion": 1, "tracks": []}, "The initial music library must remain an honest empty collection")
    for marker in ("self-created", "licensed", "publicMusicPath", "localizedMusicTracks"):
        require(marker in library, f"Music library validation lacks {marker}")
    require("MusicPlayer" in header and "localizedMusicTracks" in header, "Shared Control does not consume the data-driven music player")
    for marker in ("data-music-audio", "data-music-play", "data-music-previous", "data-music-next", "data-music-volume", "data-music-track", "data-music-controls hidden"):
        require(marker in component, f"Music player component lacks {marker}")
    for marker in ("sessionStorage", "localStorage", "audio.play()", "pagehide", "MediaMetadata", "archive-music-session-v1", "setMediaAction", "controls.hidden = false"):
        require(marker in controller, f"Music controller lacks {marker}")
    require("autoplay" not in component.lower(), "Music player must not autoplay")
    require("music-popover.has-tracks.is-open" in styles and "prefers-reduced-motion" in styles, "Music player styling or reduced-motion treatment is incomplete")
    require("musicReferences" in asset_check and "rights-register entry" in asset_check, "Public asset checks do not bind music files to the rights register")
    require((ROOT / "docs/music-library-maintenance.zh-CN.md").is_file(), "Music maintenance guide is missing")


def check_built(language: str) -> None:
    page = (ROOT / f"dist/{language}/index.html").read_text(encoding="utf-8")
    require("data-music-player" in page and "data-music-audio" in page, f"{language} shared Control lacks the music player")
    require("autoplay" not in page.lower(), f"{language} build enables audio autoplay")
    require("data-music-track" not in page, f"{language} build publishes a fabricated track")
    expected = "曲库仍在准备中" if language == "zh" else "The music library is still being curated."
    require(expected in page, f"{language} build lacks the approved empty-library state")


if __name__ == "__main__":
    check_sources()
    check_built("zh")
    check_built("en")
    print("Global music system checks passed.")
