from __future__ import annotations

import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_scripts() -> None:
    package = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    scripts = package["scripts"]
    for name in ("check:copy", "check:links", "check:privacy", "check:csp", "check:a11y", "check:budget", "check:assets", "check:secrets", "check:release"):
        require(name in scripts, f"Release gate {name} is missing")
    for gate in ("finalize-built-csp", "check:csp", "check-built-public-copy", "check:links", "check:privacy", "check:budget", "check:assets", "check:secrets"):
        require(gate in scripts["postbuild"], f"Postbuild does not run {gate}")
    require("check:secrets" in scripts["prebuild"], "Build can start before the secret scan")
    require("check:assets" in scripts["prebuild"], "Build can start before the public-asset rights scan")
    require(
        scripts["check:a11y"] == ".venv/bin/python tests/accessibility_runtime.py",
        "The accessibility release gate does not run the whole-site browser audit",
    )
    require(
        scripts["check:release"] == "npm run build && npm run check:a11y",
        "The release command does not build before running the whole-site accessibility audit",
    )
    require("axe-core" in package.get("devDependencies", {}), "axe-core is missing from devDependencies")
    require((ROOT / "tests/accessibility_runtime.py").is_file(), "The accessibility runtime audit is missing")


def check_outputs() -> None:
    assets = [path.name for path in (ROOT / "dist/_astro").iterdir() if path.is_file()]
    require(not any("cyrillic" in name or "vietnamese" in name or "latin-ext" in name for name in assets), "Unused font subsets remain in the release")
    require(any("latin-400-normal" in name and name.endswith(".woff2") for name in assets), "Latin title font subset is missing")
    require((ROOT / "dist/zh/privacy/index.html").is_file() and (ROOT / "dist/en/privacy/index.html").is_file(), "Bilingual privacy pages were not built")
    require((ROOT / "dist/zh/colophon/index.html").is_file() and (ROOT / "dist/en/colophon/index.html").is_file(), "Bilingual colophon pages were not built")


def check_documentation() -> None:
    guide = (ROOT / "docs/privacy-analytics-deployment.zh-CN.md").read_text(encoding="utf-8")
    for marker in ("PUBLIC_ANALYTICS_ENABLED=false", "access_log off", "ANALYTICS_RETENTION_DAYS", "Do Not Track", "Global Privacy Control"):
        require(marker in guide, f"Privacy deployment guide lacks {marker}")
    accessibility_guide = (ROOT / "docs/accessibility-compatibility-maintenance.zh-CN.md").read_text(encoding="utf-8")
    require("npm run check:a11y" in accessibility_guide, "Accessibility guide lacks the whole-site axe command")
    require((ROOT / ".env.example").is_file(), "Public build environment example is missing")


if __name__ == "__main__":
    check_scripts()
    check_outputs()
    check_documentation()
    print("Release quality-gate checks passed.")
