import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { loadBook, workspace } from './academy-book.mjs'
import { loadReaderBook } from './bilingual-book.mjs'

const book = loadBook()
const reader = loadReaderBook(book)
assert.deepEqual(Object.keys(reader.pages), Object.keys(book.pages))
let translatedPassages = 0
for (const [printed, page] of Object.entries(book.pages)) {
  const { pdf, chapter, blocks } = reader.pages[printed]
  assert.equal(pdf, page.pdf, 'PDF destination at p. ' + printed)
  assert.equal(chapter, page.chapter, 'Chapter ownership at p. ' + printed)
  const original = page.text.replace(/^`{3,}[ \t]*$/gm, '').replace(/\s/gu, '')
  assert.equal(blocks.map((b) => b.en).join('').replace(/\s/gu, ''), original, 'Lost original text on p. ' + printed)
  for (const block of blocks) {
    if (block.kind !== 'prose') continue
    assert.match(block.zh, /\p{Script=Han}/u, 'Missing Chinese on p. ' + printed + ': ' + block.en.slice(0, 65))
    assert.doesNotMatch(block.zh, /ZXQ\s*\d|>>cmn_Hans<<|<unk>|\ufffd/i, 'Translation artifact on p. ' + printed)
    translatedPassages++
  }
  const listingText = new Set(blocks.filter((b) => b.kind === 'code').map((b) => b.en))
  for (const [, , body] of page.text.matchAll(/^(`{3,})[ \t]*\n([\s\S]*?)\n^\1[ \t]*$/gm))
    assert.ok(listingText.has(body), 'Code listing changed on p. ' + printed)
}
const normalizeHeading = (s) => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\d]+/gu, '')
for (const chapter of book.chapters) {
  for (const row of chapter.outline) {
    const page = reader.pages[row.headingP ?? row.p]
    assert.ok(page.blocks.some((b) => b.kind === 'prose' && normalizeHeading(b.en) === normalizeHeading(row.title)),
      'Unresolved bilingual source heading ' + row.title + ' on p. ' + row.p)
  }
}
console.log(Object.keys(reader.pages).length + ' original source pages · ' + translatedPassages + ' paired passages')
const dir = resolve(workspace, 'src/data/chapters')
const translatedDir = resolve(workspace, 'src/locales/zh-CN/chapters')
const files = readdirSync(dir)
  .filter((name) => name.endsWith('.json'))
  .sort()
assert.deepEqual(
  files,
  book.chapters.map((c) => String(c.id).padStart(2, '0') + '.json'),
)
assert.deepEqual(readdirSync(translatedDir).filter((name) => name.endsWith('.json')).sort(), files)

