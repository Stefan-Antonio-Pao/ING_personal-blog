from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def check_source() -> None:
    header = read("src/components/SiteHeader.astro")
    for marker in (
        'role="dialog"',
        'aria-modal="true"',
        'aria-labelledby={`${controlId}-title`}',
        'tabindex="-1"',
        'id={`${controlId}-title`}',
    ):
        require(marker in header, f"Shared Control lacks {marker}")

    focus_scope = read("src/scripts/focus-scope.ts")
    for marker in (
        "focusableSelector",
        "button:not([disabled])",
        '[tabindex]:not([tabindex="-1"])',
        "offsetParent !== null",
        "event.shiftKey",
        "active === container",
        "event.preventDefault()",
        "container.focus({ preventScroll: true })",
    ):
        require(marker in focus_scope, f"Shared focus scope lacks {marker}")

    for path in ("src/scripts/experience.ts", "src/scripts/room-header.ts"):
        script = read(path)
        require("containTabFocus" in script and "focusScope" in script, f"{path} does not use the shared focus scope")
        require("containTabFocus(controlCenter, event)" in script, f"{path} does not contain Control Tab focus")
        require("focusScope(controlCenter)" in script, f"{path} does not move focus into Control")
        require("setControlOpen(false, true)" in script, f"{path} does not restore Control trigger focus")

    command = read("src/scripts/command-palette.ts")
    require("containTabFocus(dialog, event)" in command, "Command palette does not use the shared focus scope")
    require("source?.closest('[data-control-center]')" in command, "Command palette does not detect a hidden Control trigger")
    require("controlTrigger ?? visibleTrigger" in command, "Command palette lacks a visible Control focus fallback")

    guide = read("docs/accessibility-compatibility-maintenance.zh-CN.md")
    for marker in ("共享浮层的焦点闭环", "Shift + Tab", "已经隐藏的搜索链接", "preventScroll"):
        require(marker in guide, f"Accessibility guide lacks {marker}")


def check_build() -> None:
    for language in ("zh", "en"):
        for route in ("", "projects/", "writing/", "profile/", "timeline/", "contact/"):
            page = read(f"dist/{language}/{route}index.html")
            control_id = "archive-control-center" if route == "" else "room-control-center"
            require(page.count(f'id="{control_id}"') == 1, f"{language}/{route} lacks one shared Control")
            require(
                f'role="dialog" aria-modal="true" aria-hidden="true" aria-labelledby="{control_id}-title" tabindex="-1"' in page,
                f"{language}/{route} Control lacks dialog focus semantics",
            )
            require(
                page.count(f'id="{control_id}-title"') == 1,
                f"{language}/{route} Control lacks one accessible title",
            )


if __name__ == "__main__":
    check_source()
    check_build()
    print("Shared overlay focus-management checks passed.")
