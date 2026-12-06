#!/usr/bin/env python3
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
ROLE_TAGS = {"design", "development", "research", "ai", "testing", "content"}


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def array_field(source: str, key: str) -> list[str]:
    match = re.search(rf"^{re.escape(key)}:\s*\[(.*?)\]\s*$", source, re.MULTILINE)
    require(match is not None, f"Missing {key}")
    return [item.strip().strip("\"'") for item in match.group(1).split(",") if item.strip()]


def project_facets(source: str) -> dict[str, object]:
    group = re.search(r"^group:\s*(\S+)\s*$", source, re.MULTILINE)
    status = re.search(r"^status:\s*(\S+)\s*$", source, re.MULTILINE)
    require(group is not None and status is not None, "Project group or status is missing")
    return {
        "group": group.group(1),
        "status": status.group(1),
        "years": array_field(source, "years"),
        "roleTags": array_field(source, "roleTags"),
    }


component = read("src/components/ProjectsRoom.astro")
schema = read("src/content.config.ts")
studio = read("studio/server.mjs")
guide = read("docs/content-authoring-guide.zh-CN.md")

for marker in (
    "data-project-primary-filters",
    "data-project-browse",
    "data-project-year",
    "data-project-role",
    "data-project-status",
    "data-project-count",
    "data-project-reset",
    "data-project-years",
    "data-project-roles",
):
    require(marker in component, f"Project browse is missing {marker}")

for marker in ("URLSearchParams", "replaceState", "popstate", "'type'", "'year'", "'role'", "'status'"):
    require(marker in component, f"Project URL state is missing {marker}")

require("data-project-primary-filters hidden" in component, "Primary filters must fail closed before JavaScript initializes")
require("data-project-browse hidden" in component, "Combined filters must fail closed before JavaScript initializes")
require("aria-live=\"polite\"" in component, "Project result count must announce changes")
require("years: z.array(z.string().regex" in schema, "Project year schema is missing")
require("roleTags: z.array(z.enum(projectRoleTags)).min(1)" in schema, "Project role index schema is missing")
require("z.enum(['complete', 'in-progress', 'mvp', 'archived'])" in schema, "Project schema does not support archived records")
require("validateProjectPair(prepared)" in studio, "Archive Studio does not enforce bilingual project filter parity")
require("field('years'" in studio and "field('roleTags'" in studio, "Archive Studio cannot edit project filter metadata")
require("options: ['complete', 'in-progress', 'mvp', 'archived']" in studio, "Archive Studio does not expose the archived project status")
require("project-feature__facts" in component and "project.data.evidence[0]" in component, "Project index does not expose role, time, and available outcome")
require("关闭 JavaScript 时不显示失效控件" in guide, "Maintenance guide does not document progressive enhancement")
require("`archived`：旧项目保留公开档案" in guide, "Maintenance guide does not explain archived project records")

zh_files = sorted((ROOT / "src/content/projects/zh").glob("*.md"))
en_files = sorted((ROOT / "src/content/projects/en").glob("*.md"))
require(len(zh_files) == len(en_files) == 8, "Expected eight bilingual project records")

for zh_path in zh_files:
    en_path = ROOT / "src/content/projects/en" / zh_path.name
    require(en_path.exists(), f"Missing English pair for {zh_path.name}")
    zh_facets = project_facets(zh_path.read_text(encoding="utf-8"))
    en_facets = project_facets(en_path.read_text(encoding="utf-8"))
    require(zh_facets == en_facets, f"Bilingual filter metadata differs for {zh_path.name}")
    years = zh_facets["years"]
    roles = zh_facets["roleTags"]
    require(len(years) == len(set(years)) and all(re.fullmatch(r"\d{4}", year) for year in years), f"Invalid years in {zh_path.name}")
    require(len(roles) == len(set(roles)) and set(roles).issubset(ROLE_TAGS), f"Invalid role tags in {zh_path.name}")

print("Project faceted browse static checks passed.")
