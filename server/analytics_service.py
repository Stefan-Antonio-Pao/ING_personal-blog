from __future__ import annotations

import json
import os
import re
import sqlite3
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from socketserver import ThreadingMixIn
from typing import Any
from wsgiref.simple_server import WSGIRequestHandler, WSGIServer, make_server


MAX_BODY_BYTES = 4_096
PATH_PATTERN = re.compile(r"^/(?:zh|en)(?:/[a-z0-9][a-z0-9-]*)*/?$")
VERSION_PATTERN = re.compile(r"^[A-Za-z0-9._-]{1,32}$")
EVENTS = {
    "page_view",
    "home_enter",
    "navigation",
    "music_toggle",
    "search_result",
    "preference_change",
    "resource_error",
    "performance_bucket",
}
LOCALES = {"zh", "en"}
THEMES = {"night", "day", "system"}
EFFECTS = {"auto", "rich", "quiet"}
DEVICES = {"desktop", "tablet", "mobile"}
BROWSERS = {"chromium", "safari", "firefox", "other"}
RESULTS = {"hit", "empty"}
TARGETS = {
    "archive",
    "topics",
    "projects",
    "writing",
    "gallery",
    "profile",
    "research",
    "now",
    "timeline",
    "library",
    "lab",
    "contact",
    "search",
    "privacy",
    "other",
}
PREFERENCES = {
    "theme-night",
    "theme-day",
    "theme-system",
    "effects-auto",
    "effects-rich",
    "effects-quiet",
}
RESOURCE_TYPES = {"image", "script", "style", "font", "audio", "video", "other"}
PERFORMANCE_METRICS = {"page_load", "lcp", "inp", "cls"}
PERFORMANCE_BUCKETS = {"good", "needs-improvement", "poor"}


@dataclass(frozen=True)
class Settings:
    database_path: Path
    allowed_origins: tuple[str, ...]
    retention_days: int

    @classmethod
    def from_environment(cls) -> "Settings":
        origins = tuple(
            origin.strip().rstrip("/")
            for origin in os.getenv(
                "ANALYTICS_ALLOWED_ORIGINS",
                "https://stefanpao.com,http://localhost:4321,http://127.0.0.1:4321",
            ).split(",")
            if origin.strip()
        )
        retention_days = int(os.getenv("ANALYTICS_RETENTION_DAYS", "180"))
        if not 1 <= retention_days <= 730:
            raise RuntimeError("ANALYTICS_RETENTION_DAYS must be between 1 and 730")
        return cls(
            database_path=Path(os.getenv("ANALYTICS_DB_PATH", "./private/analytics/analytics.sqlite3")).expanduser().resolve(),
            allowed_origins=origins,
            retention_days=retention_days,
        )


class AnalyticsError(Exception):
    def __init__(self, status: int, code: str):
        super().__init__(code)
        self.status = status
        self.code = code


class AnalyticsStore:
    def __init__(self, settings: Settings):
        self.settings = settings
        settings.database_path.parent.mkdir(parents=True, exist_ok=True)
        self.initialize()

    def connect(self) -> sqlite3.Connection:
        connection = sqlite3.connect(self.settings.database_path, timeout=10)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA journal_mode=WAL")
        return connection

    def initialize(self) -> None:
        with self.connect() as connection:
            connection.executescript(
                """
                CREATE TABLE IF NOT EXISTS analytics_daily (
                    day TEXT NOT NULL,
                    metric TEXT NOT NULL,
                    value TEXT NOT NULL,
                    count INTEGER NOT NULL CHECK(count > 0),
                    PRIMARY KEY(day, metric, value)
                );
                CREATE INDEX IF NOT EXISTS idx_analytics_metric_day
                    ON analytics_daily(metric, day DESC);
                """
            )

    def purge_expired(self, today: date | None = None) -> int:
        current_day = today or datetime.now(UTC).date()
        cutoff = (current_day - timedelta(days=self.settings.retention_days)).isoformat()
        with self.connect() as connection:
            result = connection.execute("DELETE FROM analytics_daily WHERE day < ?", (cutoff,))
        return result.rowcount

    def increment(self, day: str, measurements: list[tuple[str, str]]) -> None:
        cutoff = (date.fromisoformat(day) - timedelta(days=self.settings.retention_days)).isoformat()
        with self.connect() as connection:
            connection.execute("BEGIN IMMEDIATE")
            connection.execute("DELETE FROM analytics_daily WHERE day < ?", (cutoff,))
            connection.executemany(
                """
                INSERT INTO analytics_daily(day, metric, value, count)
                VALUES (?, ?, ?, 1)
                ON CONFLICT(day, metric, value)
                DO UPDATE SET count = count + 1
                """,
                [(day, metric, value) for metric, value in measurements],
            )


def required_choice(payload: dict[str, Any], key: str, allowed: set[str]) -> str:
    value = payload.get(key)
    if not isinstance(value, str) or value not in allowed:
        raise AnalyticsError(422, f"invalid_{key}")
    return value


