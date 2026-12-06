from __future__ import annotations

import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_now(language: str) -> None:
    now_data = json.loads((ROOT / "src/data/now.json").read_text(encoding="utf-8"))
    page = (ROOT / f"dist/{language}/now/index.html").read_text(encoding="utf-8")
    require("data-now-room" in page, f"{language} Now still uses the generic placeholder room")
    require(page.count("data-now-signal=") == 3, f"{language} Now must expose learning, building, and reading")
    require(f'datetime="{now_data["updatedIso"]}"' in page, f"{language} Now lacks an explicit update date")
    require("data-inner-interaction" in page, f"{language} Now lacks the shared cursor layer")
    require(page.count("data-responsive-glass") >= 5, f"{language} Now has not adopted responsive glass")
    require(f'/{language}/projects/community-clinic-registration/' in page, f"{language} Now lacks its clinic project link")
    require(f'/{language}/projects/autism-music-box/' in page, f"{language} Now lacks its music-box project link")


def check_timeline(language: str) -> None:
    timeline_data = json.loads((ROOT / "src/data/timeline.json").read_text(encoding="utf-8"))
    page = (ROOT / f"dist/{language}/timeline/index.html").read_text(encoding="utf-8")
    require("data-timeline-room" in page, f"{language} Timeline still uses the generic placeholder room")
    require(page.count("data-timeline-filter=") == 5, f"{language} Timeline filter set is incomplete")
    require('data-timeline-scale="detail"' in page, f"{language} Timeline does not default to complete detail reading")
    require(page.count("data-timeline-scale-mode=") == 2, f"{language} Timeline lacks the two semantic reading scales")
    require(page.count("<li data-timeline-entry") == len(timeline_data["entries"]), f"{language} Timeline must render all selected coordinates")
    for category in ("site", "projects", "learning", "roles"):
        require(f'data-timeline-category="{category}"' in page, f"{language} Timeline lacks {category} records")
    require("data-inner-interaction" in page, f"{language} Timeline lacks the shared cursor layer")
    require(page.count("data-responsive-glass") >= 8, f"{language} Timeline has not adopted responsive glass")
    require(f'/{language}/projects/dive-into-web/' in page, f"{language} Timeline lacks its related project link")
    if language == "zh":
        require(">阅读尺度<" in page and ">全景<" in page and ">详读<" in page, "Chinese Timeline scale controls are not localized")
    else:
        require(">Reading scale<" in page and ">Overview<" in page and ">Detail<" in page, "English Timeline scale controls are not localized")


def check_entry_points(language: str) -> None:
    home = (ROOT / f"dist/{language}/index.html").read_text(encoding="utf-8")
    profile = (ROOT / f"dist/{language}/profile/index.html").read_text(encoding="utf-8")
    require(f'href="/{language}/now/"' in home, f"{language} home does not lead to Now")
    require(f'href="/{language}/timeline/"' in profile, f"{language} Profile does not lead to Timeline")


def check_sources() -> None:
    generic_path = ROOT / "src/pages/[lang]/[room].astro"
    if generic_path.exists():
        room_union = generic_path.read_text(encoding="utf-8").split("type Room =", 1)[1].split(";", 1)[0]
        require("'now'" not in room_union and "'timeline'" not in room_union, "Generic route still owns Now or Timeline")

    timeline = (ROOT / "src/components/TimelineRoom.astro").read_text(encoding="utf-8")
    require("profileCopy[language].timeline" in timeline, "Timeline facts are duplicated instead of shared with Profile")
    require("aria-pressed" in timeline and "aria-live" in timeline, "Timeline filtering lacks accessible state")
    require("data-timeline-scale-control" in timeline and "data-timeline-scale-mode" in timeline, "Timeline lacks its semantic scale control")
    require("desktopScale.matches ? scale : 'detail'" in timeline, "Timeline does not enforce full detail reading below the desktop breakpoint")
    require("room.dataset.timelineScale = activeScale" in timeline, "Timeline scale state is not applied to the room")
    require("localStorage" not in timeline and "sessionStorage" not in timeline, "Timeline scale is persisted despite the maintenance contract")
    require('@media (max-width: 980px)' in timeline and ".timeline-scale" in timeline, "Timeline scale lacks its narrow-screen removal")
    require("@media (prefers-reduced-motion: reduce)" in timeline, "Timeline scale lacks its reduced-motion state")
    require('@media print' in timeline and 'data-timeline-detail' in timeline, "Timeline overview can omit details from print")

    profile_source = (ROOT / "src/i18n/profile.ts").read_text(encoding="utf-8")
    timeline_source = (ROOT / "src/i18n/timeline.ts").read_text(encoding="utf-8")
    require("../data/timeline.json" in profile_source, "Profile does not use the structured Timeline source")
    require("../data/timeline.json" in timeline_source, "Timeline interface does not use the structured range source")
    timeline_data = json.loads((ROOT / "src/data/timeline.json").read_text(encoding="utf-8"))
    require(timeline_data["version"] == 1, "Timeline structured data version is invalid")
    require(len({entry["id"] for entry in timeline_data["entries"]}) == len(timeline_data["entries"]), "Timeline entry IDs are not unique")
    require([entry["sortDate"] for entry in timeline_data["entries"]] == sorted((entry["sortDate"] for entry in timeline_data["entries"]), reverse=True), "Timeline entries are not ordered newest first")
    require(all(entry["category"] in {"site", "projects", "learning", "roles"} for entry in timeline_data["entries"]), "Timeline contains an invalid category")
    require(all(entry["zh"]["title"] and entry["en"]["title"] for entry in timeline_data["entries"]), "Timeline contains an incomplete bilingual coordinate")

    now_source = (ROOT / "src/i18n/now.ts").read_text(encoding="utf-8")
    ui_source = (ROOT / "src/i18n/ui.ts").read_text(encoding="utf-8")
    require("../data/now.json" in now_source, "Now public page does not use the structured data source")
    require("../data/now.json" in ui_source, "Home Now summary is duplicated instead of derived from the structured data source")
    data = json.loads((ROOT / "src/data/now.json").read_text(encoding="utf-8"))
    require(data["version"] == 1, "Now structured data version is invalid")
    require([section["key"] for section in data["zh"]["sections"]] == ["learning", "building", "reading"], "Chinese Now section order changed")
    require([section["key"] for section in data["en"]["sections"]] == ["learning", "building", "reading"], "English Now section order changed")
    for zh_section, en_section in zip(data["zh"]["sections"], data["en"]["sections"], strict=True):
        require(len(zh_section["entries"]) == len(en_section["entries"]), f"{zh_section['key']} bilingual entry counts differ")
        require([entry.get("href") for entry in zh_section["entries"]] == [entry.get("href") for entry in en_section["entries"]], f"{zh_section['key']} bilingual links differ")

    styles = (ROOT / "src/styles/now-timeline.css").read_text(encoding="utf-8")
    require("@media (max-width:980px)" in styles and "@media (max-width:620px)" in styles, "Now and Timeline lack responsive layouts")
    require("prefers-reduced-motion" in styles, "Now and Timeline lack reduced-motion handling")


if __name__ == "__main__":
    check_now("zh")
    check_now("en")
    check_timeline("zh")
    check_timeline("en")
    check_entry_points("zh")
    check_entry_points("en")
    check_sources()
    print("Now and Timeline Phase C checks passed.")
