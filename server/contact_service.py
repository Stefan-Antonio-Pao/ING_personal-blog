from __future__ import annotations

import hashlib
import hmac
import json
import os
import re
import smtplib
import sqlite3
import ssl
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from email.message import EmailMessage
from pathlib import Path
from typing import Any
from wsgiref.simple_server import WSGIRequestHandler, WSGIServer, make_server
from socketserver import ThreadingMixIn


TOPICS = {
    "project-conversation",
    "research-academic",
    "collaboration",
    "site-feedback",
    "personal-message",
}
EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
MAX_BODY_BYTES = 32_768


@dataclass(frozen=True)
class Settings:
    database_path: Path
    rate_secret: str
    allowed_origins: tuple[str, ...]
    smtp_host: str | None
    smtp_port: int
    smtp_user: str | None
    smtp_password: str | None
    smtp_from: str | None
    smtp_to: str | None
    smtp_starttls: bool
    trust_proxy: bool
    retention_days: int

    @classmethod
    def from_environment(cls) -> "Settings":
        origins = tuple(
            origin.strip().rstrip("/")
            for origin in os.getenv(
                "CONTACT_ALLOWED_ORIGINS",
                "https://stefanpao.com,http://localhost:4321,http://127.0.0.1:4321",
            ).split(",")
            if origin.strip()
        )
        retention_days = int(os.getenv("CONTACT_RETENTION_DAYS", "365"))
        if not 1 <= retention_days <= 3_650:
            raise RuntimeError("CONTACT_RETENTION_DAYS must be between 1 and 3650")
        return cls(
            database_path=Path(os.getenv("CONTACT_DB_PATH", "./private/contact/contact.sqlite3")).expanduser().resolve(),
            rate_secret=os.getenv("CONTACT_RATE_SECRET", ""),
            allowed_origins=origins,
            smtp_host=os.getenv("CONTACT_SMTP_HOST") or None,
            smtp_port=int(os.getenv("CONTACT_SMTP_PORT", "587")),
            smtp_user=os.getenv("CONTACT_SMTP_USER") or None,
            smtp_password=os.getenv("CONTACT_SMTP_PASSWORD") or None,
            smtp_from=os.getenv("CONTACT_SMTP_FROM") or None,
            smtp_to=os.getenv("CONTACT_SMTP_TO") or None,
            smtp_starttls=os.getenv("CONTACT_SMTP_STARTTLS", "true").lower() == "true",
            trust_proxy=os.getenv("CONTACT_TRUST_PROXY", "false").lower() == "true",
            retention_days=retention_days,
        )


class ContactError(Exception):
    def __init__(self, status: int, code: str, message: str):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message


