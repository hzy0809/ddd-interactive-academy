#!/usr/bin/env node
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { loadExtractedBook, workspace } from './academy-book.mjs'

const method = [
  'Book pages are the chapter bodies in .cache/chapters, joined on manifest chapter, PDF page and printed label. Lesson input is the 26 English chapter JSON files. References to another chapter are reported separately.',
  'Prose is a word-volume proxy. Both sides use the same word tokenizer. Source filters remove page furniture, opening previews/download directions, code fences, identifiable actual headings, numbered captions and the known seven tables’ extracted cells. Figure text and unrecognized layout material can remain. Lesson prose uses problem, solution, trade-off, section bodies, takeaways, worked steps and decision explanations/rubrics. Processed exact duplicates within a chapter count once. Titles, repeated metadata, quizzes, glossary, code, diagrams and table cells are separate evidence or excluded.',
  'Headings are the detailed printed contents entries in original order. A corrected heading page takes precedence. Verified standalone heading markers retain paragraph order on shared pages. A direct body ends at the next heading at any level. Parent scope also records the interval through its children. A citation to a boundary page can belong to either heading. Unlocated heading boundaries use whole-page fallback.',
  'A literal title needs an exact normalized title and a substantive instructional item. Glossary and diagram labels with explanations and an in-range citation are literal secondary evidence. Generic and repeated titles also need an in-range citation and body terms. A topical candidate needs distinct title terms and an in-range citation. Page-only and no-signal headings need human review. Paraphrases and short/generic headings can evade or confuse the lexical heuristic.',
  'Listings are distinct own-chapter IDs from numbered captions outside code fences. Printed continuations and adjacent-page inferences are evidence on the same ID. Explicit IDs linked to code panels or a workshop example with code or worked steps measure provenance. A source-reader link, matching page, or amount of code cannot establish teaching of a complete listing.',
  'Numbered tables are inventoried from captions. The seven known tables are classified from their cells as API alternatives/reference, case data, or report formats. A structured lesson table has at least two distinct named columns and one identifiable row. A comparison candidate needs variation on a non-label column across at least two rows. Explicit numbered renditions need an ID, its printed page and relevant cells. Unnumbered tables with similar cells, prose discussions and page citations are weaker signals. Row fidelity needs manual review.',
  'Quantitative proxies are source printed pages with an arithmetic expression, a quantity and comparison cue, quantities and a domain/action cue, or a wording pattern for a computed share. Lesson candidates also include explicit workshop formulas and table rows. Shared normalized amounts and terms, or a computed-share cue with shared terms, on a cited page suggest alignment. These heuristics omit many nonnumeric rules, rules expressed only in normal code/figures, and equivalents using different terms, units or values. Some illustrative quantities are examples.',
  'Null ratios mean a zero detected denominator or an unresolved category. Zero candidates describe the available extraction and heuristic. Ratios of lesson words to book words describe relative volume. Evidence rates are bounded proportions of the named denominator. Ranking is lexicographic triage using three reported dimensions and does not choose the chapters to edit.',
]

const dash = /[\p{Pd}−]/gu
const normalize = (value) => value.normalize('NFKC')
  .replace(/[\u0007\u00ad]/g, '')
  .replace(dash, '-')
  .replace(/([\p{L}])-\s*\n\s*(?=[\p{L}])/gu, '$1')
  .replace(/[’‘]/g, "'")
  .replace(/[“”]/g, '"')
  .replace(/\s+/g, ' ')
  .trim()
