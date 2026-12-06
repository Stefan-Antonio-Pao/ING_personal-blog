from __future__ import annotations

import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
CONTENT_ROOT = ROOT / "src/content"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def frontmatter_value(source: str, key: str) -> str:
    match = re.search(rf"^{re.escape(key)}:\s*(.+?)\s*$", source, flags=re.MULTILINE)
    return match.group(1).strip("'\"") if match else ""


def check_non_public_entries() -> None:
    built_sources = "\n".join(
        path.read_text(encoding="utf-8", errors="ignore")
        for path in (ROOT / "dist").rglob("*")
        if path.is_file() and path.suffix in {".html", ".json", ".xml"}
    )
    checked = 0
    for path in CONTENT_ROOT.rglob("*"):
        if path.suffix not in {".md", ".mdx"}:
            continue
        source = path.read_text(encoding="utf-8")
        disclosure = frontmatter_value(source, "disclosure")
        if disclosure not in {"controlled", "private"}:
            continue
        checked += 1
        translation_key = frontmatter_value(source, "translationKey")
        require(translation_key, f"{path.relative_to(ROOT)} lacks a stable translationKey")
        require(translation_key not in built_sources, f"{path.relative_to(ROOT)} leaked its translationKey into public output")
        language = frontmatter_value(source, "language")
        slug = frontmatter_value(source, "slug") or path.stem
        collection = path.relative_to(CONTENT_ROOT).parts[0]
        if collection in {"projects", "writing", "gallery"}:
            route = ROOT / "dist" / language / collection / slug / "index.html"
            require(not route.exists(), f"{path.relative_to(ROOT)} generated a public detail route")
    require(checked >= 1, "Controlled-content boundary check did not inspect any non-public entry")


def check_route_filters() -> None:
    detail_pages = {
        "projects": ROOT / "src/pages/[lang]/projects/[slug].astro",
        "writing": ROOT / "src/pages/[lang]/writing/[slug].astro",
        "gallery": ROOT / "src/pages/[lang]/gallery/[slug].astro",
    }
    for collection, path in detail_pages.items():
        source = path.read_text(encoding="utf-8")
        require("disclosure === 'public'" in source, f"{collection} detail routes do not require public disclosure")


if __name__ == "__main__":
    check_non_public_entries()
    check_route_filters()
    print("Controlled-content boundary checks passed.")
