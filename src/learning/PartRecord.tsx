import { X } from 'lucide-react'
import type { Part } from '../book'
import type { Language } from '../language'
import { getCourse } from '../localizedCourse'
import { Dialog } from '../StudyTools'
import { hasPartRecordContent, partRecordFilename, partRecordMarkdown, type PartRecordDraft, type PartRecordMode } from './partRecord'
import './partRecord.css'

export interface PartRecordDrawerProps {
  part: Part
  language: Language
  mode: PartRecordMode
  draft: PartRecordDraft
  onModeChange: (mode: PartRecordMode) => void
  onChange: (draft: PartRecordDraft) => void
  onClose: () => void
  triggerChapterId?: number
  storageAvailable: boolean
}

const prompts: Record<string, [string, string]> = {
  I: ['Where does domain complexity justify a richer model, and where would a simpler approach suffice?', '哪里值得用丰富领域模型应对业务复杂性，哪里采用简单方案就足够？'],
  II: ['When two contexts exchange a business fact, what should happen if delivery is delayed or repeated?', '两个上下文传递业务事实时，消息延迟或重复送达应当怎样处理？'],
  III: ['Which rule must hold when a change commits? Who enforces it, and who needs to hear about the outcome?', '提交一次业务变更时，哪条规则必须成立？由谁保证？谁需要知道变更结果？'],
  IV: ['How do CQRS, reporting choices or application services affect consistency and operational cost?', 'CQRS、报表方案或应用服务会如何影响一致性与运维成本？'],
}

export function PartRecordDrawer({ part, language, mode, draft, onModeChange, onChange, onClose, triggerChapterId, storageAvailable }: PartRecordDrawerProps) {
  const zh = language === 'zh-CN'
  const t = (en: string, cn: string) => zh ? cn : en
  const partChapters = getCourse(language).chapters.filter(chapter => chapter.part === part.id)
  const suggested = partChapters.find(chapter => chapter.id === triggerChapterId)
  const update = (key: keyof PartRecordDraft, value: string) => onChange({ ...draft, [key]: value })
  const addChapter = (id: string) => {
    const chapter = partChapters.find(item => String(item.id) === id)
    if (!chapter) return
    const reference = zh
      ? `第 ${chapter.id} 章：${chapter.title}（第 ${chapter.start}–${chapter.end} 页）`
      : `Chapter ${chapter.id}: ${chapter.title} (pp. ${chapter.start}–${chapter.end})`
    update('reference', draft.reference ? `${draft.reference}\n${reference}` : reference)
  }
  const download = () => {
    const blob = new Blob([partRecordMarkdown(part, mode, draft, language)], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = partRecordFilename(part, mode)
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const field = (key: keyof PartRecordDraft, label: string, placeholder: string) => (
    <label className="part-record-field" key={key}>
      <span>{label}</span>
      <textarea value={draft[key]} onChange={event => update(key, event.target.value)} placeholder={placeholder} rows={3} />
    </label>
  )
  const prompt = prompts[part.id] ?? ['', '']
  const title = t('Project record', '项目实践记录')
  return (
    <Dialog close={onClose} label={`${title}: ${part.title}`} variant="part-record-dialog">
      <header className="dialog-head part-record-head">
        <div><p>{zh ? `第 ${part.id} 部分` : `Part ${part.id}`}</p><h2>{title}</h2><span>{part.title}</span></div>
        <button className="part-record-close" type="button" onClick={onClose} aria-label={t('Close', '关闭')}><X size={20} /></button>
      </header>
      <div className="part-record-body">
        <div className="part-record-modes" role="group" aria-label={t('Record type', '记录类型')}>
          <button type="button" aria-pressed={mode === 'adr'} onClick={() => onModeChange('adr')}>{t('Decision record (ADR)', '架构决策记录 (ADR)')}</button>
          <button type="button" aria-pressed={mode === 'summary'} onClick={() => onModeChange('summary')}>{t('Study summary', '学习总结')}</button>
        </div>
        <p className="part-record-prompt">{prompt[zh ? 1 : 0]}</p>
        <label className="part-record-field">
          <span>{t('Add a chapter reference', '添加章节引用')}</span>
          <select value="" onChange={event => addChapter(event.target.value)}>
            <option value="">{suggested ? t(`Suggested: chapter ${suggested.id}`, `建议：第 ${suggested.id} 章`) : t('Choose a chapter (optional)', '选择章节（可选）')}</option>
            {partChapters.map(chapter => <option key={chapter.id} value={chapter.id}>{chapter.id}. {chapter.title}</option>)}
          </select>
        </label>
        {field('reference', t('Chapter or pattern', '章节或模式'), t('Add a reference or name a pattern', '添加引用或填写模式名称'))}
        {mode === 'adr' ? <>
          {field('context', t('Project and context', '项目与背景'), t('What situation and constraints are you working with?', '你正在面对什么情境和约束？'))}
          {field('alternatives', t('Options considered', '考虑过的方案'), t('What alternatives did you consider?', '你考虑过哪些备选方案？'))}
          {field('decision', t('Decision and rationale', '决策与理由'), t('What did you decide, and why?', '你决定怎么做，为什么？'))}
          {field('consequences', t('Consequences and validation', '影响与验证'), t('What trade-offs follow? How will you check the result?', '有什么取舍？你将如何验证结果？'))}
        </> : <>
          {field('concepts', t('Concepts applied', '应用的概念'), t('Which concepts could you apply, and where?', '你会在哪里应用哪些概念？'))}
          {field('nextAction', t('Practical next action', '下一步实践'), t('What concrete step will you take next?', '接下来你会采取什么具体行动？'))}
        </>}
      </div>
      <footer className="part-record-footer">
        <span role="status">
          {storageAvailable
            ? t('Drafts are saved on this device', '草稿保存在此设备')
            : t('This tab holds your draft. Download a copy to keep it.', '草稿暂存在当前标签页。请下载副本以保留记录。')}
        </span>
        <button type="button" onClick={download} disabled={!hasPartRecordContent(mode, draft)}>
          {t('Download Markdown', '下载 Markdown')}
        </button>
      </footer>
    </Dialog>
  )
}
