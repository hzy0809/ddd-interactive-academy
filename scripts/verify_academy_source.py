#!/usr/bin/env python3
"""Check the DDD book's derived Markdown against the PDF text layer.

Requires PyMuPDF. This is a coverage screen, not OCR or a proof of reading
order, figure contents, listing semantics, or every line of code. The 40-token
window uses page-wide token counts and can miss deletions of repeated words.
"""
from __future__ import annotations

import argparse
import collections
import hashlib
import json
from pathlib import Path
import re
import sys
import unicodedata

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
PDF = ROOT / "ddd/Patterns,Principles and Practices of Domain-Driven Design.pdf"
CACHE = ROOT / ".cache/chapters"
CODE_SAMPLES = (245, 548, 575, 576, 577, 667, 700, 701, 702, 768, 771, 774)
MARKER = re.compile(r'(?m)^<a id="pdf-(\d+)"></a>\s*$')


def tokens(text: str) -> list[str]:
    text = unicodedata.normalize("NFKD", text).lower().replace("\u00ad", "")
    return re.findall(r"[^\W_]+", text, flags=re.UNICODE)


def body_tokens(page) -> list[str]:
    # Exclude running headers and footer/watermark, not the text body.
    return [token for word in page.get_text("words", sort=False)
            if word[1] >= 37 and word[3] < 640 and "finebook" not in word[4].lower()
            for token in tokens(word[4]) if len(token) >= 2]


def coverage(source: list[str], fragment: str) -> tuple[float, float]:
    target = collections.Counter(t for t in tokens(fragment) if len(t) >= 2)
    if not source:
        return 1.0, 0.0
    ratio = 1 - sum((collections.Counter(source) - target).values()) / len(source)
    losses = []
    for i in range(0, len(source), 40):
        window = source[i:i + 40]
        if len(window) >= 12:
            losses.append(sum((collections.Counter(window) - target).values()) / len(window))
    return ratio, max(losses, default=0.0)


