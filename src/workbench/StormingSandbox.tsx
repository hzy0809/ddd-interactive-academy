import { useId, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { ArrowRight, Check, CircleHelp, Clock3, GripVertical, RotateCcw, TriangleAlert } from 'lucide-react'
import { Sources } from '../Labs'
import { useLanguage } from '../language'
import {
  blankModel, boundaryFindings, capabilities, capabilityIds, cardIds, cardKinds, cards, classifications,
  downstreamPatterns, feeRules, laneIds, lanes, loadStormingModel, mappingFindings, placementOf, relationChoice,
  saveStormingModel, stormingRelations, type Card, type Finding, type Lane, type Relation, type RelationChoice,
  type StormingModel, type Wording,
} from './stormingModel'
import './storming.css'

interface SandboxProps {
  onSource: (p: number) => void
}

const findingLabels = {
  waiting: ['Open decision', '待判断'],
  sound: ['Fits this scenario', '适合当前场景'],
  review: ['Check the trade-off', '核对取舍'],
  risk: ['Risk to test', '需要验证的风险'],
} as const

const boundaryTitles: Record<string, Wording> = {
  'bid-authority': ['Who can accept a bid?', '谁能接受出价？'],
  'listing-cut': ['Can Listing and Auction evolve separately?', '商品刊登与竞拍能否各自演进？'],
  'policy-ownership': ['Can these policies evolve independently?', '这些政策能否独立演进？'],
  'event-ownership': ['Who can publish each outcome?', '谁能发布各项结果？'],
  'closing-fee': ['What can be confirmed after a failure?', '故障后能确认什么结果？'],
}

function useWorkshopCopy() {
  const { t, language } = useLanguage()
  const index = language === 'en' ? 0 : 1
  return { t, line: (wording: Wording) => wording[index] }
}

function FindingItem({ id, finding, title }: { id: string; finding: Finding; title?: Wording }) {
  const { line } = useWorkshopCopy()
  const Icon = { waiting: Clock3, sound: Check, review: CircleHelp, risk: TriangleAlert }[finding.level]
  return (
    <article className="storm-finding" data-testid={`storm-feedback-${id}`} data-level={finding.level}>
      <span className="storm-finding-state"><Icon size={15} aria-hidden="true" /> {line(findingLabels[finding.level])}</span>
      {title && <h5>{line(title)}</h5>}
      <p>{line(finding.message)}</p>
    </article>
  )
}

function ScenarioFlow({ model }: { model: StormingModel }) {
  const { t, line } = useWorkshopCopy()
  const feeSteps: Card[] = model.feeRule === 'deferred'
    ? ['auction', 'auction-closed', 'fee-recorded']
    : ['auction', 'fee-recorded', 'auction-closed']
  const flows: { label: Wording; detail: Wording; steps: Card[][] }[] = [
    {
      label: ['Bid', '出价'],
      detail: ['Member identity is already established; the command uses its ID.',
        '会员身份已建立。出价命令使用会员 ID。'],
      steps: [['place-bid'], ['auction', 'winning-bid'], ['bid-accepted']],
    },
    {
      label: ['Close and post fee', '结拍与入账'],
      detail: model.feeRule === 'deferred'
        ? ['For a billable sale, fees can be posted after close.', '需要计费的成交可以在结拍后入账。']
        : ['A durable receipt must precede final confirmation.', '确认结拍之前必须取得持久的入账凭据。'],
      steps: feeSteps.map(card => [card]),
    },
    {
      label: ['Dispute', '争议'],
      detail: ['A member initiates a later case using the sale ID.',
        '会员之后可凭成交 ID 发起争议。'],
      steps: [['open-dispute'], ['dispute-case'], ['dispute-opened']],
    },
  ]
  return (
    <div className="storm-flows">
      {flows.map(({ label, detail, steps }) => (
        <div className="storm-flow" key={label[0]}>
          <h5>{line(label)}</h5>
          <ol aria-label={line(label)}>
            {steps.map((step, index) => (
              <li key={step[0]}>
                {index > 0 && <ArrowRight size={14} aria-hidden="true" />}
                <span>{step.map(id => line(cards[id].label)).join(t(' + ', ' ＋ '))}</span>
              </li>
            ))}
          </ol>
          <p>{line(detail)}</p>
        </div>
      ))}
    </div>
  )
}

interface BoardProps {
  model: StormingModel
  onMove: (card: Card, lane: Lane) => void
  onReview: () => void
  headingRef: RefObject<HTMLHeadingElement | null>
}

interface DragStart {
  card: Card
  pointer: number
  x: number
  y: number
  moved: boolean
}

interface DragPreview {
  card: Card
  x: number
  y: number
  target?: Lane
}

function WorkshopBoard({ model, onMove, onReview, headingRef }: BoardProps) {
  const { t, line } = useWorkshopCopy()
  const id = useId()
  const board = useRef<HTMLElement>(null)
  const selectors = useRef<Partial<Record<Card, HTMLSelectElement>>>({})
  const moveFocus = useRef<Card | null>(null)
  const drag = useRef<DragStart | null>(null)
  const [preview, setPreview] = useState<DragPreview | null>(null)

  useLayoutEffect(() => {
    if (!moveFocus.current) return
    selectors.current[moveFocus.current]?.focus()
    moveFocus.current = null
  }, [model.placements])

  function laneAt(x: number, y: number): Lane | undefined {
    const lane = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-storm-lane]')
    if (lane && board.current?.contains(lane)) return lane.dataset.stormLane as Lane
  }

  function startDrag(event: PointerEvent<HTMLElement>, card: Card) {
    if (event.button !== 0 || !event.isPrimary || (event.target as HTMLElement).closest('select')) return
    const { pointerId, clientX, clientY } = event
    drag.current = { card, pointer: pointerId, x: clientX, y: clientY, moved: false }
    event.currentTarget.setPointerCapture(pointerId)
  }

  function updateDrag(event: PointerEvent<HTMLElement>) {
    const start = drag.current
    if (!start || start.pointer !== event.pointerId) return
    const { clientX, clientY } = event
    if (!start.moved && Math.hypot(clientX - start.x, clientY - start.y) < 5) return
    start.moved = true
    setPreview({ card: start.card, x: clientX, y: clientY, target: laneAt(clientX, clientY) })
  }

  function endDrag(event: PointerEvent<HTMLElement>, drop: boolean) {
    const start = drag.current
    if (!start || start.pointer !== event.pointerId) return
    const lane = drop && start.moved ? laneAt(event.clientX, event.clientY) : undefined
    drag.current = null
    setPreview(null)
    if (lane !== undefined) onMove(start.card, lane)
  }

  function moveWithSelect(card: Card, lane: Lane) {
    if (lane === model.placements[card]) return
    moveFocus.current = card
    onMove(card, lane)
  }

  function renderLane(lane: Lane) {
    const placed = cardIds.filter(card => model.placements[card] === lane)
    return (
      <section key={lane} className="storm-lane" data-storm-lane={lane}
        data-testid={`storming-lane-${lane}`}
        data-drop-target={preview?.target === lane || undefined}
        aria-labelledby={`${id}-${lane}`}>
        <header className="storm-lane-header">
          <h5 id={`${id}-${lane}`}>{line(lanes[lane])}</h5>
          <span aria-hidden="true">{placed.length}</span>
        </header>
        {placed.length === 0 ? (
          <p className="storm-lane-empty">
            {lane === 'unassigned' ? t('All cards placed', '卡片已全部放置') : t('Drop or move cards here', '拖放或选择移入卡片')}
          </p>
        ) : (
          <div className="storm-cards">
            {placed.map(card => {
              const { label, kind } = cards[card]
              const cardName = line(label)
              return (
                <div key={card} className="storm-card" data-kind={kind}
                  data-testid={`storming-card-${card}`} data-dragging={preview?.card === card || undefined}
                  onPointerDown={event => startDrag(event, card)} onPointerMove={updateDrag}
                  onPointerUp={event => endDrag(event, true)} onPointerCancel={event => endDrag(event, false)}
                  onLostPointerCapture={event => endDrag(event, false)}>
                  <div className="storm-card-heading">
                    <GripVertical size={16} aria-hidden="true" />
                    <div>
                      <span>{line(cardKinds[kind])}</span>
                      <strong>{cardName}</strong>
                    </div>
                  </div>
                  <select aria-label={t(`Move ${cardName}`, `移动「${cardName}」`)} value={lane}
                    ref={node => {
                      if (node) selectors.current[card] = node
                    }}
                    onChange={event => moveWithSelect(card, event.currentTarget.value as Lane)}>
                    {laneIds.map(target => <option value={target} key={target}>{line(lanes[target])}</option>)}
                  </select>
                </div>
              )
            })}
          </div>
        )}
      </section>
    )
  }

  const placedCount = cardIds.filter(card => model.placements[card] !== 'unassigned').length
  return (
    <section ref={board} className="storm-board" data-testid="storming-board" aria-labelledby={`${id}-board`}>
      <header className="storm-board-header">
        <div>
          <h4 id={`${id}-board`} ref={headingRef} tabIndex={-1}>{t('Boundary board', '边界画板')}</h4>
          <p>{t('Drag a card by its grip or choose its destination in the menu. Assign event cards to the context that records the fact.',
            '拖动卡片的把手，或通过菜单选择归属。事件卡片放在记录该事实的上下文中。')}</p>
        </div>
        <div className="storm-board-actions">
          <span className="storm-card-count">{t(`${placedCount} of ${cardIds.length} placed`, `已放置 ${placedCount} / ${cardIds.length}`)}</span>
          <button className="storm-jump" type="button" onClick={onReview}>
            {t('Review boundaries', '查看边界反馈')} <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>
      </header>
      <ScenarioFlow model={model} />
      {renderLane('unassigned')}
      <div className="storm-lanes">{laneIds.filter(lane => lane !== 'unassigned').map(renderLane)}</div>
      {preview && (
        <span className="storm-drag-preview" data-kind={cards[preview.card].kind} aria-hidden="true"
          style={{ left: preview.x, top: preview.y }}>
          <GripVertical size={16} />{line(cards[preview.card].label)}
        </span>
      )}
    </section>
  )
}

