from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def read(path: Path | str) -> str:
    target = path if isinstance(path, Path) else ROOT / path
    return target.read_text(encoding="utf-8")


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_source() -> None:
    layout = read("src/layouts/BaseLayout.astro")
    styles = read("src/styles/global.css")
    terms = read("docs/website-redesign-terminology-review.zh-CN.md")
    guide = read("docs/accessibility-compatibility-maintenance.zh-CN.md")

    require('class="skip-link sr-only archive-action"' in layout, "BaseLayout lacks the shared Skip Link")
    require('href="#main-content"' in layout, "Skip Link does not target the canonical main content")
    require("'跳至正文' : 'Skip to content'" in layout, "Skip Link labels are not bilingual")
    require("position:fixed" in layout and "z-index:1000" in layout, "Focused Skip Link cannot clear page chrome")
    require(".sr-only:not(:focus):not(:active)" in styles, "Screen-reader-only helper does not release focused controls")
    require(".sr-only,\n" not in styles, "Screen-reader-only helper still hides focused controls unconditionally")

    main_sources = (
        "src/components/ArchiveExperience.astro",
        "src/components/ArchiveRoom.astro",
        "src/components/ProfileRoom.astro",
        "src/components/ContactRoom.astro",
        "src/components/ResearchRoom.astro",
        "src/components/NowRoom.astro",
        "src/components/WritingRoom.astro",
        "src/components/TimelineRoom.astro",
        "src/components/ChangelogRoom.astro",
        "src/components/PrivacyRoom.astro",
        "src/components/LibraryRoom.astro",
        "src/components/TopicRoom.astro",
        "src/components/LabRoom.astro",
        "src/components/ColophonRoom.astro",
        "src/components/ProjectsRoom.astro",
        "src/components/TopicsRoom.astro",
        "src/components/GalleryRoom.astro",
        "src/pages/[lang]/writing/[slug].astro",
        "src/pages/[lang]/projects/[slug].astro",
        "src/pages/[lang]/gallery/[slug].astro",
        "src/pages/404.astro",
    )
    for source in main_sources:
        page = read(source)
        require(page.count('id="main-content"') == 1, f"{source} lacks exactly one main-content anchor")
        require('<main' in page and 'tabindex="-1"' in page, f"{source} main content cannot receive skip focus")

    for marker in ("无 JavaScript 时仍能使用", "每页只有一个主内容锚点", "不应推动正文"):
        require(marker in guide, f"Accessibility guide lacks: {marker}")
    require("| `skip-link` | 跳至正文 | Skip to content |" in terms, "Terminology table lacks the Skip Link term")


def check_built() -> None:
    localized_pages = [
        path
        for language in ("zh", "en")
        for path in (ROOT / "dist" / language).rglob("*.html")
    ]
    require(localized_pages, "No localized HTML pages were built")
    for path in [*localized_pages, ROOT / "dist/404.html"]:
        page = read(path)
        relative = path.relative_to(ROOT)
        language = "en" if "/en/" in f"/{relative.as_posix()}" else "zh"
        label = "Skip to content" if language == "en" else "跳至正文"
        require(page.count('class="skip-link sr-only archive-action"') == 1, f"{relative} lacks one Skip Link")
        require(page.count('href="#main-content"') == 1, f"{relative} has an invalid Skip Link target")
        require(page.count('id="main-content"') == 1, f"{relative} lacks exactly one built main-content anchor")
        require(label in page, f"{relative} lacks the localized Skip Link label")
        require(page.index('href="#main-content"') < page.index('id="main-content"'), f"{relative} renders Skip Link after main content")


if __name__ == "__main__":
    check_source()
    check_built()
    print("Skip Link accessibility checks passed.")
