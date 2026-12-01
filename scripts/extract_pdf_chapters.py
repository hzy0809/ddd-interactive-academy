#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.10"
# dependencies = ["pymupdf==2.0"]
# ///
"""Extract this book's chapter bookmarks, text, and images without OCR."""

from __future__ import annotations

import argparse
from dataclasses import asdict, dataclass
import hashlib
import json
from pathlib import Path
import re
import sys
import tempfile

import pymupdf


CHAPTER = re.compile(r"^CHAPTER\s+(\d+)\s*:\s*(.+)$", re.IGNORECASE)


@dataclass(frozen=True)
class Section:
    title: str
    directory: str
    start_page: int  # Inclusive, one-based PDF page numbers.
    end_page: int
    chapter_number: int | None = None


def slug(title: str) -> str:
    """Use short, portable names, also suitable for Windows file paths."""
    return re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:72].rstrip("-") or "section"


def find_sections(toc: list, page_count: int) -> list[Section]:
    """Split at chapter and containing-part boundaries, including end matter.

    The supported outline uses 'CHAPTER N: TITLE'. Chapter starts must be on
    distinct pages. We deliberately fail instead of guessing missing boundaries.
    """
    chapters = [(level, title, page, CHAPTER.fullmatch(title.strip()))
                for level, title, page in toc if CHAPTER.fullmatch(title.strip())]
    if not chapters:
        raise ValueError("没有找到 CHAPTER N: TITLE 格式的章节书签。")
    levels = {item[0] for item in chapters}
    if len(levels) != 1:
        raise ValueError("章节书签层级不一致，无法可靠划分。")
    numbers = [int(item[3].group(1)) for item in chapters]
    if numbers != list(range(1, len(chapters) + 1)):
        raise ValueError(f"章节编号必须从 1 连续递增，实际为：{numbers}")
    chapter_level = chapters[0][0]
    first_chapter = chapters[0][2]
    earlier_parents = [page for level, _, page in toc
                       if level < chapter_level and 0 < page < first_chapter]
    first_boundary = max(earlier_parents, default=first_chapter)
    boundaries = []
    for level, title, page in toc:
        match = CHAPTER.fullmatch(title.strip())
        if match or (level < chapter_level and page >= first_boundary):
            number = int(match.group(1)) if match else None
            name = f"chapter-{number:02d}-{slug(match.group(2))}" if match else slug(title)
            boundaries.append((title, name, page, number))
    starts = [item[2] for item in boundaries]
    if any(page < 1 or page > page_count for page in starts):
        raise ValueError("书签包含超出 PDF 范围的页码。")
    if any(a >= b for a, b in zip(starts, starts[1:])):
        raise ValueError("章节/分卷书签不递增或在同一页开始；需要人工确定页内边界。")
    if starts[0] > 1:
        boundaries.insert(0, ("Front matter", "00-front-matter", 1, None))
    names = [item[1] for item in boundaries]
    if len(set(names)) != len(names):
        raise ValueError("书签产生了重复目录名，请先整理 PDF 书签。")
    return [
        Section(title, name, start,
                boundaries[i + 1][2] - 1 if i + 1 < len(boundaries) else page_count,
                number)
        for i, (title, name, start, number) in enumerate(boundaries)
    ]


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for block in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def fenced_text(text: str) -> str:
    # A code example can itself contain Markdown fences.
    longest = max((len(m.group()) for m in re.finditer(r"`+", text)), default=0)
    fence = "`" * max(3, longest + 1)
    return f"{fence}text\n{text.rstrip()}\n{fence}\n"


def save_raster(block: dict, directory: Path, stem: str) -> dict:
    """Keep inline images as well as ordinary XObject images and soft masks."""
    mask = block.get("mask")
    extension = "png" if mask else block["ext"]
    filename = f"{stem}.{extension}"
    path = directory / filename
    if mask:
        base = pymupdf.Pixmap(block["image"])
        if base.alpha:
            base = pymupdf.Pixmap(base, 0)
        combined = pymupdf.Pixmap(base, pymupdf.Pixmap(mask))
        combined.save(str(path))
    else:
        path.write_bytes(block["image"])
    return {
        "file": filename,
        "bbox": list(block["bbox"]),
        "width": block["width"],
        "height": block["height"],
        "has_mask": bool(mask),
    }


