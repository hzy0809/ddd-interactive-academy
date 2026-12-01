import { Fragment, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpen,
  BookOpenCheck,
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Clock3,
  FlaskConical,
  Home,
  Layers3,
  ListTree,
  Map as MapIcon,
  Menu,
  Moon,
  NotebookPen,
  PanelTop,
  Search,
  Sun,
  X,
} from 'lucide-react'
import { Dashboard, ChapterCheck, LabCards, labIcons } from './Dashboard'
import {
  ChapterSources,
  Flashcards,
  Glossary,
  SearchDialog,
  SourceDialog,
  type OpenSource,
} from './StudyTools'
import { Lab } from './Labs'
import { Workbench } from './Workbench'
import { MistakeNotebook } from './learning/Diagnostics'
import { PartRecordDrawer } from './learning/PartRecord'
import { emptyPartRecordDraft } from './learning/partRecord'
import { LessonStudy, QuizStudy } from './Study'
import { useLanguage } from './language'
import { LanguagePicker } from './LanguagePicker'
import { useCourse } from './localizedCourse'
import {
  chapterLink,
  chapters,
  isWorkbench,
  labLink,
  studyTime,
  zeroPad,
  type Chapter,
} from './book'
import {
  hasStorageFailure,
  editPartRecord,
  rememberChapter,
  setPartRecordMode,
  switchTheme,
  toggleChapter,
  updateNote,
  useProfile,
} from './progress'

