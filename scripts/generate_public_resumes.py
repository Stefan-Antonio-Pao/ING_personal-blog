from __future__ import annotations

import argparse
import base64
import json
import os
import re
import shutil
import sys
from html import escape
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase.pdfmetrics import getRegisteredFontNames, registerFont
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    BaseDocTemplate,
    Flowable,
    Frame,
    KeepTogether,
    LayoutError,
    PageBreak,
    PageTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "src" / "data" / "public-resume.json"
OUTPUT_DIR = ROOT / "output" / "pdf"
PUBLIC_DIR = ROOT / "public" / "downloads" / "resume"
CJK_FONT_PATH = Path("/System/Library/Fonts/Supplemental/Arial Unicode.ttf")

INK = colors.HexColor("#171827")
MUTED = colors.HexColor("#5f6070")
FAINT = colors.HexColor("#888894")
GOLD = colors.HexColor("#9f7b42")
CYAN = colors.HexColor("#5b9dac")
PAPER = colors.HexColor("#fbfaf7")
LINE = colors.HexColor("#d9d6cf")

STUDIO_CHROME = Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
STUDIO_CJK_SANS = Path("/System/Library/Fonts/Hiragino Sans GB.ttc")
STUDIO_FONT_FILES = (
    ("Resume Sans", 400, "AnthropicSans-Regular.ttf"),
    ("Resume Sans", 500, "AnthropicSans-Medium.ttf"),
    ("Resume Sans", 600, "AnthropicSans-SemiBold.ttf"),
    ("Resume Serif", 400, "AnthropicSerif-Regular.ttf"),
    ("Resume Han", 400, "CodexHanSerif-Regular.otf"),
)
HAN_TEXT = re.compile(r"[\u2e80-\u9fff\uf900-\ufaff\U00020000-\U000323af]")
STUDIO_STYLE = """
@page {
  size: A4;
  margin: 8.5mm 10mm 9mm;
  background: #fbfaf7;
  @bottom-right {
    content: counter(page) " / " counter(pages);
    color: #5f6070;
    font: 8pt "Resume Sans", sans-serif;
  }
}
:root {
  --ink: #171827;
  --muted: #5f6070;
  --gold: #9f7b42;
  --bronze: #755a2f;
  --rule: #cbb896;
  --section: #f5f0e7;
  --serif: "Resume Serif", "Resume Han", "Source Han Serif SC", serif;
}
body {
  margin: 0;
  color: var(--ink);
  font: 10.15pt/1.21 var(--serif);
  font-variant-ligatures: none;
  overflow-wrap: anywhere;
}
html[lang="zh-CN"] body { font-size: 11.6pt; line-height: 1.36; }
h1, h2, h3, .title, .contact {
  font-family: "Resume Sans", "Resume Han Sans", "PingFang SC", "Noto Sans CJK SC", sans-serif;
}
h1, h3 { font-weight: 500; }
h1, h2, h3 { break-after: avoid; }
h1, h2, h3, p, ul { margin: 0; }
p, li, h1, h2, h3, .contact { white-space: pre-wrap; }
p, li { widows: 2; orphans: 2; }
header {
  padding: 2.4mm 5mm;
  background: var(--ink);
  color: #fffdf8;
  border-bottom: .6mm solid var(--gold);
}
header::after { content: ""; display: block; clear: both; }
h1 { font-size: 29pt; line-height: 1.06; letter-spacing: -0.4pt; }
.title { font-size: 10.4pt; margin-top: 1.6mm; color: #ede7db; }
.contact { font-size: 9pt; margin-top: 1.5mm; color: #cfc7bb; }
.portrait {
  float: right;
  width: 18.5mm;
  height: 22.52mm;
  margin: 0 0 0 5mm;
  border-radius: 1mm;
  object-fit: cover;
  object-position: center 36%;
}
main { margin-top: 4mm; }
.summary { margin-bottom: 4.1mm; }
h2 {
  background: var(--section);
  border-left: .5mm solid var(--rule);
  margin: 3.2mm 0 1.5mm;
  padding: .33mm 2mm;
  font-size: 14pt;
  font-weight: 600;
  line-height: 1.08;
}
.record + .record { margin-top: 2.05mm; }
h3 { font-size: 11.7pt; line-height: 1.16; }
html[lang="zh-CN"] h3 { font-size: 12.4pt; line-height: 1.21; }
.meta, .period { font-family: var(--serif); font-weight: 400; }
.period { color: var(--muted); font-size: 9pt; margin-left: 1.8mm; }
.meta { color: var(--bronze); font-size: 9.25pt; line-height: 1.22; margin-top: .1mm; break-after: avoid; }
ul { padding-left: 4mm; }
.record > ul { margin-top: .2mm; }
li + li { margin-top: .55mm; }
li::marker { color: var(--bronze); }
.skill-row h3 { font-weight: 600; }
.skill-row + .skill-row { margin-top: 1.45mm; }
"""


