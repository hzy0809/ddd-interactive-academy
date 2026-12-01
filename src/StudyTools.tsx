import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FlipHorizontal2,
  Layers3,
  RotateCcw,
  Search,
  Shuffle,
  X,
} from 'lucide-react'
import { chapterLink, hasOriginalPdf, pages, pdfLink, zeroPad, type Chapter, type OutlineEntry, type SourceBlock } from './book'
import { useLanguage, type Language } from './language'
import { LanguagePicker } from './LanguagePicker'
import { getCourse } from './localizedCourse'
import { previewReviewInterval, rateReviewCard, useReviewQueue } from './progress'
import { dailyNewLimit } from './learning/review'
import './learning/review.css'

export type OpenSource = (p: number, heading?: string) => void
const normalize = (value: string) =>
  value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\d]+/gu, ' ')
    .trim()
const outlinePage = (row: OutlineEntry) => row.headingP ?? row.p
const sourceTitle = (row: OutlineEntry) => row.sourceTitle ?? row.title
const alternateCourse = (language: Language) => getCourse(language === 'en' ? 'zh-CN' : 'en')

function useTerms(language: Language) {
  return useMemo(() => {
    const { chapters, lessons } = getCourse(language)
    const alternate = alternateCourse(language)
    return chapters.flatMap(({ id }) =>
      (lessons[id]?.terms ?? []).map((term, index) => ({
        ...term,
        id: `${id}-${index}`,
        chapter: id,
        alternate: alternate.lessons[id].terms[index],
      })),
    )
  }, [language])
}

export function Dialog({
  children,
  close,
  label,
  variant = '',
}: {
  children: ReactNode
  close: () => void
  label: string
  variant?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const opener = document.activeElement
    const dialog = ref.current
    dialog?.showModal()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      dialog?.close()
      document.body.style.overflow = overflow
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={'academy-dialog ' + variant}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
    >
      <div className="dialog-sheet">{children}</div>
    </dialog>
  )
}

type ReadingMode = 'bilingual' | 'english'
type PassagePosition = { blockIndex: number; fraction: number }

function visiblePassage(viewport: HTMLElement, body: HTMLElement): PassagePosition | null {
  if (!viewport.scrollTop) return null
  const top = viewport.getBoundingClientRect().top
  const blockIndex = Array.from(body.children).findIndex((block) => block.getBoundingClientRect().bottom > top)
  const bounds = body.children[blockIndex]?.getBoundingClientRect()
  return bounds?.height ? { blockIndex, fraction: Math.max(0, (top - bounds.top) / bounds.height) } : null
}

function restorePassage(viewport: HTMLElement, body: HTMLElement, position: PassagePosition) {
  const bounds = body.children[position.blockIndex]?.getBoundingClientRect()
  if (bounds) viewport.scrollTop += bounds.top + bounds.height * position.fraction - viewport.getBoundingClientRect().top
}

function sourceHeadingIndex(blocks: SourceBlock[], heading?: string, level?: number) {
  const normalized = heading && normalize(heading)
  if (!normalized) return -1
  const exactMatches = blocks.flatMap((block, index) =>
    block.kind === 'prose' && normalize(block.en) === normalized ? [index] : [],
  )
  // Main section headings use uppercase in print, including when the chapter title repeats the text.
  const uppercaseMatch =
    level === 3 && exactMatches.length > 1
      ? exactMatches.find((index) => blocks[index].en === blocks[index].en.toUpperCase())
      : undefined
  return (
    uppercaseMatch ??
    exactMatches[0] ??
    blocks.findIndex((block) => block.kind === 'prose' && normalize(block.en).includes(normalized))
  )
}

