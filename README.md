# DDD Interactive Academy

基于《Patterns, Principles, and Practices of Domain-Driven Design》的中英双语离线课程，包含 26 章课程、建模实验、间隔复习和项目决策记录。学习进度保存在浏览器中。[课程目录与使用说明](COURSE_PLAN.md)

## 启动课程

安装 Node.js 24，在克隆的仓库根目录运行以下命令。课程目录、章节正文及原书页码已随仓库提供。

```bash
npm ci
npm run dev
```

打开终端显示的本地地址即可学习。要生成可直接打开的离线课程，运行以下命令。

```bash
npm run build
```

构建完成后打开 `ddd/academy/index.html`。章节引用可以直接打开中英对照正文。

## 附加原版 PDF

如需从引用跳转到教材原版版面，请在启动服务或构建前，将自己的 PDF 放在 `ddd/Patterns,Principles and Practices of Domain-Driven Design.pdf`。对应版本的 SHA-256 为 `729cc31b9944c308a610ec062c82737051ccaa9d0a8f65bd2f738ae20a54c559`。有 PDF 时，构建也会生成 `ddd/academy/book.pdf`，可与离线 HTML 一起拷贝。

完整浏览器检查包含原版 PDF 的跳页和渲染，需要先附加 PDF 并构建离线课程。

```bash
npx playwright install chromium
npm run verify:offline
```

## 更新章节源数据

维护者重新从 PDF 提取正文时，可在安装了 PyMuPDF 2.0 的 Python 3.12 环境中运行以下命令，将新提取的数据写入随仓库提交的 `src/data/reader-book.json`。

```bash
python3 scripts/extract_academy_source.py
node scripts/academy-book.mjs
```
