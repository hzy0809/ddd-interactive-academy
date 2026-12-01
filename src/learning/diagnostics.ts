import { chapters, lessons, parts } from '../book'

export type DiagnosticItemId = `quiz:${number}:${number}` | `workshop:${string}`
export interface DiagnosticRecord {
  latestChoice: number
  misses: number
}
export type DiagnosticRecords = Partial<Record<DiagnosticItemId, DiagnosticRecord>>

interface ItemMetadata {
  id: DiagnosticItemId
  chapter: number
  part: string
  correct: number
  optionCount: number
}
export type DiagnosticItem = ItemMetadata & (
  | { kind: 'quiz'; questionIndex: number }
  | { kind: 'workshop'; dilemmaId: string }
)

export const quizItemId = (chapter: number, index: number): DiagnosticItemId => `quiz:${chapter}:${index}`
export const workshopItemId = (dilemmaId: string): DiagnosticItemId => `workshop:${dilemmaId}`

const items: DiagnosticItem[] = chapters.flatMap(({ id: chapter, part }) => {
  const lesson = lessons[chapter]
  const catalog: DiagnosticItem[] = lesson.quiz.map((question, questionIndex) => ({
    id: quizItemId(chapter, questionIndex), chapter, part, kind: 'quiz', questionIndex,
    correct: question.correct, optionCount: question.options.length,
  }))
  const dilemma = lesson.workshop?.dilemma
  if (dilemma) catalog.push({
    id: workshopItemId(dilemma.id), chapter, part, kind: 'workshop', dilemmaId: dilemma.id,
    correct: dilemma.correct, optionCount: dilemma.options.length,
  })
  return catalog
})
const itemsById = new Map<string, DiagnosticItem>(items.map(item => [item.id, item]))

export const findDiagnosticItem = (id: string): Readonly<DiagnosticItem> | undefined => itemsById.get(id)

function validChoice(item: ItemMetadata, choice: unknown): choice is number {
  return typeof choice === 'number' && Number.isInteger(choice) && choice >= 0 && choice < item.optionCount
}

export function recordChoice(records: DiagnosticRecords, id: string, choice: number): boolean {
  const item = findDiagnosticItem(id)
  if (!item || !validChoice(item, choice)) return false
  const misses = records[item.id]?.misses ?? 0
  records[item.id] = {
    latestChoice: choice,
    misses: Math.min(Number.MAX_SAFE_INTEGER, misses + (choice === item.correct ? 0 : 1)),
  }
  return true
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

type CurrentQuizzes = Readonly<Record<number, { answers: Readonly<Record<number, number>> }>>
type CurrentWorkshops = Readonly<Record<string, { submitted: boolean; choice: number | null }>>

/** Use only the current selections after the progress store has separated previous-edition answers. */
export function hydrateDiagnostics(saved: unknown, quizzes: CurrentQuizzes, practice: CurrentWorkshops): DiagnosticRecords {
  const records: DiagnosticRecords = {}
  const savedRecords = isRecord(saved) ? saved : {}
  for (const item of items) {
    const row = savedRecords[item.id]
    if (isRecord(row) && validChoice(item, row.latestChoice)) {
      const misses = typeof row.misses === 'number' && Number.isSafeInteger(row.misses) && row.misses >= 0 ? row.misses : 0
      records[item.id] = { latestChoice: row.latestChoice, misses: Math.max(misses, row.latestChoice === item.correct ? 0 : 1) }
      continue
    }
    const workshop = item.kind === 'workshop' ? practice[item.dilemmaId] : undefined
    const choice = item.kind === 'quiz' ? quizzes[item.chapter]?.answers[item.questionIndex] :
      workshop?.submitted === true ? workshop.choice : undefined
    if (validChoice(item, choice)) recordChoice(records, item.id, choice)
  }
  return records
}

export function summarizeMastery(records: DiagnosticRecords) {
  return parts.map(({ id: part }) => {
    let correct = 0
    let attempted = 0
    let total = 0
    for (const item of items) {
      if (item.part !== part) continue
      total++
      const choice = records[item.id]?.latestChoice
      if (!validChoice(item, choice)) continue
      attempted++
      if (choice === item.correct) correct++
    }
    return { part, correct, attempted, total, accuracy: attempted === 0 ? null : correct / attempted }
  })
}

export function listMisses(records: DiagnosticRecords) {
  return items.flatMap(item => {
    const record = records[item.id]
    return record && record.misses > 0 ? [{ item, record, reviewed: record.latestChoice === item.correct }] : []
  })
}
