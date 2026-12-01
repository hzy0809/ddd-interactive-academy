import { useSyncExternalStore } from 'react'
import { chapters, lessons, parts } from './book'
import type { Language } from './language'
import previousItems from './first-edition.json'
import {
  applyReviewGrade, listReviewItems, localReviewDay, readReviewRecord, type ReviewGrade, type ReviewItem, type ReviewRecords,
} from './learning/review'
import { useReviewDay } from './learning/useReviewDay'
import {
  findDiagnosticItem, hydrateDiagnostics, quizItemId, recordChoice, workshopItemId,
  type DiagnosticItemId, type DiagnosticRecords,
} from './learning/diagnostics'
import {
  emptyPartRecordDraft, sanitizePartRecordDraft, type PartRecordDraft, type PartRecordMode,
} from './learning/partRecord'

interface OriginalItem {
  en: { prompt: string; options: string[] }
  'zh-CN': { prompt: string; options: string[] }
  correct: number
}
export const replacedItems: Record<number, Record<number, OriginalItem>> = previousItems

export interface QuizRecord {
  answers: Record<number, number>
  best: number | null
  latest: number | null
  attempts: number
}
interface DecisionRecord {
  draft: string
  submitted: string[]
  first: string[]
  checked: boolean[][]
}
interface PracticeAnswer {
  reasoning: string
  first: string
  submitted: boolean
  choice: number | null
}
interface PartWriting {
  mode: PartRecordMode
  adr?: PartRecordDraft
  summary?: PartRecordDraft
}
interface Profile {
  revision: number
  language?: Language
  completed: Record<number, boolean>
  notes: Record<number, string>
  quizzes: Record<number, QuizRecord>
  previousQuizzes: Record<number, QuizRecord>
  decisions: Record<number, DecisionRecord>
  practice: Record<string, PracticeAnswer>
  reviews: ReviewRecords
  diagnostics: DiagnosticRecords
  partRecords: Record<string, PartWriting>
  last: number | null
  dark: boolean
}
const previousKey = 'ddd-interactive-academy:v1'
const key = 'ddd-interactive-academy:v2'
const cardIds = chapters.flatMap(({ id }) => lessons[id].terms.map((_, index) => `${id}-${index}`))
const empty = (): Profile => ({
  revision: 0, completed: {}, notes: {}, quizzes: {}, previousQuizzes: {}, decisions: {}, practice: {},
  reviews: {}, diagnostics: {}, partRecords: {}, last: null, dark: false,
})
export const emptyQuiz = (): QuizRecord => ({ answers: {}, best: null, latest: null, attempts: 0 })
const emptyDecision = (): DecisionRecord => ({ draft: '', submitted: [], first: [], checked: [] })
const emptyPractice = (): PracticeAnswer => ({ reasoning: '', first: '', submitted: false, choice: null })
const listeners = new Set<() => void>()
let storageUnavailable = false
let state = empty()

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

function readQuiz(saved: unknown, id: number, original: boolean): QuizRecord | undefined {
  if (!isRecord(saved)) return
  const quiz = emptyQuiz()
  const questions = lessons[id].quiz
  questions.forEach((question, index) => {
    const options = (original && replacedItems[id]?.[index]?.en.options) || question.options
    const answer = isRecord(saved.answers) ? saved.answers[index] : undefined
    if (typeof answer === 'number' && Number.isInteger(answer) && answer >= 0 && answer < options.length)
      quiz.answers[index] = answer
  })
  for (const field of ['best', 'latest'] as const) {
    const score = saved[field]
    if (typeof score === 'number' && Number.isInteger(score) && score >= 0 && score <= questions.length)
      quiz[field] = score
  }
  if (typeof saved.attempts === 'number' && Number.isSafeInteger(saved.attempts) && saved.attempts >= 0)
    quiz.attempts = saved.attempts
  return quiz
}

