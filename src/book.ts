import book from 'virtual:academy-book'
import type { Lesson } from './course'
import type { Language } from './language'

export interface OutlineEntry {
  title: string
  sourceTitle?: string
  level: number
  p: number
  headingP?: number
}
export interface Chapter {
  id: number
  title: string
  part: string
  start: number
  end: number
  minutes: number
  outline: OutlineEntry[]
}
export interface Part {
  id: string
  title: string
}
export type SourceBlock =
  | { kind: 'prose'; en: string; zh: string }
  | { kind: 'code' | 'literal'; en: string }
export interface Page {
  pdf: number
  chapter: number
  blocks: SourceBlock[]
}
export interface Book {
  hasOriginalPdf: boolean
  parts: Part[]
  chapters: Chapter[]
  pages: Record<number, Page>
}

export const { parts, chapters, pages, hasOriginalPdf } = book
const files = import.meta.glob<Lesson>('./data/chapters/*.json', { import: 'default', eager: true })
export const lessons = Object.fromEntries(
  Object.values(files).map((lesson) => [lesson.id, lesson]),
) as Record<number, Lesson>
export const chapterById = (id: number, list = chapters) => list.find((chapter) => chapter.id === id)!
export const chapterLink = (id: number, tab = 'lesson') =>
  '#/chapter/' + id + (tab === 'lesson' ? '' : '/' + tab)
export const pdfLink = (p: number) =>
  (import.meta.env.DEV
    ? '/ddd/Patterns,Principles%20and%20Practices%20of%20Domain-Driven%20Design.pdf'
    : './book.pdf') +
  '#page=' +
  pages[p].pdf
export const zeroPad = (num: number) => String(num).padStart(2, '0')
export function studyTime(minutes: number, language: Language = 'en') {
  const minuteUnit = language === 'en' ? ' min' : ' 分钟'
  if (minutes < 60) return minutes + minuteUnit
  const duration = Math.floor(minutes / 60) + (language === 'en' ? ' hr' : ' 小时')
  const remainder = minutes % 60
  return remainder ? duration + ' ' + remainder + minuteUnit : duration
}
export const refactoringChapters = [
  { id: 5, scenario: 'rich-model' },
  { id: 18, scenario: 'domain-events' },
  { id: 19, scenario: 'aggregate' },
  { id: 24, scenario: 'cqrs' },
] as const

export const labs = [
  {
    key: 'mapping',
    title: 'Subdomains & context mapping',
    short: 'Context mapping',
    chapters: [3, 6, 7],
    home: 7,
    description: 'Classify auction capabilities and choose how two teams will integrate.',
  },
  {
    key: 'aggregate',
    title: 'Aggregate boundary tester',
    short: 'Aggregate boundaries',
    chapters: [19],
    home: 19,
    description: 'Try the same bid through a child object and through the auction root.',
  },
  {
    key: 'flow',
    title: 'CQRS & event sourcing',
    short: 'Event flow',
    chapters: [22, 24, 26],
    home: 22,
    description: 'Follow a top-up from business intent to a committed event and a visible balance.',
  },
  {
    key: 'refactoring',
    title: 'Multi-Step Refactoring Theatre',
    short: 'Refactoring theatre',
    chapters: refactoringChapters.map(chapter => chapter.id),
    home: 5,
    description: 'Step through a code change, then run the same business case against successive designs.',
  },
  {
    key: 'storming',
    title: 'Bounded Context & Event Storming Sandbox',
    short: 'Event storming sandbox',
    chapters: [2, 3, 6, 7, 19],
    home: 7,
    description: 'Arrange the eBidder model, choose its contracts, and test what happens across your boundaries.',
  },
] as const

export type LabKey = (typeof labs)[number]['key']
export type WorkbenchId = 'refactoring' | 'storming'
export function isWorkbench(key?: string): key is WorkbenchId {
  return key === 'refactoring' || key === 'storming'
}
export function labLink(lab: { key: LabKey; home: number }) {
  return isWorkbench(lab.key) ? '#/workbench/' + lab.key : chapterLink(lab.home, 'lab')
}
