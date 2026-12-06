from __future__ import annotations

import json
import sqlite3
import sys
from datetime import UTC, datetime
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "server"))

from analytics_admin import overview  # noqa: E402
from analytics_service import AnalyticsError, AnalyticsStore, Settings, create_application, record_event  # noqa: E402


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def settings(database: Path, retention_days: int = 180) -> Settings:
    return Settings(database_path=database, allowed_origins=("https://stefanpao.com",), retention_days=retention_days)


def page_view(path: str = "/zh/research/") -> dict[str, str]:
    return {
        "event": "page_view",
        "locale": "zh",
        "path": path,
        "theme": "night",
        "effects": "auto",
        "device": "desktop",
        "browser": "chromium",
        "version": "0.1.0",
    }


def check_independent_aggregation(directory: Path) -> None:
    store = AnalyticsStore(settings(directory / "analytics.sqlite3"))
    now = datetime(2026, 7, 23, 10, tzinfo=UTC)
    record_event(store, page_view(), now)
    record_event(store, page_view(), now)
    with store.connect() as connection:
        columns = [row[1] for row in connection.execute("PRAGMA table_info(analytics_daily)")]
        rows = connection.execute("SELECT metric, value, count FROM analytics_daily ORDER BY metric").fetchall()
    require(columns == ["day", "metric", "value", "count"], "Analytics schema gained event-level or identifying columns")
    require(len(rows) == 8, "Page view was not split into eight independent counters")
    require(all(row["count"] == 2 for row in rows), "Independent counters did not aggregate repeated views")
    require(not {"ip", "user_agent", "visitor_id", "session_id", "timestamp"}.intersection(columns), "Analytics schema stores an identifier or event timestamp")


def check_rejection_and_retention(directory: Path) -> None:
    store = AnalyticsStore(settings(directory / "rejection.sqlite3", retention_days=30))
    forbidden = page_view()
    forbidden["query"] = "private search text"
    try:
        record_event(store, forbidden, datetime(2026, 7, 23, tzinfo=UTC))
        raise AssertionError("Analytics accepted an unknown free-text field")
    except AnalyticsError as error:
        require(error.code == "unknown_field", "Analytics returned the wrong unknown-field error")

    try:
        record_event(store, page_view("/zh/search/?q=private"), datetime(2026, 7, 23, tzinfo=UTC))
        raise AssertionError("Analytics accepted a path containing a raw query")
    except AnalyticsError as error:
        require(error.code == "invalid_path", "Analytics returned the wrong query-path error")

    raw_performance = {
        "event": "performance_bucket",
        "locale": "zh",
        "path": "/zh/",
        "metric": "lcp",
        "bucket": "poor",
        "milliseconds": "8123",
    }
    try:
        record_event(store, raw_performance, datetime(2026, 7, 23, tzinfo=UTC))
        raise AssertionError("Analytics accepted an exact performance value")
    except AnalyticsError as error:
        require(error.code == "unknown_field", "Analytics returned the wrong exact-performance error")

    record_event(store, page_view(), datetime(2026, 5, 1, tzinfo=UTC))
    record_event(store, page_view(), datetime(2026, 7, 23, tzinfo=UTC))
    with store.connect() as connection:
        days = [row[0] for row in connection.execute("SELECT DISTINCT day FROM analytics_daily ORDER BY day")]
    require(days == ["2026-07-23"], "Expired daily aggregates were not purged")


def call_wsgi(application, payload: dict[str, str], origin: str) -> tuple[str, dict[str, str] | None]:
    body = json.dumps(payload).encode()
    captured: dict[str, object] = {}

    def start_response(status, headers):
        captured["status"] = status
        captured["headers"] = headers

    environ = {
        "PATH_INFO": "/api/analytics",
        "REQUEST_METHOD": "POST",
        "CONTENT_TYPE": "application/json",
        "CONTENT_LENGTH": str(len(body)),
        "HTTP_ORIGIN": origin,
        "REMOTE_ADDR": "203.0.113.4",
        "HTTP_USER_AGENT": "Full user agent that must never reach storage",
        "wsgi.input": BytesIO(body),
    }
    response = b"".join(application(environ, start_response))
    return str(captured["status"]), json.loads(response) if response else None


def check_origin_and_response(directory: Path) -> None:
    application = create_application(settings(directory / "wsgi.sqlite3"))
    denied_status, denied = call_wsgi(application, page_view(), "https://untrusted.example")
    require(denied_status.startswith("403") and denied and denied["code"] == "origin_denied", "Untrusted origin reached analytics")
    accepted_status, accepted = call_wsgi(application, page_view(), "https://stefanpao.com")
    require(accepted_status == "204 No Content" and accepted is None, "Allowed analytics request did not return an empty 204")
    with sqlite3.connect(directory / "wsgi.sqlite3") as connection:
        dump = "\n".join(connection.iterdump())
    require("203.0.113.4" not in dump and "Full user agent" not in dump, "Transport identifiers reached analytics storage")