class ContactStore:
    def __init__(self, settings: Settings, *, require_rate_secret: bool = True):
        self.settings = settings
        if require_rate_secret and not settings.rate_secret:
            raise RuntimeError("CONTACT_RATE_SECRET must be configured")
        settings.database_path.parent.mkdir(parents=True, exist_ok=True)
        self.initialize()

    def connect(self) -> sqlite3.Connection:
        connection = sqlite3.connect(self.settings.database_path, timeout=10)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA journal_mode=WAL")
        connection.execute("PRAGMA foreign_keys=ON")
        return connection

    def initialize(self) -> None:
        with self.connect() as connection:
            connection.executescript(
                """
                CREATE TABLE IF NOT EXISTS contact_messages (
                    id TEXT PRIMARY KEY,
                    created_at TEXT NOT NULL,
                    locale TEXT NOT NULL CHECK(locale IN ('zh', 'en')),
                    topic TEXT NOT NULL,
                    name TEXT,
                    email TEXT NOT NULL,
                    message TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'received',
                    email_status TEXT NOT NULL DEFAULT 'pending',
                    email_error TEXT
                );
                CREATE INDEX IF NOT EXISTS idx_contact_created_at ON contact_messages(created_at DESC);
                CREATE INDEX IF NOT EXISTS idx_contact_status ON contact_messages(status, created_at DESC);
                CREATE TABLE IF NOT EXISTS contact_rate_limits (
                    bucket_hash TEXT PRIMARY KEY,
                    count INTEGER NOT NULL,
                    expires_at TEXT NOT NULL
                );
                """
            )

    def rate_bucket(self, client_ip: str, now: datetime) -> str:
        hour = now.strftime("%Y-%m-%dT%H")
        return hmac.new(self.settings.rate_secret.encode(), f"{client_ip}|{hour}".encode(), hashlib.sha256).hexdigest()

    def reserve_rate_slot(self, client_ip: str, now: datetime, limit: int = 5) -> None:
        bucket = self.rate_bucket(client_ip, now)
        expires_at = (now.replace(minute=0, second=0, microsecond=0) + timedelta(hours=2)).isoformat()
        with self.connect() as connection:
            connection.execute("BEGIN IMMEDIATE")
            connection.execute("DELETE FROM contact_rate_limits WHERE expires_at < ?", (now.isoformat(),))
            row = connection.execute("SELECT count FROM contact_rate_limits WHERE bucket_hash = ?", (bucket,)).fetchone()
            if row and row["count"] >= limit:
                raise ContactError(429, "rate_limited", "Too many messages")
            if row:
                connection.execute("UPDATE contact_rate_limits SET count = count + 1 WHERE bucket_hash = ?", (bucket,))
            else:
                connection.execute("INSERT INTO contact_rate_limits(bucket_hash, count, expires_at) VALUES (?, 1, ?)", (bucket, expires_at))

    def insert_message(self, payload: dict[str, Any], now: datetime) -> str:
        message_id = str(uuid.uuid4())
        cutoff = (now - timedelta(days=self.settings.retention_days)).isoformat()
        with self.connect() as connection:
            connection.execute("DELETE FROM contact_messages WHERE created_at < ?", (cutoff,))
            connection.execute(
                """
                INSERT INTO contact_messages(id, created_at, locale, topic, name, email, message)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    message_id,
                    now.isoformat(),
                    payload["locale"],
                    payload["topic"],
                    payload.get("name") or None,
                    payload["email"],
                    payload["message"],
                ),
            )
        return message_id

    def purge_expired_messages(self, now: datetime | None = None) -> int:
        current = now or datetime.now(UTC)
        cutoff = (current - timedelta(days=self.settings.retention_days)).isoformat()
        with self.connect() as connection:
            result = connection.execute("DELETE FROM contact_messages WHERE created_at < ?", (cutoff,))
        return result.rowcount

    def set_email_status(self, message_id: str, status: str, error: str | None = None) -> None:
        with self.connect() as connection:
            connection.execute(
                "UPDATE contact_messages SET email_status = ?, email_error = ? WHERE id = ?",
                (status, error[:500] if error else None, message_id),
            )

    def get_message(self, message_id: str) -> sqlite3.Row:
        with self.connect() as connection:
            row = connection.execute("SELECT * FROM contact_messages WHERE id = ?", (message_id,)).fetchone()
        if row is None:
            raise KeyError(message_id)
        return row


def validate_payload(raw: Any) -> dict[str, Any]:
    if not isinstance(raw, dict):
        raise ContactError(400, "invalid_request", "Expected a JSON object")
    if raw.get("website"):
        return {"honeypot": True}

    locale = raw.get("locale")
    topic = raw.get("topic")
    name = str(raw.get("name") or "").strip()
    email = str(raw.get("email") or "").strip().lower()
    message = str(raw.get("message") or "").strip()
    consent = raw.get("consent") is True

    if locale not in {"zh", "en"}:
        raise ContactError(422, "invalid_locale", "Invalid locale")
    if topic not in TOPICS:
        raise ContactError(422, "invalid_topic", "Invalid topic")
    if len(name) > 80:
        raise ContactError(422, "invalid_name", "Name is too long")
    if len(email) > 254 or not EMAIL_PATTERN.fullmatch(email):
        raise ContactError(422, "invalid_email", "Invalid email")
    if not 20 <= len(message) <= 4_000:
        raise ContactError(422, "invalid_message", "Message must contain 20 to 4000 characters")
    if not consent:
        raise ContactError(422, "consent_required", "Reply consent is required")

    return {"locale": locale, "topic": topic, "name": name, "email": email, "message": message}


def send_notification(settings: Settings, row: sqlite3.Row) -> str:
    required = (settings.smtp_host, settings.smtp_from, settings.smtp_to)
    if not all(required):
        return "unconfigured"

    message = EmailMessage()
    message["Subject"] = f"[stefanpao.com] {row['topic']} · {row['id'][:8]}"
    message["From"] = settings.smtp_from
    message["To"] = settings.smtp_to
    message["Reply-To"] = row["email"]
    message.set_content(
        "\n".join(
            (
                f"ID: {row['id']}",
                f"Time: {row['created_at']}",
                f"Locale: {row['locale']}",
                f"Topic: {row['topic']}",
                f"Name: {row['name'] or '-'}",
                f"Email: {row['email']}",
                "",
                row["message"],
            )
        )
    )

    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as smtp:
        if settings.smtp_starttls:
            smtp.starttls(context=ssl.create_default_context())
        if settings.smtp_user:
            smtp.login(settings.smtp_user, settings.smtp_password or "")
        smtp.send_message(message)
    return "sent"


def submit_message(store: ContactStore, payload: Any, client_ip: str, now: datetime | None = None) -> dict[str, Any]:
    normalized = validate_payload(payload)
    if normalized.get("honeypot"):
        return {"accepted": True}
    submitted_at = now or datetime.now(UTC)
    store.reserve_rate_slot(client_ip, submitted_at)
    message_id = store.insert_message(normalized, submitted_at)
    row = store.get_message(message_id)
    try:
        email_status = send_notification(store.settings, row)
        store.set_email_status(message_id, email_status)
    except Exception as error:
        store.set_email_status(message_id, "failed", str(error))
    return {"accepted": True, "id": message_id}


def json_response(start_response, status: str, payload: dict[str, Any], origin: str | None = None):
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    headers = [("Content-Type", "application/json; charset=utf-8"), ("Content-Length", str(len(body))), ("Cache-Control", "no-store")]
    if origin:
        headers.extend((("Access-Control-Allow-Origin", origin), ("Vary", "Origin")))
    start_response(status, headers)
    return [body]


def create_application(settings: Settings):
    store = ContactStore(settings)

    def application(environ: dict[str, Any], start_response):
        path = environ.get("PATH_INFO", "")
        method = environ.get("REQUEST_METHOD", "GET").upper()
        origin = (environ.get("HTTP_ORIGIN") or "").rstrip("/") or None
        allowed_origin = origin if origin in settings.allowed_origins else None

        if path == "/healthz" and method == "GET":
            return json_response(start_response, "200 OK", {"ok": True})
        if path != "/api/contact":
            return json_response(start_response, "404 Not Found", {"ok": False, "code": "not_found"})
        if origin and not allowed_origin:
            return json_response(start_response, "403 Forbidden", {"ok": False, "code": "origin_denied"})
        if method == "OPTIONS":
            headers = [
                ("Content-Length", "0"),
                ("Access-Control-Allow-Origin", allowed_origin or ""),
                ("Access-Control-Allow-Headers", "Content-Type"),
                ("Access-Control-Allow-Methods", "POST, OPTIONS"),
                ("Vary", "Origin"),
            ]
            start_response("204 No Content", headers)
            return [b""]
        if method != "POST":
            return json_response(start_response, "405 Method Not Allowed", {"ok": False, "code": "method_not_allowed"}, allowed_origin)

        try:
            content_length = int(environ.get("CONTENT_LENGTH") or 0)
        except ValueError:
            content_length = 0
        if content_length <= 0 or content_length > MAX_BODY_BYTES:
            return json_response(start_response, "413 Payload Too Large", {"ok": False, "code": "invalid_size"}, allowed_origin)
        if not str(environ.get("CONTENT_TYPE", "")).startswith("application/json"):
            return json_response(start_response, "415 Unsupported Media Type", {"ok": False, "code": "json_required"}, allowed_origin)

        try:
            payload = json.loads(environ["wsgi.input"].read(content_length))
            remote_address = str(environ.get("REMOTE_ADDR") or "unknown")
            forwarded_address = str(environ.get("HTTP_X_FORWARDED_FOR") or "").split(",", 1)[0].strip()
            client_ip = forwarded_address if settings.trust_proxy and forwarded_address else remote_address
            result = submit_message(store, payload, client_ip)
            return json_response(start_response, "201 Created", {"ok": True, **result}, allowed_origin)
        except ContactError as error:
            status_text = {400: "Bad Request", 422: "Unprocessable Entity", 429: "Too Many Requests"}.get(error.status, "Bad Request")
            return json_response(start_response, f"{error.status} {status_text}", {"ok": False, "code": error.code}, allowed_origin)
        except (json.JSONDecodeError, UnicodeDecodeError):
            return json_response(start_response, "400 Bad Request", {"ok": False, "code": "invalid_json"}, allowed_origin)

    return application


class ThreadingWSGIServer(ThreadingMixIn, WSGIServer):
    daemon_threads = True


class QuietRequestHandler(WSGIRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:
        return


def main() -> None:
    settings = Settings.from_environment()
    application = create_application(settings)
    host = os.getenv("CONTACT_BIND", "127.0.0.1")
    port = int(os.getenv("CONTACT_PORT", "8787"))
    with make_server(host, port, application, server_class=ThreadingWSGIServer, handler_class=QuietRequestHandler) as server:
        print(f"Contact service listening on http://{host}:{port}")
        server.serve_forever()


if __name__ == "__main__":
    main()