// Compare the translated text fields against their English counterparts.
// This also prevents a translation from replacing an answer key, a page, or an ID.
function checkTextShape(original, translation, path) {
  if (typeof original === 'string') {
    assert.ok(typeof translation === 'string' && translation.trim(), 'Missing text at ' + path)
  } else if (Array.isArray(original)) {
    assert.ok(Array.isArray(translation), path)
    assert.equal(translation.length, original.length, 'Mismatched length at ' + path)
    original.forEach((item, i) => checkTextShape(item, translation[i], path + '[' + i + ']'))
  } else {
    assert.deepEqual(Object.keys(translation).sort(), Object.keys(original).sort(), path)
    for (const [key, value] of Object.entries(original)) checkTextShape(value, translation[key], path + '.' + key)
  }
}
function checkTranslation(chapter, lesson, translation) {
  const { diagram, code } = lesson
  const expected = {
    title: chapter.title, outline: chapter.outline.map((row) => row.title),
    subtitle: lesson.subtitle, problem: lesson.problem.text, solution: lesson.solution.text,
    tradeoff: lesson.tradeoff.text,
    sections: lesson.sections.map(({ title, text }) => ({ title, text })),
    takeaways: lesson.takeaways.map((item) => item.text),
    diagram: {
      title: diagram.title, nodes: diagram.nodes.map(({ label, detail }) => ({ label, detail })),
      edges: diagram.edges.map((edge) => edge.label),
    },
    code: {
      title: code.title, origin: code.origin, before: code.before.label, after: code.after.label,
      annotations: code.annotations.map((note) => note.text),
    },
    quiz: lesson.quiz.map(({ prompt, options, explanation }) => ({ prompt, options, explanation })),
    ...(lesson.decision && { decision: { steps: lesson.decision.steps } }),
    ...(lesson.workshop && { workshop: {
      tables: lesson.workshop.tables.map(({ title, columns, rows }) => ({ title, columns, rows })),
      examples: lesson.workshop.examples.map(({ title, steps, formula }) => ({ title, steps, ...(formula && { formula }) })),
      dilemma: {
        prompt: lesson.workshop.dilemma.prompt, options: lesson.workshop.dilemma.options,
        explanation: lesson.workshop.dilemma.explanation,
      },
    } }),
    terms: lesson.terms.map(({ term, definition }) => ({ term, definition })),
  }
  checkTextShape(expected, translation, 'zh-CN chapter ' + chapter.id)
}
assert.deepEqual(
  book.parts.map((p) => p.id),
  ['I', 'II', 'III', 'IV'],
)
assert.equal(book.chapters.length, 26)
assert.equal(Object.keys(book.pages).length, 728)
let questions = 0,
  glossary = 0,
  headings = 0,
  diagrams = 0,
  annotations = 0