def check_private_overview(directory: Path) -> None:
    store = AnalyticsStore(settings(directory / "overview.sqlite3"))
    now = datetime.now(UTC).replace(microsecond=0)
    record_event(store, page_view("/zh/projects/"), now)
    record_event(store, page_view("/zh/projects/"), now)
    record_event(
        store,
        {"event": "resource_error", "locale": "zh", "path": "/zh/projects/", "resource": "image"},
        now,
    )
    record_event(
        store,
        {"event": "performance_bucket", "locale": "zh", "path": "/zh/projects/", "metric": "lcp", "bucket": "needs-improvement"},
        now,
    )
    report = overview(store, 7)
    require(report["rangeDays"] == 7 and len(report["series"]) == 7, "Private analytics overview returned the wrong date range")
    require(
        report["summary"] == {"events": 4, "pageViews": 2, "resourceErrors": 1, "activeDays": 1},
        "Private analytics overview returned incorrect aggregate totals",
    )
    require(report["breakdowns"]["page"] == [{"value": "/zh/projects/", "count": 2}], "Private analytics overview returned incorrect page counts")
    require(report["breakdowns"]["resource_error"] == [{"value": "image", "count": 1}], "Private analytics overview returned incorrect resource errors")
    require(report["breakdowns"]["performance_lcp"] == [{"value": "needs-improvement", "count": 1}], "Private analytics overview returned incorrect LCP bucket")


def check_frontend_and_pages() -> None:
    client = (ROOT / "src/scripts/privacy-analytics.ts").read_text(encoding="utf-8")
    search = (ROOT / "src/components/ArchiveRoom.astro").read_text(encoding="utf-8")
    layout = (ROOT / "src/layouts/BaseLayout.astro").read_text(encoding="utf-8")
    service = (ROOT / "server/analytics_service.py").read_text(encoding="utf-8")
    require("navigator.doNotTrack === '1'" in client and "globalPrivacyControl" in client, "Frontend ignores DNT or GPC")
    require("localStorage" not in client and "sessionStorage" not in client and "document.cookie" not in client, "Analytics client creates browser identifiers")
    require("endpoint.origin !== location.origin" in client, "Analytics client permits cross-origin collection")
    require("event.detail?.result" in client and "detail: { result:" in search, "Search result analytics is missing")
    require("query?.value" not in client, "Analytics client reads the raw search query")
    require("PerformanceObserver" in client and "largest-contentful-paint" in client and "layout-shift" in client and "durationThreshold: 40" in client, "Frontend lacks privacy-safe Core Web Vitals observation")
    require("send('performance_bucket', { metric, bucket: performanceBucket(metric, value) })" in client, "Frontend does not send bucket-only performance data")
    require("milliseconds" not in client, "Frontend exposes an exact performance field")
    require("PERFORMANCE_METRICS" in service and "PERFORMANCE_BUCKETS" in service, "Analytics service lacks performance allowlists")
    require("PUBLIC_ANALYTICS_ENABLED" in layout and "data-analytics-enabled" in layout, "Build-time analytics gate is missing")
    require("QuietRequestHandler" in service and "def log_message" in service, "Analytics service can emit client IP access logs")

    for language in ("zh", "en"):
        page = (ROOT / f"dist/{language}/privacy/index.html").read_text(encoding="utf-8")
        home = (ROOT / f"dist/{language}/index.html").read_text(encoding="utf-8")
        contact = (ROOT / f"dist/{language}/contact/index.html").read_text(encoding="utf-8")
        require("data-privacy-room" in page and "data-inner-interaction" in page and "data-responsive-glass" in page, f"{language} privacy page lacks shared UI/UX")
        require('data-analytics-status="inactive"' in page, f"{language} privacy status does not match the default disabled build")
        require(page.count("archive-language") >= 1 and page.count("archive-theme") >= 1 and page.count("archive-effects") >= 1, f"{language} privacy page omits local preferences")
        require(f'/{language}/privacy/' in home and f'/{language}/privacy/' in contact, f"{language} privacy route is not integrated into home and contact")


if __name__ == "__main__":
    with TemporaryDirectory() as temporary:
        directory = Path(temporary)
        check_independent_aggregation(directory)
        check_rejection_and_retention(directory)
        check_origin_and_response(directory)
        check_private_overview(directory)
    check_frontend_and_pages()
    print("Privacy and anonymous analytics checks passed.")