const titleKey = (value) => normalize(value).toLowerCase().replace(/[^\p{L}\p{N}+# ]/gu, ' ').replace(/\s+/g, ' ').trim()
const wordTokens = (value) => normalize(value).match(/\p{L}[\p{L}\p{N}]*(?:['-][\p{L}\p{N}]+)*/gu) ?? []
const ignored = new Set('a an and are as at be been but by can chapter code could ddd do doing does for from good has have how i if in into is it its model of on one or our pattern s should so that the their them then these they this through to two use using was we were what when where which who will with work would you your'.split(' '))
const keywords = (value) => new Set(titleKey(value).split(' ').filter((word) => word.length > 2 && !ignored.has(word)).map((word) => word.length > 4 ? word.replace(/(?:ies|s)$/, (ending) => ending === 'ies' ? 'y' : '') : word))
const intersect = (left, right) => [...left].filter((item) => right.has(item))
const unique = (items) => [...new Set(items)]
const genericHeading = /^(?:the )?(?:summary|introduction|salient points|overview|conclusion|resources|further reading|examples?|exercises?)$/
const ratio = (part, whole) => whole === 0 ? null : part / whole
const relevant = (value) => typeof value === 'string' && value.trim().length > 0
const isPage = (p) => Number.isInteger(p) && p > 0
const spanHas = ([start, end], page) => page >= start && page <= end
const note = (text, limit = 160) => text.length > limit ? text.slice(0, limit - 1) + '…' : text
const hash = (value) => createHash('sha256').update(value).digest('hex')

const tableRules = {
  '13-1': { kind: 'api-alternatives', firstCell: 'URI', nextProse: 'WARNING', signal: [/\b(?:get|put|post|delete)\b/i, /\b(?:request|verb|method|resource|idempotent)\b/i] },
  '13-2': { kind: 'api-reference', firstCell: 'STATUS', nextProse: 'Wikipedia', signal: [/\b(?:[1-5]xx|[1-5]\d\d)\b/i, /\b(?:status|redirection|success|error)\b/i] },
  '22-1': { kind: 'case-data', firstCell: 'CUSTOMER ID', nextProse: 'Looking at the customer', signal: [/\b(?:current state|balance|snapshot|allowance)\b/i, /\b(?:empty|zero|0|customer)\b/i] },
  '22-2': { kind: 'case-data', firstCell: 'PREVIOUS ALLOWANCE', nextProse: 'NOTE', signal: [/\b(?:call|top-up|top up|replay)\b/i, /\b(?:minutes?|allowance|balance)\b/i] },
  '26-1': { kind: 'report-format', firstCell: 'NET PROFIT', nextProse: 'Understanding how much profit', signal: [/\b(?:profit|purchases?)\b/i, /\b(?:points|sign-?ups?)\b/i] },
  '26-2': { kind: 'report-format', firstCell: '02/2014', nextProse: 'As Table', signal: [/\bdiagnos(?:is|es)\b/i, /\b(?:month|monthly|total|percentage)\b/i] },
  '26-3': { kind: 'report-format', firstCell: 'NORTH AMERICA', nextProse: 'One of the big challenges', signal: [/\b(?:territory|territorial|record label)\b/i, /\b(?:download|stream|europe|asia|north america)/i] },
}
const numberId = '(\\d{1,2}\\s*-\\s*\\d{1,3})'
const canonicalId = (id) => id.replace(/\s/g, '')
const caption = new RegExp('^(LISTING|TABLE)\\s+' + numberId + '\\s*(?::\\s*(.+)|(?:\\(continued\\)|continued)\\s*)$')
const idReferences = (text, kind) => {
  const prefix = kind + 's?'
  const pattern = new RegExp('\\b' + prefix + '\\s+(' + numberId + '(?:\\s*(?:, (?:and )?|and |& )' + numberId + ')*)', 'gi')
  return unique([...normalize(text).matchAll(pattern)].flatMap((match) =>
    [...match[1].matchAll(new RegExp(numberId, 'g'))].map((id) => canonicalId(id[1]))))
}
const referencedPages = (text) => [...normalize(text).matchAll(/\bpp?\.\s*(\d+)(?:\s*-\s*(\d+))?/gi)]
  .flatMap((match) => Array.from({ length: Math.min(120, Number(match[2] ?? match[1]) - Number(match[1]) + 1) },
    (_, offset) => Number(match[1]) + offset))

function extractSource(chapter, pages, sourcePages) {
  const listings = new Map()
  const tables = new Map()
  const source = []
  let lastListing = null
  let continuationEdges = 0
  let unmappedContinuationEdges = 0
  for (const metadata of sourcePages) {
    const page = Number(metadata.printed_label)
    const body = pages[page]
    if (body?.chapter !== chapter.id || body.pdf !== metadata.pdf_page || !spanHas([chapter.start, chapter.end], page)) {
      throw new Error('Chapter/PDF/printed page join failed for chapter ' + chapter.id + ', p. ' + page)
    }
    if (metadata.code_from_previous) {
      continuationEdges++
      const edge = metadata.code_from_previous
      const listing = edge.listing ? listings.get(canonicalId(normalize(edge.listing))) : lastListing
      if (listing?.pages.at(-1) === page - 1 && edge.pdf_page === body.pdf - 1) {
        listing.pages.push(page)
        listing.continuations.push({ page, evidence: edge.evidence })
      } else {
        unmappedContinuationEdges++
      }
    }
    const clean = body.text
      .replace(/^\s*```[^\n]*\n[\s\S]*?^\s*```[^\n]*$/gm, '\n\n')
      .replace(/^.*❘.*$/gm, '')
      .replace(/^!?\[[^\n]+\]\([^\n]+\)\s*$/gm, '')
      .replace(/^\s*[➤▸]\s*$/gm, '')
    const paragraphs = clean.split(/\n\s*\n/).map(normalize).filter(Boolean)
    const start = page === chapter.start && paragraphs.some((p) => p.startsWith('The wrox.com code downloads'))
      ? paragraphs.findIndex((p) => p.startsWith('The wrox.com code downloads')) + 1
      : 0
    let activeTable
    for (const paragraph of paragraphs.slice(start)) {
      const reference = paragraph.match(caption)
      if (reference) {
        const id = canonicalId(reference[2])
        const inventory = reference[1] === 'LISTING' ? listings : tables
        if (Number(id.split('-')[0]) !== chapter.id) throw new Error('Caption outside its chapter: ' + id)
        const title = /^\(?continued\)?$/i.test(reference[3] ?? '') ? undefined : reference[3]
        const entry = inventory.get(id) ?? { id, title: title ?? null, pages: [], continuations: [] }
        if (!entry.pages.includes(page)) entry.pages.push(page)
        if (!title && !entry.continuations.some((item) => item.page === page)) {
          entry.continuations.push({ page, evidence: 'printed continuation caption' })
        }
        if (title && !entry.title) entry.title = title
        if (title && entry.title !== title) throw new Error('Conflicting captions for ' + id)
        inventory.set(id, entry)
        if (inventory === listings) lastListing = entry
        if (inventory === tables && title && tableRules[id]) {
          activeTable = tableRules[id]
          if (!paragraphs.some((p) => p.startsWith(activeTable.firstCell)) || !paragraphs.some((p) => p.startsWith(activeTable.nextProse))) {
            throw new Error('Known source table boundaries changed for ' + id)
          }
        }
        continue
      }
      if (activeTable && !paragraph.startsWith(activeTable.nextProse)) continue
      activeTable = undefined
      if (/^(?:FIGURE|LISTING|TABLE)\s+\d+\s*-\s*\d+.*?(?::|\(continued\))/.test(paragraph)) continue
      source.push({ page, text: paragraph, key: titleKey(paragraph) })
    }
  }
  return { source, listings, tables, continuationEdges, unmappedContinuationEdges }
}

function lessonUnits(lesson) {
  const core = ['problem', 'solution', 'tradeoff'].map((key) => ({ title: key, ...lesson[key] }))
  const sections = lesson.sections.map((section) => ({ ...section, actualTitle: section.title }))
  const takeaways = lesson.takeaways.map((item) => ({ title: 'takeaway', ...item }))
  const works = lesson.workshop?.examples ?? []
  const examples = works.filter((item) => item.steps?.some(relevant)).map((item) => ({
    title: item.title, actualTitle: item.title, text: item.steps.filter(relevant).join(' '), pages: item.pages,
  }))
  const promptAndRubric = lesson.decision?.steps.flatMap((step) =>
    [{ title: 'decision prompt and rubric', text: [step.prompt, ...step.rubric].join(' '), pages: lesson.decision.pages }]) ?? []
  const dilemma = lesson.workshop?.dilemma
  const workedDecision = dilemma && relevant(dilemma.explanation) ?
    [{ title: 'workshop dilemma', text: dilemma.prompt + ' ' + dilemma.explanation, pages: dilemma.pages }] : []
  const prose = [...core, ...sections, ...takeaways, ...examples, ...promptAndRubric, ...workedDecision]
  const secondary = [
    ...lesson.quiz.map((item) => ({ ...item, title: item.prompt, text: item.explanation, kind: 'quiz' })),
    ...lesson.terms.map((item) => ({ ...item, title: item.term, actualTitle: item.term, text: item.definition, kind: 'glossary' })),
    ...lesson.diagram.nodes.map((item) => ({ ...item, title: item.label, actualTitle: item.label, text: item.detail, kind: 'diagram' })),
    ...lesson.code.annotations.map((item) => ({ ...item, title: lesson.code.title, kind: 'code annotation' })),
  ]
  return { prose, secondary, works }
}

function auditHeadings(chapter, source, units) {
  let after = -1
  const ordered = chapter.outline.map(({ title, level, p, headingP }) => {
    const startPage = headingP ?? p
    const marker = source.findIndex((item, i) => i > after && item.page === startPage && item.key === titleKey(title))
    if (marker >= 0) after = marker
    return { title, level, listedPage: p, startPage, marker }
  })
  const headings = ordered.map((heading, index) => {
    const { title, startPage, level, marker } = heading
    const key = titleKey(title)
    const constrainedTitle = genericHeading.test(key) || ordered.filter((item) => titleKey(item.title) === key).length > 1
    const next = ordered[index + 1]
    const nextSibling = ordered.slice(index + 1).find((entry) => entry.level <= level)
    const endPage = Math.max(startPage, next?.startPage ?? chapter.end)
    const scopeEnd = Math.max(startPage, nextSibling?.startPage ?? chapter.end)
    const direct = source.filter((item, i) =>
      spanHas([startPage, endPage], item.page) && i > marker && (next?.marker >= 0 ? i < next.marker : true))
    const directTerms = keywords(direct.map((item) => item.text).join(' '))
    const titleTerms = keywords(title)
    const cited = units.filter((unit) => unit.pages.some((p) => spanHas([startPage, endPage], p)))
    const sameTitle = units.filter((unit) => unit.actualTitle && titleKey(unit.actualTitle) === key &&
      (!constrainedTitle || (cited.includes(unit) && intersect(directTerms, unit.words).filter((word) => !titleTerms.has(word)).length >= 2)))
    const literal = sameTitle.filter((unit) => !unit.kind)
    const literalSecondary = sameTitle.filter((unit) => unit.kind && cited.includes(unit))
    const topical = cited.filter((unit) => {
      const bodyHits = intersect(titleTerms, unit.words)
      const titleHits = intersect(titleTerms, unit.headlineWords)
      if (titleTerms.size < 2) return bodyHits.length > 0 && titleHits.length > 0
      const hits = unique([...bodyHits, ...titleHits])
      return bodyHits.length > 0 && hits.length >= Math.max(2, Math.ceil(titleTerms.size * 0.6)) &&
        (directTerms.size === 0 || hits.some((word) => directTerms.has(word)))
    })
    const signals = [
      ['literal-title', literal], ['literal-secondary', literalSecondary], ['topical-candidate', topical], ['page-only', cited],
    ]
    const [status, evidence] = signals.find(([, candidates]) => candidates.length > 0) ?? ['no-signal', []]
    return {
      title, level, listedPage: heading.listedPage, directPages: [startPage, endPage], subtreeEndPage: scopeEnd,
      bodyMarker: marker >= 0 ? { page: startPage, paragraph: source.slice(0, marker).filter((item) => item.page === startPage).length + 1 } : null,
      status, evidence: evidence.slice(0, 3).map(({ title, pages, kind }) => ({ title, pages, kind: kind ?? 'lesson' })),
    }
  })
  const statuses = Object.fromEntries(['literal-title', 'literal-secondary', 'topical-candidate', 'page-only', 'no-signal']
    .map((status) => [status, headings.filter((item) => item.status === status).length]))
  return { headings, statuses, words: source.filter((_, index) => !ordered.some((heading) => heading.marker === index)) }
}

const quantities = (text) => normalize(text).replace(/(\d),(?=\d{3}\b)/g, '$1')
  .match(/[$£€]\s*\d+(?:\.\d+)?|\b\d+(?:\.\d+)?[\s-]*(?:%|percent\b|(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?|points?|dollars?|euros?|pounds?)\b)/gi)
  ?.map((value) => value.toLowerCase().replace(/[\s-]+/g, '').replace(/percent$/, '%')
    .replace(/(seconds|minutes|hours|days|weeks|months|years|points|dollars|euros|pounds)$/, (word) => word.slice(0, -1))
    .replace(/(\d+(?:\.\d+)?)dollar$/, '$$$1').replace(/(\d+(?:\.\d+)?)euro$/, '€$1')) ?? []
const explicitMath = /(?:\d|\))\s*[+*/=×÷≤≥<>]\s*(?:[$£€]?\d|\()|\b\d+(?:\.\d+)?\s+-\s+\d+/u
const numericRange = /\b(?:aged|ages?|between|from)\s+\d+\s+-\s+\d+\b/i
const comparator = /\b(?:at least|at most|more than|less than|exceed\w*|greater than|fewer than|no more than|no less than|per|minimum|maximum|threshold|one for every|under|over|every)\b/i
const numericAction = /\b(?:discount\w*|coupon|bought|buys?|replay\w*|balance|call|interest|score|fee|profit|credit|price|penalt\w*|earn\w*|cost|charge|margin|allowance|conversion|reserve|sell|points|timeout|delay)\b/i
const computedShare = /\b(?:percentage|share|fraction)\s+(?:of|relative to)\s+(?:the\s+)?(?:total|overall|all)\b|\b(?:divide|divided|dividing)\s+[^.!?]{3,70}\s+by\s+(?:the\s+)?(?:total|overall|all)\b/i
const ratioLabel = /\b(?:share|fraction|percentage)\b/i
function quantitativeCandidates(text, formula = false) {
  const cleaned = normalize(text)
    .replace(/https?:\/\/\S+|\b(?:Tables?|Listings?|Figures?|Chapter)\s+\d+(?:-\d+)?/gi, ' ')
    .replace(/\b(?:(?:19|20)\d{2}\/\d{1,2}(?:\/\d{1,2})?|\d{1,2}\/(?:19|20)\d{2})\b[^\s]*/g, ' ')
  const fragments = formula ? [cleaned] : cleaned.match(/(?:[^.!?]|[.](?=\d))+(?:[.!?]|$)/g) ?? []
  return fragments.flatMap((fragment) => {
    const values = unique(quantities(fragment))
    const equation = explicitMath.test(fragment)
    const share = computedShare.test(fragment) || (ratioLabel.test(fragment) && /[/÷]/.test(fragment))
    const numericRule = (comparator.test(fragment) && !/\bfor (?:less|more) than \d+ years\b/i.test(fragment)) ||
      (numericAction.test(fragment) && (values.length > 1 || values.some((value) => value.endsWith('%'))))
    if (!(formula || equation || share || (values.length > 0 && numericRule))) return []
    const numbers = equation || formula ? fragment.match(/\b\d+(?:\.\d+)?\b/g) ?? [] : []
    let type = 'quantitative-prose'
    if (share) type = 'computed-share-prose'
    if (equation) type = numericRange.test(fragment) ? 'numeric-range' : 'numeric-expression'
    if (formula) type = 'explicit-lesson-formula'
    return [{ text: fragment.trim(), quantities: unique([...values, ...numbers]), share, type }]
  })
}

function reportTables(inventory, lessonTables, units) {
  const structured = lessonTables.filter(({ title, columns, rows }) =>
    relevant(title) && columns?.every(relevant) && new Set(columns.map(titleKey).filter(Boolean)).size >= 2 &&
    rows?.length > 0 && rows.every((row) => Array.isArray(row) && row.length === columns.length && row.every(relevant)) &&
    rows.every((row) => titleKey(row[0])) && new Set(rows.map((row) => row.map(titleKey).join('\0'))).size === rows.length)
  const source = [...inventory.values()].map((entry) => {
    const rule = tableRules[entry.id]
    const related = (item) => item.pages?.some((page) => entry.pages.includes(page))
    const explicit = (item) => item.sourceTable === entry.id || idReferences([item.title, item.text].filter(relevant).join(' '), 'Table').includes(entry.id)
    const tableSignal = (item) => {
      const cells = normalize([...item.columns, ...item.rows.flat()].join(' '))
      return rule?.signal.every((pattern) => pattern.test(cells))
    }
    const representation = structured.filter((item) => related(item) && explicit(item) && (rule ? tableSignal(item) : true))
    const candidates = structured.filter((item) => related(item) && !explicit(item) && !item.sourceTable && tableSignal(item))
    const discussions = units.filter((item) => related(item) && (explicit(item) || rule?.signal.every((pattern) => pattern.test(item.text))))
    return { ...entry, kind: rule?.kind ?? 'unknown', representedBy: representation.map((item) => item.title),
      similarLessonTables: candidates.map((item) => item.title),
      discussionCandidates: discussions.slice(0, 3).map((item) => item.title), pageCited: units.some(related) || structured.some(related) }
  })
  const taught = structured.map(({ title, columns, rows, pages, sourceTable }) => {
    const matched = source.filter((entry) => entry.representedBy.includes(title))
    const format = matched.some((entry) => entry.kind === 'report-format') || /\breport (?:format|layout)\b/i.test(title)
    const data = matched.some((entry) => entry.kind === 'case-data')
    const reference = matched.some((entry) => entry.kind === 'api-reference')
    const hasCriteria = columns.some((_, index) => index > 0 && new Set(rows.map((row) => titleKey(row[index])).filter(Boolean)).size >= 2)
    let kind = hasCriteria ? 'comparison-candidate' : 'structured-other'
    if (format) kind = 'report-format'
    if (data) kind = 'case-data'
    if (reference) kind = 'api-reference'
    return { title, rows: rows.length, columns: columns.length, pages: pages ?? [], declaredSourceId: sourceTable ?? null,
      kind, sourceIds: matched.map((entry) => entry.id) }
  })
  return { sourceCount: source.length, source, lessonStructuredCount: taught.length, taught,
    lessonComparisonCandidates: taught.filter((entry) => entry.kind === 'comparison-candidate').length,
    rankedSourceRepresentations: source.filter((entry) => entry.representedBy.length > 0).length }
}

function auditChapter(chapter, lesson, extracted, bookPages, allListings) {
  const { source, listings, tables, continuationEdges, unmappedContinuationEdges } = extracted
  const { prose, secondary, works } = lessonUnits(lesson)
  const lessonTables = lesson.workshop?.tables ?? []
  const tableUnits = lessonTables.flatMap((item) => item.rows?.length ? [{
    title: item.title, actualTitle: item.title, pages: item.pages,
    text: [...(item.columns ?? []), ...item.rows.flat()].filter(relevant).join(' '),
  }] : [])
  const units = [...prose, ...secondary, ...tableUnits]
    .filter((unit) => relevant(unit.text) && wordTokens(unit.text).length >= 5 &&
      (!unit.actualTitle || titleKey(unit.text) !== titleKey(unit.actualTitle)))
    .map((unit) => ({ ...unit, words: keywords(unit.text), headlineWords: keywords(unit.actualTitle ?? ''), pages: (unit.pages ?? [unit.p]).filter(isPage) }))
  const headings = auditHeadings(chapter, source, units)
  const lessonWords = unique(prose.map((unit) => normalize(unit.text)).filter(Boolean)).reduce((sum, value) => sum + wordTokens(value).length, 0)
  const bookWords = headings.words.reduce((sum, item) => sum + wordTokens(item.text).length, 0)

  const codeBlocks = [
    ...[lesson.code.before, lesson.code.after].filter((panel) => relevant(panel.code)).map((panel) => ({ title: panel.label, pages: [panel.p], kind: 'panel' })),
    ...works.filter((item) => relevant(item.code)).map((item) => ({ title: item.title, pages: item.pages ?? [], kind: 'worked-code' })),
  ]
  const codeOrigins = [
    ...(codeBlocks.some((unit) => unit.kind === 'panel') ? [{
      title: lesson.code.title,
      ids: idReferences(lesson.code.origin ?? '', 'Listing'),
      pages: unique([...referencedPages(lesson.code.origin ?? ''), ...codeBlocks.filter((unit) => unit.kind === 'panel').flatMap((unit) => unit.pages)]),
    }] : []),
    ...works.filter((item) => relevant(item.code) || item.steps?.some(relevant)).map((item) => ({
      title: item.title,
      ids: unique([
        ...(item.listings ?? []).map((id) => canonicalId(normalize(id))),
        ...idReferences([item.title, ...(item.steps ?? []), item.code].filter(relevant).join(' '), 'Listing'),
      ]),
      pages: item.pages ?? [],
    })),
  ]
  const codeCitations = unique(codeOrigins.flatMap((origin) => origin.ids))
  const ownIds = codeCitations.filter((id) => listings.has(id))
  const externalIds = codeCitations.filter((id) => allListings.has(id) && !listings.has(id))
  const unmatchedIds = codeCitations.filter((id) => !allListings.has(id))
  const idsWithoutMatchingPages = codeCitations.filter((id) => allListings.has(id) &&
    !codeOrigins.some((origin) => origin.ids.includes(id) && origin.pages.some((page) => allListings.get(id).pages.includes(page))))
  const externalCodePages = unique(codeBlocks.flatMap((block) => block.pages)).filter((p) => bookPages[p] && bookPages[p].chapter !== chapter.id)
  const tableReport = reportTables(tables, lessonTables, units)

  const sourceHits = headings.words.flatMap((item) => quantitativeCandidates(item.text).map((hit) => ({ ...hit, page: item.page })))
  const sourceCandidates = [...new Map(sourceHits.map((hit) => [hit.page + '\0' + hit.text, hit])).values()]
  const lessonCandidates = units.flatMap((unit) => quantitativeCandidates(unit.text).map((hit) => ({
    ...hit, title: unit.title, pages: unit.pages, ...(hit.share && { context: unit.text }),
  })))
  for (const item of works.filter((example) => relevant(example.formula))) {
    const context = [item.title, ...(item.steps ?? [])].join(' ')
    lessonCandidates.push(...quantitativeCandidates(item.formula, true).map((hit) => ({
      ...hit, context, title: item.title, pages: item.pages ?? [],
      share: hit.share || (/[/÷]/.test(hit.text) && computedShare.test(context)),
    })))
  }
  const byPage = new Map()
  for (const { page, text, type, share, quantities: values } of sourceCandidates) {
    const denominatorNoun = share && text.match(/\b(?:overall|all|total)\s+(?:(?:net|gross|monthly|weekly|annual)\s+)?([a-z]+)\b/i)?.[1]
    const sourceTerms = keywords(text)
    const matches = lessonCandidates.filter((item) => {
      if (!item.pages.includes(page)) return false
      const lessonTerms = keywords(item.context ? item.context + ' ' + item.text : item.text)
      const sameShare = share && item.share && (!denominatorNoun || intersect(keywords(denominatorNoun), lessonTerms).length > 0)
      return (sameShare || item.quantities.some((value) => values.includes(value))) && intersect(sourceTerms, lessonTerms).length >= 2
    })
    const record = byPage.get(page) ?? { page, samples: [], lessonCandidateTitles: [] }
    record.samples.push({ text: note(text), type, quantities: values })
    record.lessonCandidateTitles = unique([...record.lessonCandidateTitles, ...matches.map((item) => item.title)])
    byPage.set(page, record)
  }
  const candidatePages = [...byPage.values()]
  const alignedPages = candidatePages.filter((item) => item.lessonCandidateTitles.length > 0).length
  const lessonDistinct = [...new Map(lessonCandidates.map(({ context, ...item }) => [item.title + '\0' + item.text, item])).values()]
  return {
    id: chapter.id, title: chapter.title, part: chapter.part, printedPages: [chapter.start, chapter.end], chapterPages: chapter.end - chapter.start + 1,
    prose: { bookWords, lessonWords, ratioToBook: ratio(lessonWords, bookWords), lessonSections: lesson.sections.length },
    outline: { headingCount: headings.headings.length, markerCount: headings.headings.filter((item) => item.bodyMarker).length,
      statuses: headings.statuses, machineEvidenceRatio: ratio(headings.headings.length - headings.statuses['page-only'] - headings.statuses['no-signal'], headings.headings.length), headings: headings.headings },
    listings: { sourceCount: listings.size, source: [...listings.values()], continuationEdges, unmappedContinuationEdges,
      lessonCodePanels: codeBlocks.filter((unit) => unit.kind === 'panel').length,
      lessonWorkedCode: codeBlocks.filter((unit) => unit.kind === 'worked-code').length,
      codeBlocks, codeOrigins, ownIds, externalIds, externalCodePages, unmatchedIds, idsWithoutMatchingPages, provenanceRatio: ratio(ownIds.length, listings.size) },
    tables: { ...tableReport, representationRatio: ratio(tableReport.rankedSourceRepresentations, tableReport.sourceCount) },
    workshop: {
      workedExamples: works.filter((item) => item.steps?.some(relevant) || relevant(item.code)).length,
      authoredDilemmas: lesson.workshop?.dilemma?.options?.length >= 2 && relevant(lesson.workshop.dilemma.explanation) ? 1 : 0,
    },
    quantitative: { sourceCandidatePageCount: candidatePages.length, sourceCandidateCount: sourceCandidates.length,
      sourceCandidatePages: candidatePages, lessonCandidateCount: lessonDistinct.length, lessonExplicitFormulas: lessonDistinct.filter((item) => item.type === 'explicit-lesson-formula').length,
      lessonCandidates: lessonDistinct.map((item) => ({ ...item, text: note(item.text) })), alignedPages, alignmentRatio: ratio(alignedPages, candidatePages.length) },
  }
}

function loadAudit(lessonPath, omitWorkshops) {
  const manifestPath = resolve(workspace, '.cache/chapters/manifest.json')
  const manifestBytes = readFileSync(manifestPath, 'utf8')
  const manifest = JSON.parse(manifestBytes)
  const book = loadExtractedBook()
  const sections = manifest.sections.filter((item) => item.chapter_number)
  const lessonFilenames = readdirSync(lessonPath).filter((name) => /^\d+\.json$/.test(name)).sort()
  if (sections.length !== 26 || book.chapters.length !== 26 || lessonFilenames.length !== 26) {
    throw new Error('Expected 26 numbered book chapters and 26 numbered lessons')
  }
  const sources = new Map()
  const lessons = new Map()
  const listingIndex = new Map()
  const sourceHash = createHash('sha256')
  const lessonHash = createHash('sha256')
  for (let id = 1; id <= 26; id++) {
    const chapter = book.chapters.find((item) => item.id === id)
    const metadata = sections.find((item) => item.chapter_number === id)
    const filename = String(id).padStart(2, '0') + '.json'
    if (!chapter || !metadata || !lessonFilenames.includes(filename)) throw new Error('Missing chapter join for ' + id)
    const extract = readFileSync(resolve(workspace, '.cache/chapters', metadata.file), 'utf8')
    const rawPages = [...extract.matchAll(/^<a id="pdf-(\d+)"><\/a>\s+## PDF (\d+) · printed (\d+)\s*$/gm)]
    if (rawPages.length !== chapter.end - chapter.start + 1 || rawPages.length !== metadata.pages.length ||
        rawPages.some(([, anchor, pdf, label], index) => Number(anchor) !== Number(pdf) ||
          Number(pdf) !== metadata.pages[index].pdf_page || label !== metadata.pages[index].printed_label ||
          Number(label) !== chapter.start + index)) {
      throw new Error('Printed labels or raw chapter page anchors changed for ' + metadata.file)
    }
    const source = extractSource(chapter, book.pages, metadata.pages)
    sources.set(id, source)
    for (const [key, value] of source.listings) listingIndex.set(key, value)
    sourceHash.update(extract)
    let lessonBytes = readFileSync(resolve(lessonPath, filename), 'utf8')
    const lesson = JSON.parse(lessonBytes)
    if (lesson.id !== id) throw new Error('Lesson ID/file mismatch in ' + filename)
    if (omitWorkshops && Object.hasOwn(lesson, 'workshop')) {
      delete lesson.workshop
      lessonBytes = JSON.stringify(lesson, null, 2) + '\n'
    }
    lessons.set(id, lesson)
    lessonHash.update(lessonBytes)
  }
  const chapters = book.chapters.map((chapter) =>
    auditChapter(chapter, lessons.get(chapter.id), sources.get(chapter.id), book.pages, listingIndex))
  const sum = (read) => chapters.reduce((count, item) => count + read(item), 0)
  const totals = {
    chapters: chapters.length,
    chapterPages: sum((item) => item.chapterPages),
    bookProseWords: sum((item) => item.prose.bookWords),
    lessonProseWords: sum((item) => item.prose.lessonWords),
    sourceHeadings: sum((item) => item.outline.headingCount),
    foundHeadingMarkers: sum((item) => item.outline.markerCount),
    literalTitles: sum((item) => item.outline.statuses['literal-title']),
    literalSecondary: sum((item) => item.outline.statuses['literal-secondary']),
    topicalCandidates: sum((item) => item.outline.statuses['topical-candidate']),
    pageOnlyHeadings: sum((item) => item.outline.statuses['page-only']),
    noSignalHeadings: sum((item) => item.outline.statuses['no-signal']),
    sourceListings: sum((item) => item.listings.sourceCount),
    linkedOwnListingIds: sum((item) => item.listings.ownIds.length),
    lessonCodePanels: sum((item) => item.listings.lessonCodePanels),
    lessonWorkedCode: sum((item) => item.listings.lessonWorkedCode),
    lessonWorkedExamples: sum((item) => item.workshop.workedExamples),
    lessonWorkshopDilemmas: sum((item) => item.workshop.authoredDilemmas),
    numberedTables: sum((item) => item.tables.sourceCount),
    linkedSourceTables: sum((item) => item.tables.rankedSourceRepresentations),
    lessonTables: sum((item) => item.tables.lessonStructuredCount),
    lessonComparisonCandidates: sum((item) => item.tables.lessonComparisonCandidates),
    sourceQuantitativeCandidatePages: sum((item) => item.quantitative.sourceCandidatePageCount),
    alignedQuantitativePages: sum((item) => item.quantitative.alignedPages),
    lessonQuantitativeCandidates: sum((item) => item.quantitative.lessonCandidateCount),
    explicitLessonFormulas: sum((item) => item.quantitative.lessonExplicitFormulas),
  }
  const ranking = chapters.map((item) => {
    const evidenceGaps = item.outline.statuses['page-only'] + item.outline.statuses['no-signal']
    const unlinkedListings = item.listings.sourceCount - item.listings.ownIds.length
    const reasons = {
      headingsNeedingReview: evidenceGaps,
      relativeProseVolume: item.prose.ratioToBook,
      unlinkedSourceListings: unlinkedListings,
    }
    return { id: item.id, title: item.title, reasons }
  }).sort((a, b) => b.reasons.headingsNeedingReview - a.reasons.headingsNeedingReview ||
    a.reasons.relativeProseVolume - b.reasons.relativeProseVolume ||
    b.reasons.unlinkedSourceListings - a.reasons.unlinkedSourceListings ||
    a.id - b.id)
  return {
    version: 1,
    inputs: {
      sourcePdfSha256: manifest.source_sha256, manifestSha256: hash(manifestBytes),
      chapterExtractSha256: sourceHash.digest('hex'), lessonPath, lessonSha256: lessonHash.digest('hex'),
      lessonView: omitWorkshops ? 'without workshop fields' : 'complete lesson files',
    },
    method, totals, triage: { rule: 'Sort by decreasing count of headings needing review, then increasing relative prose volume, then decreasing unlinked listing count.', ranking },
    chapters,
  }
}

const percent = (value) => value === null ? 'n/a' : (value * 100).toFixed(1) + '%'
const markerPage = (heading) => heading.directPages[0] === heading.directPages[1] ? String(heading.directPages[0]) : heading.directPages.join('–')
function renderMarkdown(report) {
  const { totals, chapters } = report
  const lines = [
    '# DDD Academy coverage audit',
    '',
    `Examined ${totals.chapters} lessons and ${totals.chapterPages} printed chapter pages. Lesson paths and input hashes appear in the JSON report.`,
    '',
    `- ${totals.lessonProseWords.toLocaleString('en-US')} lesson prose words / ${totals.bookProseWords.toLocaleString('en-US')} book prose words (${percent(ratio(totals.lessonProseWords, totals.bookProseWords))}).`,
    `- ${totals.sourceHeadings} headings, including ${totals.literalTitles} exact primary titles, ${totals.literalSecondary} explained secondary labels and ${totals.topicalCandidates} lexical candidates. ${totals.pageOnlyHeadings} have page references only and ${totals.noSignalHeadings} have no automated signal.`,
    `- ${totals.lessonCodePanels} code panels, ${totals.lessonWorkedCode} workshop code examples and ${totals.linkedOwnListingIds}/${totals.sourceListings} explicitly linked own-chapter listing IDs.`,
    `- ${totals.lessonTables} structured lesson tables, including ${totals.lessonComparisonCandidates} comparison candidates, with ${totals.linkedSourceTables}/${totals.numberedTables} numbered source table links.`,
    `- ${totals.alignedQuantitativePages}/${totals.sourceQuantitativeCandidatePages} source quantitative candidate pages with aligned lesson candidates, and ${totals.explicitLessonFormulas} structured workshop formula fields.`,
    `- ${totals.lessonWorkedExamples} structured worked examples and ${totals.lessonWorkshopDilemmas} workshop dilemmas.`,
    '',
    ...method.map((item) => '- ' + item),
    '',
    '| Ch. | Printed pp. | Lesson/book prose words | Headings (literal/secondary/topical/page-only/no signal) | Code (panels + worked code; linked/numbered) | Tables (lesson; linked/numbered) | Quantitative (aligned/candidate pp.; structured formula fields) |',
    '| ---: | :--- | ---: | ---: | ---: | ---: | ---: |',
  ]
  for (const c of chapters) {
    const { prose, outline, listings, tables, quantitative } = c
    lines.push(`| ${c.id} | ${c.printedPages.join('–')} | ${prose.lessonWords}/${prose.bookWords} (${percent(prose.ratioToBook)}) | ${Object.values(outline.statuses).join('/')} | ${listings.lessonCodePanels}+${listings.lessonWorkedCode}; ${listings.ownIds.length}/${listings.sourceCount} | ${tables.lessonStructuredCount}; ${tables.rankedSourceRepresentations}/${tables.sourceCount} | ${quantitative.alignedPages}/${quantitative.sourceCandidatePageCount}; ${quantitative.lessonExplicitFormulas} |`)
  }
  lines.push('', '## Review order', '', report.triage.rule, '',
    'First eight chapters to inspect by these signals: ' + report.triage.ranking.slice(0, 8).map(item => item.id).join(', ') + '.', '')
  for (const { id, title, reasons } of report.triage.ranking) {
    lines.push(`- Ch. ${id} · ${title} · ${reasons.headingsNeedingReview} headings needing review, ${percent(reasons.relativeProseVolume)} prose volume, ${reasons.unlinkedSourceListings} unlinked listings`)
  }
  lines.push('', '## Heading-level evidence', '')
  for (const { id, title, outline, listings, tables, quantitative } of chapters) {
    lines.push(`### ${id}. ${title}`, '')
    if (listings.externalIds.length || listings.externalCodePages.length) {
      lines.push(`Referenced listings from other chapters: ${listings.externalIds.join(', ') || 'none explicitly numbered'}. Cross-chapter code pages: ${listings.externalCodePages.join(', ') || 'none'}.`, '')
    }
    if (tables.sourceCount) {
      lines.push(...tables.source.map((item) => `- Table ${item.id} · p. ${item.pages.join(', ')} · ${item.kind} · ${item.title} · ${item.representedBy.join(', ') || (item.discussionCandidates.length ? 'prose candidates: ' + item.discussionCandidates.join(', ') : item.pageCited ? 'page cited' : 'no evidence')}`), '')
    }
    if (quantitative.sourceCandidatePageCount) {
      lines.push('Quantitative candidate printed pages: ' + quantitative.sourceCandidatePages.map((item) => item.page).join(', ') + '.', '')
    }
    for (const heading of outline.headings) {
      const source = 'pp. ' + markerPage(heading) + (heading.listedPage !== heading.directPages[0] ? ` (TOC p. ${heading.listedPage})` : '')
      const evidence = heading.evidence.map((item) => item.title + (item.kind === 'lesson' ? '' : ` (${item.kind})`)).join(', ')
      lines.push(`${'  '.repeat(heading.level - 3)}- ${heading.title} · ${source} · ${heading.status}${evidence ? ' · ' + evidence : ''}`)
    }
    lines.push('')
  }
  return lines.join('\n')
}

const { values } = parseArgs({
  options: {
    json: { type: 'boolean' },
    lessons: { type: 'string', default: resolve(workspace, 'src/data/chapters') },
    'without-workshops': { type: 'boolean', default: false },
    help: { type: 'boolean' },
  },
})
if (values.help) {
  console.log('Usage: node scripts/audit-coverage.mjs [--json] [--without-workshops] [--lessons path/to/english/chapter/jsons]')
} else {
  const report = loadAudit(resolve(values.lessons), values['without-workshops'])
  console.log(values.json ? JSON.stringify(report, null, 2) : renderMarkdown(report))
}