def export_section(doc: pymupdf.Document, section: Section, root: Path, dpi: int) -> dict:
    directory = root / section.directory
    directory.mkdir()
    result = {**asdict(section), "pages": []}
    title = " ".join(section.title.split())
    with (directory / "text.txt").open("w", encoding="utf-8", newline="\n") as plain, \
            (directory / "chapter.md").open("w", encoding="utf-8", newline="\n") as markdown:
        markdown.write(
            f"# {title}\n\nPDF 第 {section.start_page}–{section.end_page} 页（从 1 开始）。\n\n"
            "正文为文本层直接提取，保留原始断行；图片文件与本文件同目录。\n"
            "页面图保留完整排版、矢量图和标签；内嵌图片可能只是背景或图形组件。\n\n"
        )
        for page_number in range(section.start_page, section.end_page + 1):
            page = doc[page_number - 1]
            label = page.get_label() or str(page_number)
            text = page.get_text("text", sort=False)
            heading = f"PDF 第 {page_number} 页 · 书内页码 {label}"
            plain.write(f"===== {heading} =====\n{text}")
            if not text.endswith("\n"):
                plain.write("\n")
            plain.write("\n")
            markdown.write(f"## {heading}\n\n{fenced_text(text)}\n")

            # get_images() misses inline images. The dict extraction includes
            # them, and an infinite clip also keeps images extending past a page.
            image_blocks = [
                block for block in page.get_text("dict", clip=pymupdf.INFINITE_RECT())["blocks"]
                if block["type"] == 1
            ]
            raster_images = [
                save_raster(block, directory, f"p{page_number:04d}-image-{i:02d}")
                for i, block in enumerate(image_blocks, start=1)
            ]
            drawings = page.get_drawings()
            page_image = None
            if image_blocks or drawings:
                # No heuristic cropping: diagrams may consist of many paths,
                # separate text labels, and raster fragments. Render them together.
                # Even decorative rules count, so some text pages also get a PNG.
                page_image = f"p{page_number:04d}-page.png"
                page.get_pixmap(dpi=dpi, alpha=False).save(str(directory / page_image))
                markdown.write(f"![{heading}：完整页面]({page_image})\n\n")
            if raster_images:
                links = " · ".join(
                    f"[内嵌图片 {i}]({item['file']})"
                    for i, item in enumerate(raster_images, start=1)
                )
                markdown.write(links + "\n\n")
            result["pages"].append({
                "pdf_page": page_number,
                "book_page_label": label,
                "text_characters": len(text),
                "raster_images": raster_images,
                "drawing_count": len(drawings),
                "page_image": page_image,
            })
    return result


def export_book(source: Path, output: Path, dpi: int = 150) -> dict:
    source = source.resolve(strict=True)
    output = output.absolute()
    if output.is_symlink():
        raise ValueError("输出目录不能是符号链接。")
    if output.exists() and (not output.is_dir() or any(output.iterdir())):
        raise ValueError(f"输出目录必须为空，以免覆盖笔记或留下旧图片：{output}")
    with pymupdf.open(source) as doc:
        if not doc.is_pdf or doc.needs_pass:
            raise ValueError("输入必须是无需密码即可打开的 PDF。")
        sections = find_sections(doc.get_toc(), len(doc))
        output.parent.mkdir(parents=True, exist_ok=True)
        # Publish a complete directory only after every section succeeds.
        with tempfile.TemporaryDirectory(prefix=f".{output.name}.tmp-", dir=output.parent) as temp:
            root = Path(temp)
            manifest = {
                "source": str(source),
                "source_sha256": sha256_file(source),
                "pymupdf_version": pymupdf.VersionBind,
                "page_count": len(doc),
                "chapter_count": sum(s.chapter_number is not None for s in sections),
                "render_dpi": dpi,
                "sections": [],
            }
            for i, section in enumerate(sections, start=1):
                print(f"[{i}/{len(sections)}] {section.directory} "
                      f"(PDF {section.start_page}–{section.end_page})", flush=True)
                manifest["sections"].append(export_section(doc, section, root, dpi))
            pages = [page for section in manifest["sections"] for page in section["pages"]]
            if [p["pdf_page"] for p in pages] != list(range(1, len(doc) + 1)):
                raise ValueError("页码完整性检查失败：存在遗漏或重复。")
            manifest["raster_image_count"] = sum(len(p["raster_images"]) for p in pages)
            manifest["page_image_count"] = sum(p["page_image"] is not None for p in pages)
            (root / "manifest.json").write_text(
                json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
            )
            write_index(root, manifest)
            root.rename(output)
    return manifest


