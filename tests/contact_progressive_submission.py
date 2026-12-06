from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_source() -> None:
    contact = read("src/components/ContactRoom.astro")
    guide = read("docs/contact-service-deployment.zh-CN.md")

    require('<form method="post" action={endpoint}' in contact, "Contact form can fall back to an unsafe GET submission")
    require('data-contact-ready="false"' in contact, "Contact form lacks a fail-closed readiness state")
    require("<button type=\"submit\" disabled" in contact, "Contact submit is enabled before initialization")
    require("form.dataset.contactReady = 'true';" in contact, "Contact form never declares successful initialization")
    require("form.dataset.contactReady = 'true';\n    submit.disabled = false;" in contact, "Contact submit opens before initialization completes")
    require("const request = new AbortController();" in contact, "Contact requests cannot be cancelled")
    require("window.setTimeout(() => request.abort(), 15000)" in contact, "Contact requests lack the documented timeout")
    require("signal: request.signal" in contact, "Contact fetch does not use the timeout signal")
    require("window.clearTimeout(timeout);" in contact, "Contact request timeout is not released")
    require("form.reset();" in contact and contact.index("form.reset();") > contact.index("if (!response.ok)"), "Contact form can reset before acceptance")
    require("const email = 'stefanpao@outlook.com';" in contact and "href={`mailto:${email}`}" in contact, "Contact page lacks the direct-email fallback")

    for marker in (
        "禁止浏览器在脚本失效时把邮箱与正文写入当前页面的查询参数",
        "只有主题、模式、反馈和请求逻辑全部初始化成功后才开放",
        "在 15 秒后中止未完成请求",
        "只有服务确认接收后才重置表单",
    ):
        require(marker in guide, f"Contact deployment guide lacks: {marker}")


def check_built(language: str) -> None:
    contact = read(f"dist/{language}/contact/index.html")
    require('method="post"' in contact and 'action="/api/contact"' in contact, f"{language} Contact build lacks the safe native method")
    require('data-contact-ready="false"' in contact, f"{language} Contact build lacks the readiness gate")
    require('type="submit" disabled' in contact, f"{language} Contact submit is open before scripts initialize")
    require("mailto:stefanpao@outlook.com" in contact, f"{language} Contact build lacks direct email")


if __name__ == "__main__":
    check_source()
    for language in ("zh", "en"):
        check_built(language)
    print("Contact progressive submission checks passed.")
