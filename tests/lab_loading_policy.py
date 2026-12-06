from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_contract() -> None:
    schema = read("src/content.config.ts")
    library = read("src/lib/lab.ts")
    room = read("src/components/LabRoom.astro")
    markup = read("src/components/EasingObservatory.astro")
    runtime = read("src/scripts/easing-observatory.ts")
    studio = read("studio/server.mjs")
    guide = read("docs/archive-lab-maintenance.zh-CN.md")

    require("entry.performance === 'high' && entry.loadPolicy !== 'on-demand'" in schema, "High-load Lab entries are not forced to load on demand")
    require("assertLabParity" in library, "Lab bilingual runtime parity is not enforced")
    for field in ("componentKey", "staticCover", "loadPolicy", "performance", "sourceHref", "controlCount", "compatibility"):
        require(field in library, f"Lab parity does not compare {field}")

    for marker in (
        "data-lab-experiment-frame",
        "data-lab-static-cover",
        "data-lab-live",
        "data-lab-start",
        "data-lab-load-policy",
        "aria-busy",
        "experimentLoaders",
        "import('../scripts/easing-observatory')",
        "frame.dataset.labLoadPolicy === 'inline'",
        "frame.dataset.labState = 'error'",
    ):
        require(marker in room, f"Lab runtime lacks {marker}")
    require("console.error(error)" in room, "Lab module failures are not observable during development")
    require("@media print" in room, "Lab static preview lacks print fallback")
    require("prefers-reduced-motion: reduce" in room, "Lab static preview lacks reduced-motion treatment")
    require("localStorage" not in room and "sessionStorage" not in room, "Lab loader persists unnecessary visitor state")

    require("<script>" not in markup, "Easing markup still eagerly embeds its runtime")
    require("export function mountExperiment" in runtime, "Easing runtime does not expose the Lab module contract")
    require("root.dataset.easingInitialized" in runtime, "Easing runtime can initialize more than once")
    require("point.animate" in runtime and "animation?.cancel()" in runtime, "Easing runtime lost replay behavior")

    for field in ("controls", "sourceHref", "componentKey", "staticCover", "loadPolicy", "performance", "compatibility"):
        require(f"field('{field}'" in studio, f"Archive Studio Lab form lacks {field}")
    for marker in ("high + inline", "mountExperiment(root, options)", "高级 YAML"):
        require(marker in guide, f"Lab maintenance guide lacks {marker}")


def check_build() -> None:
    for language in ("zh", "en"):
        page = read(f"dist/{language}/lab/index.html")
        require("data-lab-experiment-frame" in page, f"{language} Lab lacks its loading frame")
        require('data-lab-load-policy="inline"' in page, f"{language} Lab does not expose the current loading policy")
        require("data-lab-static-cover" in page, f"{language} Lab lacks a static preview")
        require("data-lab-live hidden" in page, f"{language} Lab reveals controls before their module is ready")
        require("data-easing-observatory" in page, f"{language} Lab lost the easing controls markup")
        require("point.animate" not in page, f"{language} Lab embeds the experiment runtime in its HTML")
    require("静态预览" in read("dist/zh/lab/index.html"), "Chinese static preview is not localized")
    require("Static preview" in read("dist/en/lab/index.html"), "English static preview is not localized")


if __name__ == "__main__":
    check_contract()
    check_build()
    print("Lab loading-policy checks passed.")
