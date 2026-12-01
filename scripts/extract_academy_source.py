#!/usr/bin/env python3
"""Build the local chapter source cache for the DDD course from the original PDF."""

from __future__ import annotations

import argparse
from collections import defaultdict
from dataclasses import dataclass
import json
import os
from pathlib import Path
import re
import sys
import tempfile
import unicodedata
from urllib.parse import quote

import pymupdf

from extract_pdf_chapters import Section, find_sections, sha256_file


WORKSPACE = Path(__file__).resolve().parents[1]
DEFAULT_PDF = WORKSPACE / "ddd/Patterns,Principles and Practices of Domain-Driven Design.pdf"
DEFAULT_OUTPUT = WORKSPACE / ".cache/chapters"
FORMAT_VERSION = 1
FRONT_SECTIONS = (
    ("Cover and inside cover", "00-covers", 1, 2),
    ("Printed contents overview", "printed-contents-overview", 3, 4),
    ("Title pages, copyright, dedication, credits and acknowledgments",
     "00-front-matter", 5, 16),
    ("Detailed printed contents", "printed-contents", 17, 36),
    ("Introduction", "00-introduction", 37, 46),
)
PART = re.compile(r"Part (IV|III|II|I):", re.I)
FOLIO = re.compile(r"[0-9]+|[ivxlcdm]+", re.I)
LISTING_CONTINUED = re.compile(r"\s*LISTING\s+(\d+[‐-]\d+)[:\s]*\(continued\)\s*", re.I)
OVERVIEW_DESTINATION = re.compile(
    r"^(INTRODUCTION|INDEX|CHAPTER (\d+)\t.*?)"
    r"(?:\.[ \t]*){2,}([0-9]+|XXXV)[ \t]*$", re.M | re.S
)
OVERVIEW_PART = re.compile(r"^▸PART (IV|III|II|I)\t(.*?)\n(?=CHAPTER)", re.M | re.S)
# Checked against the actual headings on the PDF pages. Keep the original
# printed destinations and native bookmark pages in their own records.
VERIFIED_HEADING_PAGES = {(7, "Separate Ways"): 144, (22, "Using the C# Client Library"): 674}


@dataclass(frozen=True)
class Line:
    text: str
    x: float
    y: float
    cell_width: float
    courier: bool
    block: int


@dataclass
class Page:
    number: int
    label: str
    visible_folio: str | None
    lines: list[Line]
    code: list[bool]
    image_count: int
    drawing_count: int
    text_characters: int


def text_blocks(page: pymupdf.Page, *, with_glyphs: bool = False) -> list[dict]:
    if not with_glyphs:
        return page.get_text("dict", flags=pymupdf.TEXTFLAGS_TEXT, sort=False)["blocks"]
    blocks = page.get_text("rawdict", flags=pymupdf.TEXTFLAGS_TEXT, sort=False)["blocks"]
    for block in blocks:
        for line in block["lines"]:
            for span in line["spans"]:
                span["text"] = "".join(glyph["c"] for glyph in span["chars"])
    return blocks


def folio_from_margins(blocks: list[dict], label: str, number: int) -> str | None:
    candidates = [
        span["text"].strip()
        for block in blocks for line in block["lines"] for span in line["spans"]
        if (span["origin"][1] < 42 or 632 < span["origin"][1] < 642)
        and span["font"] in ("AvenirLTStd-Black", "AvenirLTStd-Medium")
        and FOLIO.fullmatch(span["text"].strip())
    ]
    if candidates and candidates != [label]:
        raise ValueError(f"Folio on PDF page {number} disagrees with label {label}: {candidates}")
    return candidates[0] if candidates else None


