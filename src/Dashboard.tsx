import { useState } from 'react'
import {
  ArrowDownRight,
  ArrowRight,
  BookOpen,
  Boxes,
  Check,
  CalendarCheck,
  ChevronDown,
  Clock3,
  Compass,
  FlaskConical,
  GitBranch,
  GitCompareArrows,
  Layers3,
  LayoutPanelLeft,
  ListChecks,
  NotebookPen,
  SquareStack,
  Waypoints,
} from 'lucide-react'
import { chapterLink, isWorkbench, labLink, studyTime, zeroPad } from './book'
import { useCourse } from './localizedCourse'
import { useLanguage } from './language'
import { hasStorageFailure, toggleChapter, useProfile, useReviewQueue } from './progress'
import { MasteryRadar } from './learning/Diagnostics'

export const partIcons = [Compass, Waypoints, Boxes, SquareStack]
export const labIcons = {
  mapping: Waypoints,
  aggregate: Boxes,
  flow: GitBranch,
  refactoring: GitCompareArrows,
  storming: LayoutPanelLeft,
}
export function ChapterCheck({ id }: { id: number }) {
  const profile = useProfile()
  const { t } = useLanguage()
  return (
    <label className="chapter-check" title={profile.completed[id] ? t('Mark incomplete', '标记为未完成') : t('Mark complete', '标记为已完成')}>
      <input
        type="checkbox"
        aria-label={t(`Mark chapter ${id} complete`, `将第 ${id} 章标记为已完成`)}
        checked={Boolean(profile.completed[id])}
        onChange={() => toggleChapter(id)}
      />
      <span>{profile.completed[id] && <Check size={12} strokeWidth={3} />}</span>
    </label>
  )
}

function AtlasArt({ choosePart }: { choosePart: (id: string) => void }) {
  const { language, t } = useLanguage()
  const labelWidth = language === 'zh-CN' ? 66 : 44
  // A four-stop campus map. Each labelled model is a curriculum control.
  const islands = [
    {
      id: 'I',
      x: 122,
      y: 91,
      color: '#d7dca2',
      cubes: [
        [-1, 0, 1],
        [0, -1, 1],
        [0, 0, 2],
      ],
    },
    {
      id: 'II',
      x: 258,
      y: 60,
      color: '#bdcfc2',
      cubes: [
        [-1, 0, 1],
        [0, -1, 2],
        [0, 0, 1],
      ],
    },
    {
      id: 'III',
      x: 235,
      y: 170,
      color: '#e1b497',
      cubes: [
        [-1, 0, 2],
        [0, -1, 3],
        [0, 0, 2],
      ],
    },
    {
      id: 'IV',
      x: 379,
      y: 135,
      color: '#c3d8aa',
      cubes: [
        [-1, 0, 1],
        [0, -1, 1],
        [0, 0, 1],
      ],
    },
  ]
  return (
    <svg className="atlas-art" viewBox="44 0 410 247" aria-label={t('Interactive course map of the four Parts', '全书四个部分的交互课程地图')}>
      <defs>
        <pattern id="atlas-grid" width="28" height="16" patternUnits="userSpaceOnUse">
          <path d="M0 8 14 0 28 8 14 16Z" fill="none" stroke="#a8bca4" strokeOpacity=".15" strokeWidth=".6" />
        </pattern>
        <pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse">
          <path d="m0 4 4-4" stroke="#496d54" strokeWidth=".7" />
        </pattern>
      </defs>
      <path d="M40 94 237 0 456 101 251 240Z" fill="url(#atlas-grid)" />
      <g stroke="#b0c6a5" fill="none" strokeWidth="1.4" strokeDasharray="4 4" opacity=".8">
        <path d="m122 110 43 25 93-56" />
        <path d="m122 110 113 66 144-82" />
        <path d="m258 80 76 44-88 52" />
      </g>
      {islands.map((island) => (
        <g
          className="map-stop"
          key={island.id}
          transform={'translate(' + island.x + ' ' + island.y + ')'}
          role="button"
          tabIndex={0}
          aria-label={t('Explore Part ' + island.id, `浏览第 ${island.id} 部分`)}
          onClick={() => choosePart(island.id)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              choosePart(island.id)
            }
          }}
        >
          <path d="m-54 4 54-30 54 30-54 31z" fill="#1e4b3e" stroke={island.color} strokeWidth="1.3" />
          <path d="m-54 4 0 5 54 31 54-31v-5L0 35z" fill="#315144" stroke={island.color} strokeWidth="1" />
          {island.cubes.map(([u, v, h], i) => {
            const H = h * 10 + 8
            return (
              <g
                key={i}
                transform={'translate(' + (u - v) * 15 + ' ' + ((u + v) * 8 + 5) + ')'}
                stroke="#28483a"
                strokeLinejoin="round"
                strokeWidth="1"
              >
                <path d={'M-14 0 0 8V' + (8 - H) + 'l-14-8z'} fill={island.color} />
                <path d={'M0 8 14 0v-' + H + 'l-14 8z'} fill={island.color} />
                <path d={'M0 8 14 0v-' + H + 'l-14 8z'} fill="url(#hatch)" />
                <path d={'m-14 ' + -H + ' 14-8 14 8-14 8z'} fill={island.color} />
                {Array.from({ length: h }, (_, k) => (
                  <path key={k} d={'m-11 ' + (-k * 9 - 4) + ' 9 5m5 0 8-4'} fill="none" strokeWidth="1.4" />
                ))}
              </g>
            )
          })}
          <rect
            x={-labelWidth / 2}
            y="40"
            width={labelWidth}
            height="16"
            rx="2"
            fill="#254b3d"
            stroke={island.color}
            strokeWidth=".7"
          />
          <text
            x="0"
            y="51"
            textAnchor="middle"
            fontSize="9"
            letterSpacing="1.2"
            fill={island.color}
            fontFamily="monospace"
          >
            {t('PART ' + island.id, `第 ${island.id} 部分`)}
          </text>
        </g>
      ))}
    </svg>
  )
}

