from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def check_client() -> None:
    app = read("studio/src/App.tsx")
    api = read("studio/src/api.ts")
    types = read("studio/src/types.ts")
    require("templateVariants?:" in types, "Studio collection metadata cannot expose template variants")
    require("写作模板 / Writing template" in app, "Writing creation does not present a template choice")
    require("templateVariants.length > 1" in app, "Template choice is not scoped to collections with variants")
    require("createPair(collection, slug, key, templateVariant)" in app, "Writing template selection does not reach the API")
    require("templateVariant?: string" in api and "{ templateVariant }" in api, "Studio API does not send the selected template variant")


def check_server_boundary() -> None:
    server = read("studio/server.mjs")
    require("templateVariants:" in server and "{ value: 'note', label: '笔记', labelEn: 'Note' }" in server, "Studio session lacks the approved Note template")
    require("availableTemplates = new Set" in server, "Studio server does not derive a template whitelist")
    require("ensureChoice(payload.templateVariant, availableTemplates, 'template variant')" in server, "Studio server accepts arbitrary template paths")
    require("`${template}.${language}.md`" in server, "Studio does not resolve the approved bilingual template")


def check_docs_and_templates() -> None:
    guide = read("docs/archive-studio-local-guide.zh-CN.md")
    writing = read("docs/writing-authoring-guide.zh-CN.md")
    require("前端不能提交任意模板路径" in guide, "Studio guide omits the template whitelist boundary")
    require("先选择“文章”或“笔记”" in writing, "Writing guide omits Studio template selection")
    for language in ("zh", "en"):
        note = read(f"docs/templates/note.{language}.md")
        for marker in ("kind: note", "maturity: seedling", "aliases: []", "related: []", "sources: []"):
            require(marker in note, f"Note template {language} lacks {marker}")


if __name__ == "__main__":
    check_client()
    check_server_boundary()
    check_docs_and_templates()
    print("Studio Writing article/Note template selection and whitelist checks passed.")
