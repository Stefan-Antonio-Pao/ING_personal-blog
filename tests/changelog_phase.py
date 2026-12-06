from __future__ import annotations

import re
import xml.etree.ElementTree as ET
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def check_content_model() -> None:
    config = read("src/content.config.ts")
    require("const changelog = defineCollection" in config, "Changelog collection is missing")
    for field in ("translationKey", "milestone", "stage", "recordedAt", "highlights", "related", "publicationStatus", "disclosure"):
        require(field in config, f"Changelog schema lacks {field}")

    keys: dict[str, set[str]] = {}
    for language in ("zh", "en"):
        entries = sorted((ROOT / f"src/content/changelog/{language}").glob("*.md"))
        require(len(entries) == 11, f"{language} changelog should contain eleven public milestones")
        for entry in entries:
            source = entry.read_text(encoding="utf-8")
            require("publicationStatus: published" in source and "disclosure: public" in source, f"{entry.name} is not public")
            marker = next(line for line in source.splitlines() if line.startswith("translationKey:"))
            key = marker.split(":", 1)[1].strip()
            keys.setdefault(key, set()).add(language)
    require(all(languages == {"zh", "en"} for languages in keys.values()), "Changelog translation pairing is incomplete")


def check_pages() -> None:
    for language, title in (("zh", "演化记录"), ("en", "Changelog")):
        page = read(f"dist/{language}/changelog/index.html")
        require(title in page, f"{language} changelog title is missing")
        entry_count = len(re.findall(r'<li\s+id="[^"]+"\s+data-changelog-entry(?:\s|>)', page))
        require(entry_count == 11, f"{language} changelog entry count is wrong")
        for stage in ("experience", "content", "services", "release"):
            require(f'data-stage="{stage}"' in page, f"{language} changelog lacks {stage}")
        for marker in ("data-changelog-filter", "data-changelog-count", "data-changelog-empty", "URLSearchParams", "replaceState"):
            require(marker in page, f"{language} changelog lacks {marker}")
        require("data-inner-interaction" in page and "data-responsive-glass" in page, f"{language} changelog lacks shared interaction")
        require("prefers-reduced-motion: reduce" in read("src/styles/changelog.css"), "Changelog lacks reduced-motion handling")

    zh = read("dist/zh/changelog/index.html")
    en = read("dist/en/changelog/index.html")
    require("视觉原型确立" in zh and "制作说明与公开资产台账上线" in zh and "本地双语编辑流程建立" in zh and "主题索引与内容反向入口上线" in zh and "知识星图加入主题索引" in zh and "全局命令面板接入公开档案" in zh and "写作笔记状态与公开修订记录上线" in zh and "笔记引用与关联记录上线" in zh, "Chinese milestones are incomplete")
    require("Visual prototype established" in en and "Colophon and public asset register published" in en and "Local bilingual editing workflow established" in en and "Topic index and content backlinks published" in en and "Knowledge constellation added to Topics" in en and "Global command palette connected to the public archive" in en and "Note status and public writing revisions published" in en and "Note sources and explicit links published" in en, "English milestones are incomplete")


def check_discovery_integration() -> None:
    for language in ("zh", "en"):
        archive = read(f"dist/{language}/archive/index.html")
        search = read(f"dist/{language}/search/index.html")
        home = read(f"dist/{language}/index.html")
        require('data-kind="changelog"' in archive and 'data-kind="changelog"' in search, f"{language} discovery lacks changelog records")
        require(f'/{language}/changelog/' in home, f"{language} home lacks the changelog route")

        feed = ET.fromstring(read(f"dist/{language}/feed.xml"))
        items = feed.findall("channel/item")
        require(len(items) == 20, f"{language} feed should contain eight projects, one lab record, and eleven changelog records")
        require(any("/changelog/#" in (item.findtext("link") or "") for item in items), f"{language} feed lacks changelog links")

    sitemap = read("dist/sitemap.xml")
    require("/zh/changelog/" in sitemap and "/en/changelog/" in sitemap, "Sitemap lacks bilingual changelog routes")
    terminology = read("docs/website-redesign-terminology-review.zh-CN.md")
    require("`/[lang]/changelog`" in terminology and "演化记录" in terminology, "Changelog terminology is missing")
    guide = read("docs/changelog-authoring-guide.zh-CN.md")
    for marker in ("translationKey", "foundation / experience / content / services / release", "总览、搜索与 RSS"):
        require(marker in guide, f"Changelog guide lacks {marker}")


if __name__ == "__main__":
    check_content_model()
    check_pages()
    check_discovery_integration()
    print("Changelog content, interaction, and discovery checks passed.")
