from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_index(language: str) -> None:
    page = (ROOT / f"dist/{language}/writing/index.html").read_text(encoding="utf-8")
    require("data-writing-room" in page, f"{language} writing index is not using WritingRoom")
    require(page.count("data-writing-filter=") == 5, f"{language} writing index must expose four types plus All")
    require("data-inner-interaction" in page, f"{language} writing index lacks the shared cursor layer")
    require("data-responsive-glass" in page, f"{language} writing filters lack responsive glass")
    require("writing-room__paper" in page, f"{language} writing index lost its paper-room identity")
    require("原型文本" not in page and "Prototype text" not in page, f"{language} writing page exposes a development placeholder")


def check_sources() -> None:
    config = (ROOT / "src/content.config.ts").read_text(encoding="utf-8")
    detail = (ROOT / "src/pages/[lang]/writing/[slug].astro").read_text(encoding="utf-8")
    guide = (ROOT / "docs/writing-authoring-guide.zh-CN.md").read_text(encoding="utf-8")
    zh_check = (ROOT / "src/content/writing/zh/writing-system-check.md").read_text(encoding="utf-8")
    en_check = (ROOT / "src/content/writing/en/writing-system-check.md").read_text(encoding="utf-8")
    require("const writing = defineCollection" in config, "Writing content collection is missing")
    require("presentation: z.enum(['standard', 'feature']).default('standard')" in config, "Writing presentation mode is not explicit and default-safe")
    require("Feature writing is limited to technical articles and essays" in config, "Feature writing kind boundary is missing")
    require("publicationStatus === 'published'" in detail, "Draft writing can leak into detail routes")
    require("data-writing-print" in detail, "Writing detail lacks a print action")
    require("data-reading-progress" in detail, "Writing detail lacks the reading progress bookmark")
    require("aria-valuenow" in detail, "Writing progress lacks accessible state")
    require("aria-current" in detail, "Writing table of contents lacks current-section state")
    require("requestAnimationFrame(updateReadingState)" in detail, "Writing progress is not frame-throttled")
    require("event.key === 'Escape'" in detail, "Hidden reading navigation lacks a keyboard recall")
    require("continueTopic" in detail, "Writing detail lacks related-topic navigation")
    require("data-feature-narrative" in detail, "Feature narrative opt-in hook is missing")
    require("data-feature-chapter" in detail, "Feature narrative chapter grouping is missing")
    require("data-chapter-link" in detail and "aria-current" in detail, "Feature chapter navigation lacks current-location state")
    require("requires at least three level-two headings" in detail, "Feature narrative does not enforce meaningful chapter structure")
    require("@media(prefers-reduced-motion:reduce)" in detail, "Feature narrative lacks reduced-motion handling")
    require("@media print" in detail and "writing-feature-drawer" in detail, "Feature narrative lacks print or mobile chapter handling")
    require("localStorage" not in detail and "sessionStorage" not in detail, "Feature reading state must not be persisted")
    require("presentation: feature" in zh_check and "presentation: feature" in en_check, "Private bilingual feature-mode fixture is missing")
    require(zh_check.count("\n## ") >= 3 and en_check.count("\n## ") >= 3, "Feature-mode fixture needs at least three chapters")
    require("presentation: standard" in guide and "presentation: feature" in guide, "Writing guide does not document both presentation modes")
    generic_path = ROOT / "src/pages/[lang]/[room].astro"
    if generic_path.exists():
        generic = generic_path.read_text(encoding="utf-8")
        require("'writing'" not in generic.split("const rooms:", 1)[1].split(";", 1)[0], "Generic placeholder route still generates Writing")
    require((ROOT / "docs/templates/writing.zh.md").is_file(), "Chinese writing template is missing")
    require((ROOT / "docs/templates/writing.en.md").is_file(), "English writing template is missing")


if __name__ == "__main__":
    check_index("zh")
    check_index("en")
    check_sources()
    print("Writing Phase B checks passed.")