class SectionRule(Flowable):
    def __init__(self, width: float, color=LINE):
        super().__init__()
        self.width = width
        self.height = 4
        self.color = color

    def draw(self):
        self.canv.setStrokeColor(self.color)
        self.canv.setLineWidth(0.45)
        self.canv.line(0, 2, self.width, 2)


def paragraph_styles(language: str):
    body_font = "PublicCJK" if language == "zh" else "Helvetica"
    strong_font = "PublicCJK" if language == "zh" else "Helvetica-Bold"
    word_wrap = "CJK" if language == "zh" else None

    def style(name: str, **kwargs):
        font_name = kwargs.pop("fontName", body_font)
        return ParagraphStyle(name, fontName=font_name, wordWrap=word_wrap, **kwargs)

    return {
        "name": style("Name", fontName=strong_font, fontSize=26, leading=29, textColor=colors.white, spaceAfter=5),
        "title": style("Title", fontSize=8.6, leading=13, textColor=colors.HexColor("#d9d8e4")),
        "contact": style("Contact", fontSize=7.4, leading=10, textColor=colors.HexColor("#c4c2d0")),
        "summary": style("Summary", fontSize=9, leading=15, textColor=MUTED, spaceAfter=8),
        "section": style("Section", fontName=strong_font, fontSize=12.5, leading=15, textColor=INK, spaceBefore=6, spaceAfter=4),
        "item_title": style("ItemTitle", fontName=strong_font, fontSize=9.4, leading=12, textColor=INK),
        "period": style("Period", fontSize=7.5, leading=10, textColor=FAINT, alignment=TA_RIGHT),
        "meta": style("Meta", fontSize=7.3, leading=10.5, textColor=GOLD, spaceAfter=2),
        "detail": style("Detail", fontSize=8.15, leading=12.6, leftIndent=8, firstLineIndent=-6, textColor=MUTED, spaceAfter=1.5),
        "skill_group": style("SkillGroup", fontName=strong_font, fontSize=8.3, leading=11, textColor=INK),
        "skill_items": style("SkillItems", fontSize=8, leading=11.5, textColor=MUTED),
        "folio": style("Folio", fontSize=6.5, leading=8, textColor=FAINT),
    }


def draw_page(canvas, doc, language: str, data: dict):
    canvas.saveState()
    width, height = A4
    canvas.setFillColor(PAPER)
    canvas.rect(0, 0, width, height, stroke=0, fill=1)

    if doc.page == 1:
        canvas.setFillColor(INK)
        canvas.rect(0, height - 49 * mm, width, 49 * mm, stroke=0, fill=1)
        canvas.setStrokeColor(GOLD)
        canvas.setLineWidth(0.7)
        canvas.line(18 * mm, height - 49 * mm, width - 18 * mm, height - 49 * mm)
        canvas.setFillColor(colors.white)
        canvas.setFont("Helvetica-Bold", 25)
        canvas.drawString(19 * mm, height - 26 * mm, data["name"])
        canvas.setFillColor(colors.HexColor("#d9d8e4"))
        canvas.setFont("PublicCJK" if language == "zh" else "Helvetica", 8.6)
        canvas.drawString(19 * mm, height - 34 * mm, data["title"])
        canvas.setFillColor(colors.HexColor("#c4c2d0"))
        canvas.setFont("Helvetica", 7.4)
        contact = data["contact"]
        canvas.drawString(19 * mm, height - 41 * mm, f"{contact['email']}  ·  {contact['github']}  ·  {contact['website']}")
    else:
        canvas.setStrokeColor(INK)
        canvas.setLineWidth(0.8)
        canvas.line(18 * mm, height - 16 * mm, width - 18 * mm, height - 16 * mm)
        canvas.setFont("PublicCJK" if language == "zh" else "Helvetica-Bold", 7)
        canvas.setFillColor(INK)
        canvas.drawString(18 * mm, height - 12.3 * mm, data["name"])
        canvas.setFont("PublicCJK" if language == "zh" else "Helvetica", 6.5)
        canvas.setFillColor(FAINT)
        canvas.drawRightString(width - 18 * mm, height - 12.3 * mm, "PUBLIC RESUME")

    canvas.setStrokeColor(LINE)
    canvas.setLineWidth(0.4)
    canvas.line(18 * mm, 14 * mm, width - 18 * mm, 14 * mm)
    canvas.setFillColor(FAINT)
    canvas.setFont("PublicCJK" if language == "zh" else "Helvetica", 6.5)
    canvas.drawString(18 * mm, 9.5 * mm, f"{data['name']} · {data['contact']['website']}")
    canvas.drawRightString(width - 18 * mm, 9.5 * mm, f"{doc.page:02d} / 02")
    canvas.restoreState()