function readDecision(saved: unknown, id: number): DecisionRecord | undefined {
  const exercise = lessons[id].decision
  if (!exercise || !isRecord(saved)) return
  const decision = emptyDecision()
  for (const field of ['first', 'submitted'] as const) {
    const texts = saved[field]
    if (!Array.isArray(texts)) continue
    for (const text of texts.slice(0, exercise.steps.length)) {
      if (typeof text !== 'string' || !text.trim()) break
      decision[field].push(text)
    }
  }
  if (decision.submitted.length === exercise.steps.length) {
    const checks = Array.isArray(saved.checked) ? saved.checked : []
    decision.checked = exercise.steps.map((step, i) => step.rubric.map((_, j) => checks[i]?.[j] === true))
  } else if (typeof saved.draft === 'string') {
    decision.draft = saved.draft
  }
  return decision
}

function revisionOf(value: { revision?: number } | null): number {
  const revision = value?.revision
  return typeof revision === 'number' && Number.isSafeInteger(revision) && revision > 0 ? revision : 0
}

function currentSnapshot() {
  const durable = JSON.parse(localStorage.getItem(key) ?? 'null')
  if (location.protocol === 'file:') {
    // On an immediate file reload Chromium can briefly read an older localStorage snapshot.
    try {
      const inTab = JSON.parse(sessionStorage.getItem(key) ?? 'null')
      if (revisionOf(inTab) > revisionOf(durable)) return inTab
    } catch { /* The durable profile is available when session storage is disabled. */ }
  }
  return durable
}