export function SourceDialog({
  p,
  heading,
  onSource,
  close,
}: {
  p: number
  heading?: string
  onSource: OpenSource
  close: () => void
}) {
  const { language, t } = useLanguage()
  const { chapterById } = getCourse(language)
  const page = pages[p]
  const ch = chapterById(page.chapter)
  const position = ch.outline.findIndex((row) => sourceTitle(row) === heading && outlinePage(row) === p)
  const section = ch.outline[position]
  const highlighted = useMemo(
    () => sourceHeadingIndex(page.blocks, heading, section?.level),
    [page.blocks, heading, section?.level],
  )
  const [mode, setMode] = useState<ReadingMode>('bilingual')
  const scroll = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const readingPosition = useRef<PassagePosition | null>(null)

  useEffect(() => {
    const viewport = scroll.current
    if (!viewport) return
    const target = content.current?.children[highlighted]
    viewport.scrollTop = target
      ? viewport.scrollTop + target.getBoundingClientRect().top - viewport.getBoundingClientRect().top - 16
      : 0
  }, [p, heading, highlighted])

  function changeMode(next: ReadingMode) {
    if (next === mode) return
    if (scroll.current && content.current) readingPosition.current = visiblePassage(scroll.current, content.current)
    setMode(next)
  }

  useLayoutEffect(() => {
    const saved = readingPosition.current
    readingPosition.current = null
    if (saved && scroll.current && content.current) restorePassage(scroll.current, content.current, saved)
  }, [mode])

  useEffect(() => {
    const viewport = scroll.current
    const body = content.current
    if (!viewport || !body) return
    let width = viewport.clientWidth
    let rememberedScrollTop = viewport.scrollTop
    let position = visiblePassage(viewport, body)
    const remember = () => {
      if (viewport.clientWidth !== width) return
      rememberedScrollTop = viewport.scrollTop
      position = visiblePassage(viewport, body)
    }
    const observer = new ResizeObserver(() => {
      if (viewport.clientWidth === width) return
      width = viewport.clientWidth
      const clampedScrollTop = Math.min(rememberedScrollTop, viewport.scrollHeight - viewport.clientHeight)
      // A scroll after reflow takes precedence over restoring the old passage.
      if (position && Math.abs(viewport.scrollTop - clampedScrollTop) <= 1) {
        restorePassage(viewport, body, position)
      }
      remember()
    })
    observer.observe(viewport)
    viewport.addEventListener('scroll', remember, { passive: true })
    return () => {
      observer.disconnect()
      viewport.removeEventListener('scroll', remember)
    }
  }, [p, heading, mode])

  function changeSection(delta: number) {
    const entry = ch.outline[position + delta]
    if (entry) onSource(outlinePage(entry), sourceTitle(entry))
  }
  return (
    <Dialog close={close} label={t('Book source page', '原书页面')} variant="source-dialog">
      <header className="dialog-head">
        <div>
          <div className="small-label">
            <BookOpen size={13} /> {t('SOURCE READER', '原书阅读器')}
          </div>
          <h2>{ch.title}</h2>
        </div>
        <div className="dialog-head-actions">
          <LanguagePicker />
          <button className="icon-btn" aria-label={t('Close source', '关闭原文')} onClick={close}>
            <X />
          </button>
        </div>
      </header>
      <div className="source-bar">
        <span>
          {t(`Chapter ${ch.id}`, `第 ${ch.id} 章`)} <b>·</b> {t('Book p.', '原书第')} <strong>{p}</strong>
          {t('', ' 页')} <b>·</b> {t(`PDF ${page.pdf}`, `PDF 第 ${page.pdf} 页`)}
        </span>
        {hasOriginalPdf ? (
          <a href={pdfLink(p)} hrefLang="en" target="_blank" rel="noreferrer">
            {t('Original PDF', '英文原版 PDF')} <ExternalLink size={13} />
          </a>
        ) : <small>{t('Original PDF not attached', '未附原版 PDF')}</small>}
      </div>
      <div className="source-view">
        <label>
          {t('Reading view', '阅读模式')}
          <select
            value={mode}
            onChange={(event) => changeMode(event.target.value === 'english' ? 'english' : 'bilingual')}
          >
            <option value="bilingual">{t('English + Chinese', '中英对照')}</option>
            <option value="english">{t('English only', '仅英文原文')}</option>
          </select>
        </label>
        <p>
          {t('English original', '英文原文')}
          {mode === 'bilingual' && (
            <span className="source-translation-key">
              {t('Simplified Chinese study translation (machine-assisted)', '简体中文学习译文（机器辅助翻译）')}
            </span>
          )}
        </p>
      </div>
      {position >= 0 && (
        <div className="section-reader-bar">
          <button
            className="icon-btn"
            disabled={position === 0}
            onClick={() => changeSection(-1)}
            aria-label={t('Previous section', '上一节')}
          >
            <ChevronLeft size={16} />
          </button>
          <div>
            <small>
              {t(
                `SECTION ${position + 1} OF ${ch.outline.length}`,
                `第 ${position + 1} 节，共 ${ch.outline.length} 节`,
              )}
            </small>
            <strong>{section.title}</strong>
          </div>
          <button
            className="icon-btn"
            disabled={position === ch.outline.length - 1}
            onClick={() => changeSection(1)}
            aria-label={t('Next section', '下一节')}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
      <div
        className="source-scroll"
        ref={scroll}
        tabIndex={0}
        role="region"
        aria-label={t('Page text', '当前页正文')}
      >
        <div className="source-prose" ref={content} data-mode={mode}>
          {page.blocks.map((block, index) => {
            if (block.kind !== 'prose') {
              if (block.kind === 'literal') {
                return <pre key={index} className="source-literal" lang="en">{block.en}</pre>
              }
              return (
                <pre
                  key={index}
                  className="source-code"
                  tabIndex={0}
                  aria-label={t('Code in the English original', '英文原文代码')}
                >
                  <code lang="en">{block.en}</code>
                </pre>
              )
            }
            return (
              <div className="source-passage" key={index}>
                <p lang="en">
                  {index === highlighted ? (
                    <>
                      <span className="sr-only" lang={language}>
                        {t('Selected section', '当前小节')}{' '}
                      </span>
                      <mark className="selected-heading">{block.en}</mark>
                    </>
                  ) : block.en}
                </p>
                {mode === 'bilingual' && (
                  <p lang="zh-CN" className="source-translation">
                    {index === highlighted ? <mark>{block.zh}</mark> : block.zh}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      </div>
      <footer className="source-foot">
        <button disabled={p <= ch.start} onClick={() => onSource(p - 1)}>
          <ChevronLeft size={15} /> {t('Previous page', '上一页')}
        </button>
        <span>{t(`Book p. ${p}`, `原书第 ${p} 页`)}</span>
        <button disabled={p >= ch.end} onClick={() => onSource(p + 1)}>
          {t('Next page', '下一页')} <ChevronRight size={15} />
        </button>
      </footer>
    </Dialog>
  )
}
export function ChapterSources({ chapter, onSource }: { chapter: Chapter; onSource: OpenSource }) {
  const { language, t } = useLanguage()
  const [query, setQuery] = useState('')
  const value = normalize(query)
  const alternateOutline = alternateCourse(language).chapterById(chapter.id).outline
  const rows = chapter.outline.filter((row, index) =>
    [row.title, alternateOutline[index].title].some((title) => normalize(title).includes(value)),
  )
  return (
    <section className="content-card">
      <div className="overline">
        <BookOpen size={15} /> {t('SOURCE READER', '原书阅读器')}
      </div>
      <h2>{t('Read the chapter by section', '按小节阅读原文')}</h2>
      <p className="body-muted">
        {t(
          `${chapter.outline.length} entries in the printed contents. Select a heading to read its source page in English and Chinese.`,
          `原书目录收录了 ${chapter.outline.length} 个小节。选择标题即可阅读对应页面的中英对照正文。`,
        )}
      </p>
      <label className="search-input">
        <Search size={17} />
        <input
          aria-label={t('Filter chapter sections', '筛选本章小节')}
          placeholder={t('Find a section…', '查找小节…')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className="outline-list">
        {rows.map((row) => (
          <button
            key={outlinePage(row) + ':' + sourceTitle(row)}
            style={{ paddingInlineStart: 12 + (row.level - 3) * 16 }}
            onClick={() => onSource(outlinePage(row), sourceTitle(row))}
          >
            <span>{row.title}</span>
            <small>
              {row.headingP
                ? t(`listed ${row.p} · heading ${row.headingP}`, `目录第 ${row.p} 页 · 正文第 ${row.headingP} 页`)
                : t(`p. ${row.p}`, `第 ${row.p} 页`)}
            </small>
          </button>
        ))}
      </div>
      {!rows.length && <p>{t(`No sections match “${query}”.`, `找不到与“${query}”匹配的小节。`)}</p>}
    </section>
  )
}
interface SearchHit {
  id: string
  title: string
  subtitle: string
  detail: string
  ch: number
  p?: number
  heading?: string
  term?: boolean
  rank: number
}
const searchSuggestions = [
  ['Bounded context', '限界上下文'],
  ['Aggregate', '聚合'],
  ['CQRS', 'CQRS'],
  ['Event Sourcing', '事件溯源'],
] as const

export function SearchDialog({ close, onSource }: { close: () => void; onSource: OpenSource }) {
  const { language, t } = useLanguage()
  const course = getCourse(language)
  const alternate = alternateCourse(language)
  const terms = useTerms(language)
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(30)
  const hits = useMemo(() => {
    const value = normalize(query)
    if (!value) return []
    const words = value.split(' ')
    const matches: SearchHit[] = []
    function add(hit: Omit<SearchHit, 'rank'>, alternateTitle: string, alternateDetail = '') {
      const names = [hit.title, alternateTitle].map(normalize)
      const descriptions = [hit.detail, alternateDetail].map(normalize)
      const fields = [...names, ...descriptions]
      if (!words.every((word) => fields.some((field) => field.includes(word)))) return
      const titleRank = Math.min(
        ...names.map((name) => (name === value ? 0 : name.startsWith(value) ? 1 : name.includes(value) ? 2 : 4)),
      )
      matches.push({ ...hit, rank: titleRank + (hit.heading ? 0.3 : 0) })
    }
    course.chapters.forEach((chapter) => {
      const ch = chapter.id
      const otherChapter = alternate.chapterById(ch)
      add(
        {
          id: `chapter-${ch}`,
          title: chapter.title,
          subtitle: t(`Chapter ${ch}`, `第 ${ch} 章`),
          detail: course.lessons[ch]?.subtitle ?? '',
          ch,
        },
        otherChapter.title,
        alternate.lessons[ch]?.subtitle,
      )
      chapter.outline.forEach((row, index) => {
        const p = outlinePage(row)
        add(
          {
            id: `outline-${ch}-${index}`,
            title: row.title,
            subtitle: t(`Source · chapter ${ch} · p. ${p}`, `原书正文 · 第 ${ch} 章 · 第 ${p} 页`),
            detail: '',
            ch,
            p,
            heading: sourceTitle(row),
          },
          otherChapter.outline[index].title,
        )
      })
    })
    terms.forEach(({ id, term, definition, chapter: ch, p, alternate }) =>
      add(
        {
          id: `term-${id}`,
          title: term,
          subtitle: t(`Glossary · chapter ${ch} · p. ${p}`, `术语 · 第 ${ch} 章 · 第 ${p} 页`),
          detail: definition,
          ch,
          p,
          term: true,
        },
        alternate.term,
        alternate.definition,
      ),
    )
    return matches.sort((a, b) => a.rank - b.rank || a.ch - b.ch)
  }, [query, course, alternate, terms, t])
  function activate(hit: SearchHit) {
    close()
    if (hit.p !== undefined) onSource(hit.p, hit.heading)
    else location.hash = chapterLink(hit.ch)
  }
  return (
    <Dialog close={close} label={t('Search the course', '搜索课程')} variant="search-dialog">
      <div className="global-query">
        <Search size={21} />
        <input
          autoFocus
          aria-label={t('Search the course', '搜索课程')}
          placeholder={t('Search concepts, chapters, and sections…', '搜索概念、章节和小节…')}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setLimit(30)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing && hits[0]) activate(hits[0])
          }}
        />
        <LanguagePicker />
        <button className="icon-btn" onClick={close} aria-label={t('Close search', '关闭搜索')}>
          <X size={17} />
        </button>
      </div>
      <div className="search-results">
        {!query.trim() ? (
          <>
            <div className="small-label">{t('Explore a concept', '探索概念')}</div>
            {searchSuggestions.map(([en, zh]) => (
              <button key={en} onClick={() => setQuery(t(en, zh))}>
                <Search size={16} />
                <span>{t(en, zh)}</span>
                <ArrowRight size={14} />
              </button>
            ))}
          </>
        ) : (
          <>
            <div className="small-label">{t(`${hits.length} results`, `${hits.length} 条结果`)}</div>
            {hits.slice(0, limit).map((hit) => (
              <button key={hit.id} onClick={() => activate(hit)}>
                {hit.term ? <BookMarked size={17} /> : <BookOpen size={17} />}
                <span>
                  <strong>{hit.title}</strong>
                  <small>{hit.subtitle}</small>
                  {hit.term && <em>{hit.detail}</em>}
                </span>
                <ArrowRight size={16} />
              </button>
            ))}
            {!hits.length && (
              <p>
                {t(
                  `No matches for “${query}”. Try a chapter title or a shorter term.`,
                  `找不到与“${query}”匹配的内容。试试章节标题或更短的关键词。`,
                )}
              </p>
            )}
            {hits.length > limit && (
              <button onClick={() => setLimit(limit + 30)}>{t('Show more results', '显示更多结果')}</button>
            )}
          </>
        )}
      </div>
    </Dialog>
  )
}
export function Glossary({ onSource }: { onSource: OpenSource }) {
  const { language, t } = useLanguage()
  const terms = useTerms(language)
  const [query, setQuery] = useState('')
  const [chapter, setChapter] = useState(0)
  const value = normalize(query)
  const matching = terms
    .filter(
      (term) =>
        (!chapter || chapter === term.chapter) &&
        [term, term.alternate].some(({ term, definition }) =>
          normalize(term + ' ' + definition).includes(value),
        ),
    )
    .sort((a, b) => a.term.localeCompare(b.term, language) || a.chapter - b.chapter)
  return (
    <div className="page-frame library-page">
      <header className="tool-heading">
        <div className="overline">
          <BookMarked size={15} /> {t('STUDY TOOLS', '学习工具')}
        </div>
        <h1>{t('Ubiquitous language glossary', '统一语言术语表')}</h1>
        <p>{t('Explore each term in the chapter that gives it meaning.', '结合相应章节理解每个术语。')}</p>
      </header>
      <div className="library-toolbar">
        <label className="search-input">
          <Search size={17} />
          <input
            placeholder={t('Find a term or definition…', '查找术语或定义…')}
            aria-label={t('Search glossary', '搜索术语表')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <ChapterFilter value={chapter} onChange={setChapter} />
      </div>
      <div className="results-count">{t(`${matching.length} chapter definitions`, `${matching.length} 条术语定义`)}</div>
      <div className="glossary-grid">
        {matching.map((term) => (
          <article className="glossary-term" key={term.id}>
            <small className="small-label">
              {t(`CHAPTER ${zeroPad(term.chapter)}`, `第 ${term.chapter} 章`)}
            </small>
            <h2>{term.term}</h2>
            <p>{term.definition}</p>
            <button className="source-link" onClick={() => onSource(term.p)}>
              <BookOpen size={13} />
              {t(`Book p. ${term.p}`, `原书第 ${term.p} 页`)}
            </button>
          </article>
        ))}
      </div>
      {!matching.length && (
        <p>
          {t(
            'No matching definitions. Clear the search or choose another chapter.',
            '找不到匹配的术语定义。清空搜索或选择其他章节。',
          )}
        </p>
      )}
    </div>
  )
}
function ChapterFilter({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const { language, t } = useLanguage()
  const { chapters } = getCourse(language)
  return (
    <select
      className="chapter-filter"
      aria-label={t('Filter by chapter', '按章节筛选')}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    >
      <option value={0}>{t('All chapters', '全部章节')}</option>
      {chapters.map((chapter) => (
        <option key={chapter.id} value={chapter.id}>
          {zeroPad(chapter.id)} · {chapter.title}
        </option>
      ))}
    </select>
  )
}
type StudyTerm = ReturnType<typeof useTerms>[number]

function TermCard({
  card,
  flipped,
  flip,
  buttonRef,
}: {
  card: StudyTerm
  flipped: boolean
  flip: () => void
  buttonRef?: Ref<HTMLButtonElement>
}) {
  const { t } = useLanguage()
  const textId = useId()
  const flipLabel = flipped ? t('Show term', '查看术语') : t('Reveal definition', '查看定义')
  return (
    <button
      ref={buttonRef}
      className={'flashcard ' + (flipped ? 'flipped' : '')}
      aria-label={flipLabel}
      aria-describedby={textId}
      onClick={flip}
    >
      <span className="card-meta">
        <Layers3 size={17} />
        {t(`CHAPTER ${zeroPad(card.chapter)}`, `第 ${card.chapter} 章`)}
      </span>
      {flipped && <small className="definition-term">{card.term}</small>}
      <strong id={textId} className={flipped ? 'card-definition' : undefined} aria-live="polite">
        {flipped ? card.definition : card.term}
      </strong>
      <span className="turn-card">
        <FlipHorizontal2 size={17} />
        {flipLabel}
      </span>
    </button>
  )
}

function TermSource({ card, onSource }: { card: StudyTerm; onSource: OpenSource }) {
  const { t } = useLanguage()
  return (
    <div className="deck-cite">
      <Check size={15} /> {t('Check wording in the book', '在英文原书中核对表述')}{' '}
      <button className="source-link" onClick={() => onSource(card.p)}>
        {t(`p. ${card.p}`, `第 ${card.p} 页`)}
      </button>
    </div>
  )
}

const reviewGrades = [
  { value: 0, en: 'Forgotten', zh: '忘记' },
  { value: 3, en: 'Fuzzy', zh: '模糊' },
  { value: 5, en: 'Mastered', zh: '掌握' },
] as const

function DailyReviewDeck({ terms, onSource }: { terms: StudyTerm[]; onSource: OpenSource }) {
  const { t } = useLanguage()
  const queue = useReviewQueue()
  const item = queue[0]
  const card = terms.find(({ id }) => id === item?.id)
  const activeKey = item ? `${item.id}-${item.kind}` : ''
  const [revealedKey, setRevealedKey] = useState('')
  const cardButton = useRef<HTMLButtonElement>(null)
  const doneHeading = useRef<HTMLHeadingElement>(null)
  const restoreFocus = useRef(false)
  const gradeId = useId()
  const flipped = !!activeKey && activeKey === revealedKey
  const reinforcement = item?.kind === 'reinforcement'

  useLayoutEffect(() => {
    setRevealedKey('')
  }, [activeKey])

  useLayoutEffect(() => {
    if (!restoreFocus.current) return
    restoreFocus.current = false
    const target = cardButton.current ?? doneHeading.current
    target?.focus()
  }, [activeKey, flipped])

  if (!item || !card) {
    return (
      <div className="deck review-empty">
        <Check size={26} aria-hidden="true" />
        <h2 ref={doneHeading} tabIndex={-1}>{t('You’re caught up for today', '今天的复习已完成')}</h2>
        <p>{t('Come back when more cards are due, or browse the full deck anytime.', '有卡片到期时再来复习，也可以随时浏览全部卡片。')}</p>
      </div>
    )
  }
  const status = reinforcement
    ? t('Follow-up', '巩固练习')
    : item.kind === 'new'
      ? t('New card', '新卡片')
      : t('Due for review', '待复习')
  const intervalLabel = (days: number) => t(`${days} ${days === 1 ? 'day' : 'days'}`, `${days} 天`)
  const retainedInterval = flipped && reinforcement ? intervalLabel(previewReviewInterval(card.id, 5)) : ''

  return (
    <div className="deck review-deck">
      <div className="review-meta" aria-live="polite">
        <span>{reinforcement && <RotateCcw size={14} aria-hidden="true" />}{status}</span>
        <span>{t(`${queue.length} ${queue.length === 1 ? 'card' : 'cards'} left today`, `今天还剩 ${queue.length} 张`)}</span>
      </div>
      <TermCard card={card} flipped={flipped} flip={() => setRevealedKey(flipped ? '' : activeKey)} buttonRef={cardButton} />
      {flipped && (
        <>
          <div className="review-feedback">
            <p>
              {reinforcement
                ? t(
                    `Rate what you recalled. Your next review date and interval (${retainedInterval}) stay the same.`,
                    `按翻卡前的回忆情况评分。下次复习日期不变，原定间隔为 ${retainedInterval}。`,
                  )
                : t(
                    'Rate what you recalled before turning the card. Forgotten and Fuzzy cards come back for a follow-up.',
                    '按翻卡前的回忆情况评分。标记为「忘记」或「模糊」的卡片会再次出现。',
                  )}
            </p>
            <div className="review-grades" role="group" aria-label={t('Rate your recall', '回忆评分')}>
              {reviewGrades.map(({ value, en, zh }) => {
                const interval = reinforcement ? '' : intervalLabel(previewReviewInterval(card.id, value))
                return (
                  <button
                    key={value}
                    aria-labelledby={`${gradeId}-${value}-label`}
                    aria-describedby={`${gradeId}-${value}-interval`}
                    onClick={() => {
                      restoreFocus.current = true
                      setRevealedKey('')
                      rateReviewCard(card.id, value, item.kind)
                    }}
                  >
                    <strong id={`${gradeId}-${value}-label`}>{t(en, zh)}</strong>
                    <span id={`${gradeId}-${value}-interval`}>
                      {reinforcement
                        ? value < 4 ? t('Try again', '继续巩固') : t('Finish follow-up', '完成巩固')
                        : t(`Review in ${interval}`, `${interval}后复习`)}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
          <TermSource card={card} onSource={onSource} />
        </>
      )}
    </div>
  )
}

function BrowseDeck({ terms, onSource }: { terms: StudyTerm[]; onSource: OpenSource }) {
  const { t } = useLanguage()
  const [chapter, setChapter] = useState(0)
  const [order, setOrder] = useState(() => terms.map((_, i) => i))
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const deck = order.map((i) => terms[i]).filter((term) => !chapter || chapter === term.chapter)
  const card = deck[index]
  function move(delta: number) {
    setIndex((i) => (i + delta + deck.length) % deck.length)
    setFlipped(false)
  }
  function shuffle() {
    const next = [...order]
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[next[i], next[j]] = [next[j], next[i]]
    }
    setOrder(next)
    setIndex(0)
    setFlipped(false)
  }
  return (
    <>
      <div className="deck-controls">
        <ChapterFilter
          value={chapter}
          onChange={(v) => {
            setChapter(v)
            setIndex(0)
            setFlipped(false)
          }}
        />
        <button className="secondary-btn" onClick={shuffle}>
          <Shuffle size={15} />
          {t('Shuffle deck', '打乱顺序')}
        </button>
      </div>
      {card ? (
        <div className="deck">
          <TermCard card={card} flipped={flipped} flip={() => setFlipped(!flipped)} />
          <div className="deck-footer">
            <button className="secondary-btn" onClick={() => move(-1)}>
              <ArrowLeft size={16} />
              {t('Previous', '上一张')}
            </button>
            <span>
              {t(`${index + 1} of ${deck.length}`, `第 ${index + 1} 张，共 ${deck.length} 张`)}
            </span>
            <button className="secondary-btn" onClick={() => move(1)}>
              {t('Next', '下一张')}
              <ArrowRight size={16} />
            </button>
          </div>
          {flipped && <TermSource card={card} onSource={onSource} />}
        </div>
      ) : (
        <p>{t('This chapter has no cards.', '本章节没有卡片。')}</p>
      )}
    </>
  )
}

export function Flashcards({ onSource }: { onSource: OpenSource }) {
  const { language, t } = useLanguage()
  const terms = useTerms(language)
  const [browsing, setBrowsing] = useState(false)
  return (
    <div className="page-frame library-page">
      <header className="tool-heading">
        <h1>{t('Flashcards', '记忆卡片')}</h1>
        <p>{browsing
          ? t('Choose a chapter or shuffle the full deck for extra practice.', '选择章节或打乱整副卡片，随时自主练习。')
          : t(`Start with due cards, then learn up to ${dailyNewLimit} new terms a day. Recall the definition before turning each card.`,
            `先复习到期卡片，每天最多再学 ${dailyNewLimit} 个新术语。翻卡前先回忆定义。`)}</p>
      </header>
      <div className="review-modes" role="group" aria-label={t('Flashcard mode', '卡片模式')}>
        <button className="secondary-btn" aria-pressed={!browsing} onClick={() => setBrowsing(false)}>
          {t('Daily review', '每日复习')}
        </button>
        <button className="secondary-btn" aria-pressed={browsing} onClick={() => setBrowsing(true)}>
          {t('Browse all', '浏览全部')}
        </button>
      </div>
      {browsing ? <BrowseDeck terms={terms} onSource={onSource} /> : <DailyReviewDeck terms={terms} onSource={onSource} />}
    </div>
  )
}