def section(title: str, styles: dict, width: float):
    return [Paragraph(title, styles["section"]), SectionRule(width), Spacer(1, 3)]


def record(item: dict, styles: dict):
    header = Table(
        [[Paragraph(item["title"], styles["item_title"]), Paragraph(item.get("period", ""), styles["period"])]],
        colWidths=[132 * mm, 40 * mm],
    )
    header.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0), ("TOPPADDING", (0, 0), (-1, -1), 0), ("BOTTOMPADDING", (0, 0), (-1, -1), 0)]))
    flow = [header]
    if item.get("meta"):
        flow.append(Paragraph(item["meta"], styles["meta"]))
    for detail in item.get("details", []):
        flow.append(Paragraph(f"• {detail}", styles["detail"]))
    flow.append(Spacer(1, 4))
    return KeepTogether(flow)


def generate(language: str, source: dict):
    if language == "zh" and "PublicCJK" not in getRegisteredFontNames():
        registerFont(TTFont("PublicCJK", str(CJK_FONT_PATH)))
    styles = paragraph_styles(language)
    locale = source[language]
    data = {**locale, "contact": source["contact"]}
    target = OUTPUT_DIR / f"stefan-pao-resume-{language}.pdf"

    doc = BaseDocTemplate(
        str(target),
        pagesize=A4,
        leftMargin=19 * mm,
        rightMargin=19 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
        title=f"Stefan Pao - {'公开简历' if language == 'zh' else 'Public Resume'}",
        author="Stefan Pao",
        subject="Public professional profile",
    )
    page_one = Frame(19 * mm, 18 * mm, 172 * mm, 217 * mm, id="first")
    later = Frame(19 * mm, 18 * mm, 172 * mm, 255 * mm, id="later")
    doc.addPageTemplates([
        PageTemplate(id="first-page", frames=[page_one], onPage=lambda c, d: draw_page(c, d, language, data), autoNextPageTemplate="later-page"),
        PageTemplate(id="later-page", frames=[later], onPage=lambda c, d: draw_page(c, d, language, data)),
    ])

    story = [Paragraph(locale["summary"], styles["summary"])]
    story.extend(section(locale["sections"]["education"], styles, 172 * mm))
    story.append(record(locale["education"][0], styles))
    story.extend(section(locale["sections"]["projects"], styles, 172 * mm))
    for item in locale["projects"]:
        story.append(record(item, styles))

    story.append(PageBreak())
    story.extend(section(locale["sections"]["experience"], styles, 172 * mm))
    for item in locale["experience"]:
        story.append(record(item, styles))
    story.extend(section(locale["sections"]["awards"], styles, 172 * mm))
    for award in locale["awards"]:
        story.append(Paragraph(f"• {award}", styles["detail"]))
    story.append(Spacer(1, 5))
    story.extend(section(locale["sections"]["skills"], styles, 172 * mm))
    skill_rows = [[Paragraph(item["group"], styles["skill_group"]), Paragraph(item["items"], styles["skill_items"])] for item in locale["skills"]]
    skill_table = Table(skill_rows, colWidths=[42 * mm, 130 * mm])
    skill_table.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LINEBELOW", (0, 0), (-1, -2), 0.35, LINE),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(skill_table)
    doc.build(story)
    shutil.copy2(target, PUBLIC_DIR / target.name)



def validate_studio_pdf(source) -> None:
    from pypdf import PdfReader
    from pypdf.errors import PdfReadError

    try:
        reader = PdfReader(source, strict=True)
        if reader.is_encrypted:
            raise ValueError("The résumé PDF is encrypted.")
        if not len(reader.pages):
            raise ValueError("The résumé PDF has no pages.")
        for page in reader.pages:
            _ = page.mediabox
            contents = page.get_contents()
            if contents is not None:
                contents.get_data()
    except PdfReadError as error:
        raise ValueError("The résumé PDF could not be read.") from error