def normalize_payload(raw: Any) -> tuple[str, list[tuple[str, str]]]:
    if not isinstance(raw, dict):
        raise AnalyticsError(400, "invalid_request")
    event = required_choice(raw, "event", EVENTS)
    locale = required_choice(raw, "locale", LOCALES)
    path = raw.get("path")
    if not isinstance(path, str) or len(path) > 160 or not PATH_PATTERN.fullmatch(path) or "?" in path or "#" in path:
        raise AnalyticsError(422, "invalid_path")

    event_fields = {
        "page_view": {"theme", "effects", "device", "browser", "version"},
        "navigation": {"target"},
        "search_result": {"result"},
        "preference_change": {"preference"},
        "resource_error": {"resource"},
        "performance_bucket": {"metric", "bucket"},
        "home_enter": set(),
        "music_toggle": set(),
    }
    if set(raw) - {"event", "locale", "path"} - event_fields[event]:
        raise AnalyticsError(422, "unknown_field")

    measurements: list[tuple[str, str]] = [("event", event)]
    if event == "page_view":
        measurements.extend((("page", path), ("language", locale)))
        for key, allowed in (("theme", THEMES), ("effects", EFFECTS), ("device", DEVICES), ("browser", BROWSERS)):
            measurements.append((key, required_choice(raw, key, allowed)))
        version = raw.get("version")
        if not isinstance(version, str) or not VERSION_PATTERN.fullmatch(version):
            raise AnalyticsError(422, "invalid_version")
        measurements.append(("version", version))
    elif event == "navigation":
        measurements.append(("navigation_target", required_choice(raw, "target", TARGETS)))
    elif event == "search_result":
        measurements.append(("search_result", required_choice(raw, "result", RESULTS)))
    elif event == "preference_change":
        measurements.append(("preference", required_choice(raw, "preference", PREFERENCES)))
    elif event == "resource_error":
        measurements.append(("resource_error", required_choice(raw, "resource", RESOURCE_TYPES)))
    elif event == "performance_bucket":
        metric = required_choice(raw, "metric", PERFORMANCE_METRICS)
        bucket = required_choice(raw, "bucket", PERFORMANCE_BUCKETS)
        measurements.append((f"performance_{metric}", bucket))

    return event, measurements


def record_event(store: AnalyticsStore, payload: Any, now: datetime | None = None) -> None:
    _, measurements = normalize_payload(payload)
    current = now or datetime.now(UTC)
    store.increment(current.date().isoformat(), measurements)


def json_response(start_response, status: str, payload: dict[str, Any], origin: str | None = None):
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    headers = [
        ("Content-Type", "application/json; charset=utf-8"),
        ("Content-Length", str(len(body))),
        ("Cache-Control", "no-store"),
    ]
    if origin:
        headers.extend((("Access-Control-Allow-Origin", origin), ("Vary", "Origin")))
    start_response(status, headers)
    return [body]


def empty_response(start_response, origin: str | None = None):
    headers = [("Content-Length", "0"), ("Cache-Control", "no-store")]
    if origin:
        headers.extend((("Access-Control-Allow-Origin", origin), ("Vary", "Origin")))
    start_response("204 No Content", headers)
    return [b""]


def create_application(settings: Settings):
    store = AnalyticsStore(settings)

    def application(environ: dict[str, Any], start_response):
        path = environ.get("PATH_INFO", "")
        method = environ.get("REQUEST_METHOD", "GET").upper()
        origin = (environ.get("HTTP_ORIGIN") or "").rstrip("/") or None
        allowed_origin = origin if origin in settings.allowed_origins else None

        if path == "/healthz" and method == "GET":
            return json_response(start_response, "200 OK", {"ok": True})
        if path != "/api/analytics":
            return json_response(start_response, "404 Not Found", {"ok": False, "code": "not_found"})
        if not allowed_origin:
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
            record_event(store, payload)
            return empty_response(start_response, allowed_origin)
        except AnalyticsError as error:
            status_text = {400: "Bad Request", 422: "Unprocessable Entity"}.get(error.status, "Bad Request")
            return json_response(start_response, f"{error.status} {status_text}", {"ok": False, "code": error.code}, allowed_origin)
        except (json.JSONDecodeError, UnicodeDecodeError):
            return json_response(start_response, "400 Bad Request", {"ok": False, "code": "invalid_json"}, allowed_origin)

    return application


class ThreadingWSGIServer(ThreadingMixIn, WSGIServer):
    daemon_threads = True


class QuietRequestHandler(WSGIRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:
        # Default WSGI request logs contain the client IP. Operational health is
        # monitored separately so the analytics process emits no access log.
        return


def main() -> None:
    settings = Settings.from_environment()
    application = create_application(settings)
    host = os.getenv("ANALYTICS_BIND", "127.0.0.1")
    port = int(os.getenv("ANALYTICS_PORT", "8788"))
    with make_server(host, port, application, server_class=ThreadingWSGIServer, handler_class=QuietRequestHandler) as server:
        print(f"Anonymous analytics service listening on http://{host}:{port}")
        server.serve_forever()


if __name__ == "__main__":
    main()