def in_reading_order(blocks: list[dict], number: int) -> list[dict]:
    # The credits and index have two columns. Preserve their native column
    # order, relocating only the title, running header and folio.
    if number == 13 or 783 <= number <= 792:
        header_bottom = 80 if number in (13, 783) else 50

        def position(block: dict) -> int:
            top = block["bbox"][1]
            if top < header_bottom:
                return 0
            return 2 if top > 630 else 1

        return sorted(blocks, key=position)

    # Keeping native line order within each block preserves short lines and
    # layout. Ordering blocks by height places late-painted chapter numerals,
    # inset paragraphs, captions and folios at their vertical locations.
    return sorted(blocks, key=lambda block: block["bbox"][1])


def extract_page(page: pymupdf.Page) -> Page:
    number = page.number + 1
    label = page.get_label()
    blocks = text_blocks(page, with_glyphs=True)
    lines = []
    for index, block in enumerate(in_reading_order(blocks, number)):
        for line in block["lines"]:
            spans = line["spans"]
            visible = [span for span in spans if span["text"].strip()] or spans
            first = spans[0]
            courier = all(span["font"].startswith("CourierStd") for span in visible)
            cell_width = 0.0
            if courier:
                glyph = next((c for c in visible[0]["chars"] if c["c"].strip()), visible[0]["chars"][0])
                cell_width = glyph["bbox"][2] - glyph["bbox"][0]
                if cell_width <= 0:
                    cell_width = visible[0]["size"] * 0.6
            lines.append(Line(
                "".join(span["text"] for span in spans), *first["origin"],
                cell_width, courier, index
            ))

    # This edition uses one Courier gutter per facing page (72/99 pt).
    # Admit adjacent all-Courier rows at offset origins inside those runs.
    # This also distinguishes inline Courier and Courier table/list labels.
    gutter = 99.0 if number % 2 else 72.0
    code = [False] * len(lines)
    start = 0
    while start < len(lines):
        if not lines[start].courier:
            start += 1
            continue
        end = start + 1
        while end < len(lines) and lines[end].courier and 0 < lines[end].y - lines[end - 1].y < 32:
            end += 1
        if (any(abs(line.x - gutter) < 0.5 for line in lines[start:end])
                or lines[start].text.startswith("Install-Package ")):
            code[start:end] = [True] * (end - start)
        start = end
    return Page(
        number, label, folio_from_margins(blocks, label, number), lines, code,
        len(page.get_image_info()), len(page.get_drawings()),
        len(page.get_text("text", sort=False)),
    )


def continuation(previous: Page, current: Page) -> dict | None:
    if current.number != previous.number + 1:
        raise ValueError("Code continuation requires consecutive PDF pages")
    body = [(line, code) for line, code in zip(current.lines, current.code) if 60 < line.y < 640]
    if not body:
        return None
    first, is_code = body[0]
    caption = LISTING_CONTINUED.fullmatch(first.text)
    if caption:
        return {"evidence": "printed listing continuation", "listing": caption[1].replace("‐", "-")}
    prior_body = [(line, code) for line, code in zip(previous.lines, previous.code)
                  if 60 < line.y < 640]
    if is_code and first.y < 115 and prior_body and prior_body[-1][1] and prior_body[-1][0].y > 595:
        return {"evidence": "inferred from code at adjoining page edges", "listing": None}
    return None


def markdown_code(lines: list[Line], page: Page) -> str:
    gutter = 99.0 if page.number % 2 else 72.0
    if lines[0].text.startswith("Install-Package ") and not any(abs(line.x - gutter) < 0.5 for line in lines):
        gutter = lines[0].x
    row_height = 9.98
    rows = []
    for index, line in enumerate(lines):
        if index:
            blank = max(0, round((line.y - lines[index - 1].y) / row_height) - 1)
            rows.extend([""] * blank)
        # PDF spaces may be glyphs or shifts of the text origin. The glyph
        # width measures the Courier cell after any PDF horizontal scaling.
        indent = max(0, round((line.x - gutter) / line.cell_width))
        rows.append(" " * indent + line.text)
    longest = max((len(m[0]) for row in rows for m in re.finditer(r"`+", row)), default=0)
    fence = "`" * max(3, longest + 1)
    return "\n".join([fence, *rows, fence])


