from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_source() -> None:
    schema = read("src/content.config.ts")
    page = read("src/pages/[lang]/projects/[slug].astro")
    component = read("src/components/ProjectProcessArchive.astro")
    parity = read("src/lib/project-process.ts")
    studio = read("studio/src/ProjectProcessEditor.tsx")
    studio_app = read("studio/src/App.tsx")
    guide = read("docs/content-authoring-guide.zh-CN.md")
    template_zh = read("docs/templates/project.zh.md")
    template_en = read("docs/templates/project.en.md")

    for field in ("id", "kind", "title", "situation", "decision", "reason", "result", "media"):
        require(f"{field}:" in schema, f"Project process schema lacks {field}")
    for kind in ("discarded", "decision", "iteration", "validation"):
        require(f"'{kind}'" in schema, f"Project process schema lacks {kind}")
    require("z.array(projectProcessMedia).max(2)" in schema, "Project process media is not limited to two images")
    require("alt: z.string().min(1)" in schema, "Project process media does not require alternative text")
    require("assertProjectProcessParity(allProjects)" in page, "Project routes do not enforce bilingual process parity")
    require("<ProjectProcessArchive" in page and "records={project.data.process}" in page, "Project detail does not render process records")

    for marker in ("data-project-process", "data-project-process-tab", "data-project-process-panel"):
        require(marker in component, f"Project process component lacks {marker}")
    for key in ("ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft", "Home", "End"):
        require(key in component, f"Project process keyboard navigation lacks {key}")
    require("desktop.addEventListener('change', apply)" in component, "Project process does not adapt when leaving desktop mode")
    require("tablist.hidden = !enhanced" in component and "panel.hidden = enhanced && !active" in component, "Project process does not preserve a complete no-script and mobile reading order")
    require("@media(prefers-reduced-motion:reduce)" in component, "Project process lacks reduced-motion treatment")
    require("@media print" in component, "Project process lacks complete print output")
    require("localStorage" not in component and "sessionStorage" not in component, "Project process incorrectly persists reader state")
    require("Project process records must keep the same IDs" in parity, "Bilingual process mismatch lacks a build failure")

    require("export function ProjectProcessEditor" in studio, "Archive Studio lacks the project process editor")
    for action in ("新增过程记录", "上移", "下移", "删除记录", "添加过程图", "移除图片"):
        require(action in studio, f"Archive Studio process editor lacks {action}")
    require("document.collection === 'projects'" in studio_app and "<ProjectProcessEditor" in studio_app, "Studio does not mount the process editor for projects")

    for document in (guide, template_zh, template_en):
        require("process:" in document or "`process`" in document, "Project process authoring contract is missing")
    require("相同的 `id`、`kind`、顺序和媒体路径/尺寸" in guide, "Guide does not document bilingual process parity")


def check_content() -> None:
    zh = read("src/content/projects/zh/cursed-canvas.md")
    en = read("src/content/projects/en/cursed-canvas.md")
    for source in (zh, en):
        require("process:" in source, "Cursed Canvas lacks a structured process record")
        require("id: experience-continuity" in source, "Cursed Canvas process ID is inconsistent")
        require("kind: decision" in source, "Cursed Canvas process kind is inconsistent")
    require("用体验连续性判断方案" in zh, "Chinese process record lacks its factual decision")
    require("Judging directions by continuity" in en, "English process record lacks its factual decision")


def check_build() -> None:
    zh = read("dist/zh/projects/cursed-canvas/index.html")
    en = read("dist/en/projects/cursed-canvas/index.html")
    unrelated = read("dist/zh/projects/inventory-system/index.html")
    for language, page in (("zh", zh), ("en", en)):
        require('data-project-process' in page, f"{language} flagship project lacks its process archive")
        require('data-project-process-tab="experience-continuity"' in page, f"{language} process tab lacks its stable ID")
        require('data-project-process-panel="experience-continuity"' in page, f"{language} process panel lacks its stable ID")
        require(page.count('data-project-process-panel=') == 1, f"{language} process record count is incorrect")
    require("过程与判断" in zh and "方案如何收敛" in zh, "Chinese process interface is not localized")
    require("Process &amp; Decisions" in en and "How the direction converged" in en, "English process interface is not localized")
    require("data-project-process" not in unrelated, "Projects without confirmed process evidence render an empty process archive")


if __name__ == "__main__":
    check_source()
    check_content()
    check_build()
    print("Project process archive checks passed.")
