from __future__ import annotations

import hashlib
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def check_register() -> None:
    register = json.loads(read("src/data/rights-register.json"))
    require(register["schemaVersion"] == 1, "Rights register schema version is wrong")
    registered = {entry["path"]: entry for entry in register["publicAssets"]}
    public_files = {
        "/" + path.relative_to(ROOT / "public").as_posix(): path
        for path in (ROOT / "public").rglob("*")
        if path.is_file() and path.name != ".DS_Store"
    }
    require(registered.keys() == public_files.keys(), "Rights register and public files differ")
    for public_path, path in public_files.items():
        checksum = hashlib.sha256(path.read_bytes()).hexdigest()
        require(registered[public_path]["sha256"] == checksum, f"Checksum is stale for {public_path}")
        require(registered[public_path]["rights"] != "reference-only", f"Reference-only asset is public: {public_path}")
        require(registered[public_path]["title"]["zh"] and registered[public_path]["title"]["en"], f"Bilingual title missing for {public_path}")


def check_release_wiring() -> None:
    package = json.loads(read("package.json"))
    scripts = package["scripts"]
    checker = read("scripts/check-public-assets.mjs")
    require(scripts["check:assets"] == "node scripts/check-public-assets.mjs", "Asset gate command is missing")
    for script_name in ("check", "prebuild", "postbuild"):
        require("check:assets" in scripts[script_name], f"Asset gate is missing from {script_name}")
    require("galleryContentRoot" in checker and "Gallery content references" in checker, "Asset checker does not cross-check Gallery media and rights records")
    guide = read("docs/colophon-rights-maintenance.zh-CN.md")
    for marker in ("rights-register.json", "SHA-256", "reference-only", "npm run check:assets"):
        require(marker in guide, f"Colophon maintenance guide lacks {marker}")


def check_built_pages() -> None:
    for language in ("zh", "en"):
        page = read(f"dist/{language}/colophon/index.html")
        require('data-colophon-room' in page, f"{language} colophon room is missing")
        require('data-inner-interaction' in page and 'data-responsive-glass' in page, f"{language} colophon lacks shared interaction")
        require('/privacy/' in page and 'mailto:' in page, f"{language} colophon lacks rights and privacy exits")
        for asset in ("/favicon.svg", "/og.png", "stefan-pao-resume-zh.pdf", "stefan-pao-resume-en.pdf"):
            require(asset in page, f"{language} colophon lacks registered asset {asset}")
        for dependency in ("Astro", "TypeScript", "Cormorant Garamond", "OFL-1.1"):
            require(dependency in page, f"{language} colophon lacks dependency {dependency}")

    zh_page = read("dist/zh/colophon/index.html")
    en_page = read("dist/en/colophon/index.html")
    require("制作与权利" in zh_page and "公开资产台账" in zh_page, "Chinese colophon copy is incomplete")
    require("Colophon &amp; Rights" in en_page and "Public asset register" in en_page, "English colophon copy is incomplete")

    sitemap = read("dist/sitemap.xml")
    require("/zh/colophon/" in sitemap and "/en/colophon/" in sitemap, "Sitemap lacks bilingual colophon routes")
    home = read("dist/zh/index.html")
    require('/zh/colophon/' in home and "制作与权利" in home, "Home control center/footer lacks the colophon route")


if __name__ == "__main__":
    check_register()
    check_release_wiring()
    check_built_pages()
    print("Colophon and public-asset rights checks passed.")