const toolsNav = [
  { route: 'overview', title: 'Course overview', zh: '课程总览', Icon: PanelTop },
  { route: 'labs', title: 'Practice labs', zh: '动手实验', Icon: FlaskConical },
  { route: 'glossary', title: 'Glossary', zh: '术语表', Icon: BookMarked },
  { route: 'flashcards', title: 'Flashcards', zh: '记忆卡片', Icon: Layers3 },
  { route: 'mistakes', title: 'Mistake notebook', zh: '错题本', Icon: BookOpenCheck },
]
function readRoute() {
  const [path = 'overview', number, tab = 'lesson'] = location.hash.replace(/^#\/?/, '').split('/')
  if (path === 'chapter' && chapters.some((ch) => ch.id === Number(number)))
    return { path, chapter: Number(number), tab }
  if (path === 'workbench' && isWorkbench(number))
    return { path, chapter: null, tab: number }
  return { path: toolsNav.some((nav) => nav.route === path) ? path : 'overview', chapter: null, tab: '' }
}
function Sidebar({
  route,
  showSearch,
  mobileOpen,
  close,
}: {
  route: ReturnType<typeof readRoute>
  showSearch: () => void
  mobileOpen: boolean
  close: () => void
}) {
  const { t } = useLanguage()
  const { parts, chapters, chapterById, labs } = useCourse()
  const currentPart = route.chapter ? chapterById(route.chapter).part : null
  const [expanded, setExpanded] = useState<string | null>(currentPart ?? 'I')
  const profile = useProfile()
  const closeButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (currentPart) setExpanded(currentPart)
  }, [currentPart])
  useEffect(() => {
    if (mobileOpen) closeButton.current?.focus()
  }, [mobileOpen])
  const complete = chapters.filter((c) => profile.completed[c.id]).length
  const percent = Math.round((complete / chapters.length) * 100)
  return (
    <>
      {mobileOpen && <button className="drawer-scrim" aria-label={t('Dismiss navigation', '收起导航')} onClick={close} />}
      <aside className={'sidebar ' + (mobileOpen ? 'visible' : '')} aria-label={t('Course navigation', '课程导航')}>
        <div className="brand-row">
          <a className="brand" href="#/overview" onClick={close}>
            <div className="brand-icon">
              <Layers3 size={25} strokeWidth={1.7} />
            </div>
            <span>
              <strong>{t('DDD Academy', 'DDD 学院')}</strong>
              <small>{t('Interactive learning', '交互式学习')}</small>
            </span>
          </a>
          <button
            ref={closeButton}
            className="icon-btn mobile-close"
            onClick={close}
            aria-label={t('Close navigation', '关闭导航')}
          >
            <X />
          </button>
        </div>
        <button
          className="sidebar-search"
          onClick={() => {
            close()
            showSearch()
          }}
        >
          <Search size={16} />
          <span>{t('Search course', '搜索课程')}</span>
          <kbd>Ctrl K</kbd>
        </button>
        <nav className="main-nav">
          {toolsNav.map(({ route: path, title, zh, Icon }) => (
            <Fragment key={path}>
              <a
                className={route.path === path ? 'active' : ''}
                href={'#/' + path}
                onClick={close}
                aria-current={route.path === path ? 'page' : undefined}
              >
                <Icon size={17} />
                <span>{t(title, zh)}</span>
              </a>
              {path === 'labs' && labs.filter(lab => isWorkbench(lab.key)).map(lab => {
                const LabIcon = labIcons[lab.key]
                const current = route.path === 'workbench' && route.tab === lab.key
                return (
                  <a key={lab.key} className={'workbench-nav' + (current ? ' active' : '')}
                    href={labLink(lab)} onClick={close} aria-current={current ? 'page' : undefined}>
                    <LabIcon size={15} />
                    <span>{lab.short}</span>
                  </a>
                )
              })}
            </Fragment>
          ))}
        </nav>
        <div className="curriculum-nav-title">
          <span>{t('CURRICULUM', '课程目录')}</span>
          <ListTree size={14} />
        </div>
        <nav className="side-curriculum">
          {parts.map((part) => (
            <section key={part.id}>
              <button
                className={'side-part ' + (expanded === part.id ? 'is-open' : '')}
                onClick={() => setExpanded(expanded === part.id ? null : part.id)}
                aria-expanded={expanded === part.id}
              >
                <span>
                  <small>{t('PART ' + part.id, '第 ' + part.id + ' 部分')}</small>
                  <strong>{part.title}</strong>
                </span>
                <ChevronDown size={13} />
              </button>
              {expanded === part.id && (
                <div className="side-chapters">
                  {chapters
                    .filter((c) => c.part === part.id)
                    .map((c) => (
                      <div
                        key={c.id}
                        className={'side-chapter ' + (c.id === route.chapter ? 'is-active' : '')}
                      >
                        <a
                          href={chapterLink(c.id)}
                          onClick={close}
                          aria-current={c.id === route.chapter ? 'page' : undefined}
                        >
                          <small>{zeroPad(c.id)}</small>
                          <span>{c.title}</span>
                        </a>
                        <ChapterCheck id={c.id} />
                      </div>
                    ))}
                </div>
              )}
            </section>
          ))}
        </nav>
        <div className="sidebar-progress">
          <div>
            <span>{t('Course progress', '学习进度')}</span>
            <strong>{percent}%</strong>
          </div>
          <div className="thin-track">
            <i style={{ width: percent + '%' }} />
          </div>
          <small>
            {t(`${complete} of ${chapters.length} chapters completed`, `已完成 ${complete} / ${chapters.length} 章`)}
          </small>
        </div>
      </aside>
    </>
  )
}
function Notes({ chapter }: { chapter: Chapter }) {
  const { t } = useLanguage()
  const profile = useProfile()
  const value = profile.notes[chapter.id] || ''
  return (
    <section className="content-card notes-card">
      <div className="overline">
        <NotebookPen size={16} /> {t('CHAPTER ' + zeroPad(chapter.id), `第 ${chapter.id} 章`)}
      </div>
      <h2>{t('Your notes', '我的笔记')}</h2>
      <label htmlFor="chapter-notes">{t('Record a decision, example, or question from this chapter.', '记下本章中的一个决策、例子或疑问。')}</label>
      <textarea
        id="chapter-notes"
        value={value}
        onChange={(e) => updateNote(chapter.id, e.target.value)}
        placeholder={t('What would you try in your own model?', '你想在自己的模型中尝试什么？')}
      />
      <div className="note-status">
        <span>
          <CircleCheck size={15} />
          {hasStorageFailure() ? t('Held in this tab', '暂存在当前标签页') : t('Saved in this browser', '已保存在此浏览器中')}
        </span>
        <small>{t(`${value.length} characters`, `${value.length} 个字符`)}</small>
      </div>
    </section>
  )
}
type OpenPartRecord = (partId: string, chapterId?: number) => void

