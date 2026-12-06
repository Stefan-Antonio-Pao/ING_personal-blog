from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_research(language: str) -> None:
    page = (ROOT / f"dist/{language}/research/index.html").read_text(encoding="utf-8")
    require("data-research-room" in page, f"{language} Research still uses the generic placeholder")
    require(page.count("research-direction__question") == 3, f"{language} Research must expose three factual directions")
    require(f'/{language}/projects/lumiread/' in page, f"{language} Research lacks evidence links")
    require(f'/{language}/contact/?topic=research-academic' in page, f"{language} Research lacks its contact path")
    require(f'/{language}/contact/?topic=research-academic&amp;intent=request-access' in page, f"{language} Research lacks its controlled-review request path")
    require(page.count("research-contact__actions") == 1, f"{language} Research review actions are not grouped semantically")
    require("data-inner-interaction" in page and "data-responsive-glass" in page, f"{language} Research lacks shared interaction")
    require("未公开假设" not in page and "unpublished hypotheses" not in page.lower(), f"{language} Research exposes internal publication policy")


def check_contact(language: str) -> None:
    page = (ROOT / f"dist/{language}/contact/index.html").read_text(encoding="utf-8")
    require("data-contact-room" in page, f"{language} Contact still uses the generic placeholder")
    require(page.count("<option value=") == 5, f"{language} Contact topic set is incomplete")
    require('data-contact-endpoint="/api/contact"' in page, f"{language} Contact lacks the same-origin endpoint")
    require('name="consent"' in page and 'name="website"' in page, f"{language} Contact lacks consent or honeypot fields")
    require('minlength="20"' in page and 'maxlength="4000"' in page, f"{language} Contact message limits are missing")
    require("data-contact-access-context" in page and "data-contact-access-hint" in page, f"{language} Contact lacks review-request guidance")
    require("mailto:stefanpao@outlook.com" in page, f"{language} Contact lacks direct email fallback")
    require("data-inner-interaction" in page and "data-responsive-glass" in page, f"{language} Contact lacks shared interaction")


def check_sources() -> None:
    generic_path = ROOT / "src/pages/[lang]/[room].astro"
    service = (ROOT / "server/contact_service.py").read_text(encoding="utf-8")
    research = (ROOT / "src/components/ResearchRoom.astro").read_text(encoding="utf-8")
    contact = (ROOT / "src/components/ContactRoom.astro").read_text(encoding="utf-8")
    guide = (ROOT / "docs/research-publication-guide.zh-CN.md").read_text(encoding="utf-8")
    if generic_path.exists():
        room_union = generic_path.read_text(encoding="utf-8").split("type Room =", 1)[1].split(";", 1)[0]
        require("'research'" not in room_union and "'contact'" not in room_union, "Generic route still owns Research or Contact")
    require("contact_rate_limits" in service and "hmac.new" in service, "Contact rate limiting does not use anonymous buckets")
    require("send_notification" in service and "contact_messages" in service, "Contact history or email synchronization is missing")
    require("intent=request-access" in research, "Research source lacks the explicit review-request intent")
    require("params.get('intent') === 'request-access'" in contact, "Contact does not recognize review-request intent")
    require("topic: currentMode === 'note' ? 'personal-message' : data.get('topic')" in contact, "Review request must reuse the canonical research-academic topic")
    require("request-access" not in service, "Review intent introduced a parallel server-side contact topic")
    require("不要使用前端口令" in guide and "不进入公开仓库、静态构建或浏览器资源" in guide, "Controlled-material leakage boundary is not documented")
    require((ROOT / "server/contact_admin.py").is_file(), "Private contact history administration is missing")
    require((ROOT / "docs/contact-service-deployment.zh-CN.md").is_file(), "Contact deployment guide is missing")


if __name__ == "__main__":
    check_research("zh")
    check_research("en")
    check_contact("zh")
    check_contact("en")
    check_sources()
    print("Research and Contact Phase C checks passed.")
