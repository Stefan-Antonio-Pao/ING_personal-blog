from __future__ import annotations

import json
import subprocess
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_source_guard() -> None:
    checker = (ROOT / "scripts/check-public-copy.mjs").read_text(encoding="utf-8")
    rules = (ROOT / "scripts/public-copy-rules.mjs").read_text(encoding="utf-8")
    package = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))

    for source_root in (
        "src/content",
        "src/data",
        "src/i18n",
        "src/components",
        "src/layouts",
        "src/pages",
        "src/scripts",
        "src/styles",
        "docs/templates",
        "public",
    ):
        require(source_root in checker, f"Public copy source guard does not scan {source_root}")

    for extension in (".astro", ".css", ".html", ".md", ".mdx", ".svg", ".ts", ".tsx", ".js", ".jsx", ".json"):
        require(extension in checker, f"Public copy source guard does not scan {extension}")

    require("面向访客的后台规则说明" in rules, "Internal-policy copy rule is missing")
    require("系统式内容筛选说明" in rules, "Content-filtering copy rule is missing")
    require("面向访客的删减理由" in rules, "Omission-rationale copy rule is missing")
    require("访客侧保密或缺席声明" in rules, "Confidentiality/absence copy rule is missing")
    require("Visitor-facing omission rationale" in rules, "English omission-rationale rule is missing")
    require(
        "Visitor-facing confidentiality or absence statement" in rules,
        "English confidentiality/absence copy rule is missing",
    )
    require("中文对比模板" in rules, "Chinese contrast-template rule is missing")
    require("空泛宣传词" in rules, "Promotional-boilerplate rule is missing")
    require("访客可见占位说明" in rules, "Visitor-facing placeholder rule is missing")
    require("English contrast template" in rules, "English contrast-template rule is missing")
    require("English promotional boilerplate" in rules, "English promotional-boilerplate rule is missing")
    require("English visitor-facing placeholder" in rules, "English visitor-facing placeholder rule is missing")
    require("findForbiddenPublicCopy" in rules, "Shared public-copy detector is missing")
    require(package["scripts"].get("predev") == "npm run check:copy", "Source copy guard is not wired before local development")
    postbuild_steps = [step.strip() for step in package["scripts"].get("postbuild", "").split("&&")]
    require(
        "node scripts/check-built-public-copy.mjs" in postbuild_steps,
        "Built HTML guard is not wired to postbuild",
    )

    astro_config = (ROOT / "astro.config.mjs").read_text(encoding="utf-8")
    vite_plugin = (ROOT / "scripts/public-copy-vite-plugin.mjs").read_text(encoding="utf-8")
    require("publicCopyGuard()" in astro_config, "Live development copy guard is not registered")
    require("transform(code, id)" in vite_plugin, "Live development copy guard does not inspect source transforms")


def check_live_development_guard() -> None:
    script = """
      import { publicCopyGuard } from './scripts/public-copy-vite-plugin.mjs';
      const plugin = publicCopyGuard();
      const context = { error(message) { throw new Error(message); } };
      const file = `${process.cwd()}/src/i18n/live-guard-fixture.ts`;

      plugin.transform.call(context, "export const copy = '目前关注具体项目与使用场景。';", file);

      const forbidden = [
        ['本页遵循公开披露边界，不展示敏感实现、未公开研究假设或可直接复制的核心方案。', '系统式披露说明'],
        ['此处仅展示可以公开的项目概览。', '系统式内容筛选说明'],
        ['考虑到研究竞争，暂不提供过程记录。', '面向访客的删减理由'],
        ['页面内容不会涉及私有资料。', '访客侧保密或缺席声明'],
        ['Due to research competition, this page cannot provide process notes.', 'Visitor-facing omission rationale'],
        ['This page excludes confidential notes.', 'Visitor-facing confidentiality or absence statement'],
        ['这里不是陈列结果，而是呈现过程。', '中文对比模板'],
        ['用技术赋能教育，重新定义学习体验。', '空泛宣传词'],
        ['原型文本，待替换为正式内容。', '访客可见占位说明'],
        ['This is not just a portfolio, but an evolving archive.', 'English contrast template'],
        ['Technology empowers learners and redefines education.', 'English promotional boilerplate'],
        ['Prototype text to be replaced with final content.', 'English visitor-facing placeholder'],
        ['此处仅\\n展示可以公开的项目概览。', '系统式内容筛选说明'],
        ['This page\\nexcludes confidential notes.', 'Visitor-facing confidentiality or absence statement'],
      ];

      for (const [copy, label] of forbidden) {
        let blocked = false;
        try {
          plugin.transform.call(context, `export const copy = '${copy}';`, file);
        } catch (error) {
          blocked = String(error.message).includes(label);
        }
        if (!blocked) process.exit(1);
      }
    """
    result = subprocess.run(
        ["node", "--input-type=module", "--eval", script],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    require(result.returncode == 0, f"Live development guard did not reject forbidden copy: {result.stderr}")


def check_generated_pages() -> None:
    forbidden_fragments = (
        "本页遵循公开披露边界",
        "不展示敏感实现",
        "未公开研究假设",
        "可直接复制的核心方案",
        "页面内容不会涉及私有资料",
        "此处仅展示可以公开的项目概览",
        "This page follows an internal content policy",
        "This section only shows a public overview",
        "This page excludes confidential notes",
    )
    pages = list((ROOT / "dist").rglob("*.html"))
    require(pages, "No generated HTML pages were found")

    for page in pages:
        html = page.read_text(encoding="utf-8")
        for fragment in forbidden_fragments:
            require(fragment not in html, f"Forbidden visitor copy appears in {page.relative_to(ROOT)}")

    research_page = (ROOT / "dist/zh/research/index.html").read_text(encoding="utf-8")
    require("光语伴读、抑郁症沟通培训、儿童购物教学与《被诅咒的画布》" in research_page, "Research introduction did not use concrete project names")


if __name__ == "__main__":
    check_source_guard()
    check_live_development_guard()
    check_generated_pages()
    print("Public copy guardrail checks passed.")
