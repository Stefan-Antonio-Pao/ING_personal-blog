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
    for marker in (
        "const writingRevision = z.object",
        "revisions: z.array(writingRevision).default([])",
        "Writing revisions must use strictly ascending dates",
        "Writing revisions cannot predate publication",
        "Writing updatedAt must match the latest revision date",
        "Revised published writing requires a public revision record",
    ):
        require(marker in config, f"Writing revision schema lacks: {marker}")
    require("assertWritingParity" in library, "Writing bilingual parity guard is missing")
    require("revisionDates: entry.data.revisions.map" in library, "Writing parity does not compare revision dates")
    require("assertWritingParity(allEntries)" in library, "Writing index does not execute the parity guard")
    zh_fixture = read("src/content/writing/zh/writing-system-check.md")
    en_fixture = read("src/content/writing/en/writing-system-check.md")
    require("revisions:" in zh_fixture and "revisions:" in en_fixture, "Private bilingual revision fixture is missing")
    require("publicationStatus: draft" in zh_fixture and "disclosure: private" in zh_fixture, "Revision fixture can leak publicly")


def check_public_ui() -> None:
    copy = read("src/i18n/writing.ts")
    index = read("src/components/WritingRoom.astro")
    detail = read("src/pages/[lang]/writing/[slug].astro")
    for marker in ("修订记录", "Revision history", "修订于", "Revised"):
        require(marker in copy, f"Revision copy lacks: {marker}")
    require("data-writing-updated" in index, "Writing index does not distinguish revised content")
    require("writing-revisions" in detail and "revision.summary" in detail, "Writing detail lacks public revision records")
    require("assertWritingParity(allEntries)" in detail, "Writing detail routes do not execute the parity guard")
    require(".writing-revisions" in detail, "Revision history lacks the established Writing-room layout")


def check_studio_and_authoring() -> None:
    app = read("studio/src/App.tsx")
    component = read("studio/src/WritingRevisionEditor.tsx")
    server = read("studio/server.mjs")
    types = read("studio/src/types.ts")
    guide = read("docs/writing-authoring-guide.zh-CN.md")
    studio_guide = read("docs/archive-studio-local-guide.zh-CN.md")

    require("WritingRevisionEditor" in app, "Studio does not mount the revision editor")
    require("descriptor.key === 'revisions'" in app and "updateFrontmatter(frontmatter, 'updatedAt', latestDate)" in app, "Studio does not synchronize updatedAt")
    require("data-writing-revision-editor" in component, "Studio revision editor hook is missing")
    require("'revisions'" in types, "Studio metadata type does not include revisions")
    require("field('revisions', '公开修订', 'Public revisions', 'revisions')" in server, "Studio session does not expose revisions")
    require("validateWritingPair" in server and "revision dates" in server, "Studio save does not enforce bilingual revision parity")
    require("不等同于 Git 提交" in guide and "日期严格正序" in guide, "Writing guide does not define public revision boundaries")
    require("公开修订编辑" in studio_guide, "Studio guide does not document revision editing")

    for path in (
        "docs/templates/writing.zh.md",
        "docs/templates/writing.en.md",
        "docs/templates/note.zh.md",
        "docs/templates/note.en.md",
        "docs/templates/interactive-writing.zh.mdx",
        "docs/templates/interactive-writing.en.mdx",
    ):
        require("revisions: []" in read(path), f"{path} lacks a safe empty revision list")


if __name__ == "__main__":
    check_content_model()
    check_public_ui()
    check_studio_and_authoring()
    print("Writing revision history checks passed.")