const practiceIds = new Set()
for (const chapter of book.chapters) {
  const lesson = JSON.parse(readFileSync(resolve(dir, files[chapter.id - 1]), 'utf8'))
  const translation = JSON.parse(readFileSync(resolve(translatedDir, files[chapter.id - 1]), 'utf8'))
  checkTranslation(chapter, lesson, translation)
  const check = (condition, message) => assert.ok(condition, 'Chapter ' + chapter.id + ': ' + message)
  function text(value) {
    check(typeof value === 'string' && value.trim().length, 'missing text')
  }
  function reference(p) {
    check(Number.isInteger(p) && book.pages[p]?.text.length, 'unresolved printed page ' + p)
  }
  function passage(item) {
    text(item.text)
    reference(item.p)
  }
  check(lesson.id === chapter.id, 'incorrect chapter ID')
  const kept = [3, 10, 20, 24, 25].includes(chapter.id)
  check(Boolean(lesson.decision) === !kept, 'unexpected decision exercise coverage')
  if (lesson.decision) {
    const { steps, pages } = lesson.decision
    check(steps.length === (chapter.id === 2 ? 2 : 1), 'incorrect number of written cases')
    for (const { prompt, rubric } of steps) {
      text(prompt)
      check(rubric.length >= 2, 'missing independent decision criteria')
      rubric.forEach(text)
    }
    check(pages.length > 0, 'missing decision evidence')
    pages.forEach(reference)
  }
  if (lesson.workshop) {
    const { tables, examples, dilemma } = lesson.workshop
    check(tables.length && examples.length, 'missing comparison or worked example')
    for (const item of [...tables, ...examples, dilemma]) {
      check(item.pages?.length && new Set(item.pages).size === item.pages.length, 'missing or duplicate source pages')
      item.pages.forEach(reference)
    }
    for (const table of tables) {
      text(table.title)
      check(table.columns.length >= 2 && table.rows.length >= 1, 'empty comparison table')
      table.columns.forEach(text)
      for (const row of table.rows) {
        check(row.length === table.columns.length, 'misaligned table cells')
        row.forEach(text)
      }
    }
    for (const example of examples) {
      text(example.title)
      check(example.steps.length >= 2, 'worked example has fewer than two steps')
      example.steps.forEach(text)
      if (example.formula !== undefined) text(example.formula)
      if (example.code !== undefined) text(example.code)
    }
    text(dilemma.id)
    check(!practiceIds.has(dilemma.id), 'duplicate practice history ID')
    practiceIds.add(dilemma.id)
    text(dilemma.prompt)
    text(dilemma.explanation)
    dilemma.options.forEach(text)
    check(new Set(dilemma.options).size === dilemma.options.length && dilemma.options.length >= 3, 'invalid practice alternatives')
    check(Number.isInteger(dilemma.correct) && dilemma.correct >= 0 && dilemma.correct < dilemma.options.length,
      'invalid practice answer')
  }
  text(lesson.subtitle)
  for (const item of [lesson.problem, lesson.solution, lesson.tradeoff]) passage(item)
  check(lesson.sections.length >= 3 && lesson.takeaways.length >= 2, 'incomplete study path')
  lesson.sections.forEach((item) => {
    text(item.title)
    passage(item)
  })
  lesson.takeaways.forEach(passage)
  const diagram = lesson.diagram
  text(diagram.title)
  reference(diagram.p)
  check(diagram.nodes.length >= 3, 'insufficient diagram nodes')
  const ids = new Set(diagram.nodes.map((n) => n.id))
  check(ids.size === diagram.nodes.length, 'duplicate diagram nodes')
  diagram.nodes.forEach((node) => {
    text(node.id)
    text(node.label)
    text(node.detail)
    reference(node.p)
  })
  diagram.edges.forEach((edge) => {
    check(ids.has(edge.from) && ids.has(edge.to), 'dangling edge')
    text(edge.label)
  })
  const connected = new Set([diagram.nodes[0].id])
  for (let i = 0; i < ids.size; i++)
    for (const edge of diagram.edges) {
      if (connected.has(edge.from) || connected.has(edge.to)) {
        connected.add(edge.from)
        connected.add(edge.to)
      }
    }
  check(connected.size === ids.size, 'disconnected diagram node')
  diagrams++
  const { code } = lesson
  text(code.title)
  text(code.origin)
  for (const side of ['before', 'after']) {
    const panel = code[side]
    text(panel.label)
    text(panel.code)
    reference(panel.p)
    check(
      code.annotations.some((note) => note.side === side),
      'missing explanation on ' + side,
    )
  }
  check(code.annotations.length >= 3, 'missing code annotations')
  const marked = new Set()
  code.annotations.forEach((note) => {
    const panel = code[note.side]
    check(
      ['before', 'after'].includes(note.side) &&
        Number.isInteger(note.line) &&
        panel.code.split('\n')[note.line - 1]?.trim(),
      'invalid annotation',
    )
    const key = note.side + note.line
    check(!marked.has(key), 'two annotations on one line')
    marked.add(key)
    passage(note)
  })
  annotations += code.annotations.length
  check(lesson.quiz.length >= 3 && lesson.quiz.some((q) => q.dilemma), 'knowledge checks or dilemma missing')
  lesson.quiz.forEach((q) => {
    text(q.prompt)
    text(q.explanation)
    reference(q.p)
    q.options.forEach(text)
    check(q.options.length >= 3 && new Set(q.options).size === q.options.length, 'invalid options')
    check(Number.isInteger(q.correct) && q.correct >= 0 && q.correct < q.options.length, 'invalid answer key')
  })
  questions += lesson.quiz.length
  check(lesson.terms.length >= 3, 'glossary definitions missing')
  lesson.terms.forEach((t) => {
    text(t.term)
    text(t.definition)
    reference(t.p)
  })
  glossary += lesson.terms.length
  for (const row of chapter.outline) {
    check(
      book.pages[row.p]?.chapter === chapter.id && book.pages[row.headingP ?? row.p]?.chapter === chapter.id,
      'misrouted heading',
    )
  }
  headings += chapter.outline.length
}
assert.equal(headings, 654)
console.log(
  book.chapters.length +
    ' chapters · ' +
    headings +
    ' source headings · ' +
    diagrams +
    ' connected diagrams · ' +
    annotations +
    ' code annotations · ' +
    questions +
    ' chapter quiz questions · ' + practiceIds.size + ' additional dilemmas · ' +
    glossary +
    ' glossary entries · English and Simplified Chinese coverage verified',
)
