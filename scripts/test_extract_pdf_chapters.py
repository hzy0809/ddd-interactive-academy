"""Small synthetic PDFs test boundaries and graphics that raster-only tools miss."""

import importlib.util
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

import pymupdf

spec = importlib.util.spec_from_file_location(
    "extract_pdf_chapters", Path(__file__).with_name("extract_pdf_chapters.py")
)
extractor = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = extractor
spec.loader.exec_module(extractor)


class ExtractionTest(unittest.TestCase):
    def make_book(self, path):
        with pymupdf.open() as doc:
            for i in range(8):
                page = doc.new_page(width=200, height=240)
                page.insert_text((20, 30), f"Text for PDF page {i + 1}")
            # A vector-only diagram, with labels stored as text.
            doc[2].draw_rect(pymupdf.Rect(20, 60, 160, 140))
            doc[2].insert_text((40, 100), "Vector diagram")
            pixels = pymupdf.Pixmap(pymupdf.csRGB, pymupdf.IRect(0, 0, 10, 10), False)
            pixels.clear_with(128)
            doc[5].insert_image(pymupdf.Rect(20, 60, 90, 130), stream=pixels.tobytes("png"))
            # Also place an inline image (BI/ID/EI), absent from get_images().
            contents = doc.get_new_xref()
            doc.update_object(contents, "<<>>")
            doc.update_stream(contents, b"q 20 0 0 20 80 70 cm "
                              b"BI /W 1 /H 1 /CS /RGB /BPC 8 ID \xff\x00\x00 EI Q")
            doc[3].set_contents(contents)
            doc.set_toc([
                [1, "INTRODUCTION", 1],
                [1, "PART I", 2],
                [2, "CHAPTER 1: FIRST", 3],
                [1, "PART II", 5],
                [2, "CHAPTER 2: SECOND", 6],
                [1, "INDEX", 8],
            ])
            doc.set_page_labels([
                {"startpage": 0, "prefix": "", "style": "r", "firstpagenum": 1},
                {"startpage": 2, "prefix": "", "style": "D", "firstpagenum": 1},
            ])
            doc.save(path)

    def test_boundaries_and_both_graphics_types(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            source, output = root / "book.pdf", root / "output"
            self.make_book(source)
            manifest = extractor.export_book(source, output, dpi=72)
            self.assertEqual(manifest["chapter_count"], 2)
            self.assertEqual(
                [(s["start_page"], s["end_page"]) for s in manifest["sections"]],
                [(1, 1), (2, 2), (3, 4), (5, 5), (6, 7), (8, 8)],
            )
            pages = {p["pdf_page"]: p for s in manifest["sections"] for p in s["pages"]}
            self.assertEqual(set(pages), set(range(1, 9)))
            self.assertEqual(pages[3]["book_page_label"], "1")
            self.assertEqual(pages[3]["raster_images"], [])
            self.assertIsNotNone(pages[3]["page_image"])
            self.assertIsNone(pages[1]["page_image"])
            self.assertEqual(len(pages[4]["raster_images"]), 1)  # Inline image.
            self.assertEqual(len(pages[6]["raster_images"]), 1)  # XObject image.
            for section in manifest["sections"]:
                directory = output / section["directory"]
                self.assertTrue((directory / "text.txt").exists())
                for page in section["pages"]:
                    for name in [page["page_image"]] + [i["file"] for i in page["raster_images"]]:
                        if name:
                            self.assertTrue((directory / name).is_file())
                            pymupdf.Pixmap(str(directory / name))  # Image must decode.
            # A rerun must not overwrite personal notes in an existing export.
            note = output / "my-notes.txt"
            note.write_text("keep me", encoding="utf-8")
            with self.assertRaises(ValueError):
                extractor.export_book(source, output, dpi=72)
            self.assertEqual(note.read_text(), "keep me")

    def test_incomplete_export_is_not_published(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            source, output = root / "book.pdf", root / "output"
            self.make_book(source)
            with patch.object(extractor, "export_section", side_effect=RuntimeError("test failure")):
                with self.assertRaises(RuntimeError):
                    extractor.export_book(source, output, dpi=72)
            self.assertFalse(output.exists())
            self.assertEqual(list(root.iterdir()), [source])

    def test_ambiguous_or_missing_bookmarks_fail(self):
        for toc in [
            [],
            [[1, "CHAPTER 1: A", 1], [1, "CHAPTER 2: B", 1]],
            [[1, "CHAPTER 1: A", 1], [1, "CHAPTER 3: B", 2]],
            [[1, "CHAPTER 1: A", 10]],
        ]:
            with self.subTest(toc=toc), self.assertRaises(ValueError):
                extractor.find_sections(toc, 4)


if __name__ == "__main__":
    unittest.main()
