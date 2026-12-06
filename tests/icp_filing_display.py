from __future__ import annotations

from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
FILING_NUMBER = "沪ICP备2026034980号-1"
MIIT_URL = "https://beian.miit.gov.cn/"
ZH_FILING_TEXT = f"ICP 备案号：{FILING_NUMBER}"
EN_FILING_TEXT = f"ICP Filing: {FILING_NUMBER}"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_source() -> None:
    component = (ROOT / "src/components/IcpFiling.astro").read_text(encoding="utf-8")
    layout = (ROOT / "src/layouts/BaseLayout.astro").read_text(encoding="utf-8")
    archive = (ROOT / "src/components/ArchiveExperience.astro").read_text(encoding="utf-8")
    styles = (ROOT / "src/styles/site-legal.css").read_text(encoding="utf-8")

    require(component.count(FILING_NUMBER) == 1, "ICP filing number must have one source of truth")
    require("'ICP 备案号：'" in component and "'ICP Filing: '" in component, "Bilingual ICP filing prefixes are missing")
    require(f'href="{MIIT_URL}"' in component, "ICP filing link does not target the MIIT filing homepage")
    require('target="_blank"' in component and 'rel="noopener noreferrer"' in component, "External filing link safeguards are incomplete")
    require("<IcpFiling language={language} />" in layout, "Inner-page layout lacks the shared ICP filing component")
    require(archive.count("<IcpFiling language={language} compact />") == 2, "Homepage opening scene and footer must share the ICP filing component")
    require("opening-scene__filing" in archive, "Homepage opening scene lacks the ICP filing mount")
    home_styles = (ROOT / "src/styles/home-experience.css").read_text(encoding="utf-8")
    require("left:50%" in home_styles and "translateX(-50%)" in home_styles, "Homepage opening filing is not horizontally centered")
    require("archive-footer__legal" in archive, "Homepage filing link is not grouped in the central legal column")
    require("grid-template-columns:minmax(0,1fr) auto minmax(0,1fr)" in (ROOT / "src/styles/home-experience.css").read_text(encoding="utf-8"), "Homepage legal column is not geometrically centered")
    require("prefers-reduced-motion" in styles and "@media print" in styles, "ICP filing styles lack reduced-motion or print handling")


def check_build() -> None:
    dist = ROOT / "dist"
    require(dist.is_dir(), "Build output is missing; run npm run build first")

    localized_pages = sorted((dist / "zh").rglob("*.html")) + sorted((dist / "en").rglob("*.html"))
    not_found = dist / "404.html"
    require(localized_pages, "No localized HTML pages were built")
    require(not_found.is_file(), "404 page was not built")

    for page in [*localized_pages, not_found]:
        html = page.read_text(encoding="utf-8")
        is_homepage = page in {dist / "zh/index.html", dist / "en/index.html"}
        expected_count = 2 if is_homepage else 1
        require(html.count(FILING_NUMBER) == expected_count, f"{page.relative_to(dist)} must display the ICP filing number {expected_count} time(s)")
        require(f'href="{MIIT_URL}"' in html, f"{page.relative_to(dist)} lacks the MIIT filing link")
        expected_text = EN_FILING_TEXT if page.is_relative_to(dist / "en") else ZH_FILING_TEXT
        require(html.count(expected_text) == expected_count, f"{page.relative_to(dist)} lacks the expected localized ICP filing text")


if __name__ == "__main__":
    check_source()
    check_build()
    print("ICP filing display checks passed.")
