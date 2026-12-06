from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def check_content_model() -> None:
    config = read("src/content.config.ts")
    library = read("src/lib/writing.ts")
    archive = read("src/lib/archive.ts")
    for marker in (
        "const writingSource = z.object",
        "aliases: z.array(z.string().min(1)).default([])",
        "related: z.array",
        "sources: z.array(writingSource).default([])",
        "Writing aliases, relations, and sources are limited to notes",
        "Writing notes cannot relate to themselves",
        "Writing note source URLs must be unique",
    ):
        require(marker in config, f"Writing note schema lacks: {marker}")
    require("assertWritingRelations" in library, "Writing note relation resolver is missing")
    require("Writing note relation must resolve to a bilingual note pair" in library, "Writing relation targets are not checked")
    require("related: entry.data.related" in library and "sourceUrls: entry.data.sources.map" in library, "Writing bilingual parity omits note relations or source URLs")
    require("...entry.data.aliases" in archive, "Archive search does not index note aliases")

    for language in ("zh", "en"):
        alpha = read(f"src/content/writing/{language}/note-network-alpha-system-check.md")
        beta = read(f"src/content/writing/{language}/note-network-beta-system-check.md")
        require("publicationStatus: draft" in alpha and "disclosure: private" in alpha, "Note-network fixture can leak publicly")
        require("related: [note-network-beta-system-check]" in alpha, "Note-network fixture lacks an explicit relation")
        require("sources:" in alpha and "https://example.com/note-network-source" in alpha, "Note-network fixture lacks a source")
        require("kind: note" in beta and "related: []" in beta, "Note-network target fixture is invalid")


def check_public_ui() -> None:
    copy = read("src/i18n/writing.ts")
    detail = read("src/pages/[lang]/writing/[slug].astro")
    for marker in ("别名", "引用来源", "相关笔记", "链接至此", "Aliases", "Sources", "Related notes", "Links here"):
        require(marker in copy, f"Writing note-network copy lacks: {marker}")
    for marker in (
        "data-writing-aliases",
        "writing-note-network",
        "entry.data.sources.map",
        "explicitRelated",
        "backlinks",
        "candidate.data.related.includes",
    ):
        require(marker in detail, f"Writing note detail lacks: {marker}")
    require("!explicitKeys.has" in detail, "Generic topic recommendations can duplicate explicit note relations")
    require("assertWritingRelations(allEntries)" in detail, "Writing routes do not validate note relations")
    require(".writing-note-network" in detail, "Note network does not use the established Writing-room layout")


def check_studio_and_authoring() -> None:
    app = read("studio/src/App.tsx")
    editor = read("studio/src/WritingSourceEditor.tsx")
    server = read("studio/server.mjs")
    types = read("studio/src/types.ts")
    guide = read("docs/writing-authoring-guide.zh-CN.md")
    studio_guide = read("docs/archive-studio-local-guide.zh-CN.md")
    terminology = read("docs/website-redesign-terminology-review.zh-CN.md")

    require("WritingSourceEditor" in app and "descriptor.type === 'sources'" in app, "Studio does not mount the source editor")
    require("data-writing-source-editor" in editor, "Studio source editor hook is missing")
    require("'sources'" in types, "Studio metadata types omit sources")
    for marker in (
        "field('aliases', '别名', 'Aliases', 'tags'",
        "field('related', '相关笔记键', 'Related note keys', 'tags'",
        "field('sources', '引用来源', 'Sources', 'sources'",
        "source URLs must be unique",
        "relations, and sources are limited to notes",
    ):
        require(marker in server, f"Studio note-network support lacks: {marker}")
    require("same type, status, dates, maturity, presentation, revision dates, relations, and source URLs" in server, "Studio pair save does not enforce note-network parity")
    require("笔记关联与来源" in guide and "`translationKey`" in guide and "HTTPS" in guide, "Writing guide does not define note-network rules")
    require("相关笔记键" in studio_guide and "来源编辑器" in studio_guide, "Studio guide does not document note-network editing")
    require("链接至此 | Links here" in terminology, "Terminology review lacks backlink naming")
    for path in ("docs/templates/note.zh.md", "docs/templates/note.en.md"):
        template = read(path)
        for marker in ("aliases: []", "related: []", "sources: []"):
            require(marker in template, f"{path} lacks {marker}")


if __name__ == "__main__":
    check_content_model()
    check_public_ui()
    check_studio_and_authoring()
    print("Writing note relations, sources, aliases, and backlinks checks passed.")
