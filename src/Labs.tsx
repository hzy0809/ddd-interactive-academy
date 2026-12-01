import { useId, useReducer, useState } from 'react'
import { ArrowRight, BookOpen, Check, GitBranch, RotateCcw, Shield, Workflow } from 'lucide-react'
import {
  mappingChoices,
  mappingSections,
  type BilingualText,
  type MappingChoice,
  type MappingSection,
} from './labCopy'
import { useLanguage } from './language'
import './labs.css'

interface LabProps {
  chapter: number
  onSource: (p: number) => void
}

type SourceHandler = LabProps['onSource']
type CheckedChoice = { choice: MappingChoice | null; checked: boolean }

export function Sources({ pages, onSource }: { pages: readonly number[]; onSource: SourceHandler }) {
  const { t } = useLanguage()
  return (
    <span className="lab-sources">
      {pages.map((page) => (
        <button
          className="lab-source"
          type="button"
          key={page}
          onClick={() => onSource(page)}
          aria-label={t(`Open book page ${page}`, `打开原书第 ${page} 页`)}
        >
          <BookOpen size={13} aria-hidden="true" /> {t(`p. ${page}`, `第 ${page} 页`)}
        </button>
      ))}
    </span>
  )
}

function MappingLab({ chapter, onSource }: LabProps) {
  const { t } = useLanguage()
  const [section, setSection] = useState<MappingSection>(chapter === 3 ? 'subdomains' : 'relationships')
  const [selectedCases, setSelectedCases] = useState<Record<MappingSection, number>>({
    subdomains: 0,
    relationships: 0,
  })
  const [answers, setAnswers] = useState<Partial<Record<string, CheckedChoice>>>({})
  const choiceName = useId()
  const exercise = mappingSections[section]
  const caseIndex = selectedCases[section]
  const current = exercise.cases[caseIndex]
  const answer = answers[current.id]
  const completed = exercise.cases.filter(
    (item) => answers[item.id]?.checked && answers[item.id]?.choice === item.answer,
  ).length

  function selectCase(index: number) {
    setSelectedCases((previous) => ({ ...previous, [section]: index }))
  }

  function choose(choice: MappingChoice | null, checked = false) {
    setAnswers((previous) => ({ ...previous, [current.id]: { choice, checked } }))
  }

  return (
    <>
      <header className="lab-intro">
        <GitBranch className="lab-symbol" aria-hidden="true" />
        <div>
          <h3>{t('Subdomains and context mapping', '子域与上下文映射')}</h3>
          <p>
            {t(
              'Decide where an auction marketplace should invest and how its models should work together.',
              '判断一家拍卖交易平台应该重点投入哪些能力，以及各限界上下文的模型应该如何协作。',
            )}
          </p>
        </div>
      </header>
      <div className="lab-segments" role="group" aria-label={t('Choose a mapping exercise', '选择映射练习')}>
        {(['subdomains', 'relationships'] as const).map((item) => (
          <button key={item} type="button" aria-pressed={section === item} onClick={() => setSection(item)}>
            {t(...mappingSections[item].title)}
          </button>
        ))}
      </div>

      <section className="lab-card lab-exercise" aria-label={t(...exercise.title)}>
        <div className="lab-case-list" role="group" aria-label={t('Choose a case', '选择案例')}>
          {exercise.cases.map((item, index) => {
            const result = answers[item.id]
            const solved = result?.checked && result.choice === item.answer
            return (
              <button
                key={item.id}
                type="button"
                className="lab-btn lab-case"
                aria-pressed={caseIndex === index}
                onClick={() => selectCase(index)}
              >
                {t(...item.short)}
                {solved && (
                  <>
                    <Check size={13} aria-hidden="true" />
                    <span className="lab-visually-hidden">{t('Solved', '已答对')}</span>
                  </>
                )}
              </button>
            )
          })}
        </div>
        <div className="lab-scenario">
          <h4>{t(...current.title)}</h4>
          <p>{t(...current.prompt)}</p>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (answer?.choice) choose(answer.choice, true)
          }}
        >
          <fieldset className="lab-fieldset">
            <legend>{t(...exercise.question)}</legend>
            <div className="lab-options">
              {exercise.choices.map((choice) => (
                <label key={choice} className="lab-choice" data-selected={answer?.choice === choice}>
                  <input
                    type="radio"
                    name={choiceName}
                    value={choice}
                    checked={answer?.choice === choice}
                    onChange={() => choose(choice)}
                  />
                  <span>{t(...mappingChoices[choice])}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="lab-controls">
            <button
              className="lab-btn lab-primary"
              type="submit"
              disabled={!answer?.choice || answer.checked}
            >
              {t('Check answer', '检查答案')}
            </button>
            {answer?.checked && (
              <button className="lab-btn" type="button" onClick={() => choose(null)}>
                <RotateCcw size={15} aria-hidden="true" /> {t('Try again', '重试')}
              </button>
            )}
            {caseIndex < exercise.cases.length - 1 && answer?.checked && (
              <button className="lab-btn" type="button" onClick={() => selectCase(caseIndex + 1)}>
                {t('Next case', '下一个案例')} <ArrowRight size={15} aria-hidden="true" />
              </button>
            )}
            <span className="lab-count">
              {t(
                `${completed} of ${exercise.cases.length} solved`,
                `已答对 ${completed} / ${exercise.cases.length} 题`,
              )}
            </span>
          </div>
        </form>
        <div aria-live="polite" aria-atomic="true">
          {answer?.checked && (
            <div className="lab-feedback" data-tone={answer.choice === current.answer ? 'good' : 'caution'}>
              <strong>
                {answer.choice === current.answer ? t('Correct', '回答正确') : t('Best fit', '最合适的答案')}
                {' · '}
                {t(...mappingChoices[current.answer])}
              </strong>
              <p>{t(...current.rationale)}</p>
              <Sources pages={current.pages} onSource={onSource} />
              {chapter === 7 && section === 'relationships' && current.id === 'public' && (
                <p>
                  {t(
                    'Keep the shared provider contract. If Reporting alone needs a different meaning of result, what should Auction publish and what should Reporting translate?',
                    '保留提供方的共同契约。如果只有报表上下文需要不同含义的结果，拍卖上下文应发布什么，报表上下文又应翻译什么？',
                  )}
                </p>
              )}
            </div>
          )}
        </div>
        {section === 'relationships' && (
          <p className="lab-note">
            {t(
              'These scenarios are practice cases. The local model’s language and the teams’ ability to collaborate drive the choice.',
              '这些是练习案例。选择模式时要看各限界上下文的模型语言，以及团队实际能如何协作。',
            )}{' '}
            <Sources pages={[80, 99]} onSource={onSource} />
          </p>
        )}
      </section>
    </>
  )
}

const closingTime = 10 * 60
const openingWinner = { at: closingTime - 2, amount: 100 }

interface Bid {
  at: number
  amount: number
}

interface BidResult {
  winningBid: Bid
  accepted: boolean
  reason: keyof typeof bidReasons
}

const bidReasons = {
  closed: ['The auction has reached its closing time.', '拍卖已到截止时间。'],
  tooLow: ['The bid must exceed the current winning bid.', '新出价必须高于当前的领先出价。'],
  acceptedByRoot: [
    'The bid arrived before close and increased the price.',
    '出价在截止前到达，且高于当前的领先出价。',
  ],
  acceptedByChild: [
    'The winning bid changed. The child checked the amount only.',
    '领先出价已更新。子实体只检查了金额。',
  ],
} satisfies Record<string, BilingualText>

interface BidRound {
  bid: Bid
  root: BidResult
  bypass: BidResult
}

function isTimely(bid: Bid) {
  return bid.at < closingTime
}

function submitBid(winningBid: Bid, bid: Bid, useRoot: boolean): BidResult {
  if (useRoot && !isTimely(bid)) {
    return { winningBid, accepted: false, reason: 'closed' }
  }
  if (bid.amount <= winningBid.amount) {
    return { winningBid, accepted: false, reason: 'tooLow' }
  }
  return {
    winningBid: bid,
    accepted: true,
    reason: useRoot ? 'acceptedByRoot' : 'acceptedByChild',
  }
}

function clockTime(minutes: number) {
  return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
}

const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

function AuctionPath({ kind, rounds }: { kind: 'root' | 'bypass'; rounds: BidRound[] }) {
  const { t } = useLanguage()
  const title =
    kind === 'root' ? t('Through the auction root', '通过拍卖聚合根') : t('Direct child mutation', '直接修改子实体')
  const winningBid = rounds.at(-1)?.[kind].winningBid ?? openingWinner
  const valid = isTimely(winningBid)

  return (
    <section className="lab-card lab-path" aria-label={title}>
      <h4>{title}</h4>
      <dl className="lab-metrics">
        <div>
          <dt>{t('Winning bid', '领先出价')}</dt>
          <dd>{dollars.format(winningBid.amount)}</dd>
        </div>
        <div>
          <dt>{t('Placed at', '出价时间')}</dt>
          <dd>{clockTime(winningBid.at)}</dd>
        </div>
      </dl>
      <p className="lab-tag" data-tone={valid ? 'good' : 'danger'}>
        {valid ? t('Invariant holds', '满足不变式') : t('Invariant broken', '违反不变式')}
      </p>
      <h5>{t('Attempt log', '出价记录')}</h5>
      {rounds.length === 0 ? (
        <p className="lab-muted">{t('No bids submitted.', '尚未提交出价。')}</p>
      ) : (
        <ol className="lab-log" reversed>
          {rounds
            .map((round, index) => ({ round, index }))
            .reverse()
            .map(({ round, index }) => (
              <li key={index}>
                <strong>
                  {t(
                    `${dollars.format(round.bid.amount)} at ${clockTime(round.bid.at)}`,
                    `${clockTime(round.bid.at)} 出价 ${dollars.format(round.bid.amount)}`,
                  )}
                  {' · '}
                  {round[kind].accepted ? t('Accepted', '已接受') : t('Rejected', '已拒绝')}
                </strong>
                <p>{t(...bidReasons[round[kind].reason])}</p>
              </li>
            ))}
        </ol>
      )}
    </section>
  )
}

function AuctionLab({ onSource }: { onSource: SourceHandler }) {
  const { t } = useLanguage()
  const [at, setAt] = useState(closingTime - 1)
  const [amount, setAmount] = useState('120')
  const [rounds, setRounds] = useState<BidRound[]>([])
  const latest = rounds.at(-1)

  function reset() {
    setAt(closingTime - 1)
    setAmount('120')
    setRounds([])
  }

  function compare() {
    const bid = { at, amount: Number(amount) }
    if (!Number.isSafeInteger(bid.amount) || bid.amount <= 0) return
    setRounds((history) => {
      const previous = history.at(-1)
      return [
        ...history,
        {
          bid,
          root: submitBid(previous?.root.winningBid ?? openingWinner, bid, true),
          bypass: submitBid(previous?.bypass.winningBid ?? openingWinner, bid, false),
        },
      ]
    })
  }

  return (
    <>
      <header className="lab-intro">
        <Shield className="lab-symbol" aria-hidden="true" />
        <div>
          <h3>{t('Aggregate boundary tester', '聚合边界实验')}</h3>
          <p>
            {t(
              'Send the same bid through both paths. A winning bid must arrive before 10:00.',
              '沿两条路径提交同一笔出价。成为领先出价的前提是它在 10:00 前到达。',
            )}
          </p>
          <Sources pages={[435, 444, 451]} onSource={onSource} />
        </div>
      </header>
      <form
        className="lab-card lab-bid-form"
        onSubmit={(event) => {
          event.preventDefault()
          compare()
        }}
      >
        <div className="lab-form-fields">
          <label>
            {t('Bid timestamp', '出价时间')}
            <select value={at} onChange={(event) => setAt(Number(event.target.value))}>
              <option value={closingTime - 1}>{t('09:59 · before closing', '09:59 · 截止前')}</option>
              <option value={closingTime}>{t('10:00 · at closing', '10:00 · 截止时刻')}</option>
              <option value={closingTime + 1}>{t('10:01 · after closing', '10:01 · 截止后')}</option>
            </select>
          </label>
          <label>
            {t('Bid amount (USD)', '出价金额（美元）')}
            <input
              type="number"
              required
              min={1}
              step={1}
              max={Number.MAX_SAFE_INTEGER}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </label>
          <div className="lab-controls">
            <button className="lab-btn lab-primary" type="submit">
              {t('Submit to both paths', '向两条路径提交出价')} <ArrowRight size={15} aria-hidden="true" />
            </button>
            <button className="lab-btn" type="button" onClick={reset}>
              <RotateCcw size={15} aria-hidden="true" /> {t('Reset auction', '重置拍卖')}
            </button>
          </div>
        </div>
        <p className="lab-note">
          {t(
            'Reduced model with test timestamps. Both paths start with a $100 winner at 09:58 and require a higher bid to replace it. The child deliberately omits the closing-time rule.',
            '这是使用测试时间的简化模型。两条路径的初始领先出价都是 09:58 的 $100，只有更高的出价才能取代它。子实体故意省略了截止时间规则。',
          )}
        </p>
      </form>
      <div className="lab-columns">
        <AuctionPath kind="root" rounds={rounds} />
        <AuctionPath kind="bypass" rounds={rounds} />
      </div>
      <div
        role="status"
        className="lab-feedback"
        data-tone={latest && !isTimely(latest.bypass.winningBid) ? 'caution' : undefined}
      >
        {latest ? (
          <p>
            {t(
              `${dollars.format(latest.bid.amount)} at ${clockTime(latest.bid.at)} · Root ${latest.root.accepted ? 'accepted' : 'rejected'} · Child ${latest.bypass.accepted ? 'accepted' : 'rejected'}.`,
              `${clockTime(latest.bid.at)} 出价 ${dollars.format(latest.bid.amount)}。聚合根${latest.root.accepted ? '接受' : '拒绝'}，子实体${latest.bypass.accepted ? '接受' : '拒绝'}。`,
            )}
            {!isTimely(latest.bypass.winningBid) &&
              t(
                ' The direct child path holds a winning bid at or after closing.',
                '直接修改子实体的路径仍保留着一笔在截止时刻或之后提交的领先出价。',
              )}
          </p>
        ) : (
          <p>
            {t(
              'Try a bid before closing, then raise the amount and try again at closing.',
              '先在截止前提交一笔出价，再提高金额，在截止时刻提交一笔出价。',
            )}
          </p>
        )}
      </div>
    </>
  )
}

interface TopUpCommand {
  id: number
  expectedVersion: number
}

interface CreditEvent {
  type: 'CreditAdded'
  commandId: number
  amount: number
}

type PendingTopUp =
  | { stage: 'command'; command: TopUpCommand }
  | { stage: 'decided' | 'conflict'; command: TopUpCommand; event: CreditEvent }

interface BalanceView {
  version: number
  balance: number
}

type FlowMessage =
  | { kind: 'initial' | 'manual' }
  | { kind: 'issued' | 'retried'; command: TopUpCommand }
  | { kind: 'decided' | 'projected' | 'synchronous' | 'replayed'; version: number }
  | { kind: 'competed'; id: number; expectedVersion: number; version: number }
  | { kind: 'conflict'; expectedVersion: number; version: number }
  | {
      kind: 'appended'
      expectedVersion: number
      version: number
      delivery: { sync: true } | { sync: false; projectionVersion: number }
    }

function describeFlow(message: FlowMessage, t: ReturnType<typeof useLanguage>['t']) {
  switch (message.kind) {
    case 'initial':
      return t('Issue a paid top-up to begin.', '先发起一笔已付款的充值。')
    case 'issued':
      return t(
        `Received top-up T${message.command.id} against v${message.command.expectedVersion}.`,
        `已收到充值 T${message.command.id}，预期版本为 v${message.command.expectedVersion}。`,
      )
    case 'decided':
      return t(
        `Decided CreditAdded. The draft account has applied the event and the committed stream is still at v${message.version}.`,
        `已生成“余额已增加”（CreditAdded）事件。账户草稿已应用该事件，已提交事件流仍为 v${message.version}。`,
      )
    case 'competed':
      return t(
        `Competing writer committed T${message.id} at v${message.version}. The pending write still expects v${message.expectedVersion}.`,
        `并发写入方已提交 T${message.id}，事件流现在是 v${message.version}。待提交写入仍预期 v${message.expectedVersion}。`,
      )
    case 'conflict':
      return t(
        `Append rejected. Expected v${message.expectedVersion} and found v${message.version}. Reload and decide again.`,
        `追加被拒绝。预期 v${message.expectedVersion}，实际为 v${message.version}。请重新加载并重新生成事件。`,
      )
    case 'appended': {
      const { delivery } = message
      const result = t(
        `Append accepted at expected v${message.expectedVersion}. CreditAdded committed at v${message.version}.`,
        `预期版本 v${message.expectedVersion} 校验通过。“余额已增加”（CreditAdded）事件已提交到 v${message.version}。`,
      )
      const projection = delivery.sync
        ? t(' The projection advanced in the same step.', '投影在同一步更新。')
        : t(
            ` The read model stays at v${delivery.projectionVersion} until you advance it.`,
            `在你推进投影之前，读模型仍停在 v${delivery.projectionVersion}。`,
          )
      return result + projection
    }
    case 'retried':
      return t(
        `Reloaded v${message.command.expectedVersion} for the same paid top-up T${message.command.id}. Decide the event again.`,
        `已为同一笔已付款充值 T${message.command.id} 重新加载 v${message.command.expectedVersion}。请重新生成事件。`,
      )
    case 'projected':
      return t(
        `Applied CreditAdded from v${message.version} to the read model.`,
        `已将 v${message.version} 的“余额已增加”（CreditAdded）事件应用到读模型。`,
      )
    case 'manual':
      return t(
        'Manual projection is active. Future appends wait for you to advance the read model.',
        '已启用手动投影。之后追加事件时，需要你主动推进读模型。',
      )
    case 'synchronous':
      return t(
        `Synchronous projection is active. The read model is caught up through v${message.version} and will advance with new appends.`,
        `已启用同步投影。读模型已追到 v${message.version}，今后会随事件追加而更新。`,
      )
    case 'replayed':
      return t(
        `Replayed ${message.version} committed ${message.version === 1 ? 'event' : 'events'} from the beginning. The stream and live projection kept their positions.`,
        `已从头重放 ${message.version} 条已提交事件。事件流和当前投影的版本均保持原样。`,
      )
  }
}

interface FlowState {
  nextId: number
  pending: PendingTopUp | null
  stream: CreditEvent[]
  projection: BalanceView
  sync: boolean
  replay: { version: number; credit: number; balance: number } | null
  message: FlowMessage
}

type FlowAction =
  'issue' | 'decide' | 'append' | 'compete' | 'retry' | 'project' | 'toggle-sync' | 'replay' | 'reset'

const topUpAmount = 5
const emptyView: BalanceView = { version: 0, balance: 0 }
const initialFlow: FlowState = {
  nextId: 1,
  pending: null,
  stream: [],
  projection: emptyView,
  sync: false,
  replay: null,
  message: { kind: 'initial' },
}

function decideTopUp(command: TopUpCommand): CreditEvent {
  return { type: 'CreditAdded', commandId: command.id, amount: topUpAmount }
}

function foldCredit(stream: CreditEvent[]) {
  return stream.reduce((credit, event) => credit + event.amount, 0)
}

function applyProjection(view: BalanceView, event: CreditEvent): BalanceView {
  return { version: view.version + 1, balance: view.balance + event.amount }
}

function appendCredit(state: FlowState, event: CreditEvent) {
  const stream = [...state.stream, event]
  const projection = state.sync ? applyProjection(state.projection, event) : state.projection
  return { stream, projection }
}

function flowReducer(state: FlowState, action: FlowAction): FlowState {
  const { pending, stream, projection } = state
  const version = stream.length
  switch (action) {
    case 'issue': {
      if (pending) return state
      const command = { id: state.nextId, expectedVersion: version }
      return {
        ...state,
        nextId: state.nextId + 1,
        pending: { stage: 'command', command },
        message: { kind: 'issued', command },
      }
    }
    case 'decide': {
      if (pending?.stage !== 'command') return state
      const event = decideTopUp(pending.command)
      return {
        ...state,
        pending: { ...pending, stage: 'decided', event },
        message: { kind: 'decided', version },
      }
    }
    case 'compete': {
      if (pending?.stage !== 'decided' || pending.command.expectedVersion !== version) return state
      const command = { id: state.nextId, expectedVersion: version }
      const change = appendCredit(state, decideTopUp(command))
      return {
        ...state,
        ...change,
        nextId: state.nextId + 1,
        message: {
          kind: 'competed',
          id: command.id,
          expectedVersion: pending.command.expectedVersion,
          version: change.stream.length,
        },
      }
    }
    case 'append': {
      if (pending?.stage !== 'decided') return state
      if (pending.command.expectedVersion !== version) {
        return {
          ...state,
          pending: { ...pending, stage: 'conflict' },
          message: { kind: 'conflict', expectedVersion: pending.command.expectedVersion, version },
        }
      }
      const change = appendCredit(state, pending.event)
      return {
        ...state,
        ...change,
        pending: null,
        message: {
          kind: 'appended',
          expectedVersion: version,
          version: change.stream.length,
          delivery: state.sync ? { sync: true } : { sync: false, projectionVersion: change.projection.version },
        },
      }
    }
    case 'retry': {
      if (pending?.stage !== 'conflict') return state
      const command = { ...pending.command, expectedVersion: version }
      return {
        ...state,
        pending: { stage: 'command', command },
        message: { kind: 'retried', command },
      }
    }
    case 'project': {
      const next = stream[projection.version]
      if (!next) return state
      const nextView = applyProjection(projection, next)
      return {
        ...state,
        projection: nextView,
        message: { kind: 'projected', version: nextView.version },
      }
    }
    case 'toggle-sync': {
      if (state.sync)
        return {
          ...state,
          sync: false,
          message: { kind: 'manual' },
        }
      const nextView = stream.slice(projection.version).reduce(applyProjection, projection)
      return {
        ...state,
        sync: true,
        projection: nextView,
        message: { kind: 'synchronous', version: nextView.version },
      }
    }
    case 'replay': {
      if (!version) return state
      const rebuilt = stream.reduce(applyProjection, emptyView)
      return {
        ...state,
        replay: { version: rebuilt.version, credit: foldCredit(stream), balance: rebuilt.balance },
        message: { kind: 'replayed', version },
      }
    }
    case 'reset':
      return initialFlow
  }
}

function FlowLab({ onSource }: { onSource: SourceHandler }) {
  const { t } = useLanguage()
  const [state, dispatch] = useReducer(flowReducer, initialFlow)
  const { pending, projection, stream, sync, replay } = state
  const version = stream.length
  const credit = foldCredit(stream)
  const behind = version - projection.version
  const decided = pending && pending.stage !== 'command'
  const canAppend = pending?.stage === 'decided'
  const conflict = pending?.stage === 'conflict'
  const staleDraft = pending && pending.command.expectedVersion !== version
  const draftCredit = pending
    ? foldCredit(stream.slice(0, pending.command.expectedVersion)) + (decided ? pending.event.amount : 0)
    : null
  const canCompete = canAppend && !staleDraft
  const commandDetail = pending
    ? t(
        `T${pending.command.id} · $5 paid · expects v${pending.command.expectedVersion}`,
        `T${pending.command.id} · 已付 $5 · 预期 v${pending.command.expectedVersion}`,
      )
    : t('No pending top-up', '没有待处理的充值')
  const decisionDetail = decided
    ? t(
        `${pending.event.type} · ${conflict ? 'append rejected' : 'uncommitted'}`,
        `余额已增加（${pending.event.type}） · ${conflict ? '追加被拒绝' : '尚未提交'}`,
      )
    : t('No uncommitted event', '没有未提交的事件')

  return (
    <>
      <header className="lab-intro">
        <Workflow className="lab-symbol" aria-hidden="true" />
        <div>
          <h3>{t('CQRS and event sourcing', 'CQRS 与事件溯源')}</h3>
          <p>
            {t(
              'Follow a paid top-up from command to displayed balance. The lab starts with an open account at $0 and uses a $5 payment below the $10 offer threshold.',
              '观察一笔已付款的充值如何从命令变成界面上的余额。账户已开通，初始余额为 $0。本次充值 $5，低于 $10 的优惠门槛。',
            )}
          </p>
          <Sources pages={[602, 603, 604, 611]} onSource={onSource} />
        </div>
      </header>
      <ol className="lab-pipeline" aria-label={t('Top-up workflow', '充值流程')}>
        <li className="lab-card">
          <h4>{t('Command', '命令')}</h4>
          <p>{commandDetail}</p>
          <button
            className="lab-btn lab-primary"
            type="button"
            disabled={Boolean(pending)}
            onClick={() => dispatch('issue')}
          >
            {t('Issue $5 top-up', '发起 $5 充值')}
          </button>
        </li>
        <li className="lab-card">
          <h4>{t('Decided event', '生成领域事件')}</h4>
          <p>{decisionDetail}</p>
          <button
            className="lab-btn lab-primary"
            type="button"
            disabled={pending?.stage !== 'command'}
            onClick={() => dispatch('decide')}
          >
            {t('Decide event', '生成事件')}
          </button>
        </li>
        <li className="lab-card">
          <h4>{t('Append', '追加')}</h4>
          <p>{t(`Committed stream · v${version}`, `已提交事件流 · v${version}`)}</p>
          <button
            className="lab-btn lab-primary"
            type="button"
            disabled={!canAppend}
            onClick={() => dispatch('append')}
          >
            {t('Append event', '追加事件')}
          </button>
        </li>
        <li className="lab-card">
          <h4>{t('Projection', '投影')}</h4>
          <p>{t(`Read model · v${projection.version}`, `读模型 · v${projection.version}`)}</p>
          <button
            className="lab-btn lab-primary"
            type="button"
            disabled={!behind}
            onClick={() => dispatch('project')}
          >
            {t('Advance projection', '推进投影')}
          </button>
        </li>
      </ol>
      <div className="lab-feedback" role="status" data-tone={conflict ? 'caution' : undefined}>
        <p>{describeFlow(state.message, t)}</p>
      </div>
      <div className="lab-flow-options">
        <div className="lab-controls">
          <button
            className="lab-btn"
            type="button"
            disabled={!canCompete}
            onClick={() => dispatch('compete')}
          >
            {t('Commit competing $5 top-up', '提交另一笔 $5 充值以模拟并发')}
          </button>
          <button className="lab-btn" type="button" disabled={!conflict} onClick={() => dispatch('retry')}>
            {t('Retry on current version', '基于当前版本重试')}
          </button>
        </div>
        <p className="lab-note">
          {t(
            'Try a competing append after deciding an event to test the expected-version check.',
            '先生成事件，再让另一个写入方追加事件，观察预期版本校验如何处理冲突。',
          )}{' '}
          <Sources pages={[631]} onSource={onSource} />
        </p>
        <label className="lab-toggle">
          <input type="checkbox" checked={sync} onChange={() => dispatch('toggle-sync')} />{' '}
          {t('Update the projection with each append', '每次追加事件时同步更新投影')}
        </label>
        <p className="lab-note">
          {t(
            'Manual mode exposes lag. Synchronous mode catches up immediately and advances with each append.',
            '手动模式可以看到投影滞后。同步模式会立即追上事件流，之后每次追加时同步推进。',
          )}{' '}
          <Sources pages={[679]} onSource={onSource} />
        </p>
      </div>

      <div className="lab-columns">
        <section className="lab-card lab-path" aria-label={t('Account and committed event stream', '账户与已提交事件流')}>
          <h4>{t('Write model', '写模型')}</h4>
          <dl className="lab-metrics">
            <div>
              <dt>{t('Committed credit', '已入账余额')}</dt>
              <dd>{dollars.format(credit)}</dd>
            </div>
            <div>
              <dt>{staleDraft ? t('Original draft credit', '原草稿余额') : t('Draft credit', '草稿余额')}</dt>
              <dd>{draftCredit === null ? '—' : dollars.format(draftCredit)}</dd>
            </div>
          </dl>
          <h5>{t('Committed event stream', '已提交事件流')}</h5>
          {stream.length ? (
            <ol className="lab-log">
              {stream.map((event, index) => (
                <li key={event.commandId}>
                  <strong>
                    v{index + 1} · <code>{t(event.type, `余额已增加（${event.type}）`)}</code> · +
                    {dollars.format(event.amount)}
                  </strong>
                  <p>{t(`Paid top-up T${event.commandId}`, `已付款的充值 T${event.commandId}`)}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="lab-muted">{t('The stream is empty at v0.', '事件流为空，版本为 v0。')}</p>
          )}
        </section>
        <section className="lab-card lab-path" aria-label={t('Projected account balance', '投影后的账户余额')}>
          <h4>{t('Read model', '读模型')}</h4>
          <dl className="lab-metrics">
            <div>
              <dt>{t('Visible balance', '界面显示的余额')}</dt>
              <dd>{dollars.format(projection.balance)}</dd>
            </div>
            <div>
              <dt>{t('Projected through', '已投影至')}</dt>
              <dd>v{projection.version}</dd>
            </div>
          </dl>
          <p className="lab-tag" data-tone={behind ? 'caution' : 'good'}>
            {behind
              ? t(`${behind} ${behind === 1 ? 'event' : 'events'} behind`, `落后 ${behind} 条事件`)
              : t('Caught up', '已追上事件流')}
          </p>
          <p className="lab-note">
            {t(
              'This account view derives a balance from the committed stream. The book’s reporting examples derive groups and counts as events are processed.',
              '这里的账户视图根据已提交的事件计算余额。原书的报表示例在处理事件的过程中进行分组和计数。',
            )}
          </p>
          <Sources pages={[728, 729, 730]} onSource={onSource} />
        </section>
      </div>
      <div className="lab-controls lab-replay-actions">
        <button className="lab-btn" type="button" disabled={!version} onClick={() => dispatch('replay')}>
          <RotateCcw size={15} aria-hidden="true" /> {t('Replay stream', '重放事件流')}
        </button>
        <button className="lab-btn" type="button" onClick={() => dispatch('reset')}>
          {t('Reset flow', '重置流程')}
        </button>
      </div>
      {replay && (
        <div className="lab-feedback" data-tone="good">
          <strong>
            {t(`Rebuilt from v0 through v${replay.version}`, `已从 v0 重建至 v${replay.version}`)}
          </strong>
          <p>
            {t(
              `Account credit ${dollars.format(replay.credit)} · Rebuilt read balance ${dollars.format(replay.balance)} · Events appended by replay 0`,
              `账户余额 ${dollars.format(replay.credit)} · 重建后的读模型余额 ${dollars.format(replay.balance)} · 重放追加的事件数 0`,
            )}
          </p>
          <Sources pages={[602, 604, 729]} onSource={onSource} />
        </div>
      )}
    </>
  )
}

export function Lab(props: LabProps) {
  return (
    <div className="academy-lab">
      {props.chapter === 19 ? (
        <AuctionLab onSource={props.onSource} />
      ) : [22, 24, 26].includes(props.chapter) ? (
        <FlowLab onSource={props.onSource} />
      ) : (
        <MappingLab {...props} />
      )}
    </div>
  )
}