function ChapterPage({ chapter, tab, onSource, onPartRecord }: {
  chapter: Chapter; tab: string; onSource: OpenSource; onPartRecord: OpenPartRecord
}) {
  const { language, t } = useLanguage()
  const { lessons, labs, chapters } = useCourse()
  const profile = useProfile()
  const lesson = lessons[chapter.id]
  const chapterLabs = labs.filter(lab => lab.chapters.includes(chapter.id))
  const tabs = [
    ['lesson', t('Lesson', '课程')],
    ...chapterLabs.map(lab => isWorkbench(lab.key) ? [lab.key, lab.short] : ['lab', t('Practice lab', '动手实验')]),
    ['quiz', t('Quiz', '测验')],
    ['notes', t('Notes', '笔记')],
    ['source', t('Book sections', '原书小节')],
  ]
  const active = tabs.some(([key]) => key === tab) ? tab : 'lesson'
  const record = profile.quizzes[chapter.id]
  return (
    <div className="page-frame chapter-page">
      <header className="chapter-heading">
        <div className="overline">
          {t('PART ' + chapter.part, `第 ${chapter.part} 部分`)}
          <span className="dot-divider" /> {t('CHAPTER ' + zeroPad(chapter.id), `第 ${chapter.id} 章`)}
        </div>
        <h1>{chapter.title}</h1>
        <p>{lesson.subtitle}</p>
        <div className="chapter-metadata">
          <span>
            <Clock3 size={15} />
            {studyTime(chapter.minutes, language)}
          </span>
          <button onClick={() => onSource(chapter.start)}>
            <BookOpen size={15} />
            {t(`pp. ${chapter.start}–${chapter.end}`, `第 ${chapter.start}–${chapter.end} 页`)}
          </button>
          <button onClick={() => onPartRecord(chapter.part, chapter.id)}>
            <NotebookPen size={15} /> {t('ADR / Study summary', 'ADR / 学习总结')}
          </button>
          <button
            className={'complete-btn ' + (profile.completed[chapter.id] ? 'is-complete' : '')}
            onClick={() => toggleChapter(chapter.id)}
          >
            {profile.completed[chapter.id] ? <CircleCheck size={15} /> : <Check size={15} />}{' '}
            {profile.completed[chapter.id] ? t('Completed', '已完成') : t('Mark complete', '标记为已完成')}
          </button>
        </div>
      </header>
      <nav className="lesson-tabs" aria-label={t('Chapter activities', '本章学习活动')}>
        {tabs.map(([key, label]) => (
          <a
            key={key}
            aria-current={active === key ? 'page' : undefined}
            className={active === key ? 'selected' : ''}
            href={chapterLink(chapter.id, key)}
          >
            {label}
            {key === 'quiz' && record?.best != null && (
              <small>
                {record.best}/{lesson.quiz.length}
              </small>
            )}
          </a>
        ))}
      </nav>
      <div className="lesson-body">
        {active === 'lesson' && <LessonStudy lesson={lesson} onSource={onSource} />}
        {active === 'lab' && <Lab chapter={chapter.id} onSource={onSource} />}
        {isWorkbench(active) && <Workbench id={active} chapter={chapter.id} onSource={onSource} />}
        {active === 'quiz' && <QuizStudy lesson={lesson} onSource={onSource} />}
        {active === 'notes' && <Notes chapter={chapter} />}
        {active === 'source' && <ChapterSources chapter={chapter} onSource={onSource} />}
      </div>
      {active === 'lesson' && (
        <nav className="lesson-next-actions" aria-label={t('Continue studying this chapter', '继续学习本章')}>
          <a className="secondary-btn" href={chapterLink(chapter.id, 'source')}>
            <BookOpen size={15} />
            {t(`Read all ${chapter.outline.length} book sections`, `阅读本章全部 ${chapter.outline.length} 个原书小节`)}
          </a>
          <a className="primary-btn" href={chapterLink(chapter.id, 'quiz')}>
            {t('Take the chapter quiz', '开始本章测验')} <ArrowRight size={15} />
          </a>
        </nav>
      )}
      <footer className="chapter-footer">
        {chapter.id > 1 ? (
          <a className="secondary-btn" href={chapterLink(chapter.id - 1)}>
            <ArrowLeft size={15} />
            {t('Previous chapter', '上一章')}
          </a>
        ) : (
          <span />
        )}
        {chapter.id < chapters.length ? (
          <a className="primary-btn" href={chapterLink(chapter.id + 1)}>
            {t('Next chapter', '下一章')} <ArrowRight size={15} />
          </a>
        ) : (
          <a className="primary-btn" href="#/overview">
            {t('Course overview', '课程总览')} <ArrowRight size={15} />
          </a>
        )}
      </footer>
    </div>
  )
}
export function App() {
  const { language, t } = useLanguage()
  const { chapterById, labs, parts } = useCourse()
  const [route, setRoute] = useState(readRoute)
  const [search, setSearch] = useState(false)
  const [source, setSource] = useState<{ p: number; heading?: string } | null>(null)
  const [writing, setWriting] = useState<{ partId: string; chapterId?: number } | null>(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const profile = useProfile()
  const menuButton = useRef<HTMLButtonElement>(null)
  function closeDrawer() {
    setMobileOpen(false)
    if (mobileOpen) requestAnimationFrame(() => menuButton.current?.focus({ preventScroll: true }))
  }
  const onSource: OpenSource = (p, heading) => setSource({ p, heading })
  const openPartRecord: OpenPartRecord = (partId, chapterId) => setWriting({ partId, chapterId })
  const writingPart = parts.find(part => part.id === writing?.partId)
  const savedWriting = writingPart && profile.partRecords[writingPart.id]
  const writingMode = savedWriting?.mode ?? 'adr'
  const draft = savedWriting?.[writingMode] ?? emptyPartRecordDraft()
  useEffect(() => {
    const onHash = () => {
      setRoute(readRoute())
      setMobileOpen(false)
      setSearch(false)
      setSource(null)
      setWriting(null)
      window.scrollTo(0, 0)
    }
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSource(null)
        setWriting(null)
        setMobileOpen(false)
        setSearch((show) => !show)
      }
      if (e.key === 'Escape' && document.activeElement?.closest('.sidebar')) {
        setMobileOpen(false)
        requestAnimationFrame(() => menuButton.current?.focus({ preventScroll: true }))
      }
    }
    const wide = matchMedia('(min-width: 861px)')
    const onWidth = () => {
      if (wide.matches) setMobileOpen(false)
    }
    wide.addEventListener('change', onWidth)
    window.addEventListener('hashchange', onHash)
    window.addEventListener('keydown', onKey)
    return () => {
      wide.removeEventListener('change', onWidth)
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener('keydown', onKey)
    }
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = profile.dark ? 'dark' : 'light'
  }, [profile.dark])
  useEffect(() => {
    if (route.chapter) rememberChapter(route.chapter)
  }, [route.chapter])
  const currentTool = toolsNav.find((nav) => nav.route === route.path)
  const workbench = route.path === 'workbench' && isWorkbench(route.tab) ? route.tab : null
  const title = route.chapter
    ? t('Chapter ' + zeroPad(route.chapter), `第 ${route.chapter} 章`)
    : workbench ? labs.find(lab => lab.key === workbench)!.short : t(currentTool!.title, currentTool!.zh)
  const pageTitle = (route.chapter ? chapterById(route.chapter).title : title) + t(' · DDD Interactive Academy', ' · DDD 交互学院')
  useEffect(() => {
    document.documentElement.lang = language
    document.title = pageTitle
  }, [language, pageTitle])
  return (
    <div className="academy-shell">
      <a
        className="skip-link"
        href="#main"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main')?.focus()
        }}
      >
        {t('Skip to content', '跳到正文')}
      </a>
      <Sidebar route={route} showSearch={() => setSearch(true)} mobileOpen={mobileOpen} close={closeDrawer} />
      <div className="workspace" inert={mobileOpen}>
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              ref={menuButton}
              className="icon-btn mobile-menu"
              aria-label={t('Open navigation', '打开导航')}
              aria-expanded={mobileOpen}
              onClick={() => (mobileOpen ? closeDrawer() : setMobileOpen(true))}
            >
              <Menu size={20} />
            </button>
            <a href="#/overview" aria-label={t('Academy home', '学院首页')}>
              <Home size={15} />
              <span>{t('Academy', '学院')}</span>
            </a>
            <ChevronRight size={13} />
            {route.chapter && (
              <>
                <span>{t('Part ' + chapterById(route.chapter).part, `第 ${chapterById(route.chapter).part} 部分`)}</span>
                <ChevronRight size={13} />
              </>
            )}
            <strong>{title}</strong>
          </div>
          <div className="top-actions">
            <span className="offline-tag">
              <span className="local-dot" />
              {t('Offline course', '离线课程')}
            </span>
            <LanguagePicker />
            <button
              className="icon-btn theme-switch"
              onClick={switchTheme}
              aria-label={profile.dark ? t('Use light theme', '使用浅色主题') : t('Use dark theme', '使用深色主题')}
            >
              {profile.dark ? <Sun size={18} /> : <Moon size={17} />}
            </button>
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          {hasStorageFailure() && (
            <p role="status" className="save-warning">
              {t('Browser storage is unavailable. Progress is held in this tab.', '浏览器存储不可用，学习进度暂存在当前标签页。')}
            </p>
          )}
          {route.path === 'overview' && <Dashboard onPartRecord={openPartRecord} />}
          {route.path === 'labs' && (
            <div className="page-frame library-page">
              <header className="tool-heading">
                <div className="overline">
                  <MapIcon size={15} /> {t('PRACTICE', '练习')}
                </div>
                <h1>{t('Domain Modeling & Refactoring Workbench', '领域建模与重构工作台')}</h1>
              </header>
              <LabCards workbench />
              <h2 className="lab-directory-heading">{t('Guided labs', '专题实验')}</h2>
              <LabCards workbench={false} />
            </div>
          )}
          {workbench && <Workbench key={workbench} id={workbench} onSource={onSource} />}
          {route.path === 'glossary' && <Glossary onSource={onSource} />}
          {route.path === 'flashcards' && <Flashcards onSource={onSource} />}
          {route.path === 'mistakes' && <MistakeNotebook onSource={onSource} />}
          {route.chapter && (
            <ChapterPage
              key={route.chapter}
              chapter={chapterById(route.chapter)}
              tab={route.tab}
              onSource={onSource}
              onPartRecord={openPartRecord}
            />
          )}
        </main>
      </div>
      {search && <SearchDialog close={() => setSearch(false)} onSource={onSource} />}
      {source && <SourceDialog {...source} onSource={onSource} close={() => setSource(null)} />}
      {writingPart && (
        <PartRecordDrawer
          part={writingPart} language={language} mode={writingMode} draft={draft} storageAvailable={!hasStorageFailure()}
          triggerChapterId={writing?.chapterId} onClose={() => setWriting(null)}
          onModeChange={mode => setPartRecordMode(writingPart.id, mode)}
          onChange={next => editPartRecord(writingPart.id, writingMode, draft, next)}
        />
      )}
    </div>
  )
}
