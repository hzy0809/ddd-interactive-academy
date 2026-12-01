/** All content references use the printed book page, including cross-chapter examples. */
export interface Passage {
  text: string
  p: number
}
export interface DiagramNode {
  id: string
  label: string
  detail: string
  p: number
}
export interface CodePanel {
  label: string
  code: string
  p: number
}
export interface Question {
  prompt: string
  options: string[]
  correct: number
  explanation: string
  p: number
  dilemma?: boolean
}
export interface DecisionStep {
  prompt: string
  rubric: string[]
}
export interface DecisionExercise {
  steps: DecisionStep[]
  pages: number[]
}
export interface ComparisonTable {
  title: string
  columns: string[]
  rows: string[][]
  pages: number[]
  sourceTable?: string
}
export interface WorkedExample {
  title: string
  steps: string[]
  formula?: string
  code?: string
  listings?: string[]
  pages: number[]
}
export interface AppliedDilemma {
  id: string
  prompt: string
  options: string[]
  correct: number
  explanation: string
  pages: number[]
}
export interface LessonWorkshop {
  tables: ComparisonTable[]
  examples: WorkedExample[]
  dilemma: AppliedDilemma
}
export interface Lesson {
  id: number
  subtitle: string
  problem: Passage
  solution: Passage
  tradeoff: Passage
  sections: (Passage & {
    title: string
    related?: { chapter: number; tab: 'quiz' | 'lab' | 'lesson' }
  })[]
  takeaways: Passage[]
  diagram: {
    title: string
    p: number
    nodes: DiagramNode[]
    edges: { from: string; to: string; label: string }[]
  }
  code: {
    title: string
    origin: string
    before: CodePanel
    after: CodePanel
    annotations: { side: 'before' | 'after'; line: number; text: string; p: number }[]
  }
  quiz: Question[]
  decision?: DecisionExercise
  workshop?: LessonWorkshop
  terms: { term: string; definition: string; p: number }[]
}
