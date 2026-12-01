# DDD Interactive Academy

基于《Patterns, Principles, and Practices of Domain-Driven Design》的中英双语离线课程，包含 26 章课程、建模实验、间隔复习和项目决策记录。学习进度保存在浏览器中。[课程目录与使用说明](COURSE_PLAN.md)

## 从源码构建

在仓库根目录操作。将自己的原版 PDF 放在 `ddd/Patterns,Principles and Practices of Domain-Driven Design.pdf`。课程引用按该版本的印刷页码定位，原文件的 SHA-256 为 `729cc31b9944c308a610ec062c82737051ccaa9d0a8f65bd2f738ae20a54c559`。

以下命令使用 Python 3.12、PyMuPDF 2.0 和 Node.js 24。

```bash
python3 -m venv .venv
.venv/bin/python -m pip install 'PyMuPDF==2.0'
.venv/bin/python scripts/extract_academy_source.py
npm ci
npm run build
```

构建完成后，打开 `ddd/academy/index.html`。拷贝离线课程时，保留同目录的 `book.pdf`，以便从课程跳转到教材原页。

以下命令安装 Chromium 并运行完整的离线浏览器检查。

```bash
npx playwright install chromium
npm run verify:offline
```
