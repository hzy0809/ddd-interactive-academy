import { chapterLink, refactoringChapters, type WorkbenchId } from './book'
import { useLanguage } from './language'
import { useCourse } from './localizedCourse'
import type { OpenSource } from './StudyTools'
import { RefactoringTheatre } from './workbench/RefactoringTheatre'
import { StormingSandbox } from './workbench/StormingSandbox'

export function Workbench({ id, chapter, onSource }: {
  id: WorkbenchId
  chapter?: number
  onSource: OpenSource
}) {
  const { t } = useLanguage()
  const { labs, chapterById } = useCourse()
  const lab = labs.find(item => item.key === id)!
  const Heading = chapter ? 'h2' : 'h1'
  const scenario = refactoringChapters.find(item => item.id === chapter)?.scenario ?? 'rich-model'
  return (
    <section className={chapter ? 'chapter-workbench' : 'page-frame workbench-page'}>
      <header className="workbench-heading">
        <Heading>{lab.title}</Heading>
        {!chapter && (
          <nav className="workbench-chapters" aria-label={t('Related chapters', '关联章节')}>
            <span>{t('Related chapters', '关联章节')}</span>
            {lab.chapters.map(id => (
              <a key={id} href={chapterLink(id)} title={chapterById(id).title}
                aria-label={t('Chapter ' + id + ' · ', '第 ' + id + ' 章 · ') + chapterById(id).title}>
                {id}
              </a>
            ))}
          </nav>
        )}
      </header>
      <div className="workbench-activity">
        {id === 'refactoring'
          ? <RefactoringTheatre initialScenario={scenario} onSource={onSource} />
          : <StormingSandbox onSource={onSource} />}
      </div>
    </section>
  )
}
