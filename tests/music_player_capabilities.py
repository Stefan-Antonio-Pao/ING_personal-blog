from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_music_capabilities() -> None:
    component = read("src/components/MusicPlayer.astro")
    controller = read("src/scripts/music-player.ts")
    guide = read("docs/music-library-maintenance.zh-CN.md")

    require('data-music-controls hidden' in component, "Music controls are visible before initialization")
    require("tracks.length === 0 ? labels.empty : labels.unavailable" in component, "Music server status does not fail closed")
    require("controls.hidden = false" in controller, "Music controls are never revealed after initialization")
    require("!playButton || !volumeInput || !controls" in controller, "Music initialization does not validate required controls")
    require("player.dataset.statusUnavailable" in controller, "Broken music controls are reported as an empty library")

    require("'mediaSession' in navigator" in controller, "Media Session capability is not checked")
    require("'MediaMetadata' in window" in controller, "Media Metadata capability is not checked independently")
    require("try { mediaSession.setActionHandler(action, handler); } catch {}" in controller, "Media actions are not isolated")
    for action in ("'play'", "'pause'", "'previoustrack'", "'nexttrack'"):
        require(f"setMediaAction({action}" in controller, f"Music player does not isolate {action}")
    require("try {\n          mediaSession.metadata = new MediaMetadata" in controller, "Media metadata errors are not isolated")

    for marker in (
        "播放、切歌、队列和音量控件只在脚本完成初始化后显示",
        "单个浏览器动作不支持时只跳过该动作",
        "不能阻止网页内的播放按钮",
        "不支持 Media Session",
    ):
        require(marker in guide, f"Music maintenance guide lacks {marker}")


if __name__ == "__main__":
    check_music_capabilities()
    print("Music player capability checks passed.")