def subset_han_font(path: Path, subset_path: Path, text: str, font_number: int = -1) -> None:
    from fontTools import subset

    # Preserve the original outlines and IDs while removing unused Unicode aliases.
    # Otherwise Chrome can map common Han characters back to radical code points.
    options = subset.Options(retain_gids=True, recalc_timestamp=False, font_number=font_number)
    font = subset.load_font(str(path), options)
    try:
        subsetter = subset.Subsetter(options=options)
        subsetter.populate(text=text)
        subsetter.subset(font)
        subset.save_font(font, str(subset_path), options)
    finally:
        font.close()


def studio_fonts(directory: Path, text: str) -> str:
    fonts = Path(os.environ.get("STUDIO_RESUME_FONT_DIR", Path.home() / "Library" / "Fonts"))
    rules = []
    contains_han = HAN_TEXT.search(text)
    for family, weight, filename in STUDIO_FONT_FILES:
        path = (fonts / filename).resolve()
        if not path.is_file():
            raise ValueError(f"找不到简历字体 {filename}。请检查 STUDIO_RESUME_FONT_DIR。")
        if family == "Resume Han" and contains_han:
            subset_path = directory / filename
            subset_han_font(path, subset_path, text)
            path = subset_path
        rules.append(f'@font-face {{ font-family: "{family}"; font-weight: {weight}; src: url("{path.as_uri()}"); }}')
    if contains_han and STUDIO_CJK_SANS.is_file():
        for weight, index in ((400, 0), (600, 2)):
            path = directory / f"resume-han-sans-{weight}.otf"
            subset_han_font(STUDIO_CJK_SANS, path, text, index)
            rules.append(f'@font-face {{ font-family: "Resume Han Sans"; font-weight: {weight}; src: url("{path.as_uri()}"); }}')
    return "\n".join(rules)


def studio_text(text: str) -> str:
    if not isinstance(text, str):
        raise ValueError("简历文字字段需要填写文本。")
    return escape(text)


def studio_bullets(items: list) -> str:
    if not isinstance(items, list):
        raise ValueError("简历明细需要填写列表。")
    return "<ul>" + "".join(f"<li>{studio_text(item)}</li>" for item in items) + "</ul>" if items else ""


def studio_record(item: dict) -> str:
    title = item["title"]
    period = item.get("period", "")
    period_html = f' <span class="period">{studio_text(period)}</span>' if period else ""
    meta = item.get("meta", "")
    meta_html = f'<p class="meta">{studio_text(meta)}</p>' if meta else ""
    details = studio_bullets(item.get("details", []))
    return f'<div class="record"><h3>{studio_text(title)}{period_html}</h3>{meta_html}{details}</div>'


def studio_skill(item: dict) -> str:
    group, items = item["group"], item["items"]
    return f'<div class="skill-row"><h3>{studio_text(group)}</h3><p>{studio_text(items)}</p></div>'


def studio_section(key: str, data: dict) -> str:
    rows = data[key]
    if not isinstance(rows, list):
        raise ValueError(f"简历栏目 {key} 需要填写列表。")
    if not rows:
        return ""
    if key == "awards":
        body = studio_bullets(rows)
    else:
        renderer = studio_skill if key == "skills" else studio_record
        body = "".join(renderer(row) for row in rows)
    return f"<section><h2>{studio_text(data['sections'][key])}</h2>{body}</section>"


def studio_portrait(path: Path | None) -> str:
    if path is None:
        return ""
    if not path.is_absolute():
        raise ValueError("请使用头像 JPEG 的完整路径。")
    content = path.read_bytes()
    if not content.startswith(b"\xff\xd8\xff"):
        raise ValueError("头像需要是已转换的 JPEG。")
    return f'<img class="portrait" src="data:image/jpeg;base64,{base64.b64encode(content).decode("ascii")}" alt="">'


def studio_html(language: str, data: dict, portrait: Path | None, directory: Path) -> str:
    contact = " · ".join(studio_text(data["contact"][key]) for key in ("email", "github", "website") if data["contact"][key])
    title = f'<p class="title">{studio_text(data["title"])}</p>' if data["title"] else ""
    links = f'<p class="contact">{contact}</p>' if contact else ""
    summary = f'<p class="summary">{studio_text(data["summary"])}</p>' if data["summary"] else ""
    sections = "".join(studio_section(key, data) for key in ("education", "projects", "experience", "awards", "skills"))
    name = studio_text(data["name"])
    lang = "zh-CN" if language == "zh" else "en"
    fonts = studio_fonts(directory, json.dumps(data, ensure_ascii=False))
    return (
        f'<!doctype html><html lang="{lang}"><head><meta charset="utf-8">'
        f'<title>{name}</title><style>{fonts}\n{STUDIO_STYLE}</style></head><body>'
        f'<header>{studio_portrait(portrait)}<h1>{name}</h1>{title}{links}</header>'
        f'<main>{summary}{sections}</main></body></html>'
    )


