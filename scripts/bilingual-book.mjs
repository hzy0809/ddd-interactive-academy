import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { loadBook, workspace } from './academy-book.mjs'
import { sourcePassages } from './source-passages.mjs'

const json = (path) => JSON.parse(readFileSync(resolve(workspace, path), 'utf8'))
const locale = 'src/locales/zh-CN'
const titleKey = (text) => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\d]/gu, '')
const expanded = {
  REST: '表述性状态转移（REST）',
  RPC: '远程过程调用（RPC）',
  SQL: '结构化查询语言（SQL）',
  NoSQL: '非关系型数据库（NoSQL）',
  'Mass Transit': 'Mass Transit 消息框架',
  SOAP: '简单对象访问协议（SOAP）',
  HAL: '超文本应用语言（HAL）',
  'async/await': '异步编程关键字 async/await',
}
const expandLabel = (label) => Object.hasOwn(expanded, label) ? expanded[label] : label
const labels = {
  'WHAT’S IN THIS CHAPTER?': '本章内容',
  'WROX.COM CODE DOWNLOADS FOR THIS CHAPTER': '本章示例代码下载（Wrox.com）',
  continues: '下页续',
  '(continued)': '（接上页）',
  'Context': '上下文',
  'Application Service': '应用服务',
  'Bounded': '限界',
  'Database': '数据库',
  'Domain Model': '领域模型',
  'Repository': '仓储',
  'Model': '模型',
  'Bounded Context': '限界上下文',
  'Client': '客户端',
  'Domain Layer': '领域层',
  'Product': '产品',
  'Persistence': '持久化',
  'Aggregate Root': '聚合根',
  'Aggregate': '聚合',
  'Domain': '领域',
  'Component': '组件',
  'Methods': '方法',
  'Message Bus': '消息总线',
  'Customer': '客户',
  'Item': '条目',
  'Auction': '拍卖',
  'Infrastructure': '基础设施',
  'Bid': '出价',
  'Event': '事件',
  'Method': '方法',
}

function chapterLabels(chapter) {
  const file = String(chapter.id).padStart(2, '0') + '.json'
  const zh = json(locale + '/chapters/' + file)
  const en = json('src/data/chapters/' + file)
  const titles = new Map([[titleKey(chapter.title), zh.title]])
  chapter.outline.forEach((row, i) => titles.set(titleKey(row.title), zh.outline[i]))
  const terms = new Map(en.terms.map((term, i) => [titleKey(term.term), zh.terms[i].term]))
  return { title: zh.title, titles, terms }
}

function sourceLabel(en, chapter) {
  const key = titleKey(en)
  const heading = chapter.titles.get(key) ?? chapter.terms.get(key)
    ?? (Object.hasOwn(labels, en) ? labels[en] : undefined)
  if (heading) return expandLabel(heading)
  const left = en.match(/^(\d+)\s*❘\s*CHAPTER\s+(\d+)\s+/)
  if (left) return `${left[1]}　｜　第 ${left[2]} 章　${chapter.title}`
  const right = en.match(/^(.+?)\s*❘\s*(\d+)$/u)
  const runningTitle = right && chapter.titles.get(titleKey(right[1]))
  if (runningTitle) return `${expandLabel(runningTitle)}　｜　${right[2]}`
  const continuation = en.match(/^LISTING\s+([\d‐–-]+)\s*:\s*\(continued\)$/i)
  if (continuation) return `代码清单 ${continuation[1]}（续）`
}

export function loadReaderBook(book = loadBook(), translations = json(locale + '/source/translations.json')) {
  const reviewed = json(locale + '/source-reviewed.json')
  const labelsByChapter = new Map(book.chapters.map((ch) => [ch.id, chapterLabels(ch)]))
  const pages = {}
  for (const [printed, page] of Object.entries(book.pages)) {
    const chapter = labelsByChapter.get(page.chapter)
    const blocks = sourcePassages(page.text).map((block) => {
      if (block.kind === 'code') return block
      const { en, id } = block
      const label = sourceLabel(en, chapter)
      if (block.kind === 'literal' && !label) return block
      const zh = reviewed[id] ?? label ?? translations[id]
      if (typeof zh !== 'string' || !zh.trim())
        throw new Error(`Missing Chinese source passage on printed p. ${printed} (${id}): ${en.slice(0, 80)}`)
      return { kind: 'prose', en, zh }
    })
    pages[printed] = { chapter: page.chapter, pdf: page.pdf, blocks }
  }
  return { ...book, pages }
}