def markdown_body(page: Page) -> str:
    lines = page.lines
    groups = []
    start = 0
    for i in range(1, len(lines) + 1):
        if i < len(lines) and page.code[i - 1] == page.code[i]:
            if page.code[i] or lines[i - 1].block == lines[i].block:
                continue
        group = lines[start:i]
        groups.append(markdown_code(group, page) if page.code[start] else
                      "\n".join(line.text for line in group))
        start = i
    return "\n\n".join(groups)


def write_page(out, page: Page, pdf_url: str, comes_from: dict | None, continues_to: dict | None) -> dict:
    anchor = f"pdf-{page.number}"
    out.write(f'<a id="{anchor}"></a>\n\n## PDF {page.number} · printed {page.label}\n\n')
    out.write(f"[Source PDF p.{page.number}]({pdf_url}#page={page.number})")
    if page.visible_folio is None:
        out.write(" · no visible folio")
    if page.image_count or page.drawing_count:
        out.write(f" · page graphics ({page.image_count} raster, {page.drawing_count} vector paths)")
    out.write("\n\n")
    if comes_from:
        out.write(f"[Code continues from PDF {page.number - 1}](#pdf-{page.number - 1})"
                  f" · {comes_from['evidence']}\n\n")
    if page.lines and all(line.text.strip() == "www.finebook.ir" for line in page.lines):
        out.write("The text layer on this page contains only the repeated watermark. "
                  "See the source PDF for any artwork.\n\n")
    out.write(markdown_body(page) + "\n\n")
    if continues_to:
        out.write(f"[Code continues on PDF {page.number + 1}](#pdf-{page.number + 1})"
                  f" · {continues_to['evidence']}\n\n")

    return {
        "pdf_page": page.number, "pdf_label": page.label, "printed_label": page.label,
        "visible_folio": page.visible_folio, "anchor": anchor, "text_characters": page.text_characters,
        "raster_image_count": page.image_count, "vector_drawing_count": page.drawing_count,
        "code_line_count": sum(page.code),
        "code_from_previous": {"pdf_page": page.number - 1, **comes_from} if comes_from else None,
        "code_to_next": {"pdf_page": page.number + 1, **continues_to} if continues_to else None,
    }


def export_sections(doc: pymupdf.Document, sections: list[Section], output: Path, pdf_url: str) -> list[dict]:
    result = []
    part = None
    for section in sections:
        title = " ".join(section.title.split())
        part_match = PART.match(title)
        if section.chapter_number is None:
            part = part_match[1].upper() if part_match else None
        stem = f"chapter-{section.chapter_number:02d}" if section.chapter_number else section.directory
        name = f"{stem}.md"
        pages = []
        with (output / name).open("w", encoding="utf-8", newline="\n") as md:
            md.write(f"# {title}\n\nPDF pages {section.start_page}–{section.end_page} (1-based).\n\n"
                     "Printed labels follow the PDF page-label index. "
                     "Each source link opens the corresponding physical page. "
                     "Code fences retain visible layout by page.\n\n")
            previous = None
            from_previous = None
            for number in range(section.start_page, section.end_page + 1):
                current = extract_page(doc[number - 1])
                if previous is not None:
                    next_link = continuation(previous, current)
                    pages.append(write_page(md, previous, pdf_url, from_previous, next_link))
                    from_previous = next_link
                previous = current
            pages.append(write_page(md, previous, pdf_url, from_previous, None))
        result.append({
            "chapter_number": section.chapter_number, "part": part, "title": title, "file": name,
            "start_page": section.start_page, "end_page": section.end_page, "pages": pages,
        })
    return result


def clean_title(text: str) -> str:
    return " ".join(text.replace("\x07", "").split())


