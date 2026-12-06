from __future__ import annotations

import json
import sqlite3
import sys
from datetime import UTC, datetime
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import MagicMock, patch


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "server"))

from contact_service import ContactError, ContactStore, QuietRequestHandler, Settings, create_application, submit_message  # noqa: E402


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def make_settings(database_path: Path, smtp: bool = False) -> Settings:
    return Settings(
        database_path=database_path,
        rate_secret="test-rate-secret-with-sufficient-entropy",
        allowed_origins=("https://stefanpao.com",),
        smtp_host="smtp.test" if smtp else None,
        smtp_port=587,
        smtp_user="user" if smtp else None,
        smtp_password="password" if smtp else None,
        smtp_from="website@stefanpao.com" if smtp else None,
        smtp_to="stefanpao@outlook.com" if smtp else None,
        smtp_starttls=True,
        trust_proxy=False,
        retention_days=365,
    )


def valid_payload() -> dict[str, object]:
    return {
        "locale": "zh",
        "topic": "research-academic",
        "name": "Visitor",
        "email": "visitor@example.com",
        "message": "这是一封用于测试私密联系流程的完整来信。",
        "consent": True,
        "website": "",
    }


def stored_count(store: ContactStore) -> int:
    with store.connect() as connection:
        return connection.execute("SELECT COUNT(*) FROM contact_messages").fetchone()[0]


def check_storage_and_email(directory: Path) -> None:
    store = ContactStore(make_settings(directory / "contact.sqlite3", smtp=True))
    smtp = MagicMock()
    smtp.__enter__.return_value = smtp
    with patch("contact_service.smtplib.SMTP", return_value=smtp):
        result = submit_message(store, valid_payload(), "203.0.113.8", datetime(2026, 7, 23, 1, tzinfo=UTC))
    require(result["accepted"] is True and "id" in result, "Valid contact message was not accepted")
    require(stored_count(store) == 1, "Accepted contact message was not stored")
    row = store.get_message(result["id"])
    require(row["email_status"] == "sent", "Contact email was not synchronized")
    require(smtp.send_message.call_count == 1, "SMTP notification was not sent exactly once")
    with sqlite3.connect(store.settings.database_path) as connection:
        columns = {row[1] for row in connection.execute("PRAGMA table_info(contact_messages)")}
    require("ip" not in columns and "user_agent" not in columns, "Raw client identifiers are stored with messages")


def check_validation_and_rate_limit(directory: Path) -> None:
    store = ContactStore(make_settings(directory / "rate.sqlite3"))
    invalid = valid_payload()
    invalid["consent"] = False
    try:
        submit_message(store, invalid, "198.51.100.5")
        raise AssertionError("Message without reply consent was accepted")
    except ContactError as error:
        require(error.code == "consent_required", "Wrong validation error for reply consent")

    now = datetime(2026, 7, 23, 2, tzinfo=UTC)
    for _ in range(5):
        submit_message(store, valid_payload(), "198.51.100.5", now)
    try:
        submit_message(store, valid_payload(), "198.51.100.5", now)
        raise AssertionError("Sixth message in one hour bypassed rate limiting")
    except ContactError as error:
        require(error.code == "rate_limited", "Wrong rate-limit error")

    before = stored_count(store)
    honeypot = valid_payload()
    honeypot["website"] = "spam.example"
    result = submit_message(store, honeypot, "192.0.2.7", now)
    require(result["accepted"] is True and stored_count(store) == before, "Honeypot message reached history")


def check_retention(directory: Path) -> None:
    store = ContactStore(make_settings(directory / "retention.sqlite3"))
    old = datetime(2025, 1, 1, tzinfo=UTC)
    current = datetime(2026, 7, 23, tzinfo=UTC)
    submit_message(store, valid_payload(), "192.0.2.12", old)
    require(stored_count(store) == 1, "Retention fixture was not stored")
    submit_message(store, valid_payload(), "192.0.2.13", current)
    require(stored_count(store) == 1, "Expired contact record was not purged before insert")


def call_wsgi(application, payload: dict[str, object], origin: str) -> tuple[str, dict[str, object]]:
    body = json.dumps(payload).encode()
    captured: dict[str, object] = {}

    def start_response(status, headers):
        captured["status"] = status
        captured["headers"] = headers

    environ = {
        "PATH_INFO": "/api/contact",
        "REQUEST_METHOD": "POST",
        "CONTENT_TYPE": "application/json",
        "CONTENT_LENGTH": str(len(body)),
        "HTTP_ORIGIN": origin,
        "REMOTE_ADDR": "203.0.113.9",
        "wsgi.input": BytesIO(body),
    }
    response = b"".join(application(environ, start_response))
    return str(captured["status"]), json.loads(response)


def check_origin_gate(directory: Path) -> None:
    application = create_application(make_settings(directory / "origin.sqlite3"))
    denied_status, denied = call_wsgi(application, valid_payload(), "https://untrusted.example")
    require(denied_status.startswith("403") and denied["code"] == "origin_denied", "Untrusted origin reached contact endpoint")
    accepted_status, accepted = call_wsgi(application, valid_payload(), "https://stefanpao.com")
    require(accepted_status.startswith("201") and accepted["ok"] is True, "Allowed origin could not submit")


def check_request_logging() -> None:
    require(QuietRequestHandler.log_message.__qualname__.startswith("QuietRequestHandler"), "Contact service still uses IP-bearing WSGI access logs")


if __name__ == "__main__":
    with TemporaryDirectory() as temporary:
        root = Path(temporary)
        check_storage_and_email(root)
        check_validation_and_rate_limit(root)
        check_retention(root)
        check_origin_gate(root)
        check_request_logging()
    print("Contact service checks passed.")
