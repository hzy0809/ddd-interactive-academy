import { useId, useState } from 'react'
import { ArrowLeft, ArrowRight, Play, StepForward } from 'lucide-react'
import { Sources } from '../Labs'
import { useLanguage } from '../language'
import {
  diffSnapshots,
  theatreScenarios,
  type TheatreOutcome,
  type TheatreScenario,
  type TheatreScenarioId,
  type TheatreStage,
} from './theatreData'
import './theatre.css'

type Props = {
  initialScenario: TheatreScenarioId
  onSource: (page: number) => void
}

const scenarioIds: readonly TheatreScenarioId[] = ['rich-model', 'aggregate', 'domain-events', 'cqrs']

function CodeComparison({ previous, current }: { previous?: TheatreStage; current: TheatreStage }) {
  const { t } = useLanguage()
  const caption = useId()
  const lines = diffSnapshots(previous?.code ?? null, current.code)
  return (
    <figure className="theatre-code">
      <figcaption id={caption}>
        <span>{previous
          ? t(`Diff from ${previous.title[0]}`, `与「${previous.title[1]}」的差异`)
          : t('Baseline snapshot', '基线快照')}</span>
        <span className="theatre-code-language">{t('Adapted C#‑style pseudocode', '改编的 C# 风格伪代码')}</span>
      </figcaption>
      <div className="theatre-code-scroll" tabIndex={0} role="region" aria-labelledby={caption}>
        <div className="theatre-lines">
          {lines.map((line) => (
            <div
              key={`${line.before ?? ''}/${line.after ?? ''}`}
              className="theatre-line"
              data-diff={line.kind}
              data-line-before={line.before}
              data-line-after={line.after}
            >
              {previous && <span aria-hidden="true">{line.before}</span>}
              <span aria-hidden="true">{line.after}</span>
              <span className="theatre-diff-mark" aria-hidden="true">{line.kind === 'add' ? '+' : line.kind === 'remove' ? '−' : ''}</span>
              {line.kind !== 'context' && <span className="lab-visually-hidden">{line.kind === 'add' ? t('Added', '新增') : t('Removed', '删除')}{' '}</span>}
              <code>{line.text}</code>
            </div>
          ))}
        </div>
      </div>
      {previous && <div className="theatre-code-legend">
        <span><strong aria-hidden="true">+</strong> {t('Added', '新增')}</span>
        <span><strong aria-hidden="true">−</strong> {t('Removed', '删除')}</span>
        <span>{t('Unmarked lines are unchanged.', '无标记的行保持原样。')}</span>
      </div>}
    </figure>
  )
}

