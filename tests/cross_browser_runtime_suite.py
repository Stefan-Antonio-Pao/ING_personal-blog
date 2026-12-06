from __future__ import annotations

import os
from pathlib import Path
import subprocess
import sys

from browser_runtime import SUPPORTED_BROWSERS


ROOT = Path(__file__).resolve().parents[1]
TESTS = (
    "control_header_runtime_parity.py",
    "control_sidebar_visibility.py",
    "project_faceted_browse_runtime.py",
    "progressive_enhancement_runtime.py",
    "capability_fallback_runtime.py",
    "csp_runtime.py",
)


def selected_browsers() -> tuple[str, ...]:
    configured = os.environ.get("ARCHIVE_TEST_BROWSERS", ",".join(SUPPORTED_BROWSERS))
    values = tuple(value.strip().lower() for value in configured.split(",") if value.strip())
    unknown = sorted(set(values) - set(SUPPORTED_BROWSERS))
    if unknown:
        raise ValueError(f"Unsupported ARCHIVE_TEST_BROWSERS values: {', '.join(unknown)}")
    if not values:
        raise ValueError("ARCHIVE_TEST_BROWSERS must select at least one browser")
    return values


for browser_name in selected_browsers():
    print(f"\n=== {browser_name} production runtime matrix ===", flush=True)
    for test_name in TESTS:
        environment = os.environ.copy()
        environment["ARCHIVE_TEST_BROWSER"] = browser_name
        subprocess.run(
            [sys.executable, str(ROOT / "tests" / test_name)],
            cwd=ROOT,
            env=environment,
            check=True,
        )

print("\nCross-browser production runtime matrix passed.")
