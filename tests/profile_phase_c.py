from __future__ import annotations

import json
import re
from pathlib import Path

from pypdf import PdfReader


ROOT = Path(__file__).resolve().parents[1]


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def check_public_data() -> None:
    source = json.loads((ROOT / "src/data/public-resume.json").read_text(encoding="utf-8"))
    serialized = json.dumps(source, ensure_ascii=False)
    require("phone" not in serialized.lower(), "Public resume source contains a phone field")
    require("address" not in serialized.lower(), "Public resume source contains an address field")
    require(not re.search(r"(?<!\d)1[3-9]\d{9}(?!\d)", serialized), "Public resume source contains a mainland mobile number")


def check_pdf(language: str) -> None:
    output = ROOT / f"output/pdf/stefan-pao-resume-{language}.pdf"
    public = ROOT / f"public/downloads/resume/stefan-pao-resume-{language}.pdf"
    require(output.is_file(), f"Missing output PDF: {output}")
    require(public.is_file(), f"Missing public PDF: {public}")
    require(output.read_bytes() == public.read_bytes(), f"Published {language} PDF differs from output artifact")
    reader = PdfReader(str(output))
    require(len(reader.pages) == 2, f"{language} resume must contain exactly two pages")
    text = "\n".join(page.extract_text() or "" for page in reader.pages)
    require("Stefan Pao" in text, f"{language} resume is missing the public name")
    require("stefanpao.com" in text, f"{language} resume is missing the public website")
    require(not re.search(r"(?<!\d)1[3-9]\d{9}(?!\d)", text), f"{language} resume contains a mainland mobile number")


def check_built_pages() -> None:
    for language in ("zh", "en"):
        profile = (ROOT / f"dist/{language}/profile/index.html").read_text(encoding="utf-8")
        require("/downloads/resume/stefan-pao-resume-zh.pdf" in profile, f"{language} profile lacks the Chinese resume link")
        require("/downloads/resume/stefan-pao-resume-en.pdf" in profile, f"{language} profile lacks the English resume link")
        require("data-profile-print" in profile, f"{language} profile lacks the print action")
        require("data-inner-interaction" in profile, f"{language} profile lacks the shared interaction layer")
        require("data-responsive-glass" in profile, f"{language} profile lacks responsive glass controls")

        projects = (ROOT / f"dist/{language}/projects/index.html").read_text(encoding="utf-8")
        require("data-inner-interaction" in projects, f"{language} project room lacks the shared interaction layer")
        require("data-responsive-glass" in projects, f"{language} project room lacks responsive glass controls")
        require("projects-room__grid" in projects, f"{language} project room lost its cyan grid identity")


if __name__ == "__main__":
    check_public_data()
    check_pdf("zh")
    check_pdf("en")
    check_built_pages()
    print("Profile Phase C checks passed.")