function fromStorage(): Profile {
  try {
    const current = currentSnapshot()
    const value = current ?? JSON.parse(localStorage.getItem(previousKey) ?? 'null')
    if (!value || typeof value !== 'object' || Array.isArray(value)) return empty()
    const profile = empty()
    profile.revision = revisionOf(current)
    if (value.language === 'zh-CN' || value.language === 'en') profile.language = value.language
    profile.dark = value.dark === true
    profile.last = Number.isInteger(value.last) && lessons[value.last] ? value.last : null
    for (const lesson of Object.values(lessons)) {
      const id = lesson.id
      if (value.completed?.[id] === true) profile.completed[id] = true
      if (typeof value.notes?.[id] === 'string') profile.notes[id] = value.notes[id]
      const quiz = readQuiz(value.quizzes?.[id], id, current === null)
      if (current === null && replacedItems[id] && quiz) {
        // The stored integers refer to the old wording and option order.
        profile.previousQuizzes[id] = quiz
        const carried = emptyQuiz()
        for (const [index, answer] of Object.entries(quiz.answers)) {
          if (!replacedItems[id][Number(index)]) carried.answers[Number(index)] = answer
        }
        profile.quizzes[id] = carried
      } else if (quiz) {
        profile.quizzes[id] = quiz
      }
      const previous = readQuiz(value.previousQuizzes?.[id], id, true)
      if (previous) profile.previousQuizzes[id] = previous
      const decision = readDecision(value.decisions?.[id], id)
      if (decision) profile.decisions[id] = decision
      const exercise = lesson.workshop?.dilemma
      const saved = exercise && value.practice?.[exercise.id]
      if (exercise && isRecord(saved) && typeof saved.reasoning === 'string') {
        const submitted = saved.submitted === true && !!saved.reasoning.trim()
        const choice = saved.choice
        profile.practice[exercise.id] = {
          reasoning: saved.reasoning,
          first: typeof saved.first === 'string' ? saved.first : '',
          submitted,
          choice: submitted && typeof choice === 'number' && Number.isInteger(choice) &&
            choice >= 0 && choice < exercise.options.length ? choice : null,
        }
      }
    }
    profile.diagnostics = hydrateDiagnostics(value.diagnostics, profile.quizzes, profile.practice)
    if (isRecord(value.reviews)) {
      for (const id of cardIds) {
        const record = readReviewRecord(value.reviews[id])
        if (record) profile.reviews[id] = record
      }
    }
    for (const part of parts) {
      const saved = value.partRecords?.[part.id]
      if (!isRecord(saved)) continue
      const record: PartWriting = { mode: saved.mode === 'summary' ? 'summary' : 'adr' }
      for (const mode of ['adr', 'summary'] as const) {
        if (isRecord(saved[mode])) record[mode] = sanitizePartRecordDraft(saved[mode])
      }
      profile.partRecords[part.id] = record
    }
    return profile
  } catch {
    return state
  }
}
state = fromStorage()
window.addEventListener('storage', (event) => {
  if (event.key !== key && event.key !== previousKey && event.key !== null) return
  if (location.protocol === 'file:' && event.storageArea === localStorage &&
      (event.key === null || (event.key === key && event.newValue === null))) {
    try { sessionStorage.removeItem(key) } catch { /* Session storage is optional. */ }
  }
  state = fromStorage()
  listeners.forEach((fn) => fn())
})
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
export const useProfile = () => useSyncExternalStore(subscribe, () => state)
export const hasStorageFailure = () => storageUnavailable
function change(edit: (value: Profile) => void | boolean) {
  const next = structuredClone(storageUnavailable ? state : fromStorage())
  if (edit(next) === false) return false
  next.revision = Math.max(Date.now(), next.revision + 1)
  state = next
  const snapshot = JSON.stringify(state)
  try {
    localStorage.setItem(key, snapshot)
    storageUnavailable = false
  } catch {
    storageUnavailable = true
  }
  if (location.protocol === 'file:') {
    try { sessionStorage.setItem(key, snapshot) } catch { /* localStorage holds the durable copy. */ }
  }
  listeners.forEach((fn) => fn())
  return true
}
export function useReviewQueue() {
  const { reviews } = useProfile()
  const today = useReviewDay()
  return listReviewItems(cardIds, reviews, today)
}
export function previewReviewInterval(id: string, grade: ReviewGrade) {
  return applyReviewGrade(state.reviews[id], grade, localReviewDay()).interval
}
export function rateReviewCard(id: string, grade: ReviewGrade, expectedKind: ReviewItem['kind']) {
  if (grade !== 0 && grade !== 3 && grade !== 5) return
  change(s => {
    const today = localReviewDay()
    const head = listReviewItems(cardIds, s.reviews, today)[0]
    if (head?.id !== id || head.kind !== expectedKind) return false
    s.reviews[id] = applyReviewGrade(s.reviews[id], grade, today, s.revision + 1)
  })
}
export function setPartRecordMode(part: string, mode: PartRecordMode) {
  change(s => {
    const record = (s.partRecords[part] ??= { mode: 'adr' })
    record.mode = mode
  })
}
export function editPartRecord(part: string, mode: PartRecordMode, before: PartRecordDraft, after: PartRecordDraft) {
  change(s => {
    const record = (s.partRecords[part] ??= { mode })
    const draft = (record[mode] ??= emptyPartRecordDraft())
    for (const key of Object.keys(before) as (keyof PartRecordDraft)[]) {
      if (after[key] !== before[key]) draft[key] = after[key]
    }
  })
}
export const toggleChapter = (id: number) =>
  change((s) => {
    s.completed[id] = !s.completed[id]
  })
export const rememberChapter = (id: number) => {
  if (state.last !== id)
    change((s) => {
      s.last = id
    })
}
export const updateNote = (id: number, text: string) =>
  change((s) => {
    s.notes[id] = text
  })
export const switchTheme = () =>
  change((s) => {
    s.dark = !s.dark
  })
export const setLanguage = (language: Language) =>
  change((profile) => {
    profile.language = language
  })
