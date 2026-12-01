import { ArrowRight, BookOpen, Check, NotebookPen, RotateCcw } from 'lucide-react'
import { useId, useRef, useState, type RefObject } from 'react'
import { chapterLink } from '../book'
import { useLanguage } from '../language'
import { useCourse } from '../localizedCourse'
import { answerDiagnostic, canReviewQuizItem, useProfile } from '../progress'
import { listMisses, summarizeMastery, type DiagnosticItemId } from './diagnostics'
import './diagnostics.css'

const radarAxes = [[0, -65], [65, 0], [0, 65], [-65, 0]] as const
const radarPoint = (axis: number, ratio: number) => radarAxes[axis].map(offset => 100 + offset * ratio).join(',')

export function MasteryRadar() {
  const { t } = useLanguage()
  const { parts } = useCourse()
  const { diagnostics } = useProfile()
  const rows = summarizeMastery(diagnostics)
  const points = rows.map(({ accuracy }, axis) => accuracy === null ? null : radarPoint(axis, accuracy))
  const open = listMisses(diagnostics).filter(({ reviewed }) => !reviewed).length
  const id = useId()
  const partLabel = (part: string) => t(`Part ${part}`, `第 ${part} 部分`)
  const scoreLabel = (accuracy: number | null) => accuracy === null ? t('Unassessed', '尚未评估') :
    `${Math.round(accuracy * 100)}%`

  return (
    <section className="diagnostic-radar" aria-labelledby={id}>
      <div className="diagnostic-radar-header">
        <div>
          <h2 id={id}>{t('Mastery radar', '掌握度雷达')}</h2>
          <p>{t('Uses your latest answer to each quiz or workshop item. Coverage shows how many items you have tried.',
            '按每道测验题或工作坊练习的最近一次答案计算。覆盖率显示已尝试的题目占比。')}</p>
        </div>
        <a href="#/mistakes" className="diagnostic-link" aria-description={open > 0 ?
          t(`${open} to review`, `${open} 题待复习`) : undefined}>
          <NotebookPen size={16} aria-hidden="true" />
          {t('Mistake notebook', '错题本')}
          {open > 0 && <span className="diagnostic-count" aria-hidden="true">{open}</span>}
          <ArrowRight size={15} aria-hidden="true" />
        </a>
      </div>
      <div className="diagnostic-radar-body">
        <svg className="diagnostic-radar-plot" viewBox="0 0 200 200" role="img"
          aria-labelledby={id + '-plot-title'} aria-describedby={id + '-plot-desc'}>
          <title id={id + '-plot-title'}>{t('Answer accuracy by book part', '全书各部分的答题正确率')}</title>
          <desc id={id + '-plot-desc'}>{rows.map(({ part, accuracy }) => `${partLabel(part)} ${scoreLabel(accuracy)}`).join(' · ')}</desc>
          <g aria-hidden="true">
            {[0.25, 0.5, 0.75, 1].map(ratio => <polygon className="diagnostic-radar-grid" key={ratio}
              points={radarAxes.map((_, axis) => radarPoint(axis, ratio)).join(' ')} />)}
            {radarAxes.map(([x, y], axis) => (
              <g key={rows[axis].part}>
                <line className="diagnostic-radar-grid" x1={100} y1={100} x2={100 + x} y2={100 + y} />
                <text x={100 + x * 1.28} y={100 + y * 1.28} dominantBaseline="central" textAnchor="middle">{rows[axis].part}</text>
              </g>
            ))}
            {points.every(point => point !== null) ? <polygon className="diagnostic-radar-scores" points={points.join(' ')} /> :
              points.map((point, axis) => {
                const next = points[(axis + 1) % points.length]
                return point && next ? <polyline key={axis} className="diagnostic-radar-scores" points={`${point} ${next}`} /> : null
              })}
            {points.map((point, axis) => {
              if (!point) return null
              const [cx, cy] = point.split(',')
              return <circle className="diagnostic-radar-score" key={axis} cx={cx} cy={cy} r={4} />
            })}
          </g>
        </svg>
        <ul className="diagnostic-part-list">
          {rows.map(({ part, correct, attempted, total, accuracy }, index) => (
            <li key={part}>
              <div className="diagnostic-part-name">
                <span>{partLabel(part)}</span>
                <strong>{parts[index].title}</strong>
              </div>
              <div className="diagnostic-part-score">
                <strong data-unassessed={accuracy === null || undefined}>{scoreLabel(accuracy)}</strong>
                {attempted > 0 && <span>{t(`${correct}/${attempted} correct`, `答对 ${correct}/${attempted} 题`)}</span>}
                <span>{t(`Coverage ${attempted}/${total}`, `覆盖 ${attempted}/${total} 题`)}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

type OnSource = (page: number) => void
type NotebookEntry = ReturnType<typeof listMisses>[number]
type NotebookSession = { itemId: DiagnosticItemId; mode: 'practice' | 'review'; version: number }

function displayItem(item: NotebookEntry['item'], lessons: ReturnType<typeof useCourse>['lessons']) {
  const lesson = lessons[item.chapter]
  if (item.kind === 'workshop') return lesson.workshop!.dilemma
  const question = lesson.quiz[item.questionIndex]
  return { ...question, pages: [question.p] }
}

function ItemName({ entry }: { entry: NotebookEntry }) {
  const { t } = useLanguage()
  const { chapterById } = useCourse()
  const { item, record } = entry
  const label = item.kind === 'quiz' ? t(`Question ${item.questionIndex + 1}`, `第 ${item.questionIndex + 1} 题`) :
    t('Workshop dilemma', '工作坊两难练习')
  return (
    <span className="diagnostic-item-name">
      <span>{t(`Ch. ${item.chapter}`, `第 ${item.chapter} 章`)} · {chapterById(item.chapter).title} · {label}</span>
      <span>{t(`${record.misses} ${record.misses === 1 ? 'miss' : 'misses'}`, `答错 ${record.misses} 次`)}</span>
    </span>
  )
}

function NotebookPractice({ entry, mode, headingRef, begin, onSource }: {
  entry: NotebookEntry
  mode: NotebookSession['mode']
  headingRef: RefObject<HTMLHeadingElement | null>
  begin: () => void
  onSource: OnSource
}) {
  const { t } = useLanguage()
  const { lessons } = useCourse()
  const { decisions } = useProfile()
  const id = useId()
  const firstChoice = useRef<HTMLButtonElement>(null)
  const [reasoning, setReasoning] = useState('')
  const [written, setWritten] = useState(false)
  const [choice, setChoice] = useState<number | null>(null)
  const { item, record } = entry
  const question = displayItem(item, lessons)
  const locked = item.kind === 'quiz' && !canReviewQuizItem(item.chapter, decisions[item.chapter])
  const reviewed = mode === 'review'
  const selected = reviewed ? record.latestChoice : choice
  const correct = selected === question.correct

  return (
    <section className="diagnostic-practice" id={id} aria-labelledby={id + '-prompt'}>
      <ItemName entry={entry} />
      <h2 id={id + '-prompt'} ref={headingRef} tabIndex={-1}>{question.prompt}</h2>
      {locked ? (
        <div className="diagnostic-locked">
          <p>{t('Submit your written decisions in the chapter to unlock this question.', '请先在本章提交书面决策，再回来重练此题。')}</p>
          <a className="diagnostic-link" href={chapterLink(item.chapter, 'quiz')}>
            {t('Open chapter exercise', '打开章节练习')} <ArrowRight size={16} aria-hidden="true" />
          </a>
        </div>
      ) : <>
        {!reviewed && (item.kind === 'workshop' && !written ? (
          <form className="diagnostic-writing" onSubmit={event => {
            event.preventDefault()
            if (!reasoning.trim()) return
            setWritten(true)
            requestAnimationFrame(() => firstChoice.current?.focus())
          }}>
            <label htmlFor={id + '-reasoning'}>{t('Your decision and reasoning', '你的决策与理由')}</label>
            <textarea rows={4} id={id + '-reasoning'} value={reasoning} onChange={event => setReasoning(event.target.value)} />
            <button className="primary-btn" type="submit" disabled={!reasoning.trim()}>
              {t('Submit and compare choices', '提交并对照选项')}
            </button>
          </form>
        ) : (
          <>
            {written && <div className="diagnostic-written">
              <strong>{t('Your submitted reasoning', '已提交的推理')}</strong><p>{reasoning}</p>
            </div>}
            <div className="diagnostic-choices" role="group" aria-label={t('Answer choices', '答题选项')}>
              {question.options.map((option, index) => (
                <button type="button" key={index} ref={index === 0 ? firstChoice : undefined}
                  aria-disabled={selected !== null} aria-pressed={selected === index}
                  data-result={selected === null ? undefined : index === question.correct ? 'correct' : selected === index ? 'incorrect' : undefined}
                  onClick={() => {
                    if (choice === null && answerDiagnostic(item.id, index, written ? reasoning : undefined)) setChoice(index)
                  }}>
                  <span>{option}</span>
                  {selected !== null && (index === question.correct ? <small>{t('Correct choice', '正确选项')}</small> :
                    selected === index && <small>{t('Your choice', '你的选项')}</small>)}
                </button>
              ))}
            </div>
          </>
        ))}
        <div role="status" className="diagnostic-feedback" data-result={selected === null ? undefined : correct ? 'correct' : 'incorrect'}>
          {selected !== null && <>
            <strong>{correct ? t('Correct', '回答正确') : t('Incorrect', '回答错误')}</strong>
            {reviewed && <p>{t('Latest choice', '最近选项')} · {question.options[selected]}</p>}
            <p>{question.explanation}</p>
          </>}
        </div>
        {selected !== null && (
          <div className="diagnostic-actions">
            <div className="diagnostic-sources">
              {question.pages.map(page => (
                <button type="button" className="study-citation" key={page}
                  onClick={() => onSource(page)} aria-label={t(`Open book page ${page}`, `打开原书第 ${page} 页`)}>
                  <BookOpen size={13} aria-hidden="true" /> {t(`p. ${page}`, `第 ${page} 页`)}
                </button>
              ))}
            </div>
            {(!correct || reviewed) && <button type="button" className="diagnostic-link" onClick={begin}>
              <RotateCcw size={15} aria-hidden="true" /> {t('Practice this item again', '再练一次')}
            </button>}
          </div>
        )}
      </>}
    </section>
  )
}

export function MistakeNotebook({ onSource }: { onSource: OnSource }) {
  const { t } = useLanguage()
  const { lessons } = useCourse()
  const { diagnostics } = useProfile()
  const [session, setSession] = useState<NotebookSession | null>(null)
  const promptHeading = useRef<HTMLHeadingElement>(null)
  const rows = listMisses(diagnostics)
  const current = session && rows.find(({ item }) => item.id === session.itemId)

  function select(itemId: DiagnosticItemId, mode: NotebookSession['mode']) {
    setSession(previous => ({ itemId, mode, version: (previous?.version ?? 0) + 1 }))
    requestAnimationFrame(() => promptHeading.current?.focus())
  }

  return (
    <div className="diagnostic-notebook page-frame">
      <header className="diagnostic-notebook-header">
        <h1>{t('Mistake notebook', '错题本')}</h1>
        <p>{t('Practice one missed question at a time. Correct answers move the item to Reviewed.', '每次重练一道错题，答对后移入「已复习」。')}</p>
      </header>
      {rows.length === 0 ? <div className="diagnostic-empty">
        <NotebookPen size={22} aria-hidden="true" />
        <p>{t('Missed quiz and workshop questions will appear here.', '答错的测验题和工作坊练习将出现在这里。')}</p>
      </div> : (
        <div className="diagnostic-notebook-body">
          <div className="diagnostic-notebook-list">
            {[false, true].map(reviewed => {
              const entries = rows.filter(row => row.reviewed === reviewed)
              return (
                <section key={String(reviewed)} aria-label={reviewed ? t('Reviewed', '已复习') : t('To review', '待复习')}>
                  <h2>{reviewed ? t('Reviewed', '已复习') : t('To review', '待复习')} <span className="diagnostic-count">{entries.length}</span></h2>
                  {entries.length ? <ul>{entries.map(entry => (
                    <li key={entry.item.id}>
                      <button type="button" aria-current={entry.item.id === session?.itemId || undefined}
                        onClick={() => select(entry.item.id, reviewed ? 'review' : 'practice')}>
                        <ItemName entry={entry} />
                        <span className="diagnostic-item-prompt">{displayItem(entry.item, lessons).prompt}</span>
                        {reviewed ? <Check size={16} aria-hidden="true" /> : <ArrowRight size={16} aria-hidden="true" />}
                      </button>
                    </li>
                  ))}</ul> : <p>{reviewed ? t('Corrected mistakes will appear here.', '订正后的错题将出现在这里。') :
                    t('No questions waiting for review.', '没有待复习的错题。')}</p>}
                </section>
              )
            })}
          </div>
          {session && current ? (
            <NotebookPractice key={session.version} entry={current} mode={session.mode} headingRef={promptHeading}
              begin={() => select(session.itemId, 'practice')} onSource={onSource} />
          ) : <div className="diagnostic-empty diagnostic-select">
            <p>{t('Select a question to open it here.', '选择一道题，即可在这里复习。')}</p>
          </div>}
        </div>
      )}
    </div>
  )
}
