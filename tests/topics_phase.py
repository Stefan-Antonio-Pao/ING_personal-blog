from __future__ import annotations

import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def topic_keys() -> tuple[str, ...]:
    source = (ROOT / "src/data/topics.ts").read_text(encoding="utf-8")
    block = source.split("export const topicKeys = [", 1)[1].split("] as const", 1)[0]
    return tuple(re.findall(r"'([a-z0-9-]+)'", block))


def frontmatter(path: Path) -> str:
    source = path.read_text(encoding="utf-8")
    return source.split("---", 2)[1]


def frontmatter_topics(path: Path) -> tuple[str, ...]:
    metadata = frontmatter(path)
    match = re.search(r"^topics:\s*\[([^\]]*)\]", metadata, flags=re.MULTILINE)
    require(match is not None, f"{path.relative_to(ROOT)} lacks shared topics")
    return tuple(item.strip().strip("'\"") for item in match.group(1).split(",") if item.strip())


def check_source() -> None:
    keys = topic_keys()
    require(len(keys) == len(set(keys)) >= 8, "Topic registry is missing or contains duplicate keys")

    schema = (ROOT / "src/content.config.ts").read_text(encoding="utf-8")
    require("z.enum(topicKeys)" in schema and schema.count("topics: sharedTopics") == 6, "All public content collections do not share the canonical topic schema")

    control_routes = (ROOT / "src/data/control-routes.ts").read_text(encoding="utf-8")
    for route in ("topics", "timeline", "contact"):
        require(f"path: '/{route}/'" in control_routes, f"Control sidebar register lacks the {route} route")

    archive = (ROOT / "src/lib/archive.ts").read_text(encoding="utf-8")
    require("| 'lab'" in archive and "getLocalizedLab" in archive, "Topic relations omit public Lab records")
    require("topicKeys:" in archive and "topicLabels" in archive, "Archive records do not expose canonical topic keys")

    for relative in (
        "src/components/TopicsRoom.astro",
        "src/components/TopicRoom.astro",
        "src/pages/[lang]/topics/index.astro",
        "src/pages/[lang]/topics/[slug].astro",
        "src/scripts/topic-graph.ts",
        "src/styles/topics.css",
    ):
        require((ROOT / relative).exists(), f"Missing topic surface: {relative}")

    definitions = (ROOT / "src/data/topics.ts").read_text(encoding="utf-8")
    require(
        len(re.findall(r"domain:\s*'(?:care|learning|creation|systems)'", definitions)) == len(keys)
        and len(re.findall(r"position:\s*\{\s*x:\s*\d+,\s*y:\s*\d+\s*\}", definitions)) == len(keys),
        "Each topic requires a domain and stable graph position",
    )
    topics_room = (ROOT / "src/components/TopicsRoom.astro").read_text(encoding="utf-8")
    graph_script = (ROOT / "src/scripts/topic-graph.ts").read_text(encoding="utf-8")
    graph_styles = (ROOT / "src/styles/topics.css").read_text(encoding="utf-8")
    for marker in ("data-topics-atlas", 'data-topic-view="list"', 'data-topic-view="graph"', "data-topic-graph-canvas", "data-graph-zoom", "data-topic-node"):
        require(marker in topics_room, f"Topics index lacks graph contract: {marker}")
    for marker in ("ResizeObserver", "ArrowLeft", "setZoom", "selectNode", "Math.min(1.25", "Math.max(.85"):
        require(marker in graph_script, f"Topic graph behavior lacks {marker}")
    require("@media(max-width:760px)" in graph_styles and '.topics-view-switch [data-topic-view="graph"]' in graph_styles, "Mobile Topics does not keep the list-first contract")

    project_page = (ROOT / "src/pages/[lang]/projects/[slug].astro").read_text(encoding="utf-8")
    writing_page = (ROOT / "src/pages/[lang]/writing/[slug].astro").read_text(encoding="utf-8")
    require("project-topic-links" in project_page and "topicHref" in project_page, "Project dossiers lack topic backlinks")
    require("writing-topic-links" in writing_page and "topicHref" in writing_page, "Writing records lack topic backlinks")

    allowed = set(keys)
    content_files = [
        *ROOT.glob("src/content/projects/*/*.md"),
        *ROOT.glob("src/content/writing/*/*.md"),
        *ROOT.glob("src/content/gallery/*/*.md"),
        *ROOT.glob("src/content/library/*/*.md"),
        *ROOT.glob("src/content/lab/*/*.md"),
        *ROOT.glob("src/content/changelog/*/*.md"),
    ]
    require(content_files, "No topic-aware content files were found")
    for path in content_files:
        values = frontmatter_topics(path)
        require(set(values) <= allowed, f"{path.relative_to(ROOT)} uses a topic outside the canonical registry")

    for collection in ("projects", "writing", "lab", "changelog"):
        zh = {path.stem: frontmatter_topics(path) for path in ROOT.glob(f"src/content/{collection}/zh/*.md")}
        en = {path.stem: frontmatter_topics(path) for path in ROOT.glob(f"src/content/{collection}/en/*.md")}
        require(zh.keys() == en.keys(), f"{collection} bilingual files are not paired")
        for slug in zh:
            require(zh[slug] == en[slug], f"{collection}/{slug} uses different topic keys between languages")


def check_build() -> None:
    keys = topic_keys()
    for language in ("zh", "en"):
        index = (ROOT / f"dist/{language}/topics/index.html").read_text(encoding="utf-8")
        require("data-topics-room" in index, f"{language} Topics index lacks its room")
        require('class="archive-header room-header site-header"' in index, f"{language} Topics index does not use the shared header")
        require(f'href="/{language}/timeline/"' in index and f'href="/{language}/contact/"' in index, f"{language} Topics Control omits Timeline or Contact")
        require(index.count("data-topic-node=") == len(keys), f"{language} knowledge constellation does not render every topic node")
        require("data-topic-graph-canvas" in index and 'data-topic-view-panel="graph"' in index, f"{language} Topics lacks the enhanced constellation")
        require('data-topic-view-panel="list"' in index and 'aria-pressed="true"' in index, f"{language} Topics does not preserve the default accessible list")

        for key in keys:
            page_path = ROOT / f"dist/{language}/topics/{key}/index.html"
            require(page_path.exists(), f"{language} topic route was not built: {key}")
            page = page_path.read_text(encoding="utf-8")
            require(f'data-topic-key="{key}"' in page, f"{language}/{key} does not identify its canonical topic")
            require("topic-records" in page and "control-center__routes-grid" in page, f"{language}/{key} lacks records or shared Control")

        cursed = (ROOT / f"dist/{language}/projects/cursed-canvas/index.html").read_text(encoding="utf-8")
        require(f'href="/{language}/topics/game-design/"' in cursed, f"{language} Cursed Canvas lacks its Game Design backlink")
        interaction = (ROOT / f"dist/{language}/topics/interaction-design/index.html").read_text(encoding="utf-8")
        require(f'href="/{language}/lab/#easing-observatory"' in interaction, f"{language} Interaction Design topic omits the Lab record")

    sitemap = (ROOT / "dist/sitemap.xml").read_text(encoding="utf-8")
    require("/zh/topics/</loc>" in sitemap and "/en/topics/game-design/</loc>" in sitemap, "Sitemap omits topic discovery routes")


if __name__ == "__main__":
    check_source()
    check_build()
    print("Topics, backlinks, and Control route checks passed.")