export function answerQuestion(id: number, question: number, answer: number) {
  const questions = lessons[id].quiz
  if (!questions[question]?.options[answer]) return
  change((s) => {
    if (!canSeeChoices(id, s.decisions[id]?.submitted.length)) return
    const quiz = (s.quizzes[id] ??= emptyQuiz())
    if (quiz.answers[question] !== undefined) return
    quiz.answers[question] = answer
    recordChoice(s.diagnostics, quizItemId(id, question), answer)
    if (Object.keys(quiz.answers).length === questions.length) {
      quiz.latest = questions.filter((q, i) => quiz.answers[i] === q.correct).length
      quiz.best = Math.max(quiz.best ?? 0, quiz.latest)
      quiz.attempts++
    }
  })
}
export const retakeQuiz = (id: number) =>
  change((s) => {
    if (s.quizzes[id]) s.quizzes[id].answers = {}
    const decision = s.decisions[id]
    if (decision) s.decisions[id] = { ...emptyDecision(), first: decision.first }
  })

export function canSeeChoices(id: number, submitted = 0) {
  const exercise = lessons[id].decision
  return !exercise || submitted === exercise.steps.length
}

export function canReviewQuizItem(id: number, decision?: DecisionRecord) {
  // A chapter retake keeps the original written commitment. The notebook only reopens previously attempted items.
  return canSeeChoices(id, Math.max(decision?.submitted.length ?? 0, decision?.first.length ?? 0))
}

export function answerDiagnostic(id: DiagnosticItemId, choice: number, reasoning?: string): boolean {
  const item = findDiagnosticItem(id)
  if (!item) return false
  return change(s => {
    if (!s.diagnostics[id]?.misses) return false
    if (item.kind === 'quiz' && !canReviewQuizItem(item.chapter, s.decisions[item.chapter])) return false
    if (item.kind === 'workshop' && !reasoning?.trim()) return false
    return recordChoice(s.diagnostics, id, choice)
  })
}

export function writeDecision(id: number, step: number, text: string) {
  if (!lessons[id].decision?.steps[step]) return
  change((s) => {
    const record = (s.decisions[id] ??= emptyDecision())
    if (record.submitted.length === step) record.draft = text
  })
}

export function submitDecision(id: number, step: number) {
  if (!lessons[id].decision?.steps[step]) return
  change((s) => {
    const record = s.decisions[id]
    if (!record || step !== record.submitted.length || !record.draft.trim()) return
    record.submitted.push(record.draft)
    record.first[step] ??= record.draft
    record.draft = ''
  })
}

export function checkCriterion(id: number, step: number, criterion: number, checked: boolean) {
  if (!lessons[id].decision?.steps[step]?.rubric[criterion]) return
  change((s) => {
    const record = s.decisions[id]
    if (!record || !canSeeChoices(id, record.submitted.length)) return
    record.checked[step] ??= []
    record.checked[step][criterion] = checked
  })
}

type PracticeAction =
  | { type: 'write'; text: string }
  | { type: 'submit' }
  | { type: 'choose'; choice: number }
  | { type: 'retry' }

export function answerPractice(id: number, action: PracticeAction) {
  const exercise = lessons[id]?.workshop?.dilemma
  if (!exercise) return
  change((profile) => {
    const record = (profile.practice[exercise.id] ??= emptyPractice())
    switch (action.type) {
      case 'write':
        if (!record.submitted) record.reasoning = action.text
        break
      case 'submit':
        if (record.reasoning.trim()) {
          record.submitted = true
          if (!record.first) record.first = record.reasoning
        }
        break
      case 'choose':
        if (record.submitted && record.choice === null && Number.isInteger(action.choice) &&
            action.choice >= 0 && action.choice < exercise.options.length) {
          record.choice = action.choice
          recordChoice(profile.diagnostics, workshopItemId(exercise.id), action.choice)
        }
        break
      case 'retry':
        if (record.choice !== null) profile.practice[exercise.id] = { ...emptyPractice(), first: record.first }
        break
    }
  })
}