function Outcome({ position, result, compare }: {
  position: 'previous' | 'current'
  result: TheatreOutcome
  compare?: TheatreOutcome
}) {
  const { t } = useLanguage()
  return (
    <section className="theatre-outcome" data-outcome={position}>
      <h5>{position === 'previous' ? t('Previous step', '上一步') : t('Current step', '当前步骤')}</h5>
      <dl>
        {result.metrics.map((metric, index) => (
          <div key={metric.id} data-metric={metric.id}>
            <dt>{t(...metric.label)}</dt>
            <dd data-changed={compare?.metrics[index].value[0] !== metric.value[0] && Boolean(compare)}>{t(...metric.value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function StageWorkspace({ scenario, onSource }: { scenario: TheatreScenario; onSource: Props['onSource'] }) {
  const { t } = useLanguage()
  const [step, setStep] = useState(0)
  const [caseId, setCaseId] = useState(scenario.cases[0].id)
  const [run, setRun] = useState<'ready' | 'ran' | 'advanced'>('ready')
  const selectId = useId()
  const promptId = useId()
  const behaviorTitle = useId()
  const selectedCase = scenario.cases.find((item) => item.id === caseId) ?? scenario.cases[0]
  const current = scenario.stages[step]
  const previous = scenario.stages[step - 1]
  const result = run === 'ready' ? null : current.run(caseId, run === 'advanced')
  const previousResult = run === 'ready' ? undefined : previous?.run(caseId, false)

  function moveTo(index: number) {
    if (index === step || index < 0 || index >= scenario.stages.length) return
    setStep(index)
    setRun('ready')
  }

  return (
    <>
      <div className="theatre-example">
        <h3>{t(...scenario.example)}</h3>
        <p>{t(...scenario.rule)}</p>
      </div>
      <ol className="theatre-steps" aria-label={t('Refactoring steps', '重构步骤')}>
        {scenario.stages.map((stage, index) => (
          <li key={stage.title[0]}>
            <button type="button" aria-current={step === index ? 'step' : undefined} data-stage={index} onClick={() => moveTo(index)}>
              <span className="theatre-step-number">{index + 1}</span>
              <span>{t(...stage.title)}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="theatre-stage">
        <div className="theatre-stage-head">
          <h4>{t(...current.title)}</h4>
          <div className="theatre-navigation">
            <button type="button" className="lab-btn" disabled={step === 0} onClick={() => moveTo(step - 1)}>
              <ArrowLeft size={15} aria-hidden="true" /> {t('Previous step', '上一步')}
            </button>
            <button type="button" className="lab-btn" disabled={step === scenario.stages.length - 1} onClick={() => moveTo(step + 1)}>
              {t('Next step', '下一步')} <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
        <dl className="theatre-stage-notes">
          <div>
            <dt>{t('Smell', '代码症状')}</dt>
            <dd>{t(...current.smell)}</dd>
          </div>
          <div>
            <dt>{t('Purpose', '目的')}</dt>
            <dd>{t(...current.purpose)}</dd>
          </div>
          <div>
            <dt>{t('Cost', '代价')}</dt>
            <dd>{t(...current.cost)}</dd>
          </div>
        </dl>
        <Sources pages={current.pages} onSource={onSource} />
      </div>
      <div className="theatre-workspace">
        <CodeComparison key={step} current={current} previous={previous} />
        <section className="theatre-behavior" aria-labelledby={behaviorTitle}>
          <header>
            <h4 id={behaviorTitle}>{t('Behavior check', '行为验证')}</h4>
            <p>{t(
              'Run the built-in TypeScript model from the same starting state for each step.',
              '每一步都从相同的起始状态运行内置 TypeScript 模型。',
            )}</p>
          </header>
          <div className="theatre-fixture">
            <label htmlFor={selectId}>{t('Behavior case', '行为测试用例')}</label>
            <select
              id={selectId}
              aria-describedby={promptId}
              value={caseId}
              onChange={(event) => {
                setCaseId(event.target.value)
                setRun('ready')
              }}
            >
              {scenario.cases.map((testCase) => <option key={testCase.id} value={testCase.id}>{t(...testCase.title)}</option>)}
            </select>
            <p id={promptId}>{t(...selectedCase.question)}</p>
          </div>
          <div className="theatre-run-controls">
            <button className="lab-btn lab-primary" type="button" onClick={() => setRun('ran')}>
              <Play size={14} aria-hidden="true" /> {t('Run case', '运行用例')}
            </button>
            {(result?.pendingProjection || run === 'advanced') && (
              <button
                className="lab-btn"
                type="button"
                aria-disabled={run === 'advanced'}
                onClick={() => {
                  if (run === 'ran') setRun('advanced')
                }}
              >
                <StepForward size={15} aria-hidden="true" /> {t('Advance projection', '处理投影更新')}
              </button>
            )}
          </div>
          <div className="theatre-outcomes" aria-live="polite" aria-atomic="true">
            {previousResult && <Outcome position="previous" result={previousResult} />}
            {result && <Outcome position="current" result={result} compare={previousResult} />}
          </div>
        </section>
      </div>
    </>
  )
}

function Theatre({ initialScenario, onSource }: Props) {
  const { t } = useLanguage()
  const [scenario, setScenario] = useState(initialScenario)
  return (
    <div className="academy-lab refactoring-theatre">
      <div className="lab-segments theatre-scenarios" role="group" aria-label={t('Refactoring scenario', '重构场景')}>
        {scenarioIds.map((id) => (
          <button type="button" key={id} data-scenario={id} aria-pressed={id === scenario} onClick={() => setScenario(id)}>
            {t(...theatreScenarios[id].title)}
          </button>
        ))}
      </div>
      <StageWorkspace key={scenario} scenario={theatreScenarios[scenario]} onSource={onSource} />
    </div>
  )
}

export function RefactoringTheatre(props: Props) {
  return <Theatre key={props.initialScenario} {...props} />
}
