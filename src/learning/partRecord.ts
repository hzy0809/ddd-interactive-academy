import type { Part } from '../book'
import type { Language } from '../language'

export type PartRecordMode = 'adr' | 'summary'
export interface PartRecordDraft {
  reference: string
  context: string
  alternatives: string
  decision: string
  consequences: string
  concepts: string
  nextAction: string
}

export function emptyPartRecordDraft(): PartRecordDraft {
  return { reference: '', context: '', alternatives: '', decision: '', consequences: '', concepts: '', nextAction: '' }
}

// Treat stored profile data as untrusted, preserving user text and line breaks.
export function sanitizePartRecordDraft(value: unknown): PartRecordDraft {
  const result = emptyPartRecordDraft()
  if (!value || typeof value !== 'object' || Array.isArray(value)) return result
  const source = value as Record<string, unknown>
  for (const key of Object.keys(result) as (keyof PartRecordDraft)[]) {
    if (typeof source[key] === 'string') result[key] = source[key] as string
  }
  return result
}

const sections: Record<PartRecordMode, Array<[keyof PartRecordDraft, string, string]>> = {
  adr: [
    ['reference', 'Chapter or pattern', '章节或模式'],
    ['context', 'Project and context', '项目与背景'],
    ['alternatives', 'Options considered', '考虑过的方案'],
    ['decision', 'Decision and rationale', '决策与理由'],
    ['consequences', 'Consequences and validation', '影响与验证'],
  ],
  summary: [
    ['reference', 'Chapter or pattern', '章节或模式'],
    ['concepts', 'Concepts applied', '应用的概念'],
    ['nextAction', 'Practical next action', '下一步实践'],
  ],
}
export function hasPartRecordContent(mode: PartRecordMode, draft: PartRecordDraft): boolean {
  return sections[mode].some(([key]) => draft[key].trim().length > 0)
}
export function partRecordMarkdown(part: Part, mode: PartRecordMode, draft: PartRecordDraft, language: Language): string {
  const zh = language === 'zh-CN'
  const title = mode === 'adr' ? (zh ? '架构决策记录' : 'Architecture decision record') : (zh ? '学习总结' : 'Study summary')
  const partLabel = zh ? `第 ${part.id} 部分` : `Part ${part.id}`
  const lines = [`# ${title} · ${partLabel} — ${part.title}`]
  for (const [key, en, cn] of sections[mode]) {
    const content = draft[key]
    if (content.trim()) lines.push(`## ${zh ? cn : en}\n\n${content}`)
  }
  return lines.join('\n\n') + '\n'
}
export function partRecordFilename(part: Part, mode: PartRecordMode): string {
  const id = part.id.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'part'
  return `ddd-part-${id}-${mode}.md`
}
