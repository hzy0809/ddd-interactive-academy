import { chapterById, chapters, labs, lessons, parts, zeroPad, type Chapter, type LabKey, type Part } from './book'
import type { AppliedDilemma, ComparisonTable, DecisionStep, Lesson, WorkedExample } from './course'
import { useLanguage, type Language } from './language'

interface LessonTranslation {
  title: string
  outline: string[]
  subtitle: string
  problem: string
  solution: string
  tradeoff: string
  sections: { title: string; text: string }[]
  takeaways: string[]
  diagram: { title: string; nodes: { label: string; detail: string }[]; edges: string[] }
  code: { title: string; origin: string; before: string; after: string; annotations: string[] }
  quiz: { prompt: string; options: string[]; explanation: string }[]
  decision?: { steps: DecisionStep[] }
  workshop?: {
    tables: Pick<ComparisonTable, 'title' | 'columns' | 'rows'>[]
    examples: Pick<WorkedExample, 'title' | 'steps' | 'formula'>[]
    dilemma: Pick<AppliedDilemma, 'prompt' | 'options' | 'explanation'>
  }
  terms: { term: string; definition: string }[]
}

const files = import.meta.glob<LessonTranslation>('./locales/zh-CN/chapters/*.json', {
  eager: true,
  import: 'default',
})
const zhParts: Record<string, string> = {
  I: '领域驱动设计的原则与实践',
  II: '战略模式：限界上下文之间的通信',
  III: '战术模式：创建有效的领域模型',
  IV: '构建有效应用的设计模式',
}
const zhLabs = {
  mapping: {
    title: '子域与上下文映射',
    short: '上下文映射',
    description: '为拍卖平台的业务能力归类，再为两个团队选择集成方式。',
  },
  aggregate: {
    title: '聚合边界实验',
    short: '聚合边界',
    description: '分别通过子对象和拍卖聚合根提交同一笔出价，观察结果。',
  },
  flow: {
    title: 'CQRS 与事件溯源',
    short: '事件流',
    description: '追踪一次充值，观察业务意图如何变成已提交的事件，以及余额何时更新。',
  },
  refactoring: {
    title: '渐进式代码重构剧场',
    short: '代码重构剧场',
    description: '逐步比较代码，用同一业务场景检验每一次设计变更。',
  },
  storming: {
    title: '限界上下文与事件风暴沙盘',
    short: '事件风暴沙盘',
    description: '排列 eBidder 的模型卡片，选择集成契约，检验跨边界协作的后果。',
  },
}

// Only prose is translated. Navigation, answer keys, citations, and C# code
// always come from the same source as the English lesson.
function translatedLesson(lesson: Lesson, zh: LessonTranslation): Lesson {
  const translated = zh.workshop
  const workshop = lesson.workshop
  return {
    ...lesson,
    subtitle: zh.subtitle,
    problem: { ...lesson.problem, text: zh.problem },
    solution: { ...lesson.solution, text: zh.solution },
    tradeoff: { ...lesson.tradeoff, text: zh.tradeoff },
    sections: lesson.sections.map((section, i) => ({ ...section, ...zh.sections[i] })),
    takeaways: lesson.takeaways.map((item, i) => ({ ...item, text: zh.takeaways[i] })),
    diagram: {
      ...lesson.diagram,
      title: zh.diagram.title,
      nodes: lesson.diagram.nodes.map((node, i) => ({ ...node, ...zh.diagram.nodes[i] })),
      edges: lesson.diagram.edges.map((edge, i) => ({ ...edge, label: zh.diagram.edges[i] })),
    },
    code: {
      ...lesson.code,
      title: zh.code.title,
      origin: zh.code.origin,
      before: { ...lesson.code.before, label: zh.code.before },
      after: { ...lesson.code.after, label: zh.code.after },
      annotations: lesson.code.annotations.map((note, i) => ({ ...note, text: zh.code.annotations[i] })),
    },
    quiz: lesson.quiz.map((question, i) => ({ ...question, ...zh.quiz[i] })),
    decision: lesson.decision && zh.decision ? { ...lesson.decision, steps: zh.decision.steps } : undefined,
    workshop: workshop && translated ? {
      tables: workshop.tables.map((table, i) => ({ ...table, ...translated.tables[i] })),
      examples: workshop.examples.map((example, i) => ({ ...example, ...translated.examples[i] })),
      dilemma: { ...workshop.dilemma, ...translated.dilemma },
    } : undefined,
    terms: lesson.terms.map((term, i) => ({ ...term, ...zh.terms[i] })),
  }
}

interface CourseView {
  parts: Part[]
  chapters: Chapter[]
  lessons: Record<number, Lesson>
  labs: ReadonlyArray<{
    key: LabKey
    title: string
    short: string
    description: string
    home: number
    chapters: readonly number[]
  }>
  chapterById: (id: number) => Chapter
}
function courseView(
  parts: Part[],
  chapters: Chapter[],
  lessons: Record<number, Lesson>,
  labs: CourseView['labs'],
): CourseView {
  return { parts, chapters, lessons, labs, chapterById: (id) => chapterById(id, chapters) }
}
const en = courseView(parts, chapters, lessons, labs)
const translatedLessons: Record<number, Lesson> = {}
const translatedChapters = chapters.map((chapter) => {
  const file = zeroPad(chapter.id) + '.json'
  const zh = files['./locales/zh-CN/chapters/' + file]
  translatedLessons[chapter.id] = translatedLesson(lessons[chapter.id], zh)
  return {
    ...chapter,
    title: zh.title,
    outline: chapter.outline.map((row, i) => ({ ...row, title: zh.outline[i], sourceTitle: row.title })),
  }
})
const zh = courseView(
  parts.map((part) => ({ ...part, title: zhParts[part.id] })),
  translatedChapters,
  translatedLessons,
  labs.map((lab) => ({ ...lab, ...zhLabs[lab.key] })),
)
export const getCourse = (language: Language) => language === 'zh-CN' ? zh : en
export const useCourse = () => getCourse(useLanguage().language)
