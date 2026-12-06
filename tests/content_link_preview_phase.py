from __future__ import annotations

import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_sources() -> None:
    layout = (ROOT / "src/layouts/BaseLayout.astro").read_text(encoding="utf-8")
    component = (ROOT / "src/components/ContentLinkPreview.astro").read_text(encoding="utf-8")
    script = (ROOT / "src/scripts/content-link-preview.ts").read_text(encoding="utf-8")
    endpoint = (ROOT / "src/pages/[lang]/command-index.json.ts").read_text(encoding="utf-8")
    guide = (ROOT / "docs/content-link-preview-maintenance.zh-CN.md").read_text(encoding="utf-8")

    require("<ContentLinkPreview language={language} />" in layout, "BaseLayout lacks the shared content preview")
    require('role="tooltip"' in component and "aria-hidden=\"true\"" in component, "Content preview lacks tooltip semantics")
    require("summary: record.summary" in endpoint, "Command index does not expose public summaries")
    for marker in ("main a[href]", "destination.origin !== window.location.origin", "data-no-link-preview", "aria-describedby"):
        require(marker in script, f"Content preview source lacks {marker}")
    require("(hover: hover)" in script and "(pointer: fine)" in script and "min-width: 981px" in script, "Content preview is not desktop-only")
    index_loader = (ROOT / "src/scripts/content-index.ts").read_text(encoding="utf-8")
    require("loadContentIndex(endpoint)" in script and "fetch(endpoint" in index_loader and "isCommandIndexRecord" in index_loader, "Content preview does not validate the shared public index")
    for marker in ("不向第三方请求数据", "不写入 Cookie", "索引读取失败时静默保留原生链接"):
        require(marker in guide, f"Content preview guide lacks {marker}")


def check_built() -> None:
    for language, label in (("zh", "公开记录"), ("en", "Public record")):
        page = (ROOT / f"dist/{language}/projects/index.html").read_text(encoding="utf-8")
        index = json.loads((ROOT / f"dist/{language}/command-index.json").read_text(encoding="utf-8"))
        require("data-content-link-preview" in page and label in page, f"{language} pages lack the shared preview shell")
        require(index and all(isinstance(record.get("summary"), str) and record["summary"] for record in index), f"{language} preview index lacks summaries")
        require(all(record["href"].startswith(f"/{language}/") for record in index), f"{language} preview index crosses language boundaries")
        require(not any("system-check" in record["href"] for record in index), f"{language} preview index exposes a private fixture")


if __name__ == "__main__":
    check_sources()
    check_built()
    print("Desktop content-link preview checks passed.")
