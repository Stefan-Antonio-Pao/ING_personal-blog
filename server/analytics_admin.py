from __future__ import annotations

import argparse
import csv
import json
from datetime import UTC, datetime, timedelta
from pathlib import Path

from analytics_service import AnalyticsStore, Settings


OVERVIEW_METRICS = (
    "event",
    "page",
    "language",
    "theme",
    "effects",
    "device",
    "browser",
    "version",
    "navigation_target",
    "search_result",
    "preference",
    "resource_error",
    "performance_page_load",
    "performance_lcp",
    "performance_inp",
    "performance_cls",
)


def overview(store: AnalyticsStore, days: int) -> dict[str, object]:
    store.purge_expired()
    today = datetime.now(UTC).date()
    cutoff = (today - timedelta(days=days - 1)).isoformat()
    with store.connect() as connection:
        daily_rows = connection.execute(
            """
            SELECT day, SUM(count) AS count
            FROM analytics_daily
            WHERE day >= ? AND metric = 'event'
            GROUP BY day
            ORDER BY day
            """,
            (cutoff,),
        ).fetchall()
        placeholders = ",".join("?" for _ in OVERVIEW_METRICS)
        breakdown_rows = connection.execute(
            f"""
            SELECT metric, value, SUM(count) AS count
            FROM analytics_daily
            WHERE day >= ? AND metric IN ({placeholders})
            GROUP BY metric, value
            ORDER BY metric, count DESC, value
            """,
            (cutoff, *OVERVIEW_METRICS),
        ).fetchall()

    daily_counts = {row["day"]: int(row["count"]) for row in daily_rows}
    series = [
        {
            "day": (today - timedelta(days=offset)).isoformat(),
            "count": daily_counts.get((today - timedelta(days=offset)).isoformat(), 0),
        }
        for offset in range(days - 1, -1, -1)
    ]
    breakdowns: dict[str, list[dict[str, object]]] = {metric: [] for metric in OVERVIEW_METRICS}
    for row in breakdown_rows:
        breakdowns[row["metric"]].append({"value": row["value"], "count": int(row["count"])})

    total = lambda metric: sum(int(item["count"]) for item in breakdowns[metric])
    return {
        "available": True,
        "generatedAt": datetime.now(UTC).replace(microsecond=0).isoformat(),
        "rangeDays": days,
        "retentionDays": store.settings.retention_days,
        "summary": {
            "events": total("event"),
            "pageViews": total("page"),
            "resourceErrors": total("resource_error"),
            "activeDays": sum(1 for item in series if int(item["count"]) > 0),
        },
        "series": series,
        "breakdowns": breakdowns,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Private anonymous-analytics administration")
    subparsers = parser.add_subparsers(dest="command", required=True)
    summary = subparsers.add_parser("summary")
    summary.add_argument("--days", type=int, default=30)
    summary.add_argument("--metric")
    observe = subparsers.add_parser("overview")
    observe.add_argument("--days", type=int, choices=(7, 30, 90, 180), default=30)
    export = subparsers.add_parser("export")
    export.add_argument("path", type=Path)
    subparsers.add_parser("purge-expired")
    args = parser.parse_args()

    store = AnalyticsStore(Settings.from_environment())
    if args.command == "purge-expired":
        print(store.purge_expired())
        return
    if args.command == "overview":
        print(json.dumps(overview(store, args.days), ensure_ascii=False))
        return

    store.purge_expired()
    with store.connect() as connection:
        if args.command == "summary":
            cutoff = (datetime.now(UTC).date() - timedelta(days=max(1, args.days) - 1)).isoformat()
            if args.metric:
                rows = connection.execute(
                    "SELECT metric, value, SUM(count) AS count FROM analytics_daily WHERE day >= ? AND metric = ? GROUP BY metric, value ORDER BY count DESC, value",
                    (cutoff, args.metric),
                ).fetchall()
            else:
                rows = connection.execute(
                    "SELECT metric, value, SUM(count) AS count FROM analytics_daily WHERE day >= ? GROUP BY metric, value ORDER BY metric, count DESC, value",
                    (cutoff,),
                ).fetchall()
            for row in rows:
                print(f"{row['metric']}\t{row['value']}\t{row['count']}")
        elif args.command == "export":
            rows = connection.execute("SELECT day, metric, value, count FROM analytics_daily ORDER BY day DESC, metric, value").fetchall()
            args.path.parent.mkdir(parents=True, exist_ok=True)
            with args.path.open("w", newline="", encoding="utf-8") as output:
                writer = csv.DictWriter(output, fieldnames=("day", "metric", "value", "count"))
                writer.writeheader()
                writer.writerows(dict(row) for row in rows)
            print(args.path.resolve())


if __name__ == "__main__":
    main()
