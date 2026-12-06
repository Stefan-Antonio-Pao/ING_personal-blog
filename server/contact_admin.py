from __future__ import annotations

import argparse
import csv
import json
import sys
from pathlib import Path

from contact_service import ContactStore, Settings, send_notification


STATUSES = {"received", "reviewing", "replied", "archived"}


def rows_as_dicts(rows):
    return [dict(row) for row in rows]


def csv_safe(value):
    if not isinstance(value, str):
        return value
    if value.lstrip().startswith(("=", "+", "-", "@")):
        return f"'{value}"
    return value


def main() -> None:
    parser = argparse.ArgumentParser(description="Private contact-message administration")
    subparsers = parser.add_subparsers(dest="command", required=True)
    overview_parser = subparsers.add_parser("overview")
    overview_parser.add_argument("--status", choices=sorted(STATUSES))
    overview_parser.add_argument("--limit", type=int, default=200)
    list_parser = subparsers.add_parser("list")
    list_parser.add_argument("--status", choices=sorted(STATUSES))
    list_parser.add_argument("--limit", type=int, default=50)
    export_parser = subparsers.add_parser("export")
    export_parser.add_argument("path", type=Path)
    update_parser = subparsers.add_parser("status")
    update_parser.add_argument("id")
    update_parser.add_argument("value", choices=sorted(STATUSES))
    update_parser.add_argument("--expected", choices=sorted(STATUSES))
    delete_parser = subparsers.add_parser("delete")
    delete_parser.add_argument("id")
    delete_parser.add_argument("--expected-created-at")
    subparsers.add_parser("purge-expired")
    retry_parser = subparsers.add_parser("retry-email")
    retry_parser.add_argument("id")
    retry_parser.add_argument("--expected-email-status")
    args = parser.parse_args()

    settings = Settings.from_environment()
    store = ContactStore(settings, require_rate_secret=False)
    if args.command == "purge-expired":
        print(store.purge_expired_messages())
        return
    if args.command in {"overview", "list", "export"}:
        store.purge_expired_messages()

    with store.connect() as connection:
        if args.command == "overview":
            if not 1 <= args.limit <= 500:
                sys.exit("Limit must be between 1 and 500")
            counts = {
                status: connection.execute(
                    "SELECT COUNT(*) FROM contact_messages WHERE status = ?",
                    (status,),
                ).fetchone()[0]
                for status in sorted(STATUSES)
            }
            if args.status:
                rows = connection.execute(
                    "SELECT * FROM contact_messages WHERE status = ? ORDER BY created_at DESC LIMIT ?",
                    (args.status, args.limit),
                ).fetchall()
            else:
                rows = connection.execute(
                    "SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT ?",
                    (args.limit,),
                ).fetchall()
            print(
                json.dumps(
                    {
                        "database": str(settings.database_path),
                        "retentionDays": settings.retention_days,
                        "smtpConfigured": all((settings.smtp_host, settings.smtp_from, settings.smtp_to)),
                        "counts": counts,
                        "messages": rows_as_dicts(rows),
                    },
                    ensure_ascii=False,
                    indent=2,
                )
            )
        elif args.command == "list":
            if args.status:
                rows = connection.execute("SELECT * FROM contact_messages WHERE status = ? ORDER BY created_at DESC LIMIT ?", (args.status, args.limit)).fetchall()
            else:
                rows = connection.execute("SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT ?", (args.limit,)).fetchall()
            print(json.dumps(rows_as_dicts(rows), ensure_ascii=False, indent=2))
        elif args.command == "export":
            rows = connection.execute("SELECT * FROM contact_messages ORDER BY created_at DESC").fetchall()
            args.path.parent.mkdir(parents=True, exist_ok=True)
            with args.path.open("w", newline="", encoding="utf-8") as output:
                writer = csv.DictWriter(output, fieldnames=rows[0].keys() if rows else ["id"])
                writer.writeheader()
                writer.writerows(
                    {key: csv_safe(value) for key, value in row.items()}
                    for row in rows_as_dicts(rows)
                )
            print(args.path.resolve())
        elif args.command == "status":
            if args.expected:
                result = connection.execute(
                    "UPDATE contact_messages SET status = ? WHERE id = ? AND status = ?",
                    (args.value, args.id, args.expected),
                )
            else:
                result = connection.execute("UPDATE contact_messages SET status = ? WHERE id = ?", (args.value, args.id))
            if result.rowcount != 1:
                sys.exit("Message not found or changed")
        elif args.command == "delete":
            if args.expected_created_at:
                result = connection.execute(
                    "DELETE FROM contact_messages WHERE id = ? AND created_at = ?",
                    (args.id, args.expected_created_at),
                )
            else:
                result = connection.execute("DELETE FROM contact_messages WHERE id = ?", (args.id,))
            if result.rowcount != 1:
                sys.exit("Message not found or changed")
        elif args.command == "retry-email":
            row = connection.execute("SELECT * FROM contact_messages WHERE id = ?", (args.id,)).fetchone()
            if row is None or args.expected_email_status and row["email_status"] != args.expected_email_status:
                sys.exit("Message not found or changed")
            try:
                email_status = send_notification(store.settings, row)
                store.set_email_status(args.id, email_status)
                print(email_status)
            except Exception as error:
                store.set_email_status(args.id, "failed", str(error))
                raise


if __name__ == "__main__":
    main()