def print_studio_resume(document: Path) -> bytes:
    from playwright.sync_api import Error, sync_playwright

    executable = os.environ.get("STUDIO_RESUME_CHROME") or (
        str(STUDIO_CHROME) if STUDIO_CHROME.is_file() else shutil.which("chromium") or shutil.which("google-chrome")
    )
    if not executable:
        raise ValueError("找不到 Chrome 或 Chromium。请设置 STUDIO_RESUME_CHROME。")
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(
                executable_path=executable, chromium_sandbox=True, args=["--allow-file-access-from-files"],
                timeout=15_000,
            )
            try:
                page = browser.new_page()
                page.emulate_media(media="print")
                page.goto(document.as_uri(), wait_until="load", timeout=15_000)
                warnings = page.evaluate("""async () => {
                  await document.fonts.ready;
                  const result = [...document.fonts].filter(font => font.status === "error").map(font => font.family);
                  if ([...document.images].some(image => !image.complete || !image.naturalWidth)) result.push("头像");
                  return result;
                }""")
                if warnings:
                    raise ValueError(f"简历资源未载入：{', '.join(warnings)}")
                return page.pdf(prefer_css_page_size=True, print_background=True, tagged=True)
            finally:
                browser.close()
    except Error as error:
        raise ValueError("Chrome 未能生成简历 PDF，请检查本机浏览器和 Studio 运行权限。") from error


def render_studio(language: str, source: Path, output: Path, portrait: Path | None = None):
    from pypdf import PdfReader, PdfWriter

    if source.resolve() == output.resolve() or (portrait is not None and portrait.resolve() == output.resolve()):
        raise ValueError("简历的输入和输出需要使用不同路径。")
    data = json.loads(source.read_text(encoding="utf-8"))
    if not isinstance(data, dict) or not isinstance(data.get("name"), str) or not data["name"].strip():
        raise ValueError("请填写简历姓名。")
    with TemporaryDirectory(prefix="stefanpao-resume-") as temporary:
        document = Path(temporary) / "resume.html"
        document.write_text(studio_html(language, data, portrait, document.parent), encoding="utf-8")
        reader = PdfReader(BytesIO(print_studio_resume(document)), strict=True)
    writer = PdfWriter()
    writer.clone_reader_document_root(reader)
    writer.metadata = {
        "/Title": data["name"],
        "/Author": data["name"],
        "/Subject": "Public professional profile",
        "/Creator": "Stefan Pao Studio",
    }
    writer.generate_file_identifiers()
    buffer = BytesIO()
    writer.write(buffer)
    buffer.seek(0)
    validate_studio_pdf(buffer)
    output.write_bytes(buffer.getvalue())


def main():
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_DIR.mkdir(parents=True, exist_ok=True)
    source = json.loads(SOURCE.read_text(encoding="utf-8"))
    for language in ("zh", "en"):
        generate(language, source)
    print("Generated public resumes:")
    for path in sorted(OUTPUT_DIR.glob("stefan-pao-resume-*.pdf")):
        print(f"- {path.relative_to(ROOT)}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generate public résumés.")
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--studio-render", nargs=3, metavar=("LANGUAGE", "INPUT", "OUTPUT"))
    modes.add_argument("--studio-validate", type=Path, metavar="PDF")
    parser.add_argument("--studio-portrait", type=Path, metavar="JPEG")
    args = parser.parse_args()
    if args.studio_portrait is not None and not args.studio_render:
        parser.error("--studio-portrait is only available with --studio-render.")
    try:
        if args.studio_render:
            language, source, output = args.studio_render
            if language not in ("zh", "en"):
                raise ValueError("Use zh or en for the résumé language.")
            render_studio(language, Path(source), Path(output), args.studio_portrait)
        elif args.studio_validate:
            with args.studio_validate.open("rb") as source:
                validate_studio_pdf(source)
        else:
            main()
    except (ImportError, KeyError, LayoutError, OSError, TypeError, ValueError) as error:
        sys.exit(str(error))