def normal_title(text: str) -> str:
    return re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFKD", text).lower())


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pdf", type=Path, default=PDF)
    parser.add_argument("--cache", type=Path, default=CACHE)
    parser.add_argument("--mutations", action="store_true", help="also try four in-memory middle-deletion counterexamples")
    args = parser.parse_args()
    manifest = json.loads((args.cache / "manifest.json").read_text(encoding="utf-8"))
    doc = pymupdf.open(args.pdf)
    errors: list[str] = []
    fragments: dict[int, str] = {}
    ownership: collections.Counter[int] = collections.Counter()

    def require(condition, message):
        if not condition:
            errors.append(message)

    require(hashlib.sha256(args.pdf.read_bytes()).hexdigest() == manifest["source_sha256"], "source SHA-256 differs")
    require(manifest["page_count"] == len(doc), "page count differs")
    require(manifest["chapter_count"] == 26, "expected 26 chapters")
    toc = doc.get_toc()
    outline = manifest["outline"]
    require(len(toc) == len(outline), "bookmark count differs")
    for i, (entry, record) in enumerate(zip(toc, outline), 1):
        require(entry == [record["level"], record["title"], record["pdf_page"]], f"bookmark {i} differs")
        page = record["pdf_page"]
        if 1 <= page <= len(doc):
            require(record["printed_label"] == doc[page - 1].get_label(), f"bookmark {i} label differs")
        else:
            errors.append(f"bookmark {i} page out of bounds")

    chapters = []
    for section in manifest["sections"]:
        path = args.cache / section["file"]
        markdown = path.read_text(encoding="utf-8")
        markers = list(MARKER.finditer(markdown))
        ids = [int(m.group(1)) for m in markers]
        expected = [p["pdf_page"] for p in section["pages"]]
        require(ids == expected, f"{path.name}: page marker sequence differs")
        require(expected == list(range(section["start_page"], section["end_page"] + 1)), f"{path.name}: section range differs")
        records = {p["pdf_page"]: p for p in section["pages"]}
        for i, match in enumerate(markers):
            n = int(match.group(1))
            ownership[n] += 1
            if n not in records or not 1 <= n <= len(doc):
                errors.append(f"{path.name}: unexpected page {n}")
                continue
            fragment = markdown[match.end():markers[i + 1].start() if i + 1 < len(markers) else len(markdown)]
            fragments[n] = fragment
            record = records[n]
            label = doc[n - 1].get_label()
            require(record["anchor"] == f"pdf-{n}", f"page {n}: manifest anchor differs")
            require(record["pdf_label"] == label and record["printed_label"] == label, f"page {n}: label differs")
            heading = fragment.strip().splitlines()[0] if fragment.strip() else ""
            require(heading == f"## PDF {n} · printed {label}", f"page {n}: heading differs")
            fences = re.findall(r"(?m)^```[^\n]*$", fragment)
            require(len(fences) % 2 == 0, f"page {n}: unbalanced code fences")
            ratio, worst = coverage(body_tokens(doc[n - 1]), fragment)
            require(ratio >= .90 and worst <= .20, f"page {n}: body coverage {ratio:.3f}, worst window loss {worst:.3f}")
        chapter = section.get("chapter_number")
        if chapter is not None:
            chapters.append(chapter)
            matches = [x for x in outline if re.match(fr"^CHAPTER {chapter}:", x["title"])]
            if len(matches) != 1:
                errors.append(f"chapter {chapter}: expected one bookmark")
                continue
            entry = matches[0]
            n = section["start_page"]
            require(entry["pdf_page"] == n, f"chapter {chapter}: opener page differs")
            title = normal_title(re.sub(r"^CHAPTER \d+:\s*", "", entry["title"]))
            require(title in normal_title(doc[n - 1].get_text("text", sort=False)), f"chapter {chapter}: PDF opener title missing")
            require(title in normal_title(fragments.get(n, "")), f"chapter {chapter}: Markdown opener title missing")

    require(chapters == list(range(1, 27)), "chapter sequence differs")
    require(set(ownership) == set(range(1, len(doc) + 1)), "page ownership does not cover the PDF")
    require(all(v == 1 for v in ownership.values()), "some pages have multiple owners")
    checked_lines = 0
    for n in CODE_SAMPLES:
        src = doc[n - 1].get_text("text", sort=False).splitlines()
        indented = [line for line in src if line.strip() and len(line) - len(line.lstrip()) >= 4]
        fenced = "\n".join(re.findall(r"(?ms)^```[^\n]*\n(.*?)^```\s*$", fragments.get(n, ""))).splitlines()
        missing = [line for line in indented if line not in fenced]
        require(bool(indented) and not missing, f"page {n}: {len(missing)} sampled indented lines absent from fences")
        checked_lines += len(indented)
    for n in (1, 793, 794):
        require(bool(doc[n - 1].get_images()), f"page {n}: expected raster image in PDF")
        require("page graphics" in fragments.get(n, "") and "See the source PDF" in fragments.get(n, ""), f"page {n}: image-only notice missing")

    if args.mutations:
        for n in (100, 560, 700, 774):
            fragment = fragments[n]
            start = fragment.find("\n\n", fragment.find("Source PDF")) + 2
            size = (len(fragment) - start) // 5
            cut = start + (len(fragment) - start - size) // 2
            ratio, worst = coverage(body_tokens(doc[n - 1]), fragment[:cut] + fragment[cut + size:])
            require(size > 0 and (ratio < .90 or worst > .20), f"page {n}: middle-deletion counterexample not detected")

    print(f"Checked {len(doc)} pages, {len(outline)} bookmarks, {len(chapters)} chapters, {checked_lines} sampled indented code lines; {len(errors)} failures.")
    print("Limits: text-layer coverage is heuristic; image content, reading order and code semantics are not verified.")
    if args.mutations:
        print("Four in-memory middle-deletion counterexamples checked.")
    for error in errors:
        print(f"FAIL: {error}", file=sys.stderr)
    return 1 if errors else 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, KeyError, ValueError, IndexError) as exc:
        print(f"FAIL: {exc}", file=sys.stderr)
        sys.exit(1)
