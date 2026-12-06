from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def check_schema_and_public_ui() -> None:
    config = read("src/content.config.ts")
    copy = read("src/i18n/writing.ts")
    index = read("src/components/WritingRoom.astro")
    detail = read("src/pages/[lang]/writing/[slug].astro")

    require("maturity: z.enum(['seedling', 'growing', 'evergreen']).optional()" in config, "Writing maturity enum is missing")
    require("Writing notes require a maturity state" in config, "Notes can omit maturity")
    require("Writing maturity is limited to notes" in config, "Non-note writing can use maturity")
    for label in ("初记", "修订中", "稳定", "Early note", "Developing", "Stable"):
        require(label in copy, f"Missing public maturity label: {label}")
    require("data-writing-maturity" in index, "Writing index does not expose note maturity")
    require("data-writing-maturity" in detail, "Writing detail does not expose note maturity")
    require("entry.data.kind === 'note'" in index and "entry.data.kind === 'note'" in detail, "Maturity rendering is not limited to notes")


def check_studio_and_templates() -> None:
    server = read("studio/server.mjs")
    app = read("studio/src/App.tsx")
    types = read("studio/src/types.ts")
    guide = read("docs/writing-authoring-guide.zh-CN.md")
    terminology = read("docs/website-redesign-terminology-review.zh-CN.md")
    generic_zh = read("docs/templates/writing.zh.md")
    generic_en = read("docs/templates/writing.en.md")
    note_zh = read("docs/templates/note.zh.md")
    note_en = read("docs/templates/note.en.md")

    require("visibleWhen: { key: 'kind', equals: 'note' }" in server, "Studio maturity field is not note-only")
    require("descriptor.visibleWhen" in app, "Studio does not honor conditional metadata fields")
    require("visibleWhen?:" in types, "Studio conditional-field type is missing")
    require("maturity:" not in generic_zh and "maturity:" not in generic_en, "Generic writing templates should not carry note maturity")
    for template in (note_zh, note_en):
        require("kind: note" in template, "Note template has the wrong writing kind")
        require("maturity: seedling" in template, "Note template lacks its initial maturity")
        require("publicationStatus: draft" in template, "Note template must start as a draft")
    require("成熟度不是质量评分" in guide, "Authoring guide does not explain the maturity boundary")
    require("初记 | Early note" in terminology, "Terminology review lacks the public note labels")


if __name__ == "__main__":
    check_schema_and_public_ui()
    check_studio_and_templates()
    print("Writing maturity checks passed.")
