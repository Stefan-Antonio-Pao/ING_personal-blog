from __future__ import annotations

import json
import struct
import xml.etree.ElementTree as ET
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def check_social_metadata() -> None:
    image = ROOT / "public/og.png"
    require(image.is_file(), "Open Graph image is missing")
    with image.open("rb") as handle:
        require(handle.read(8) == b"\x89PNG\r\n\x1a\n", "Open Graph image is not a PNG")
        handle.read(8)
        width, height = struct.unpack(">II", handle.read(8))
    require((width, height) == (1731, 909), "Open Graph image dimensions changed without metadata update")

    for language in ("zh", "en"):
        page = read(f"dist/{language}/index.html")
        for marker in (
            'rel="canonical"', 'hreflang="x-default"', 'property="og:title"',
            'property="og:image"', 'name="twitter:card"', 'application/ld+json',
            f'/{language}/feed.xml',
        ):
            require(marker in page, f"{language} home metadata is missing {marker}")
        require("https://stefanpao.com/og.png" in page, f"{language} home does not use the canonical social image")
        require("Stefan-Antonio-Pao" in page, f"{language} Person schema has the wrong GitHub identity")

    project = read("dist/zh/projects/cursed-canvas/index.html")
    require('property="og:type" content="article"' in project, "Project Open Graph type is not article")
    require('"@type":"CreativeWork"' in project, "Project CreativeWork schema is missing")
    require('"dateModified"' in project and '"keywords"' in project, "Project structured data is incomplete")

    search = read("dist/zh/search/index.html")
    require('name="robots" content="noindex, follow"' in search, "Search page should not be indexed")


def check_feeds() -> None:
    for path, language in (("dist/feed.xml", "zh-CN"), ("dist/zh/feed.xml", "zh-CN"), ("dist/en/feed.xml", "en")):
        source = read(path)
        root = ET.fromstring(source)
        require(root.tag == "rss", f"{path} is not RSS")
        require(root.findtext("channel/language") == language, f"{path} has the wrong language")
        items = root.findall("channel/item")
        require(len(items) == 18, f"{path} should contain eight projects, one lab record, and nine changelog records")
        require(any("/changelog/#" in (item.findtext("link") or "") for item in items), f"{path} lacks changelog records")
        require(any("/lab/#easing-observatory" in (item.findtext("link") or "") for item in items), f"{path} lacks the public Lab record")
        require(all(item.findtext("guid", "").startswith("https://stefanpao.com/") for item in items), f"{path} contains a non-canonical GUID")
        require("system-check" not in source, f"{path} exposes a private content fixture")


def check_sitemap_and_robots() -> None:
    sitemap = read("dist/sitemap.xml")
    ET.fromstring(sitemap)
    require("https://stefanpao.com/zh/projects/cursed-canvas/" in sitemap, "Sitemap lacks a public Chinese project")
    require("https://stefanpao.com/en/projects/cursed-canvas/" in sitemap, "Sitemap lacks a public English project")
    require("https://stefanpao.com/zh/privacy/" in sitemap and "https://stefanpao.com/en/privacy/" in sitemap, "Sitemap lacks the bilingual privacy notice")
    require("https://stefanpao.com/zh/colophon/" in sitemap and "https://stefanpao.com/en/colophon/" in sitemap, "Sitemap lacks the bilingual colophon")
    require("https://stefanpao.com/zh/changelog/" in sitemap and "https://stefanpao.com/en/changelog/" in sitemap, "Sitemap lacks the bilingual changelog")
    require("https://stefanpao.com/zh/topics/game-design/" in sitemap and "https://stefanpao.com/en/topics/game-design/" in sitemap, "Sitemap lacks bilingual topic routes")
    require("/search/" not in sitemap, "Noindex search routes leaked into sitemap")
    require("system-check" not in sitemap and "/404" not in sitemap, "Private or error routes leaked into sitemap")
    require("feed.xml" not in sitemap, "RSS endpoints should not be listed as pages")

    robots = read("dist/robots.txt")
    require("Sitemap: https://stefanpao.com/sitemap.xml" in robots, "robots.txt lacks the sitemap declaration")
    for path in ("/api/", "/private/", "/admin/"):
        require(f"Disallow: {path}" in robots, f"robots.txt does not protect {path}")


def check_not_found() -> None:
    page = read("dist/404.html")
    require('name="robots" content="noindex, follow"' in page, "404 is indexable")
    require("未被收录的星图" in page and "An Uncatalogued Star Chart" in page, "404 lacks its bilingual star-chart identity")
    for marker in ("data-local-route=", "data-random-route", "site-feedback", "data-inner-interaction", "data-responsive-glass"):
        require(marker in page, f"404 is missing {marker}")
    source = read("src/pages/404.astro")
    require("Math.random()" in source and "archive-language" in source, "404 random travel or language routing is missing")


if __name__ == "__main__":
    check_social_metadata()
    check_feeds()
    check_sitemap_and_robots()
    check_not_found()
    print("SEO, RSS, sitemap, robots, and 404 checks passed.")