function InvestmentPanel({ model, onChange, onSource }: {
  model: StormingModel
  onChange: (value: StormingModel['classifications']) => void
} & SandboxProps) {
  const { t, line } = useWorkshopCopy()

  return (
    <section className="storm-panel">
      <header className="storm-section-head">
        <div>
          <h4>{t('Where would you invest?', '该把资源投到哪里？')}</h4>
          <p>{t('Classify the business capabilities under this workshop’s strategy. Core differentiates, Supporting enables, and Generic can be served by a standard solution.',
            '按本练习的策略给业务能力分类。核心能力提供差异化，支撑能力让核心得以运作，通用能力可由标准方案承担。')}</p>
        </div>
        <Sources pages={[35, 88]} onSource={onSource} />
      </header>
      <div className="storm-capabilities">
        {capabilityIds.map(id => {
          const { label, expected, reason } = capabilities[id]
          const name = line(label)
          const classification = model.classifications[id] ?? ''
          return (
            <div className="storm-capability" key={id}>
              <label className="storm-field">
                <span>{name}</span>
                <select data-testid={`storm-capability-${id}`} aria-label={t(`Classify ${name}`, `分类「${name}」`)}
                value={classification}
                onChange={event => onChange({
                  ...model.classifications,
                  [id]: event.currentTarget.value || undefined,
                } as StormingModel['classifications'])}>
                <option value="">{t('Choose a classification', '选择业务类别')}</option>
                {Object.entries(classifications).map(([key, wording]) => (
                  <option value={key} key={key}>{line(wording)}</option>
                ))}
                </select>
              </label>
              {classification && (
                <p className="storm-capability-finding" data-level={classification === expected ? 'sound' : 'review'}>
                  <strong>{classification === expected
                    ? t('Fits the strategy.', '符合当前策略。')
                    : t(`Reconsider ${line(classifications[expected])}.`, `可以重新考虑「${line(classifications[expected])}」。`)}</strong>
                  {' '}{line(reason)}
                </p>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

function RelationshipPanel({ model, onChange, onSource }: {
  model: StormingModel
  onChange: (relation: Relation, choice: RelationChoice) => void
} & SandboxProps) {
  const { t, line } = useWorkshopCopy()
  const relations = stormingRelations(model)
  return (
    <section className="storm-panel">
      <header className="storm-section-head">
        <div>
          <h4>{t('Context relationships', '上下文关系')}</h4>
          <p>{t('Follow each published fact from its provider to its consumer. The workshop assumes independent releases and that providers control their contracts.',
            '沿事实的发布方向，从上游提供方跟到下游使用方。本练习假设各方独立发布，由提供方决定契约。')}</p>
        </div>
        <Sources pages={[95, 96, 97, 100]} onSource={onSource} />
      </header>
      <div className="storm-relations">
        {relations.map(relation => {
          const { id, from, to } = relation
          const placement = placementOf(relation)
          const choice = relationChoice(model, relation)
          const findings = mappingFindings(model, relation, relations)
          const [publisherFinding, consumerFinding] = choice.ohs && placement === 'crossing'
            ? findings : [undefined, findings[0]]
          return (
            <article className="storm-relation" key={id} data-testid={`storm-relation-${id}`}
              data-from={from} data-to={to} data-placement={placement}>
              <h5>{line(relation.label)}</h5>
              <div className="storm-direction">
                <span><small>{t('Upstream', '上游')}</small>{line(lanes[from])}</span>
                <ArrowRight size={17} aria-hidden="true" />
                <span><small>{t('Downstream', '下游')}</small>{line(lanes[to])}</span>
              </div>
              <p>{line(relation.contract)}</p>
              {placement === 'crossing' && (
                <div className="storm-relation-inputs">
                  <label className="storm-checkbox">
                    <input type="checkbox" checked={choice.ohs}
                      onChange={event => onChange(relation, { ...choice, ohs: event.currentTarget.checked })} />
                    <span>{t('Publish an open host service', '发布开放主机服务（OHS）')}</span>
                  </label>
                  <label className="storm-field">
                    <span>{t('Downstream model choice', '下游模型选择')}</span>
                    <select value={choice.downstream}
                      onChange={event => onChange(relation, {
                        ...choice,
                        downstream: event.currentTarget.value as RelationChoice['downstream'],
                      })}>
                      <option value="">{t('Choose a relationship', '选择上下文关系')}</option>
                      {Object.entries(downstreamPatterns).map(([key, wording]) => (
                        <option value={key} key={key}>{line(wording)}</option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
              <div className="storm-relation-feedback">
                {publisherFinding && <FindingItem id={`${id}-ohs`} finding={publisherFinding} />}
                {consumerFinding && <FindingItem id={`${id}-map`} finding={consumerFinding} />}
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}

export function StormingSandbox({ onSource }: SandboxProps) {
  const { t, line } = useWorkshopCopy()
  const [state, setState] = useState(loadStormingModel)
  const [confirmReset, setConfirmReset] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const resetControl = useRef<HTMLButtonElement>(null)
  const confirmControl = useRef<HTMLButtonElement>(null)
  const boardHeading = useRef<HTMLHeadingElement>(null)
  const feedbackHeading = useRef<HTMLHeadingElement>(null)
  const { model, storageAvailable } = state

  function focusHeading(heading: HTMLHeadingElement | null) {
    heading?.focus({ preventScroll: true })
    heading?.scrollIntoView({ block: 'start' })
  }

  function commit(next: StormingModel) {
    const saved = saveStormingModel(next)
    setState({ model: next, storageAvailable: saved })
  }

  function move(card: Card, lane: Lane) {
    if (model.placements[card] === lane) return
    commit({ ...model, placements: { ...model.placements, [card]: lane } })
    setAnnouncement(t(
      `${cards[card].label[0]} moved to ${lanes[lane][0]}.`,
      `「${cards[card].label[1]}」已移至「${lanes[lane][1]}」。`,
    ))
  }

  function finishReset(reset: boolean) {
    if (reset) {
      commit(blankModel())
      setAnnouncement(t('Sandbox reset.', '已重置沙盘。'))
    }
    setConfirmReset(false)
    requestAnimationFrame(() => resetControl.current?.focus())
  }

  useLayoutEffect(() => {
    if (confirmReset) confirmControl.current?.focus()
  }, [confirmReset])

  return (
    <div className="academy-lab storming-lab">
      <div className="storm-brief">
        <div>
          <h4>{t('eBidder workshop', 'eBidder 建模练习')}</h4>
          <p>{t('Start from the book’s four contexts and test a fifth candidate. Assume eBidder competes through proxy bidding and seller fees. Listing discovery and registration enable the auction, and an off-the-shelf tool can handle ordinary disputes.',
            '从原书的四个上下文出发，再试验第五个候选上下文。假设 eBidder 依靠代理竞价和卖家费率形成差异化。商品发现和会员注册支撑竞拍，普通争议可用现成工具处理。')}</p>
          <p className="storm-source-note">{t('Sources ground the workshop method, the context names and the bid invariant. The flows, fee policy and team constraints are exercise assumptions.',
            '原书提供工作坊方法、上下文名称和出价不变量。图中的流程、费用政策和团队约束是练习假设。')}</p>
        </div>
        <Sources pages={[25, 443, 444, 445]} onSource={onSource} />
      </div>
      <WorkshopBoard model={model} onMove={move} headingRef={boardHeading}
        onReview={() => focusHeading(feedbackHeading.current)} />
      <section className="storm-panel storm-checks">
        <header className="storm-section-head">
          <div>
            <h4 ref={feedbackHeading} tabIndex={-1}>{t('Test the cut', '检验边界')}</h4>
            <p>{t('Keep the placements and change the closing promise. Try Auction with Listing, then give Auction its own lane with Winning bid.',
              '保持卡片位置，改变结拍承诺。先让竞拍与商品刊登同组，再让竞拍带着领先出价进入独立泳道。')}</p>
            <button className="storm-jump" type="button" onClick={() => focusHeading(boardHeading.current)}>
              <ArrowRight className="storm-return-icon" size={14} aria-hidden="true" /> {t('Back to board', '返回画板')}
            </button>
          </div>
          <label className="storm-field storm-fee-rule">
            <span>{t('Fee posting rule', '费用入账规则')}</span>
            <select value={model.feeRule}
              onChange={event => commit({ ...model, feeRule: event.currentTarget.value as StormingModel['feeRule'] })}>
              {Object.entries(feeRules).map(([key, wording]) => (
                <option value={key} key={key}>{line(wording)}</option>
              ))}
            </select>
          </label>
        </header>
        <div className="storm-findings">
          {Object.entries(boundaryFindings(model)).map(([id, finding]) => (
            <FindingItem id={id} title={boundaryTitles[id]} finding={finding} key={id} />
          ))}
        </div>
      </section>
      <RelationshipPanel model={model} onSource={onSource}
        onChange={(relation, choice) => commit({ ...model, relations: { ...model.relations, [relation.key]: choice } })} />
      <InvestmentPanel model={model} onSource={onSource}
        onChange={classifications => commit({ ...model, classifications })} />
      <footer className="storm-footer">
        <p>{storageAvailable
          ? t('Saved in this browser as you edit.', '编辑会保存在当前浏览器。')
          : t('Local storage is unavailable. Edits remain open in this page and may be lost on reload.',
            '本地存储不可用。编辑暂时保留在当前页面，重新加载时可能丢失。')}</p>
        {confirmReset ? (
          <div className="storm-reset-confirm">
            <span>{t('Clear your placements and choices?', '清除卡片归属和已选设置？')}</span>
            <button ref={confirmControl} type="button" onClick={() => finishReset(false)}>{t('Cancel', '取消')}</button>
            <button type="button" className="storm-reset-primary" onClick={() => finishReset(true)}>
              {t('Reset sandbox', '重置沙盘')}
            </button>
          </div>
        ) : (
          <button ref={resetControl} type="button" onClick={() => setConfirmReset(true)}>
            <RotateCcw size={14} aria-hidden="true" /> {t('Reset board', '重置画板')}
          </button>
        )}
      </footer>
      <div className="storm-visually-hidden" role="status">{announcement}</div>
    </div>
  )
}
