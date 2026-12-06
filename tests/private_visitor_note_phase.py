from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def check_sources() -> None:
    proposal = read("docs/website-redesign-proposal.zh-CN.md")
    design_brief = read("docs/website-redesign-design-brief-v2.zh-CN.md")
    contact = read("src/components/ContactRoom.astro")
    now = read("src/components/NowRoom.astro")
    archive = read("src/components/ArchiveExperience.astro")
    service = read("server/contact_service.py")

    require("├── /guestbook" not in proposal, "The retired public Guestbook route remains in the proposal")
    require("不建立独立 Guestbook 路由" in design_brief, "The private-note boundary is missing from the design brief")
    require(contact.count("data-contact-mode-button=") == 2, "Contact lacks the two explicit message modes")
    require("data-contact-form-mode=\"letter\"" in contact, "Contact does not default to a full message")
    require("message.maxLength = 360" in contact and "message.maxLength = 4000" in contact, "Private-note and full-message limits are not distinct")
    require("currentMode === 'note' ? 'personal-message'" in contact, "Private Note does not reuse the canonical personal-message topic")
    require("topicSelect.disabled = true" in contact, "Private Note does not lock its canonical topic")
    require("localStorage" not in contact and "sessionStorage" not in contact, "Contact mode is persisted in browser storage")
    require("?topic=personal-message&mode=note" in now, "Now lacks the direct Private Note entry")
    require("完整来信或私密短笺" in archive and "Full message or private note" in archive, "The main hall does not disclose both contact formats")
    require('"personal-message"' in service and "visitor-note" not in service, "Private Note introduced a parallel service topic")


def check_built(language: str) -> None:
    contact = read(f"dist/{language}/contact/index.html")
    now = read(f"dist/{language}/now/index.html")
    home = read(f"dist/{language}/index.html")

    require(contact.count("data-contact-mode-button=") == 2, f"{language} Contact lacks the two message modes")
    require('data-contact-form-mode="letter"' in contact, f"{language} Contact does not render the complete-message default")
    require('data-contact-note-success=' in contact, f"{language} Contact lacks private-note feedback")
    require("personal-message" in contact and 'maxlength="4000"' in contact, f"{language} Contact lost its canonical form contract")
    require(f'/{language}/contact/?topic=personal-message&amp;mode=note' in now, f"{language} Now lacks the Private Note route")
    if language == "zh":
        for label in ("完整来信", "私密短笺", "20–360 字符 · 不公开展示", "留下一张私密短笺"):
            require(label in contact or label in now or label in home, f"Chinese Private Note lacks localized label: {label}")
    else:
        for label in ("Full Message", "Private Note", "20–360 characters · never displayed publicly", "Leave a private note"):
            require(label in contact or label in now or label in home, f"English Private Note lacks localized label: {label}")


if __name__ == "__main__":
    check_sources()
    check_built("zh")
    check_built("en")
    require(not (ROOT / "src/pages/[lang]/guestbook").exists(), "A public Guestbook route was created")
    print("Private visitor-note checks passed.")