def title_key(text: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFKC", text).casefold() if c.isalnum())


def toc_rows(page: pymupdf.Page):
    by_y = defaultdict(list)
    for block in text_blocks(page):
        for line in block["lines"]:
            for span in line["spans"]:
                x, y = span["origin"]
                if 60 < y < 630:
                    by_y[round(y, 1)].append((x, span["text"]))
    for y, spans in sorted(by_y.items()):
        spans.sort()
        number = None
        if spans[-1][0] > 395 and FOLIO.fullmatch(spans[-1][1].strip()):
            number = spans.pop()[1].strip()
        title = clean_title("".join(text for _, text in spans))
        if title != "CONTENTS":
            yield title, number, spans[0][0], y


def read_printed_toc(doc: pymupdf.Document, pages_by_label: dict, native: list[dict],
                     parts: dict[str, int]) -> list[dict]:
    entries = []
    chapter = None
    for number in range(17, 37):
        start = 72 if number % 2 else 87
        pending = []
        x = None
        for text, listed_page, row_x, y in toc_rows(doc[number - 1]):
            if pending and PART.match(pending[0]) and re.match(r"Chapter \d+:", text, re.I):
                part = PART.match(pending[0])
                entries.append({"level": 1, "title": " ".join(pending), "chapter_number": None,
                                "contents_pdf_page": number, "listed_printed_label": None,
                                "pdf_page": parts[part[1].upper()]})
                pending = []
            if not pending:
                x = row_x
            pending.append(text)
            if listed_page is None:
                continue

            title = " ".join(pending)
            match = re.match(r"Chapter (\d+):", title, re.I)
            if match:
                chapter = int(match[1])
            if title.upper() in ("INTRODUCTION", "INDEX"):
                chapter = None
                level = 1
            else:
                level = round((x - start) / 12) + 2
                if not 2 <= level <= 5 or abs(x - (start + (level - 2) * 12)) > 0.5:
                    raise ValueError(f"Unrecognized contents indentation on PDF {number}, y={y}: {title}")
            target = pages_by_label[listed_page.casefold()]
            entries.append({"level": level, "title": title, "chapter_number": chapter,
                            "contents_pdf_page": number, "listed_printed_label": listed_page,
                            "pdf_page": target})
            pending = []
        if pending:
            raise ValueError(f"No page label for final contents row on PDF {number}: {pending}")

    printed_chapters = [row for row in entries if row["chapter_number"] is not None]
    native_chapters = [row for row in native if row["level"] >= 2]
    for printed, bookmark in zip(printed_chapters, native_chapters, strict=True):
        if title_key(printed["title"]) != title_key(bookmark["title"]):
            raise ValueError(f"Printed and bookmark entries failed to align: {printed}, {bookmark}")
        printed["native_level"] = bookmark["level"]
        printed["native_pdf_page"] = bookmark["pdf_page"]
        heading = VERIFIED_HEADING_PAGES.get((printed["chapter_number"], printed["title"]))
        if heading:
            headings = {
                title_key("".join(s["text"] for s in line["spans"]))
                for block in text_blocks(doc[heading - 1]) for line in block["lines"]
                if line["bbox"][1] > 60 and line["spans"][0]["font"] == "AvenirLTStd-Heavy"
            }
            if title_key(printed["title"]) not in headings:
                raise ValueError(f"Verified heading not found on PDF page {heading}")
            printed["heading_pdf_page"] = heading
    return entries


def read_overview(doc: pymupdf.Document, detailed: list[dict]) -> list[dict]:
    # The illustrated overview prints dot leaders and wraps some headings.
    # Physical base pages are independently checked against the detailed TOC.
    overview = []
    for number in (3, 4):
        text = doc[number - 1].get_text("text", sort=False)
        rows = []
        for match in OVERVIEW_DESTINATION.finditer(text):
            title, chapter, label = match.groups()
            title = clean_title(title)
            if chapter:
                title = title.replace(f"CHAPTER {chapter} ", f"Chapter {chapter}: ", 1)
            rows.append((match.start(), title, label, int(chapter) if chapter else None))
        for match in OVERVIEW_PART.finditer(text):
            roman, title = match.groups()
            rows.append((match.start(), f"Part {roman}: {clean_title(title)}", None, None))
        overview.extend({"title": title, "chapter_number": chapter, "contents_pdf_page": number,
                         "listed_printed_label": label} for _, title, label, chapter in sorted(rows))
    base = [row for row in detailed if row["level"] <= 2]
    for row, target in zip(overview, base, strict=True):
        if (title_key(row["title"]) != title_key(target["title"])
                or (row["listed_printed_label"] or "").casefold() != (target["listed_printed_label"] or "").casefold()):
            raise ValueError(f"Overview and detailed contents failed to align: {row}, {target}")
        row.update({key: target[key] for key in ("level", "pdf_page")})
    return overview


def md_link_text(text: str) -> str:
    return re.sub(r"([\\`*_[\]<>])", r"\\\1", text)


def link(row: dict) -> str:
    return f"{row['file']}#{row['anchor']}"


def write_toc(output: Path, manifest: dict, page_lookup: dict[int, dict]) -> None:
    brief = manifest["printed_toc"]["overview"]
    detail = manifest["printed_toc"]["detailed"]
    entries = detail["entries"]
    lines = [
        "# Source Table of Contents", "",
        f"{manifest['chapter_count']} chapters in four Parts · {manifest['page_count']} physical PDF pages.",
        "",
        f"- [Printed contents overview]({brief['file']}) · PDF 3–4 (labels i–ii)",
        f"- [Detailed source contents pages]({detail['file']}) · PDF 17–36 (labels xv–xxxiv)",
        "- [Printed hierarchy](#printed-hierarchy)",
        "- [Native PDF bookmark hierarchy](#native-pdf-bookmark-hierarchy)", "",
        "The printed hierarchy follows the visible indentation on the contents pages. "
        "An alternate heading link is shown where the heading begins on a different page.",
        "", "## Printed hierarchy", "",
    ]
    for entry in entries:
        label = entry["listed_printed_label"]
        target = page_lookup[entry["pdf_page"]]
        ref = f"printed {label} · PDF {entry['pdf_page']}" if label else f"PDF {entry['pdf_page']}"
        line = f"{'    ' * (entry['level'] - 1)}- [{md_link_text(entry['title'])}]({link(target)}) · {ref}"
        if "heading_pdf_page" in entry:
            heading = page_lookup[entry["heading_pdf_page"]]
            line += (f" · [heading at printed {heading['printed_label']} · "
                     f"PDF {entry['heading_pdf_page']}]({link(heading)})")
        lines.append(line)
    lines.extend(["", "## Native PDF bookmark hierarchy", ""])
    for row in manifest["outline"]:
        lines.append(f"{'    ' * (row['level'] - 1)}- [{md_link_text(row['title'])}]({link(row)}) "
                     f"· printed {row['printed_label']} · PDF {row['pdf_page']}")
    lines.extend(["", "## Source files", ""])
    for s in manifest["sections"]:
        lines.append(f"- [{md_link_text(s['title'])}]({s['file']}) · PDF {s['start_page']}–{s['end_page']}")
    (output / "TOC.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


def export(source: Path, destination: Path, output: Path) -> dict:
    digest = sha256_file(source)
    source_relative = os.path.relpath(source, destination)
    pdf_url = quote(Path(source_relative).as_posix())
    with pymupdf.open(source) as doc:
        if not doc.is_pdf or doc.needs_pass:
            raise ValueError("The source must be an unlocked PDF")
        toc = doc.get_toc()
        sections = find_sections(toc, len(doc))
        if len(doc) != 795 or sections[0].end_page != 46 or sum(
                s.chapter_number is not None for s in sections) != 26:
            raise ValueError("This extractor requires the course edition with 795 pages and 26 chapters")
        sections = [Section(*s) for s in FRONT_SECTIONS] + sections[1:]
        extracted = export_sections(doc, sections, output, pdf_url)
        page_lookup = {page["pdf_page"]: {**page, "file": s["file"]}
                       for s in extracted for page in s["pages"]}
        pages = [page["pdf_page"] for s in extracted for page in s["pages"]]
        if pages != list(range(1, len(doc) + 1)):
            raise ValueError("Section coverage has a missing or duplicate PDF page")
        outline = [
            {"level": level, "title": title, "pdf_page": number, **{
                field: page_lookup[number][field] for field in ("file", "anchor", "printed_label")
            }} for level, title, number in toc
        ]
        parts = {PART.match(title)[1].upper(): page for _, title, page in toc if PART.match(title)}
        pages_by_label = {p["pdf_label"].casefold(): n for n, p in page_lookup.items()}
        detailed = read_printed_toc(doc, pages_by_label, outline, parts)
        overview = read_overview(doc, detailed)
        for entry in overview + detailed:
            entry.update({field: page_lookup[entry["pdf_page"]][field] for field in ("file", "anchor")})
            entry["contents_printed_label"] = doc[entry["contents_pdf_page"] - 1].get_label()
        manifest = {
            "format_version": FORMAT_VERSION, "source": source_relative, "source_sha256": digest,
            "pymupdf_version": pymupdf.VersionBind, "page_count": len(doc), "chapter_count": 26,
            "page_label_rules": doc.get_page_labels(), "sections": extracted, "outline": outline,
            "printed_toc": {
                "overview": {"file": "printed-contents-overview.md", "start_page": 3, "end_page": 4,
                             "entries": overview},
                "detailed": {"file": "printed-contents.md", "start_page": 17, "end_page": 36,
                             "entries": detailed},
            },
        }
    if sha256_file(source) != digest:
        raise ValueError("The original PDF changed during extraction")
    write_toc(output, manifest, page_lookup)
    (output / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
                                          encoding="utf-8")
    return manifest


def publish(staging: Path, output: Path, manifest: dict) -> None:
    if not output.exists():
        staging.rename(output)
        return
    generated = [path for path in sorted(staging.iterdir()) if path.name != "manifest.json"]
    generated.append(staging / "manifest.json")
    old_manifest = output / "manifest.json"
    if old_manifest.is_symlink():
        raise ValueError(f"Output manifest is a symbolic link: {old_manifest}")
    managed = set()
    if old_manifest.is_file():
        previous = json.loads(old_manifest.read_text(encoding="utf-8"))
        if (previous.get("format_version") != FORMAT_VERSION
                or previous.get("source_sha256") != manifest["source_sha256"]):
            raise ValueError(f"Existing cache does not match this format or original PDF: {output}")
        managed = {"TOC.md", "manifest.json", *(s["file"] for s in previous["sections"])}
    for file in generated:
        target = output / file.name
        if target.is_symlink() or (target.exists() and (not target.is_file() or file.name not in managed)):
            raise ValueError(f"Generated path would overwrite an unmanaged file: {target}")
    for file in generated:
        target = output / file.name
        if not target.is_file() or target.read_bytes() != file.read_bytes():
            file.replace(target)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdf", nargs="?", type=Path, default=DEFAULT_PDF)
    parser.add_argument("-o", "--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    try:
        source = args.pdf.resolve(strict=True)
        output = args.output.absolute()
        if output.is_symlink() or (output.exists() and not output.is_dir()):
            raise ValueError(f"Output must be a real directory: {output}")
        output.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(prefix=f".{output.name}-", dir=output.parent) as temp:
            staging = Path(temp)
            manifest = export(source, output, staging)
            publish(staging, output, manifest)
    except (OSError, ValueError, RuntimeError) as error:
        print(f"Extraction failed: {error}", file=sys.stderr)
        return 1
    printed = len(manifest["printed_toc"]["detailed"]["entries"])
    print(f"{manifest['chapter_count']} chapters, {manifest['page_count']} pages, "
          f"{len(manifest['outline'])} bookmarks, {printed} printed contents entries.\n{output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
