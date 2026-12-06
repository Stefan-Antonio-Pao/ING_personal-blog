from __future__ import annotations

import json
import subprocess
import tempfile
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def run_audit(fixture: Path) -> dict:
    module_url = (ROOT / "scripts/link-audit.mjs").as_uri()
    source = (
        f"import {{ auditBuiltLinks }} from {json.dumps(module_url)};"
        "const projectRoot = process.argv[1];"
        "const report = await auditBuiltLinks({ projectRoot });"
        "console.log(JSON.stringify(report));"
    )
    result = subprocess.run(
        ["node", "--input-type=module", "--eval", source, str(fixture)],
        check=True,
        capture_output=True,
        text=True,
    )
    return json.loads(result.stdout)


def check_structured_link_details() -> None:
    with tempfile.TemporaryDirectory(prefix="link-audit-details-") as temporary:
        fixture = Path(temporary)
        (fixture / "dist/ok").mkdir(parents=True)
        (fixture / "dist/index.html").write_text(
            """<!doctype html>
<div id="local"></div>
<a href="#local">Local anchor</a>
<a href="/ok/">Existing page</a>
<a href="/missing/">Missing page</a>
<a href="/ok/#absent">Missing target anchor</a>
<a href="https://example.com/external">External page</a>
""",
            encoding="utf-8",
        )
        (fixture / "dist/ok/index.html").write_text(
            '<!doctype html><div id="present"></div>',
            encoding="utf-8",
        )

        report = run_audit(fixture)
        require(report["pages"] == 2, "Structured audit did not count generated HTML pages")
        require(report["checkedReferences"] == 4, "Structured audit did not isolate internal references")
        require(len(report["issues"]) == 2, "Structured audit did not return the expected issue count")
        kinds = {entry["kind"] for entry in report["issues"]}
        require(kinds == {"missing-target", "missing-anchor"}, "Structured audit lost issue categories")
        require(all(entry["sourceRoute"] == "/" for entry in report["issues"]), "Structured audit did not identify the source route")
        targets = {entry["target"] for entry in report["issues"]}
        require(targets == {"/missing/", "/ok/#absent"}, "Structured audit did not identify the broken targets")


if __name__ == "__main__":
    check_structured_link_details()
    print("Structured built-link audit details passed.")
