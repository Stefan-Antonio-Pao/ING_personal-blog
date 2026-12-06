from __future__ import annotations

import os
from pathlib import Path

from playwright.sync_api import Browser, Playwright


SUPPORTED_BROWSERS = ("chromium", "firefox", "webkit")
BROWSER_NAME = os.environ.get("ARCHIVE_TEST_BROWSER", "chromium").strip().lower()
CHROME_PATH = Path(
    os.environ.get(
        "ARCHIVE_TEST_CHROME",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    )
)


def launch_browser(playwright: Playwright) -> Browser:
    if BROWSER_NAME not in SUPPORTED_BROWSERS:
        choices = ", ".join(SUPPORTED_BROWSERS)
        raise ValueError(f"Unsupported ARCHIVE_TEST_BROWSER={BROWSER_NAME!r}; choose one of {choices}")

    if BROWSER_NAME == "chromium":
        options: dict[str, object] = {"headless": True}
        if CHROME_PATH.is_file():
            options["executable_path"] = str(CHROME_PATH)
        return playwright.chromium.launch(**options)

    return getattr(playwright, BROWSER_NAME).launch(headless=True)
