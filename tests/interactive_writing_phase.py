from __future__ import annotations

import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_sources() -> None:
    package = (ROOT / "package.json").read_text(encoding="utf-8")
    package_lock = json.loads((ROOT / "package-lock.json").read_text(encoding="utf-8"))
    config = (ROOT / "astro.config.mjs").read_text(encoding="utf-8")
    content_config = (ROOT / "src/content.config.ts").read_text(encoding="utf-8")
    component = (ROOT / "src/components/interactive/DecisionStudy.astro").read_text(encoding="utf-8")
    guide = (ROOT / "docs/writing-authoring-guide.zh-CN.md").read_text(encoding="utf-8")
    zh_fixture = (ROOT / "src/content/writing/zh/interactive-writing-system-check.mdx").read_text(encoding="utf-8")
    en_fixture = (ROOT / "src/content/writing/en/interactive-writing-system-check.mdx").read_text(encoding="utf-8")

    require('"@astrojs/mdx"' in package, "The official Astro MDX integration is missing")
    require(package_lock["packages"]["node_modules/fast-uri"]["version"] == "3.1.4", "The audited fast-uri security fix is not locked")
    require("import mdx from '@astrojs/mdx'" in config and "integrations: [mdx()]" in config, "MDX is not enabled in Astro")
    require("**/*.{md,mdx}" in content_config, "Writing collection does not include MDX")
    for marker in (
        "data-decision-study",
        "data-decision-tab",
        "data-decision-panel",
        "role', 'tablist",
        "role', 'tabpanel",
        "aria-selected",
        "ArrowLeft",
        "ArrowRight",
        "prefers-reduced-motion:reduce",
        "@media print",
    ):
        require(marker in component, f"DecisionStudy lacks {marker}")
    require("localStorage" not in component and "sessionStorage" not in component, "DecisionStudy must not persist visitor choices")
    require("article[hidden]{display:grid!important}" in component, "Print must reveal every decision option")
    require("至少包含两个选项" in guide and "脚本不可用时全部方案按顺序显示" in guide, "Interactive authoring boundary is incomplete")
    require("不通过 Archive Studio 新建或保存" in guide, "The current Studio MDX boundary is undocumented")
    require("DecisionStudy" in zh_fixture and "DecisionStudy" in en_fixture, "Private bilingual MDX fixture is missing")
    require("publicationStatus: draft" in zh_fixture and "disclosure: private" in zh_fixture, "Chinese MDX fixture could leak publicly")
    require("publicationStatus: draft" in en_fixture and "disclosure: private" in en_fixture, "English MDX fixture could leak publicly")
    require((ROOT / "docs/templates/interactive-writing.zh.mdx").is_file(), "Chinese interactive-writing template is missing")
    require((ROOT / "docs/templates/interactive-writing.en.mdx").is_file(), "English interactive-writing template is missing")


def check_private_build() -> None:
    for language in ("zh", "en"):
        route = ROOT / f"dist/{language}/writing/interactive-writing-system-check/index.html"
        require(not route.exists(), f"{language} private MDX fixture leaked into the public build")


if __name__ == "__main__":
    check_sources()
    check_private_build()
    print("Interactive Writing checks passed.")
