export type ReviewGrade = 0 | 3 | 5
export type ReviewDay = string

export interface ReviewRecord {
  dueOn: ReviewDay
  interval: number
  repetitions: number
  ease: number
  introducedOn: ReviewDay
  reviewedOn: ReviewDay
  reinforce: boolean
  repeatOrder: number
}

export type ReviewRecords = Record<string, ReviewRecord>
export type ReviewItem = { id: string; kind: 'due' | 'new' | 'reinforcement' }

export const dailyNewLimit = 10
const millisecondsPerDay = 86_400_000
const lastCalendarDate = Date.parse('9999-12-31T00:00:00Z')

export function localReviewDay(now = new Date()): ReviewDay {
  const year = String(now.getFullYear()).padStart(4, '0')
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// Schedule with UTC civil dates so a local day stays one day across clock changes.
function addDays(day: ReviewDay, count: number): ReviewDay {
  const time = Date.parse(`${day}T00:00:00Z`) + count * millisecondsPerDay
  return new Date(Math.min(time, lastCalendarDate)).toISOString().slice(0, 10)
}

function isDay(value: unknown): value is ReviewDay {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function isCount(value: unknown, minimum: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum
}

export function readReviewRecord(value: unknown): ReviewRecord | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return
  const { dueOn, interval, repetitions, ease, introducedOn, reviewedOn, reinforce, repeatOrder } =
    value as Record<string, unknown>
  if (!isDay(introducedOn) || !isDay(reviewedOn) || introducedOn > reviewedOn || !isDay(dueOn)) return
  if (!isCount(interval, 1) || !isCount(repetitions, 0) || dueOn !== addDays(reviewedOn, interval)) return
  if (typeof ease !== 'number' || ease < 1.3 || !Number.isSafeInteger(Math.round(ease * 100))) return
  if (typeof reinforce !== 'boolean' || !isCount(repeatOrder, 0)) return
  return { dueOn, interval, repetitions, ease, introducedOn, reviewedOn, reinforce, repeatOrder }
}

export function applyReviewGrade(
  record: ReviewRecord | undefined,
  grade: ReviewGrade,
  today: ReviewDay,
  repeatOrder = (record?.repeatOrder ?? 0) + 1,
): ReviewRecord {
  const reinforce = grade < 4
  // A follow-up can clear or requeue the item without advancing its scheduled repetitions.
  if (record && (record.reviewedOn >= today || record.dueOn > today)) {
    return record.reinforce && record.reviewedOn <= today ? { ...record, reinforce, repeatOrder } : record
  }

  const repetitions = grade < 3 ? 0 : (record?.repetitions ?? 0) + 1
  // Work in hundredths so an exact integer product never rounds up due to floating-point error.
  const currentEase = Math.round((record?.ease ?? 2.5) * 100)
  const daysLeft = (lastCalendarDate - Date.parse(`${today}T00:00:00Z`)) / millisecondsPerDay
  let interval = 1
  if (repetitions === 2) interval = 6
  if (repetitions > 2 && record) interval = Math.ceil(record.interval * currentEase / 100)
  interval = Math.min(interval, Math.max(1, daysLeft))
  // Piotr Wozniak's SM-2 steps 3 and 5: compute the interval, then update ease.
  // https://www.super-memory.com/english/ol/sm2.htm
  const distanceFromPerfect = 5 - grade
  const ease = Math.max(130, currentEase + 10 - distanceFromPerfect * (8 + 2 * distanceFromPerfect)) / 100
  return {
    dueOn: addDays(today, interval),
    interval,
    repetitions,
    ease,
    introducedOn: record?.introducedOn ?? today,
    reviewedOn: today,
    reinforce,
    repeatOrder,
  }
}

export function listReviewItems(ids: readonly string[], records: ReviewRecords, today: ReviewDay): ReviewItem[] {
  const due: ReviewItem[] = []
  const unseen: ReviewItem[] = []
  const followUp: ReviewItem[] = []
  let introducedToday = 0
  for (const id of ids) {
    const record = records[id]
    if (!record) {
      unseen.push({ id, kind: 'new' })
      continue
    }
    if (record.introducedOn === today) introducedToday++
    if (record.reviewedOn < today && record.dueOn <= today) {
      due.push({ id, kind: 'due' })
    } else if (record.reviewedOn <= today && record.reinforce) {
      followUp.push({ id, kind: 'reinforcement' })
    }
  }
  due.sort((a, b) => records[a.id].dueOn.localeCompare(records[b.id].dueOn))
  followUp.sort((a, b) => records[a.id].repeatOrder - records[b.id].repeatOrder)
  return [...due, ...unseen.slice(0, Math.max(0, dailyNewLimit - introducedToday)), ...followUp]
}
