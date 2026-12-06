from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_source() -> None:
    layout = (ROOT / "src/layouts/BaseLayout.astro").read_text(encoding="utf-8")
    transition = (ROOT / "public/scripts/route-transitions.js").read_text(encoding="utf-8")
    accessibility = (ROOT / "docs/accessibility-compatibility-maintenance.zh-CN.md").read_text(encoding="utf-8")
    terminology = (ROOT / "docs/website-redesign-terminology-review.zh-CN.md").read_text(encoding="utf-8")

    require(layout.count("data-route-announcer") == 1, "Base layout does not provide one shared route announcer")
    for marker in ('role="status"', 'aria-live="polite"', 'aria-atomic="true"'):
        require(marker in layout, f"Route announcer lacks {marker}")
    require("当前页面：{title}" in layout and "Current page: {title}" in layout, "Route announcement is not bilingual")
    require("announceCurrentRoute" in transition, "Transition layer lacks the route announcement function")
    require("event.viewTransition.finished.finally(announceCurrentRoute)" in transition, "Route announcement does not wait for the active transition")
    require("requestAnimationFrame" in transition and "template.replace('{title}', document.title)" in transition, "Route title is not written as a separate live-region update")
    require(".focus(" not in transition, "Route announcement unexpectedly moves focus")
    require("route-announcement" in terminology, "Route announcement terminology is undocumented")
    require("## 路由变化播报" in accessibility and "普通首次加载" in accessibility, "Route announcement maintenance boundary is incomplete")


def check_build(language: str, route: str) -> None:
    page = (ROOT / f"dist/{language}/{route}/index.html").read_text(encoding="utf-8")
    require(page.count("data-route-announcer") == 1, f"{language}/{route} does not contain one route announcer")
    require('role="status" aria-live="polite" aria-atomic="true" data-route-announcer' in page, f"{language}/{route} has incomplete live-region semantics")
    template = "当前页面：{title}" if language == "zh" else "Current page: {title}"
    require(f'data-route-announcement-template="{template}"' in page, f"{language}/{route} has the wrong announcement language")
    announcer_content = page.split("data-route-announcer", 1)[1].split(">", 1)[1].split("</p>", 1)[0]
    require(not announcer_content.strip(), f"{language}/{route} pre-fills the live region")


if __name__ == "__main__":
    check_source()
    for language in ("zh", "en"):
        for route in ("archive", "projects", "writing", "gallery", "profile", "timeline", "contact"):
            check_build(language, route)
    print("Route announcement accessibility checks passed.")
