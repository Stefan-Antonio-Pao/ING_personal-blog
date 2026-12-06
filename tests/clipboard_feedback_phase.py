from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_sources() -> None:
    component = (ROOT / "src/components/CopyFeedback.astro").read_text(encoding="utf-8")
    script = (ROOT / "public/scripts/copy-feedback.js").read_text(encoding="utf-8")
    layout = (ROOT / "src/layouts/BaseLayout.astro").read_text(encoding="utf-8")
    header = (ROOT / "src/components/SiteHeader.astro").read_text(encoding="utf-8")
    contact = (ROOT / "src/components/ContactRoom.astro").read_text(encoding="utf-8")
    writing = (ROOT / "src/pages/[lang]/writing/[slug].astro").read_text(encoding="utf-8")
    guide = (ROOT / "docs/clipboard-feedback-maintenance.zh-CN.md").read_text(encoding="utf-8")

    require("<CopyFeedback language={language} />" in layout, "Shared copy feedback is not mounted in BaseLayout")
    require("data-copy-page" in header and "data-copy-kind=\"page\"" in header, "Control lacks the page-link copy action")
    require("data-copy-text={email}" in contact and "data-copy-kind=\"email\"" in contact, "Contact lacks the explicit email copy action")
    require('src="/scripts/copy-feedback.js"' in component, "Copy feedback is not loaded as a shared static script")
    require(".writing-article__content pre,.project-dossier__content pre" in script, "Markdown code blocks are not enhanced")
    require("navigator.clipboard.writeText" in script and "Reflect.get(document, 'execCommand')" in script, "Clipboard fallback is incomplete")
    require("aria-live=\"polite\"" in component, "Copy feedback lacks an accessible live region")
    require("block.querySelector('code')?.textContent" in script, "Code copy can include control labels")
    require("data-reading-progress" in writing, "Writing progress was lost while adding code-copy support")
    require("不读取访客剪贴板" in guide and "不写入 Cookie" in guide, "Clipboard privacy boundary is undocumented")


def check_built_pages() -> None:
    for language, page_label, email_label in (
        ("zh", "复制页面链接", "复制邮箱"),
        ("en", "Copy page link", "Copy email"),
    ):
        home = (ROOT / f"dist/{language}/index.html").read_text(encoding="utf-8")
        contact = (ROOT / f"dist/{language}/contact/index.html").read_text(encoding="utf-8")
        require("data-copy-feedback-root" in home, f"{language} homepage lacks shared copy feedback")
        require('src="/scripts/copy-feedback.js"' in home, f"{language} homepage lacks the shared clipboard script")
        require("navigator.clipboard.writeText" not in home, f"{language} homepage inlines the clipboard program")
        require("data-copy-page" in home and page_label in home, f"{language} Control lacks localized page copy")
        require("data-copy-text=\"stefanpao@outlook.com\"" in contact, f"{language} contact email is not copyable")
        require(email_label in contact, f"{language} email copy label is not localized")


if __name__ == "__main__":
    check_sources()
    check_built_pages()
    print("Clipboard feedback checks passed.")
