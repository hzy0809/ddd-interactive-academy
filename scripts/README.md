# 按章抽取 PDF

`extract_pdf_chapters.py` 用于本工作区的
`Patterns,Principles and Practices of Domain-Driven Design.pdf`。
读取真实书签 `CHAPTER N: TITLE`，将 26 章及前置内容、分卷页、索引、出版附页分别保存。
章节按整页划分；遇到缺失、跳号或同页开始的章节会报错，不猜测边界。

在工作区运行：

```bash
uv run scripts/extract_pdf_chapters.py \
  'ddd/Patterns,Principles and Practices of Domain-Driven Design.pdf' \
  -o 'ddd/DDD-book-chapters'
```

依赖通过脚本内的 PEP 723 元数据固定为 `pymupdf==2.0`，由 `uv` 管理。
不修改原 PDF。输出目录必须不存在或为空；再次导出时指定新的 `-o` 目录，
以免覆盖学习笔记。抽取完成后才发布整个输出目录，中途失败不留下半成品目录。

```text
DDD-book-chapters/
  README.md
  manifest.json
  chapter-01-what-is-domain-driven-design/
    text.txt
    chapter.md
    p0049-image-01.png
    p0049-page.png
    ...
```

- `text.txt`：按 PDF 页顺序保存原文本层，带 PDF 页码及书内页码。
- `chapter.md`：同样的正文，加上同目录图片的相对链接和页面图。
- `pXXXX-image-NN.*`：内嵌图片，含行内图片；透明遮罩会合成到 PNG。
  这些图片可能是独立插图，也可能只是背景或图形组件，不等同于书中的 Figure。
- `pXXXX-page.png`：包含图片或矢量绘图的完整页面，保留连线、图中文字和排版。
  页眉分隔线也算矢量绘图，所以一些正文页也会输出 PNG。默认 150 DPI，可用 `--dpi` 调整。
- `manifest.json`：来源文件 SHA-256、库版本、章节范围、逐页页码、图片文件和边界框。

脚本不做 OCR、翻译、断行合并、纠错或页眉页脚清理。文本层阅读顺序、代码缩进和连字符
不一定能还原视觉排版，需结合页面图或原 PDF 阅读。页码直接读取 PDF 的 PageLabels，
不硬编码“偏移 46 页”。全书导出会产生较多图片，应预留数百 MB 空间。

实现依据：[PyMuPDF 图像提取与页面渲染文档](https://pymupdf.readthedocs.io/en/latest/recipes-images.html)。
使用文本字典中的图片块来涵盖行内图片，并渲染完整页面来保留矢量图。

针对边界、矢量图、行内图片、图片文件和失败清理的验证：

```bash
uv run --with 'pymupdf==2.0' python scripts/test_extract_pdf_chapters.py
```