export function LabCards({ workbench }: { workbench: boolean }) {
  const { labs } = useCourse()
  const { t } = useLanguage()
  return (
    <div className={'lab-cards' + (workbench ? ' workbench-cards' : '')}>
      {labs.filter(lab => isWorkbench(lab.key) === workbench).map(lab => {
        const Icon = labIcons[lab.key]
        return (
          <a className={'lab-card lab-' + lab.key} href={labLink(lab)} key={lab.key}>
            <div className="lab-card-icons">
              <div className="lab-symbol">
                <Icon size={23} />
              </div>
              <ArrowDownRight size={17} />
            </div>
            <h3>{lab.title}</h3>
            <p>{lab.description}</p>
            <span className="small-label">{t('Ch. ' + lab.chapters.join(' · '), '第 ' + lab.chapters.join('、') + ' 章')}</span>
          </a>
        )
      })}
    </div>
  )
}
export function Dashboard({ onPartRecord }: { onPartRecord: (part: string) => void }) {
  const { chapters, lessons, parts } = useCourse()
  const { language, t } = useLanguage()
  const profile = useProfile()
  const due = useReviewQueue().length
  const [expanded, setExpanded] = useState<string | null>(null)
  const completed = chapters.filter((c) => profile.completed[c.id]).length
  const finishedQuizzes = Object.values(profile.quizzes).filter((q) => q.best !== null).length
  const earned = Object.values(profile.quizzes).reduce((sum, q) => sum + (q.best ?? 0), 0)
  const possible = Object.values(lessons).reduce((sum, lesson) => sum + lesson.quiz.length, 0)
  const mastery = possible ? Math.round((earned / possible) * 100) : 0
  const resume = profile.last ?? 1
  const next = chapters.find((chapter) => chapter.id === resume)!
  function choosePart(id: string) {
    setExpanded(id)
    requestAnimationFrame(() =>
      document.getElementById('curriculum-' + id)?.scrollIntoView({ block: 'start', behavior: 'smooth' }),
    )
  }
  return (
    <div className="dashboard page-frame">
      <section className="hero">
        <div className="hero-copy">
          <div className="hero-byline">
            <span /> SCOTT MILLETT &amp; NICK TUNE
          </div>
          <h1>
            <span className="hero-title-subject">{t('Domain-Driven', '领域驱动')}</span>{t(' ', '')}<em>{t('Design', '设计')}</em>
          </h1>
          <p>{t('Patterns, Principles, and Practices', '模式、原则与实践')}</p>
          <a className="hero-cta" href={chapterLink(next.id)}>
            {profile.last ? t('Resume chapter ' + next.id, `继续学习第 ${next.id} 章`) : t('Start learning', '开始学习')}
            <ArrowRight size={16} />
          </a>
        </div>
        <AtlasArt choosePart={choosePart} />
      </section>
      <div className="section-heading progress-heading">
        <h2>{t('Your progress', '我的学习进度')}</h2>
        <div className="progress-actions">
          <a className="review-badge" href="#/flashcards">
            <CalendarCheck size={15} aria-hidden="true" />
            {t('Due today', '今日待复习')} <strong>{due}</strong>
          </a>
          <span className="heading-aside">
            <span className="local-dot" />
            {hasStorageFailure() ? t('In this tab', '暂存在本标签页') : t('Saved on this device', '保存在此设备上')}
          </span>
        </div>
      </div>
      <div className="metric-grid">
        <div className="metric">
          <div className="metric-label">
            <BookOpen />
            {t('Chapters completed', '已完成章节')}
          </div>
          <div className="metric-number">
            {completed}
            <small> / {chapters.length}</small>
          </div>
          <div className="thin-track">
            <i style={{ width: (completed / chapters.length) * 100 + '%' }} />
          </div>
        </div>
        <div className="metric">
          <div className="metric-label">
            <ListChecks />
            {t('Best chapter scores', '章节最高分')}
          </div>
          <div className="metric-number">
            {mastery}
            <small>%</small>
          </div>
          <div
            className="thin-track"
            role="progressbar"
            aria-label={t('Course quiz mastery', '课程测验掌握度')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={mastery}
            title={t(`${earned} of ${possible} points across ${finishedQuizzes} completed quizzes`, `已完成 ${finishedQuizzes} 次章节测验，累计 ${earned} / ${possible} 分`)}
          >
            <i style={{ width: mastery + '%' }} />
          </div>
        </div>
        <div className="metric">
          <div className="metric-label">
            <Clock3 />
            {t('Estimated study time', '预计学习时间')}
          </div>
          <div className="metric-number">
            {Math.round(chapters.reduce((s, c) => s + c.minutes, 0) / 60)}
            <small>{t(' hr', ' 小时')}</small>
          </div>
          <div className="metric-foot">{t('Reading and practice across four Parts', '含四个部分的阅读与练习')}</div>
        </div>
      </div>
      <MasteryRadar />
      <div className="section-heading" id="curriculum">
        <h2>{t('Course curriculum', '课程目录')}</h2>
        <span className="heading-aside">
          <Layers3 size={14} />{t(`${parts.length} parts · ${chapters.length} chapters`, `${parts.length} 个部分 · ${chapters.length} 章`)}
        </span>
      </div>
      <div className="curriculum-list">
        {parts.map((part, index) => {
          const owned = chapters.filter((c) => c.part === part.id)
          const Icon = partIcons[index]
          const open = expanded === part.id
          const partPoints = owned.reduce((sum, c) => sum + (profile.quizzes[c.id]?.best ?? 0), 0)
          const partTotal = owned.reduce((sum, c) => sum + lessons[c.id].quiz.length, 0)
          const partMastery = Math.round((partPoints / partTotal) * 100)
          return (
            <section
              className={'curriculum-part part-tone-' + index}
              key={part.id}
              id={'curriculum-' + part.id}
            >
              <button
                type="button"
                className="part-row"
                aria-expanded={open}
                onClick={() => setExpanded(open ? null : part.id)}
              >
                <span className="part-icon">
                  <Icon size={24} strokeWidth={1.55} />
                </span>
                <span className="part-info">
                  <small>{t('PART ' + part.id, `第 ${part.id} 部分`)}</small>
                  <strong>{part.title}</strong>
                  <span>
                    {t(owned.length + ' chapters', owned.length + ' 章')} <b>·</b> {studyTime(owned.reduce((s, c) => s + c.minutes, 0), language)}
                  </span>
                </span>
                <span className="part-fraction">
                  {owned.filter((c) => profile.completed[c.id]).length}/{owned.length}
                </span>
                <ChevronDown className={open ? 'turn' : ''} size={17} />
              </button>
              {open && (
                <div className="part-chapters">
                  <div className="part-mastery">
                    <span>{t('Best chapter scores', '章节最高分')}</span>
                    <div
                      className="thin-track"
                      role="progressbar"
                      aria-label={t(`Part ${part.id} mastery`, `第 ${part.id} 部分掌握度`)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={partMastery}
                    >
                      <i style={{ width: partMastery + '%' }} />
                    </div>
                    <span>
                      {t(`${partPoints}/${partTotal} points`, `${partPoints}/${partTotal} 分`)}
                    </span>
                  </div>
                  <button className="secondary-btn part-record-opener" onClick={() => onPartRecord(part.id)}>
                    <NotebookPen size={15} /> {t('Part ' + part.id + ' · ADR / Study summary', '第 ' + part.id + ' 部分 · ADR / 学习总结')}
                  </button>
                  {owned.map((chapter) => (
                    <div key={chapter.id} className="chapter-row">
                      <ChapterCheck id={chapter.id} />
                      <a href={chapterLink(chapter.id)}>
                        <small>{zeroPad(chapter.id)}</small>
                        {chapter.title}
                      </a>
                      <span>{t(chapter.minutes + ' min', chapter.minutes + ' 分钟')}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )
        })}
      </div>
      <div className="section-heading">
        <h2>{t('Practice labs', '动手实验')}</h2>
        <FlaskConical size={18} />
      </div>
      <LabCards workbench />
      <LabCards workbench={false} />
    </div>
  )
}