def write_index(root: Path, manifest: dict) -> None:
    lines = [
        "# 按章节抽取的 DDD 学习资料", "",
        f"原文件：`{Path(manifest['source']).name}`",
        f"共 {manifest['page_count']} 页，{manifest['chapter_count']} 章。",
        f"导出 {manifest['raster_image_count']} 个内嵌图片实例、"
        f"{manifest['page_image_count']} 张完整页面 PNG（{manifest['render_dpi']} DPI）。", "",
        "- 每个目录包含 `text.txt`、`chapter.md` 和该部分的图片。",
        "- `pXXXX-image-NN.*` 是内嵌图片，包括行内图片、背景及组件；同图在不同页出现会分别保存。",
        "- `pXXXX-page.png` 是含图片或矢量绘图页面的完整渲染，可核对插图、标签与代码排版。",
        "- 页眉分隔线也属于矢量绘图，因此部分纯正文页也有页面 PNG。",
        "- 文本来自 PDF 文本层，未做 OCR、翻译、纠错、断词合并或页眉页脚清理。",
        "- 文本层中的换行、连字符和代码缩进可能不完全反映视觉排版；有疑问时查看页面图或原 PDF。",
        "- PDF 页码从 1 开始；书内页码读取 PDF 的 PageLabels，支持封面、罗马数字及正文编号。",
        "- 前置内容、分卷页、索引及出版附页分别保存，不并入相邻章节。",
        "- `manifest.json` 记录原文件 SHA-256、章节边界、逐页页码、图片位置及文件名。", "",
        "| 内容 | PDF 页码 | 书内页码 |",
        "| --- | --- | --- |",
    ]
    for section in manifest["sections"]:
        label_start = section["pages"][0]["book_page_label"]
        label_end = section["pages"][-1]["book_page_label"]
        title = " ".join(section["title"].split()).replace("|", "\\|")
        lines.append(f"| [{title}]({section['directory']}/chapter.md) | "
                     f"{section['start_page']}–{section['end_page']} | "
                     f"{label_start}–{label_end} |")
    (root / "README.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="按 CHAPTER N: TITLE 书签导出 PDF 文本、内嵌图片及含图页面。"
    )
    parser.add_argument("pdf", type=Path, help="原 PDF 路径")
    parser.add_argument("-o", "--output", type=Path, required=True, help="新的或空的输出目录")
    parser.add_argument("--dpi", type=int, default=150, help="页面 PNG 分辨率，默认 150")
    args = parser.parse_args()
    if not 36 <= args.dpi <= 600:
        parser.error("--dpi 必须在 36–600 之间。")
    try:
        manifest = export_book(args.pdf, args.output, args.dpi)
    except (OSError, ValueError, RuntimeError) as error:
        print(f"抽取失败：{error}", file=sys.stderr)
        return 1
    print(f"完成：{manifest['chapter_count']} 章 / {manifest['page_count']} 页，"
          f"{manifest['raster_image_count']} 个内嵌图片，"
          f"{manifest['page_image_count']} 张页面图。\n输出：{args.output.absolute()}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
