import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const workspace = fileURLToPath(new URL('../', import.meta.url))
export const bookDataFile = resolve(workspace, 'src/data/reader-book.json')

export function loadBook() {
  return JSON.parse(readFileSync(bookDataFile, 'utf8'))
}

const cache = resolve(workspace, '.cache/chapters')
const read = (name) => readFileSync(resolve(cache, name), 'utf8')
const flatten = (value) =>
  value
    .replace(/[\u0007\u00ad]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/‐/g, '-')
    .trim()

export function loadExtractedBook() {
  const manifest = JSON.parse(read('manifest.json'))
  const contents = manifest.printed_toc.detailed.entries
  const titles = new Map()
  const parts = []
  for (const section of manifest.sections.filter((item) => item.part && !item.chapter_number)) {
    const divider = read(section.file)
    const heading = divider.match(/^PART [IV]+\n([\s\S]*?)▸/m)
    if (!heading) throw new Error('Missing printed Part title in ' + section.file)
    parts.push({ id: section.part, title: flatten(heading[1]) })
    for (const entry of divider.matchAll(/▸CHAPTER (\d+):\s*([\s\S]*?)(?=▸|www\.finebook\.ir)/g)) {
      titles.set(Number(entry[1]), flatten(entry[2]))
    }
  }
  const pages = {}
  const chapters = manifest.sections
    .filter((section) => section.chapter_number)
    .map((section) => {
      const id = section.chapter_number
      const title = titles.get(id)
      if (!title) throw new Error('Missing printed chapter title for ' + id)
      const blocks = read(section.file)
        .split(/<a id="pdf-\d+"><\/a>/)
        .slice(1)
      if (blocks.length !== section.pages.length) throw new Error('Lost source page in ' + section.file)
      let words = 0
      section.pages.forEach((page, index) => {
        const paragraphs = blocks[index].trim().split(/\n\n/)
        const body = paragraphs
          .slice(2)
          .join('\n\n')
          .replace(/^\[Code continues[^\n]*\n?/gm, '')
          .replace(/^www\.finebook\.ir[^\n]*$/gm, '')
          .trim()
        pages[Number(page.printed_label)] = { pdf: page.pdf_page, chapter: id, text: body }
        words += (body.match(/\b[\w’-]+\b/g) || []).length
      })
      const outline = contents
        .filter((item) => item.chapter_number === id && item.level > 2)
        .map((item) => ({
          title: flatten(item.title),
          level: item.level,
          p: Number(item.listed_printed_label),
          ...(item.heading_pdf_page && {
            headingP: Number(
              section.pages.find((page) => page.pdf_page === item.heading_pdf_page).printed_label,
            ),
          }),
        }))
      return {
        id,
        title,
        part: section.part,
        start: Number(section.pages[0].printed_label),
        end: Number(section.pages.at(-1).printed_label),
        minutes: Math.max(10, Math.ceil((words / 210 + 5) / 5) * 5),
        outline,
      }
    })
  return { parts, chapters, pages }
}

// Refresh the portable reader input after extracting a new copy of the source.
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  writeFileSync(bookDataFile, JSON.stringify(loadExtractedBook(), null, 2) + '\n')
}
