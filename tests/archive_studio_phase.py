from __future__ import annotations

import json
import base64
import csv
import copy
import os
import shutil
import socket
import sqlite3
import subprocess
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import UTC, datetime, timedelta
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def free_port() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


def request(port: int, path: str, *, token: str = "", method: str = "GET", payload: dict | None = None) -> tuple[int, dict]:
    body = json.dumps(payload).encode() if payload is not None else None
    headers = {"Origin": f"http://127.0.0.1:{port}"}
    if token:
        headers["X-Archive-Studio-Token"] = token
    if body is not None:
        headers["Content-Type"] = "application/json"
    call = urllib.request.Request(f"http://127.0.0.1:{port}{path}", data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(call, timeout=10) as response:
            return response.status, json.loads(response.read())
    except urllib.error.HTTPError as error:
        return error.code, json.loads(error.read())


def request_text(port: int, path: str) -> tuple[int, str, dict]:
    call = urllib.request.Request(f"http://127.0.0.1:{port}{path}")
    with urllib.request.urlopen(call, timeout=10) as response:
        return response.status, response.read().decode(), dict(response.headers)


def sample(language: str, title: str) -> str:
    return f"""---
language: {language}
translationKey: sample-entry
slug: sample-entry
title: {title}
summary: A concrete summary.
kind: technical
publicationStatus: draft
disclosure: private
updatedAt: 2026-07-23
readingMinutes: 3
topics: [Test]
featured: false
order: 100
---

## First section

Initial body.
"""


def prepare_fixture(root: Path) -> None:
    (root / ".gitignore").write_text("dist/\nprivate/\n", encoding="utf-8")
    for language, title in (("zh", "测试记录"), ("en", "Test Entry")):
        directory = root / "src/content/writing" / language
        directory.mkdir(parents=True, exist_ok=True)
        (directory / "sample-entry.md").write_text(sample(language, title), encoding="utf-8")
    template_directory = root / "docs/templates"
    template_directory.mkdir(parents=True)
    for language in ("zh", "en"):
        shutil.copy(ROOT / f"docs/templates/writing.{language}.md", template_directory)
        shutil.copy(ROOT / f"docs/templates/note.{language}.md", template_directory)
    (root / "build.mjs").write_text(
        "import { mkdir, writeFile } from 'node:fs/promises';\n"
        "await mkdir('dist/zh/writing/sample-entry', { recursive: true });\n"
        "await writeFile('dist/zh/writing/sample-entry/index.html', '<!doctype html><title>FORMAL PREVIEW</title>');\n",
        encoding="utf-8",
    )
    (root / "package.json").write_text(
        json.dumps({"name": "studio-test-fixture", "private": True, "scripts": {"check": "node -e \"process.exit(0)\"", "build": "node build.mjs"}}),
        encoding="utf-8",
    )
    (root / "public").mkdir()
    register_directory = root / "src/data"
    register_directory.mkdir(parents=True)
    (register_directory / "rights-register.json").write_text(
        json.dumps({"schemaVersion": 1, "updatedAt": "2026-07-23", "publicAssets": [], "thirdParty": []}),
        encoding="utf-8",
    )
    (register_directory / "music.json").write_text(
        json.dumps({"schemaVersion": 1, "tracks": []}),
        encoding="utf-8",
    )
    shutil.copy(ROOT / "src/data/now.json", register_directory / "now.json")
    shutil.copy(ROOT / "src/data/timeline.json", register_directory / "timeline.json")


def prepare_contact_fixture(database_path: Path) -> dict[str, str]:
    database_path.parent.mkdir(parents=True, exist_ok=True)
    current = datetime.now(UTC).replace(microsecond=0)
    old = current - timedelta(days=400)
    received_id = "11111111-1111-4111-8111-111111111111"
    replied_id = "22222222-2222-4222-8222-222222222222"
    expired_id = "33333333-3333-4333-8333-333333333333"
    with sqlite3.connect(database_path) as connection:
        connection.executescript(
            """
            CREATE TABLE contact_messages (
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
            CREATE INDEX idx_contact_created_at ON contact_messages(created_at DESC);
            CREATE INDEX idx_contact_status ON contact_messages(status, created_at DESC);
            CREATE TABLE contact_rate_limits (
                bucket_hash TEXT PRIMARY KEY,
                count INTEGER NOT NULL,
                expires_at TEXT NOT NULL
            );
            """
        )
        connection.executemany(
            """
            INSERT INTO contact_messages(
                id, created_at, locale, topic, name, email, message, status, email_status, email_error
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                (
                    received_id,
                    current.isoformat(),
                    "zh",
                    "research-academic",
                    "=WEBSERVICE(\"https://example.invalid\")",
                    "visitor@example.com",
                    "这是一封用于验证私密历史、状态与安全导出的完整来信。",
                    "received",
                    "failed",
                    "Temporary SMTP failure",
                ),
                (
                    replied_id,
                    (current - timedelta(minutes=10)).isoformat(),
                    "en",
                    "site-feedback",
                    "Archive visitor",
                    "feedback@example.com",
                    "This message verifies the replied state and deletion guard.",
                    "replied",
                    "sent",
                    None,
                ),
                (
                    expired_id,
                    old.isoformat(),
                    "zh",
                    "personal-message",
                    "旧记录",
                    "old@example.com",
                    "这封记录已经超过联系服务声明的保存期限。",
                    "archived",
                    "sent",
                    None,
                ),
            ),
        )
    return {
        "receivedId": received_id,
        "repliedId": replied_id,
        "expiredId": expired_id,
        "receivedAt": current.isoformat(),
        "repliedAt": (current - timedelta(minutes=10)).isoformat(),
    }


def prepare_analytics_fixture(database_path: Path) -> dict[str, str]:
    database_path.parent.mkdir(parents=True, exist_ok=True)
    today = datetime.now(UTC).date()
    yesterday = today - timedelta(days=1)
    expired = today - timedelta(days=240)
    with sqlite3.connect(database_path) as connection:
        connection.executescript(
            """
            CREATE TABLE analytics_daily (
                day TEXT NOT NULL,
                metric TEXT NOT NULL,
                value TEXT NOT NULL,
                count INTEGER NOT NULL CHECK(count > 0),
                PRIMARY KEY(day, metric, value)
            );
            CREATE INDEX idx_analytics_metric_day
                ON analytics_daily(metric, day DESC);
            """
        )
        connection.executemany(
            "INSERT INTO analytics_daily(day, metric, value, count) VALUES (?, ?, ?, ?)",
            (
                (today.isoformat(), "event", "page_view", 4),
                (today.isoformat(), "event", "resource_error", 1),
                (today.isoformat(), "page", "/zh/projects/", 4),
                (today.isoformat(), "language", "zh", 4),
                (today.isoformat(), "theme", "night", 4),
                (today.isoformat(), "effects", "auto", 4),
                (today.isoformat(), "device", "desktop", 4),
                (today.isoformat(), "browser", "chromium", 4),
                (today.isoformat(), "version", "0.1.0", 4),
                (today.isoformat(), "resource_error", "image", 1),
                (today.isoformat(), "event", "performance_bucket", 3),
                (today.isoformat(), "performance_lcp", "good", 2),
                (today.isoformat(), "performance_cls", "needs-improvement", 1),
                (yesterday.isoformat(), "event", "navigation", 2),
                (yesterday.isoformat(), "navigation_target", "projects", 2),
                (expired.isoformat(), "event", "page_view", 9),
                (expired.isoformat(), "page", "/zh/archive/", 9),
            ),
        )
    return {"expiredDay": expired.isoformat()}


def check_static_contract() -> None:
    server = (ROOT / "studio/server.mjs").read_text(encoding="utf-8")
    app = (ROOT / "studio/src/App.tsx").read_text(encoding="utf-8")
    asset_manager = (ROOT / "studio/src/GalleryAssetManager.tsx").read_text(encoding="utf-8")
    music_manager = (ROOT / "studio/src/MusicLibraryManager.tsx").read_text(encoding="utf-8")
    contact_inbox = (ROOT / "studio/src/ContactInbox.tsx").read_text(encoding="utf-8")
    analytics_observatory = (ROOT / "studio/src/AnalyticsObservatory.tsx").read_text(encoding="utf-8")
    styles = (ROOT / "studio/src/styles.css").read_text(encoding="utf-8")
    package = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))

    for marker in (
        "127.0.0.1",
        "X-Archive-Studio-Token",
        "assertCanonicalContentPath",
        "assertCanonicalPath(privateRoot",
        "expectedRevision",
        "saveContentPair",
        "atomicWrite",
        "studio-history",
        "studio-drafts",
        "findForbiddenPublicCopy",
        "importGalleryImage",
        "/api/studio/assets/gallery-image",
        "listGalleryAssets",
        "deleteGalleryAsset",
        "importGalleryAudio",
        "/api/studio/assets/gallery-audio",
        "commitGalleryAssetTransaction",
        "readMusicLibraryRecord",
        "importMusicTrack",
        "updateMusicTrack",
        "deleteMusicTrack",
        "commitMusicLibraryTransaction",
        "/api/studio/music",
        "validateNowData",
        "/api/studio/now",
        "validateTimelineData",
        "/api/studio/timeline",
        "gitReview",
        "/api/studio/git-review",
        "recordGitVersion",
        "/api/studio/git-commit",
        "buildLinkReport",
        "readContactInbox",
        "updateContactMessage",
        "retryContactEmail",
        "deleteContactMessage",
        "exportContactMessages",
        "/api/studio/contact-inbox",
        "readAnalyticsOverview",
        "exportAnalytics",
        "purgeExpiredAnalytics",
        "/api/studio/analytics",
        ):
        require(marker in server, f"Studio server lacks {marker}")
    for marker in ("bilingual-editor", "renderMarkdown", "saveDraft", "restoreDraft", "validateProject", "createPair", "savePair", "StructuredMetadataEditor", "BilingualHealth", "buildPreview", "GalleryAssetDialog", "prepareGalleryDerivatives", "NowEditor", "loadNow", "saveNow", "TimelineEditor", "loadTimeline", "saveTimeline", "GitReviewPanel", "loadGitReview", "recordGitVersion", "MusicLibraryManager", "ContactInbox", "PRIVATE INBOX", "AnalyticsObservatory", "ANALYTICS", "INTERNAL LINK AUDIT", "站内链接检查"):
        require(marker in app, f"Studio UI lacks {marker}")
    for marker in ("GalleryAssetManager", "loadGalleryAssets", "deleteGalleryAsset", "importGalleryAudio", "再次点击确认移除", "替换会保留旧文件", "没有公开传播权的音乐不得导入"):
        require(marker in asset_manager, f"Studio Gallery asset manager lacks {marker}")
    for marker in ("MusicLibraryManager", "loadMusicLibrary", "importMusicTrack", "updateMusicTrack", "deleteMusicTrack", "我确认这份音乐由本人创作", "无损母带", "再次点击确认移除"):
        require(marker in music_manager, f"Studio music-library manager lacks {marker}")
    for marker in ("loadContactInbox", "updateContactStatus", "retryContactEmail", "deleteContactMessage", "exportContactMessages", 'role="dialog"', "aria-modal", "刷新", "再次点击确认删除"):
        require(marker in contact_inbox, f"Studio contact inbox lacks {marker}")
    for marker in ("loadAnalyticsOverview", "exportAnalytics", "purgeExpiredAnalytics", 'role="dialog"', "aria-modal", "const periods: AnalyticsPeriod[] = [7, 30, 90, 180]", "资源错误", "performance_lcp", "精确性能值", "再次点击确认清理"):
        require(marker in analytics_observatory, f"Studio analytics observatory lacks {marker}")
    frontmatter = (ROOT / "studio/src/frontmatter.ts").read_text(encoding="utf-8")
    for marker in ("parseDocument", "updateFrontmatter", "isMissing"):
        require(marker in frontmatter, f"Structured frontmatter helper lacks {marker}")
    require("data-preview-language" in app, "Studio preview lacks language identity")
    require("studio-interaction" in styles and "prefers-reduced-motion: reduce" in styles, "Studio does not share the interaction language safely")
    require("now-editor" in styles and "timeline-editor" in styles and "git-review-panel" in styles and "version-record__form" in styles and "music-library__record" in styles and "contact-inbox__ledger" in styles and "analytics-observatory__breakdowns" in styles and "data-responsive-glass" in app, "Studio tools do not share the established visual system")
    require(not (ROOT / "src/pages/studio").exists(), "Studio must not be exposed as a public Astro route")
    if (ROOT / "dist").exists():
        public_html = "\n".join(path.read_text(encoding="utf-8") for path in (ROOT / "dist").rglob("*.html"))
        require("ARCHIVE STUDIO · LOCAL" not in public_html, "Studio UI leaked into the public build")
    for script in ("studio:dev", "studio:check", "studio:build", "studio:serve", "check:all"):
        require(script in package["scripts"], f"Root package lacks {script}")
    guide = (ROOT / "docs/archive-studio-local-guide.zh-CN.md").read_text(encoding="utf-8")
    for marker in ("127.0.0.1", "Markdown", "private/studio-history", "npm run studio:dev", "双语", "结构化元数据", "双语完整度", "正式预览", "记录版本", "父级仓库", "私密来信", "匿名统计"):
        require(marker in guide, f"Studio guide lacks {marker}")
    require("当前记录没有公开构建路由" in app, "Studio formal preview does not distinguish private drafts")


def check_local_api() -> None:
    with tempfile.TemporaryDirectory(prefix="archive-studio-test-") as temporary:
        fixture = Path(temporary)
        prepare_fixture(fixture)
        contact_database = fixture / "private/contact/contact.sqlite3"
        contact_fixture = prepare_contact_fixture(contact_database)
        analytics_database = fixture / "private/analytics/analytics.sqlite3"
        analytics_fixture = prepare_analytics_fixture(analytics_database)
        subprocess.run(["git", "init", "--quiet"], cwd=fixture, check=True)
        subprocess.run(["git", "config", "user.name", "Archive Studio Test"], cwd=fixture, check=True)
        subprocess.run(["git", "config", "user.email", "archive-studio-test@example.invalid"], cwd=fixture, check=True)
        subprocess.run(["git", "add", "package.json", ".gitignore"], cwd=fixture, check=True)
        subprocess.run(["git", "commit", "--quiet", "-m", "test: fixture baseline"], cwd=fixture, check=True)
        port = free_port()
        environment = {
            **os.environ,
            "ARCHIVE_STUDIO_ROOT": str(fixture),
            "ARCHIVE_STUDIO_PORT": str(port),
            "ARCHIVE_STUDIO_TEST": "1",
            "CONTACT_DB_PATH": str(contact_database),
            "CONTACT_RETENTION_DAYS": "365",
            "CONTACT_SMTP_HOST": "",
            "CONTACT_SMTP_USER": "",
            "CONTACT_SMTP_PASSWORD": "",
            "CONTACT_SMTP_FROM": "",
            "CONTACT_SMTP_TO": "",
            "ANALYTICS_DB_PATH": str(analytics_database),
            "ANALYTICS_RETENTION_DAYS": "180",
        }
        process = subprocess.Popen(
            ["node", str(ROOT / "studio/server.mjs"), "--api-only"],
            cwd=ROOT,
            env=environment,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
        )
        try:
            session = None
            for _ in range(50):
                if process.poll() is not None:
                    break
                try:
                    status, session = request(port, "/api/studio/session")
                    if status == 200:
                        break
                except OSError:
                    time.sleep(0.05)
            require(session is not None and session.get("token"), "Studio session did not start")
            token = session["token"]
            writing_fields = session["collections"]["writing"]["fields"]
            require(any(field["key"] == "title" and field.get("bilingual") for field in writing_fields), "Studio session lacks structured bilingual field definitions")
            require(any(field["key"] == "revisions" and field["type"] == "revisions" for field in writing_fields), "Studio session lacks the public revision editor")
            require(any(field["key"] == "sources" and field["type"] == "sources" for field in writing_fields), "Studio session lacks the note source editor")
            require(any(field["key"] == "related" and field.get("visibleWhen", {}).get("equals") == "note" for field in writing_fields), "Studio session lacks note-only relations")
            require(
                [variant["value"] for variant in session["collections"]["writing"]["templateVariants"]] == ["writing", "note"],
                "Studio session lacks the approved Writing template variants",
            )

            status, contact_inbox = request(port, "/api/studio/contact-inbox", token=token)
            require(status == 200 and contact_inbox["inbox"]["available"], "Studio did not open the private contact history")
            require(len(contact_inbox["inbox"]["messages"]) == 2, "Studio did not enforce retention while reading contact history")
            require(
                contact_inbox["inbox"]["counts"]["received"] == 1
                and contact_inbox["inbox"]["counts"]["replied"] == 1
                and all(message["id"] != contact_fixture["expiredId"] for message in contact_inbox["inbox"]["messages"]),
                "Studio returned incorrect private contact-history counts",
            )
            require(not contact_inbox["inbox"]["smtpConfigured"], "Studio reported SMTP as configured in the isolated fixture")

            status, filtered_contacts = request(port, "/api/studio/contact-inbox?status=received", token=token)
            require(
                status == 200
                and [message["id"] for message in filtered_contacts["inbox"]["messages"]] == [contact_fixture["receivedId"]],
                "Studio contact-history filter returned the wrong records",
            )
            status, invalid_contact_filter = request(port, "/api/studio/contact-inbox?status=unknown", token=token)
            require(status == 400 and not invalid_contact_filter["ok"], "Studio accepted an unknown contact-history status")

            status, _ = request(
                port,
                "/api/studio/contact-message",
                token=token,
                method="PUT",
                payload={"id": contact_fixture["receivedId"], "status": "reviewing", "expectedStatus": "received"},
            )
            require(status == 200, "Studio did not update a contact-message status")
            status, stale_contact = request(
                port,
                "/api/studio/contact-message",
                token=token,
                method="PUT",
                payload={"id": contact_fixture["receivedId"], "status": "replied", "expectedStatus": "received"},
            )
            require(status == 409 and not stale_contact["ok"], "Studio did not reject a stale contact-message status update")

            status, _ = request(
                port,
                "/api/studio/contact-retry-email",
                token=token,
                method="POST",
                payload={"id": contact_fixture["receivedId"], "expectedEmailStatus": "failed"},
            )
            require(status == 200, "Studio did not retry contact email synchronization")
            status, contact_after_retry = request(port, "/api/studio/contact-inbox", token=token)
            retried_message = next(message for message in contact_after_retry["inbox"]["messages"] if message["id"] == contact_fixture["receivedId"])
            require(retried_message["emailStatus"] == "unconfigured", "Studio did not preserve the result of an unconfigured email retry")

            status, exported_contacts = request(port, "/api/studio/contact-export", token=token, method="POST", payload={})
            export_path = fixture / exported_contacts["export"]["relativePath"]
            require(status == 200 and export_path.is_file(), "Studio did not export contact history inside private/")
            with export_path.open(newline="", encoding="utf-8") as exported_file:
                exported_rows = list(csv.DictReader(exported_file))
            require(len(exported_rows) == 2, "Studio contact export did not match retained history")
            exported_received = next(row for row in exported_rows if row["id"] == contact_fixture["receivedId"])
            require(exported_received["name"].startswith("'="), "Studio contact export left a spreadsheet formula executable")

            status, unconfirmed_delete = request(
                port,
                "/api/studio/contact-message",
                token=token,
                method="DELETE",
                payload={"id": contact_fixture["repliedId"], "expectedCreatedAt": contact_fixture["repliedAt"], "confirmed": False},
            )
            require(status == 422 and not unconfirmed_delete["ok"], "Studio deleted a contact record without explicit confirmation")
            status, _ = request(
                port,
                "/api/studio/contact-message",
                token=token,
                method="DELETE",
                payload={"id": contact_fixture["repliedId"], "expectedCreatedAt": contact_fixture["repliedAt"], "confirmed": True},
            )
            require(status == 200, "Studio did not delete the confirmed contact record")
            status, contact_after_delete = request(port, "/api/studio/contact-inbox", token=token)
            require(
                [message["id"] for message in contact_after_delete["inbox"]["messages"]] == [contact_fixture["receivedId"]],
                "Studio contact deletion did not update private history",
            )

            status, analytics = request(port, "/api/studio/analytics?days=7", token=token)
            require(status == 200 and analytics["overview"]["available"], "Studio did not open private anonymous analytics")
            require(
                analytics["overview"]["summary"] == {"events": 10, "pageViews": 4, "resourceErrors": 1, "activeDays": 2},
                "Studio anonymous-analytics summary is incorrect",
            )
            require(len(analytics["overview"]["series"]) == 7, "Studio anonymous-analytics trend returned the wrong range")
            require(
                analytics["overview"]["breakdowns"]["page"] == [{"value": "/zh/projects/", "count": 4}]
                and analytics["overview"]["breakdowns"]["resource_error"] == [{"value": "image", "count": 1}],
                "Studio anonymous-analytics breakdown is incorrect",
            )
            require(
                analytics["overview"]["breakdowns"]["performance_lcp"] == [{"value": "good", "count": 2}]
                and analytics["overview"]["breakdowns"]["performance_cls"] == [{"value": "needs-improvement", "count": 1}],
                "Studio Core Web Vitals breakdown is incorrect",
            )
            with sqlite3.connect(analytics_database) as connection:
                remaining_days = {row[0] for row in connection.execute("SELECT DISTINCT day FROM analytics_daily")}
            require(analytics_fixture["expiredDay"] not in remaining_days, "Studio did not enforce analytics retention while reading")

            with sqlite3.connect(analytics_database) as connection:
                connection.execute(
                    "INSERT INTO analytics_daily(day, metric, value, count) VALUES (?, ?, ?, ?)",
                    (analytics_fixture["expiredDay"], "event", "navigation", 3),
                )
            status, unconfirmed_cleanup = request(
                port,
                "/api/studio/analytics",
                token=token,
                method="DELETE",
                payload={"confirmed": False},
            )
            require(status == 422 and not unconfirmed_cleanup["ok"], "Studio cleaned analytics without explicit confirmation")
            status, cleanup = request(
                port,
                "/api/studio/analytics",
                token=token,
                method="DELETE",
                payload={"confirmed": True},
            )
            require(status == 200 and cleanup["cleanup"]["removed"] == 1, "Studio did not clean the expired analytics aggregate")

            status, exported_analytics = request(port, "/api/studio/analytics-export", token=token, method="POST", payload={})
            analytics_export_path = fixture / exported_analytics["export"]["relativePath"]
            require(status == 200 and analytics_export_path.is_file(), "Studio did not export analytics inside private/")
            with analytics_export_path.open(newline="", encoding="utf-8") as exported_file:
                analytics_rows = list(csv.DictReader(exported_file))
            require(analytics_rows and all(row["day"] != analytics_fixture["expiredDay"] for row in analytics_rows), "Studio analytics export included expired data")

            status, now_opened = request(port, "/api/studio/now", token=token)
            require(status == 200 and now_opened["record"]["data"]["zh"]["sections"][0]["key"] == "learning", "Studio did not return structured Now data")
            now_data = copy.deepcopy(now_opened["record"]["data"])
            incomplete_draft = copy.deepcopy(now_data)
            incomplete_draft["zh"]["sections"][0]["entries"][0]["title"] = ""
            status, now_draft = request(port, "/api/studio/now-draft", token=token, method="PUT", payload={"revision": now_opened["record"]["revision"], "data": incomplete_draft})
            require(status == 200 and now_draft["draft"]["data"]["zh"]["sections"][0]["entries"][0]["title"] == "", "Now autosave rejected an incomplete working draft")
            status, now_reopened = request(port, "/api/studio/now", token=token)
            require(now_reopened["draft"] is not None, "Studio did not return the recoverable Now draft")

            now_data["zh"]["sections"][0]["status"] = "测试中的近期状态"
            now_data["en"]["sections"][0]["status"] = "Recent status under test"
            status, now_saved = request(port, "/api/studio/now", token=token, method="PUT", payload={"expectedRevision": now_opened["record"]["revision"], "data": now_data})
            require(status == 200 and now_saved["record"]["revision"] != now_opened["record"]["revision"], "Studio did not save Now with revision control")
            require(not (fixture / "private/studio-drafts/now.json").exists(), "Saving Now did not remove its working draft")
            now_history = list((fixture / "private/studio-history").rglob("now.json"))
            require(len(now_history) == 1, "Studio did not preserve the previous Now revision")

            status, stale_now = request(port, "/api/studio/now", token=token, method="PUT", payload={"expectedRevision": now_opened["record"]["revision"], "data": now_data})
            require(status == 409 and "changed" in stale_now["error"], "Studio did not reject a stale Now revision")

            mismatched_now = copy.deepcopy(now_saved["record"]["data"])
            mismatched_now["en"]["sections"][0]["entries"].pop()
            status, rejected_now = request(port, "/api/studio/now", token=token, method="PUT", payload={"expectedRevision": now_saved["record"]["revision"], "data": mismatched_now})
            require(status == 422 and "same number" in rejected_now["error"], "Studio accepted mismatched bilingual Now entries")

            invalid_link_now = copy.deepcopy(now_saved["record"]["data"])
            invalid_link_now["zh"]["sections"][0]["entries"][0]["href"] = "/zh/projects/escape/"
            invalid_link_now["zh"]["sections"][0]["entries"][0]["linkLabel"] = "查看"
            invalid_link_now["en"]["sections"][0]["entries"][0]["href"] = "/zh/projects/escape/"
            invalid_link_now["en"]["sections"][0]["entries"][0]["linkLabel"] = "View"
            status, rejected_now = request(port, "/api/studio/now", token=token, method="PUT", payload={"expectedRevision": now_saved["record"]["revision"], "data": invalid_link_now})
            require(status == 422 and "invalid site link" in rejected_now["error"], "Studio accepted a language-prefixed Now link")

            forbidden_now = copy.deepcopy(now_saved["record"]["data"])
            forbidden_now["zh"]["sections"][0]["entries"][0]["description"] = "本页遵循公开披露边界，不展示敏感实现。"
            status, rejected_now = request(port, "/api/studio/now", token=token, method="PUT", payload={"expectedRevision": now_saved["record"]["revision"], "data": forbidden_now})
            require(status == 422 and "Public-copy rule" in rejected_now["error"], "Studio Now save bypassed public-copy rules")

            status, timeline_opened = request(port, "/api/studio/timeline", token=token)
            require(status == 200 and timeline_opened["record"]["data"]["entries"][0]["id"], "Studio did not return structured Timeline data")
            timeline_data = copy.deepcopy(timeline_opened["record"]["data"])
            timeline_draft_data = copy.deepcopy(timeline_data)
            timeline_draft_data["entries"][0]["zh"]["title"] = ""
            status, timeline_draft = request(port, "/api/studio/timeline-draft", token=token, method="PUT", payload={"revision": timeline_opened["record"]["revision"], "data": timeline_draft_data})
            require(status == 200 and timeline_draft["draft"]["data"]["entries"][0]["zh"]["title"] == "", "Timeline autosave rejected an incomplete working draft")
            timeline_data["entries"][0]["zh"]["context"] = "测试站点"
            timeline_data["entries"][0]["en"]["context"] = "Test site"
            status, timeline_saved = request(port, "/api/studio/timeline", token=token, method="PUT", payload={"expectedRevision": timeline_opened["record"]["revision"], "data": timeline_data})
            require(status == 200 and timeline_saved["record"]["revision"] != timeline_opened["record"]["revision"], "Studio did not save Timeline with revision control")
            require(not (fixture / "private/studio-drafts/timeline.json").exists(), "Saving Timeline did not remove its working draft")
            require(len(list((fixture / "private/studio-history").rglob("timeline.json"))) == 1, "Studio did not preserve the previous Timeline revision")

            invalid_timeline = copy.deepcopy(timeline_saved["record"]["data"])
            invalid_timeline["entries"][0]["href"] = "/en/projects/escape/"
            status, rejected_timeline = request(port, "/api/studio/timeline", token=token, method="PUT", payload={"expectedRevision": timeline_saved["record"]["revision"], "data": invalid_timeline})
            require(status == 422 and "invalid site link" in rejected_timeline["error"], "Studio accepted a language-prefixed Timeline link")

            status, git_review = request(port, "/api/studio/git-review", token=token)
            require(status == 200 and git_review["review"]["available"], "Studio did not provide scoped Git review")
            require(git_review["review"]["files"] and git_review["review"]["canCommit"], f"Dedicated Studio fixture did not allow a scoped version record: {git_review['review']}")
            require(git_review["review"]["revision"], "Git review did not provide a worktree revision")

            status, unauthorized = request(port, "/api/studio/entries")
            require(status == 403 and not unauthorized["ok"], "Studio accepted an API request without its session token")

            status, inventory = request(port, "/api/studio/entries", token=token)
            require(status == 200 and len(inventory["entries"]) == 1, "Studio inventory did not pair bilingual content")
            entry = inventory["entries"][0]
            require(entry["zh"] and entry["en"], "Studio inventory lost a translation")

            query = urllib.parse.urlencode({"collection": "writing", "translationKey": "sample-entry"})
            status, opened = request(port, f"/api/studio/entry?{query}", token=token)
            require(status == 200 and opened["pair"]["zh"]["body"].strip().endswith("Initial body."), "Studio did not return source Markdown")
            zh = opened["pair"]["zh"]

            save_payload = {
                "collection": "writing",
                "language": "zh",
                "fileSlug": "sample-entry",
                "expectedRevision": zh["revision"],
                "frontmatter": zh["frontmatter"],
                "body": "## First section\n\nSaved through Studio.\n",
            }
            status, saved = request(port, "/api/studio/entry", token=token, method="PUT", payload=save_payload)
            require(status == 200 and saved["document"]["revision"] != zh["revision"], "Studio did not atomically save the document")
            require("Saved through Studio" in (fixture / "src/content/writing/zh/sample-entry.md").read_text(encoding="utf-8"), "Saved content did not reach Markdown")
            history = list((fixture / "private/studio-history").rglob("sample-entry.md"))
            require(len(history) == 1 and "Initial body" in history[0].read_text(encoding="utf-8"), "Studio did not preserve the previous revision")

            status, conflict = request(port, "/api/studio/entry", token=token, method="PUT", payload=save_payload)
            require(status == 409 and "changed" in conflict["error"], "Studio did not reject a stale revision")

            english_path = fixture / "src/content/writing/en/sample-entry.md"
            english_path.write_text(english_path.read_text(encoding="utf-8") + "\nExternal edit.\n", encoding="utf-8")
            pair_payload = {
                "collection": "writing",
                "translationKey": "sample-entry",
                "documents": {
                    "zh": {
                        "collection": "writing",
                        "language": "zh",
                        "fileSlug": "sample-entry",
                        "expectedRevision": saved["document"]["revision"],
                        "frontmatter": saved["document"]["frontmatter"],
                        "body": "## First section\n\nThis must not be written after an English conflict.\n",
                    },
                    "en": {
                        "collection": "writing",
                        "language": "en",
                        "fileSlug": "sample-entry",
                        "expectedRevision": opened["pair"]["en"]["revision"],
                        "frontmatter": opened["pair"]["en"]["frontmatter"],
                        "body": "## First section\n\nEnglish pair edit.\n",
                    },
                },
            }
            status, conflict = request(port, "/api/studio/pair", token=token, method="PUT", payload=pair_payload)
            require(status == 409, "Studio did not preflight both translations before a paired save")
            require("This must not be written" not in (fixture / "src/content/writing/zh/sample-entry.md").read_text(encoding="utf-8"), "Paired conflict caused a partial Chinese write")

            status, current = request(port, f"/api/studio/entry?{query}", token=token)
            current_pair = current["pair"]
            mismatched_revisions = {
                "collection": "writing",
                "translationKey": "sample-entry",
                "documents": {},
            }
            for language, revision_date in (("zh", "2026-07-24"), ("en", "2026-07-25")):
                document = current_pair[language]
                frontmatter = document["frontmatter"].replace(
                    "updatedAt: 2026-07-23",
                    f"updatedAt: {revision_date}\nrevisions:\n  - date: {revision_date}\n    summary: Public revision {language}.",
                )
                mismatched_revisions["documents"][language] = {
                    "collection": "writing",
                    "language": language,
                    "fileSlug": "sample-entry",
                    "expectedRevision": document["revision"],
                    "frontmatter": frontmatter,
                    "body": document["body"],
                }
            status, rejected_revisions = request(port, "/api/studio/pair", token=token, method="PUT", payload=mismatched_revisions)
            require(status == 422 and "same type, status, dates" in rejected_revisions["error"], "Studio accepted mismatched bilingual revision dates")

            mismatched_note_network = {
                "collection": "writing",
                "translationKey": "sample-entry",
                "documents": {},
            }
            for language, related, source_url in (
                ("zh", "[note-target-zh]", "https://example.com/source-zh"),
                ("en", "[note-target-en]", "https://example.com/source-en"),
            ):
                document = current_pair[language]
                frontmatter = document["frontmatter"].replace(
                    "kind: technical",
                    "kind: note\nmaturity: seedling",
                ).replace(
                    "readingMinutes:",
                    f"aliases: []\nrelated: {related}\nsources:\n  - label: Source {language}\n    url: {source_url}\nreadingMinutes:",
                )
                mismatched_note_network["documents"][language] = {
                    "collection": "writing",
                    "language": language,
                    "fileSlug": "sample-entry",
                    "expectedRevision": document["revision"],
                    "frontmatter": frontmatter,
                    "body": document["body"],
                }
            status, rejected_note_network = request(port, "/api/studio/pair", token=token, method="PUT", payload=mismatched_note_network)
            require(status == 422 and "relations, and source URLs" in rejected_note_network["error"], "Studio accepted mismatched bilingual note relations and sources")

            for language, body in (("zh", "## First section\n\nChinese paired save.\n"), ("en", "## First section\n\nEnglish paired save.\n")):
                document = current_pair[language]
                pair_payload["documents"][language] = {
                    "collection": "writing",
                    "language": language,
                    "fileSlug": "sample-entry",
                    "expectedRevision": document["revision"],
                    "frontmatter": document["frontmatter"],
                    "body": body,
                }
            status, paired = request(port, "/api/studio/pair", token=token, method="PUT", payload=pair_payload)
            require(status == 200 and "Chinese paired save" in paired["pair"]["zh"]["body"] and "English paired save" in paired["pair"]["en"]["body"], "Studio did not save the bilingual pair together")

            # Add a gallery pair to exercise the local derivative and rights-register transaction.
            for language, title in (("zh", "素材测试"), ("en", "Asset test")):
                directory = fixture / "src/content/gallery" / language
                directory.mkdir(parents=True, exist_ok=True)
                (directory / "asset-test.md").write_text(
                    f"""---
language: {language}
translationKey: asset-test
slug: asset-test
title: {title}
summary: Concrete gallery test.
kind: photography
series: Test
createdAt: \"2026.07\"
locationVisibility: private
rights: self-created
publicationStatus: draft
disclosure: private
updatedAt: 2026-07-23
media: []
order: 999
---

Gallery body.
""",
                    encoding="utf-8",
                )
            gallery_query = urllib.parse.urlencode({"collection": "gallery", "translationKey": "asset-test"})
            status, gallery_opened = request(port, f"/api/studio/entry?{gallery_query}", token=token)
            require(status == 200, "Studio did not open the gallery fixture")
            webp = base64.b64encode(b"RIFF\x04\x00\x00\x00WEBP").decode()
            asset_payload = {
                "translationKey": "asset-test",
                "fileSlug": "asset-test",
                "expectedRevisions": {
                    "zh": gallery_opened["pair"]["zh"]["revision"],
                    "en": gallery_opened["pair"]["en"]["revision"],
                },
                "assetSlug": "museum-window",
                "rights": "self-created",
                "creator": "Stefan Pao",
                "title": {"zh": "博物馆窗影", "en": "Museum window"},
                "use": {"zh": "画廊作品展示", "en": "Gallery work display"},
                "alt": {"zh": "窗边落下的光影", "en": "Light falling beside a window"},
                "caption": {"zh": "", "en": ""},
                "derivatives": [
                    {"width": 640, "height": 480, "mimeType": "image/webp", "data": webp},
                    {"width": 1280, "height": 960, "mimeType": "image/webp", "data": webp},
                ],
            }
            status, imported = request(port, "/api/studio/assets/gallery-image", token=token, method="POST", payload=asset_payload)
            require(status == 201 and len(imported["assets"]) == 2, "Studio did not import responsive gallery derivatives")
            require((fixture / "public/gallery/asset-test/museum-window-640w.webp").exists(), "Studio did not write the derived image")
            require("sources:" in (fixture / "src/content/gallery/zh/asset-test.md").read_text(encoding="utf-8"), "Studio did not write responsive media metadata")
            rights = json.loads((fixture / "src/data/rights-register.json").read_text(encoding="utf-8"))
            require(len(rights["publicAssets"]) == 2 and rights["publicAssets"][0]["creator"] == "Stefan Pao", "Studio did not register imported image rights")

            status, library = request(port, "/api/studio/assets/gallery?translationKey=asset-test", token=token)
            require(status == 200 and len(library["media"]) == 1 and library["media"][0]["synchronized"], "Studio did not list synchronized Gallery media")

            replacement_payload = {
                **asset_payload,
                "mediaIndex": 0,
                "assetSlug": "museum-window-reframed",
                "expectedRevisions": {
                    "zh": imported["pair"]["zh"]["revision"],
                    "en": imported["pair"]["en"]["revision"],
                },
            }
            status, replaced = request(port, "/api/studio/assets/gallery-image", token=token, method="PUT", payload=replacement_payload)
            require(status == 201 and (fixture / "public/gallery/asset-test/museum-window-reframed-640w.webp").exists(), f"Studio did not replace an existing Gallery image: {status} {replaced}")
            require(not (fixture / "public/gallery/asset-test/museum-window-640w.webp").exists(), "Studio left the replaced Gallery image in public/")
            require(list((fixture / "private/studio-history").rglob("museum-window-640w.webp")), "Studio did not preserve replaced image history")

            audio = base64.b64encode(b"ID3\x04\x00\x00\x00\x00\x00\x00\x00\x00").decode()
            audio_payload = {
                "translationKey": "asset-test",
                "fileSlug": "asset-test",
                "expectedRevisions": {
                    "zh": replaced["pair"]["zh"]["revision"],
                    "en": replaced["pair"]["en"]["revision"],
                },
                "assetSlug": "museum-room-tone",
                "rights": "self-created",
                "creator": "Stefan Pao",
                "title": {"zh": "展厅环境声", "en": "Gallery room tone"},
                "use": {"zh": "声音作品播放", "en": "Sound work playback"},
                "alt": {"zh": "一段缓慢的展厅环境声", "en": "A slow gallery room ambience"},
                "caption": {"zh": "", "en": ""},
                "mimeType": "audio/mpeg",
                "durationSeconds": 62,
                "data": audio,
            }
            status, audio_imported = request(port, "/api/studio/assets/gallery-audio", token=token, method="POST", payload=audio_payload)
            require(status == 201 and audio_imported["asset"]["duration"] == "1:02", "Studio did not import Gallery audio with duration metadata")
            require((fixture / "public/gallery/asset-test/museum-room-tone.mp3").exists(), "Studio did not write the Gallery audio file")

            status, mixed_library = request(port, "/api/studio/assets/gallery?translationKey=asset-test", token=token)
            require(status == 200 and [item["type"] for item in mixed_library["media"]] == ["image", "audio"], "Studio did not list image and audio together")
            delete_payload = {
                "translationKey": "asset-test",
                "fileSlug": "asset-test",
                "mediaIndex": 0,
                "expectedRevisions": {
                    "zh": audio_imported["pair"]["zh"]["revision"],
                    "en": audio_imported["pair"]["en"]["revision"],
                },
            }
            status, removed = request(port, "/api/studio/assets/gallery", token=token, method="DELETE", payload=delete_payload)
            require(status == 200 and len(removed["media"]) == 1 and removed["media"][0]["type"] == "audio", "Studio did not remove a Gallery image transactionally")
            require(not (fixture / "public/gallery/asset-test/museum-window-reframed-640w.webp").exists(), "Studio did not remove Gallery image files from public/")
            rights = json.loads((fixture / "src/data/rights-register.json").read_text(encoding="utf-8"))
            require(len(rights["publicAssets"]) == 1 and rights["publicAssets"][0]["path"].endswith(".mp3"), "Studio did not keep the rights register synchronized after removal")

            status, music_opened = request(port, "/api/studio/music", token=token)
            require(status == 200 and music_opened["library"]["tracks"] == [], "Studio did not return the empty music library")
            music_payload = {
                "expectedRevision": music_opened["library"]["revision"],
                "id": "midnight-test",
                "rights": "self-created",
                "creator": "Stefan Pao",
                "title": {"zh": "深夜测试曲", "en": "Midnight test"},
                "artist": {"zh": "Stefan Pao", "en": "Stefan Pao"},
                "rightsNote": {
                    "zh": "本人创作并确认可在个人网站公开播放。",
                    "en": "Created by Stefan Pao and cleared for public playback on this site.",
                },
                "use": {"zh": "全站背景音乐", "en": "Site-wide background music"},
                "suggestedRooms": ["archive", "writing"],
                "mimeType": "audio/mpeg",
                "durationSeconds": 62,
                "data": audio,
            }
            status, music_imported = request(port, "/api/studio/music", token=token, method="POST", payload=music_payload)
            require(status == 201 and music_imported["library"]["tracks"][0]["id"] == "midnight-test", "Studio did not import a global music track")
            music_path = fixture / "public/music/midnight-test.mp3"
            require(music_path.exists(), "Studio did not write the global music file")
            music_data = json.loads((fixture / "src/data/music.json").read_text(encoding="utf-8"))
            require(music_data["tracks"][0]["suggestedRooms"] == ["archive", "writing"], "Studio did not write music.json metadata")
            rights = json.loads((fixture / "src/data/rights-register.json").read_text(encoding="utf-8"))
            require(any(item["path"] == "/music/midnight-test.mp3" and item["kind"] == "audio" for item in rights["publicAssets"]), "Studio did not register global music rights")

            update_payload = {
                key: value for key, value in music_payload.items()
                if key not in {"mimeType", "durationSeconds", "data"}
            }
            update_payload["expectedRevision"] = music_imported["library"]["revision"]
            update_payload["title"] = {"zh": "深夜测试曲 · 修订", "en": "Midnight test · revised"}
            update_payload["suggestedRooms"] = ["profile"]
            status, music_updated = request(port, "/api/studio/music", token=token, method="PUT", payload=update_payload)
            require(status == 200 and music_updated["library"]["tracks"][0]["title"]["zh"].endswith("修订"), "Studio did not update global music metadata")
            require(music_updated["library"]["tracks"][0]["suggestedRooms"] == ["profile"], "Studio did not update suggested rooms")

            stale_update = {**update_payload, "expectedRevision": music_opened["library"]["revision"]}
            status, stale_music = request(port, "/api/studio/music", token=token, method="PUT", payload=stale_update)
            require(status == 409 and "changed" in stale_music["error"], "Studio did not reject stale music metadata")

            status, music_deleted = request(
                port,
                "/api/studio/music",
                token=token,
                method="DELETE",
                payload={"expectedRevision": music_updated["library"]["revision"], "id": "midnight-test"},
            )
            require(status == 200 and music_deleted["library"]["tracks"] == [], "Studio did not delete the global music track")
            require(not music_path.exists(), "Studio left the deleted music file in public/")
            rights = json.loads((fixture / "src/data/rights-register.json").read_text(encoding="utf-8"))
            require(not any(item["path"].startswith("/music/") for item in rights["publicAssets"]), "Studio left deleted music in the rights register")
            require(list((fixture / "private/studio-history").rglob("music.json")), "Studio did not preserve music-library history")

            rejected_asset = {**asset_payload, "assetSlug": "../escape"}
            status, rejected = request(port, "/api/studio/assets/gallery-image", token=token, method="POST", payload=rejected_asset)
            require(status == 400 and "Invalid" in rejected["error"], "Studio did not reject gallery asset path traversal")

            traversal = {**save_payload, "fileSlug": "../escape", "expectedRevision": None}
            status, rejected = request(port, "/api/studio/entry", token=token, method="PUT", payload=traversal)
            require(status == 400 and "Invalid" in rejected["error"], "Studio did not reject path traversal")

            forbidden = {**save_payload, "expectedRevision": saved["document"]["revision"], "body": "本页遵循公开披露边界，不展示敏感实现。"}
            status, rejected = request(port, "/api/studio/entry", token=token, method="PUT", payload=forbidden)
            require(status == 422 and "Public-copy rule" in rejected["error"], "Studio did not enforce public-copy rules before saving")

            draft_payload = {
                "collection": "writing",
                "translationKey": "sample-entry",
                "documents": {"zh": {**save_payload, "language": "zh", "revision": saved["document"]["revision"]}},
            }
            status, draft = request(port, "/api/studio/draft", token=token, method="PUT", payload=draft_payload)
            require(status == 200 and draft["draft"]["savedAt"], "Studio did not save a private work draft")
            status, reopened = request(port, f"/api/studio/entry?{query}", token=token)
            require(reopened["draft"] is not None, "Studio did not return the recoverable draft")
            status, _ = request(port, f"/api/studio/draft?{query}", token=token, method="DELETE")
            require(status == 200 and not (fixture / "private/studio-drafts/writing/sample-entry.json").exists(), "Studio did not discard its draft")

            status, created = request(
                port,
                "/api/studio/create",
                token=token,
                method="POST",
                payload={"collection": "writing", "fileSlug": "new-record", "translationKey": "new-record"},
            )
            require(status == 201 and created["pair"]["zh"] and created["pair"]["en"], "Studio did not create a bilingual template pair")

            status, created_note = request(
                port,
                "/api/studio/create",
                token=token,
                method="POST",
                payload={"collection": "writing", "fileSlug": "new-note", "translationKey": "new-note", "templateVariant": "note"},
            )
            require(status == 201 and created_note["pair"]["zh"] and created_note["pair"]["en"], "Studio did not create a bilingual Note template pair")
            note_source = (fixture / "src/content/writing/zh/new-note.md").read_text(encoding="utf-8")
            require(
                "kind: note" in note_source
                and "maturity: seedling" in note_source
                and "aliases: []" in note_source
                and "related: []" in note_source
                and "sources: []" in note_source,
                "Studio Note creation did not use the dedicated Note template",
            )
            status, rejected_template = request(
                port,
                "/api/studio/create",
                token=token,
                method="POST",
                payload={"collection": "writing", "fileSlug": "bad-template", "translationKey": "bad-template", "templateVariant": "../private"},
            )
            require(status == 400 and "Invalid template variant" in rejected_template["error"], "Studio accepted an unapproved template path")

            status, validation = request(port, "/api/studio/validate", token=token, method="POST", payload={})
            require(status == 200 and validation["ok"], "Studio validation action did not run the project check")

            status, preview = request(port, "/api/studio/build-preview", token=token, method="POST", payload={})
            require(status == 200 and preview["ok"] and preview["baseUrl"].endswith(str(port)), "Studio did not generate a formal build preview")
            require(
                preview["linkReport"]["available"]
                and preview["linkReport"]["pages"] == 1
                and preview["linkReport"]["checkedReferences"] == 0
                and preview["linkReport"]["issues"] == [],
                "Studio did not return structured link-audit details for the fresh build",
            )
            status, html, headers = request_text(port, "/zh/writing/sample-entry/")
            require(status == 200 and "FORMAL PREVIEW" in html, "Studio did not serve the generated preview page")
            require(headers.get("X-Frame-Options") == "SAMEORIGIN", "Studio preview response lacks local framing protection")

            status, unconfirmed_commit = request(
                port,
                "/api/studio/git-commit",
                token=token,
                method="POST",
                payload={"expectedRevision": git_review["review"]["revision"], "message": "content: archive fixture", "confirmed": False},
            )
            require(status == 422 and "确认" in unconfirmed_commit["error"], "Studio accepted a version record without explicit scope confirmation")

            status, stale_commit = request(
                port,
                "/api/studio/git-commit",
                token=token,
                method="POST",
                payload={"expectedRevision": "stale", "message": "content: archive fixture", "confirmed": True},
            )
            require(status == 409 and "发生变化" in stale_commit["error"], "Studio accepted a stale version-review revision")

            status, git_review = request(port, "/api/studio/git-review", token=token)
            status, committed = request(
                port,
                "/api/studio/git-commit",
                token=token,
                method="POST",
                payload={
                    "expectedRevision": git_review["review"]["revision"],
                    "message": "content: archive fixture",
                    "confirmed": True,
                },
            )
            require(status == 200 and committed["commit"]["shortHash"], "Studio did not create the confirmed local version record")
            require(committed["build"]["ok"], "Studio recorded a version without a successful full build")
            require(committed["review"]["files"] == [], "Studio left project changes outside the version record")
            latest_message = subprocess.run(
                ["git", "log", "-1", "--pretty=%s"],
                cwd=fixture,
                check=True,
                capture_output=True,
                text=True,
            ).stdout.strip()
            require(latest_message == "content: archive fixture", "Studio wrote an unexpected Git commit message")
        finally:
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
            if process.returncode not in (0, -15):
                output = process.stdout.read() if process.stdout else ""
                raise AssertionError(f"Studio API exited unexpectedly: {output}")


def check_parent_repository_guard() -> None:
    with tempfile.TemporaryDirectory(prefix="archive-studio-parent-guard-") as temporary:
        repository = Path(temporary)
        project = repository / "nested-site"
        project.mkdir()
        (repository / "parent-project.txt").write_text("unrelated parent repository\n", encoding="utf-8")
        (project / "site-change.md").write_text("website change\n", encoding="utf-8")
        subprocess.run(["git", "init", "--quiet"], cwd=repository, check=True)
        subprocess.run(["git", "config", "user.name", "Parent Repository Test"], cwd=repository, check=True)
        subprocess.run(["git", "config", "user.email", "parent-test@example.invalid"], cwd=repository, check=True)
        subprocess.run(["git", "add", "parent-project.txt"], cwd=repository, check=True)
        subprocess.run(["git", "commit", "--quiet", "-m", "test: unrelated parent"], cwd=repository, check=True)

        port = free_port()
        environment = {
            **os.environ,
            "ARCHIVE_STUDIO_ROOT": str(project),
            "ARCHIVE_STUDIO_PORT": str(port),
            "ARCHIVE_STUDIO_TEST": "1",
        }
        process = subprocess.Popen(
            ["node", str(ROOT / "studio/server.mjs"), "--api-only"],
            cwd=ROOT,
            env=environment,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
        )
        try:
            session = None
            for _ in range(50):
                if process.poll() is not None:
                    break
                try:
                    status, session = request(port, "/api/studio/session")
                    if status == 200:
                        break
                except OSError:
                    time.sleep(0.05)
            require(session is not None and session.get("token"), "Parent-repository guard fixture did not start")
            token = session["token"]
            status, review = request(port, "/api/studio/git-review", token=token)
            require(status == 200 and not review["review"]["canCommit"], "Studio allowed version recording inside a parent repository")
            require(
                any("不是独立 Git 仓库" in blocker for blocker in review["review"]["commitBlockers"]),
                "Parent-repository guard did not explain the repository boundary",
            )
            status, rejected = request(
                port,
                "/api/studio/git-commit",
                token=token,
                method="POST",
                payload={
                    "expectedRevision": review["review"]["revision"],
                    "message": "content: should not commit",
                    "confirmed": True,
                },
            )
            require(status == 409 and "不允许记录版本" in rejected["error"], "Studio versioned changes into the parent repository")
            latest_message = subprocess.run(
                ["git", "log", "-1", "--pretty=%s"],
                cwd=repository,
                check=True,
                capture_output=True,
                text=True,
            ).stdout.strip()
            require(latest_message == "test: unrelated parent", "Studio mutated the unrelated parent repository")
        finally:
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
            if process.returncode not in (0, -15):
                output = process.stdout.read() if process.stdout else ""
                raise AssertionError(f"Parent-repository guard API exited unexpectedly: {output}")


def check_failed_build_guard() -> None:
    with tempfile.TemporaryDirectory(prefix="archive-studio-build-guard-") as temporary:
        project = Path(temporary)
        (project / "package.json").write_text(
            json.dumps({"name": "failed-build-guard", "private": True, "scripts": {"build": "node -e \"process.exit(7)\""}}),
            encoding="utf-8",
        )
        subprocess.run(["git", "init", "--quiet"], cwd=project, check=True)
        subprocess.run(["git", "config", "user.name", "Build Guard Test"], cwd=project, check=True)
        subprocess.run(["git", "config", "user.email", "build-guard@example.invalid"], cwd=project, check=True)
        subprocess.run(["git", "add", "package.json"], cwd=project, check=True)
        subprocess.run(["git", "commit", "--quiet", "-m", "test: build guard baseline"], cwd=project, check=True)
        (project / "pending.md").write_text("must remain uncommitted\n", encoding="utf-8")

        port = free_port()
        environment = {
            **os.environ,
            "ARCHIVE_STUDIO_ROOT": str(project),
            "ARCHIVE_STUDIO_PORT": str(port),
            "ARCHIVE_STUDIO_TEST": "1",
        }
        process = subprocess.Popen(
            ["node", str(ROOT / "studio/server.mjs"), "--api-only"],
            cwd=ROOT,
            env=environment,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
        )
        try:
            session = None
            for _ in range(50):
                if process.poll() is not None:
                    break
                try:
                    status, session = request(port, "/api/studio/session")
                    if status == 200:
                        break
                except OSError:
                    time.sleep(0.05)
            require(session is not None and session.get("token"), "Failed-build guard fixture did not start")
            token = session["token"]
            status, review = request(port, "/api/studio/git-review", token=token)
            require(status == 200 and review["review"]["canCommit"], "Failed-build guard fixture was not eligible before validation")
            status, rejected = request(
                port,
                "/api/studio/git-commit",
                token=token,
                method="POST",
                payload={
                    "expectedRevision": review["review"]["revision"],
                    "message": "content: must not commit",
                    "confirmed": True,
                },
            )
            require(status == 422 and "构建未通过" in rejected["error"], "Studio committed after a failed full build")
            commit_count = subprocess.run(
                ["git", "rev-list", "--count", "HEAD"],
                cwd=project,
                check=True,
                capture_output=True,
                text=True,
            ).stdout.strip()
            require(commit_count == "1", "Failed build created an unexpected Git commit")
            status_output = subprocess.run(
                ["git", "status", "--short"],
                cwd=project,
                check=True,
                capture_output=True,
                text=True,
            ).stdout
            require("?? pending.md" in status_output, "Failed build changed the pending worktree scope")
        finally:
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
            if process.returncode not in (0, -15):
                output = process.stdout.read() if process.stdout else ""
                raise AssertionError(f"Failed-build guard API exited unexpectedly: {output}")


def check_conflict_guard() -> None:
    with tempfile.TemporaryDirectory(prefix="archive-studio-conflict-guard-") as temporary:
        project = Path(temporary)
        (project / "record.txt").write_text("baseline\n", encoding="utf-8")
        subprocess.run(["git", "init", "--quiet"], cwd=project, check=True)
        subprocess.run(["git", "config", "user.name", "Conflict Guard Test"], cwd=project, check=True)
        subprocess.run(["git", "config", "user.email", "conflict-guard@example.invalid"], cwd=project, check=True)
        subprocess.run(["git", "add", "record.txt"], cwd=project, check=True)
        subprocess.run(["git", "commit", "--quiet", "-m", "test: conflict baseline"], cwd=project, check=True)
        base_branch = subprocess.run(
            ["git", "branch", "--show-current"],
            cwd=project,
            check=True,
            capture_output=True,
            text=True,
        ).stdout.strip()
        subprocess.run(["git", "checkout", "--quiet", "-b", "conflicting-change"], cwd=project, check=True)
        (project / "record.txt").write_text("branch version\n", encoding="utf-8")
        subprocess.run(["git", "commit", "--quiet", "-am", "test: branch change"], cwd=project, check=True)
        subprocess.run(["git", "checkout", "--quiet", base_branch], cwd=project, check=True)
        (project / "record.txt").write_text("main version\n", encoding="utf-8")
        subprocess.run(["git", "commit", "--quiet", "-am", "test: main change"], cwd=project, check=True)
        merge = subprocess.run(["git", "merge", "conflicting-change"], cwd=project, capture_output=True, text=True)
        require(merge.returncode != 0, "Conflict fixture did not create a merge conflict")

        port = free_port()
        environment = {
            **os.environ,
            "ARCHIVE_STUDIO_ROOT": str(project),
            "ARCHIVE_STUDIO_PORT": str(port),
            "ARCHIVE_STUDIO_TEST": "1",
        }
        process = subprocess.Popen(
            ["node", str(ROOT / "studio/server.mjs"), "--api-only"],
            cwd=ROOT,
            env=environment,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
        )
        try:
            session = None
            for _ in range(50):
                if process.poll() is not None:
                    break
                try:
                    status, session = request(port, "/api/studio/session")
                    if status == 200:
                        break
                except OSError:
                    time.sleep(0.05)
            require(session is not None and session.get("token"), "Conflict guard fixture did not start")
            token = session["token"]
            status, review = request(port, "/api/studio/git-review", token=token)
            require(status == 200 and not review["review"]["canCommit"], "Studio allowed version recording with unresolved conflicts")
            require(
                any("冲突" in blocker for blocker in review["review"]["commitBlockers"]),
                "Conflict guard did not explain the unresolved conflict",
            )
            status, rejected = request(
                port,
                "/api/studio/git-commit",
                token=token,
                method="POST",
                payload={
                    "expectedRevision": review["review"]["revision"],
                    "message": "content: should not commit conflict",
                    "confirmed": True,
                },
            )
            require(status == 409 and "不允许记录版本" in rejected["error"], "Studio created a version record during a merge conflict")
            merge_head = subprocess.run(
                ["git", "rev-parse", "--verify", "MERGE_HEAD"],
                cwd=project,
                capture_output=True,
                text=True,
            )
            require(merge_head.returncode == 0, "Studio altered the existing merge-conflict state")
        finally:
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
            if process.returncode not in (0, -15):
                output = process.stdout.read() if process.stdout else ""
                raise AssertionError(f"Conflict guard API exited unexpectedly: {output}")


if __name__ == "__main__":
    check_static_contract()
    check_local_api()
    check_parent_repository_guard()
    check_failed_build_guard()
    check_conflict_guard()
    print("Archive Studio local editing and safety checks passed.")
