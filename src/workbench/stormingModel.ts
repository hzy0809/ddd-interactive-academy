export type Wording = readonly [en: string, zh: string]

export const lanes = {
  unassigned: ['Unassigned', '未归组'],
  listing: ['Listing', '商品刊登'],
  disputes: ['Disputes', '争议处理'],
  membership: ['Membership', '会员管理'],
  selling: ['Selling Account', '卖家账户'],
  auction: ['Auction (candidate)', '竞拍（候选）'],
} as const satisfies Record<string, Wording>

export type Lane = keyof typeof lanes

export const cardKinds = {
  command: ['Command', '命令'],
  event: ['Event', '事件'],
  entity: ['Entity', '实体'],
  value: ['Value object', '值对象'],
} as const satisfies Record<string, Wording>

export const cards = {
  'place-bid': { label: ['Place bid', '提交出价'], kind: 'command' },
  auction: { label: ['Auction', '竞拍'], kind: 'entity' },
  'winning-bid': { label: ['Winning bid', '领先出价'], kind: 'value' },
  'bid-accepted': { label: ['Bid accepted', '出价已接受'], kind: 'event' },
  listing: { label: ['Listing', '商品刊登'], kind: 'entity' },
  member: { label: ['Member account', '会员账户'], kind: 'entity' },
  'auction-closed': { label: ['Auction closed', '竞拍已结束'], kind: 'event' },
  'fee-recorded': { label: ['Seller fee recorded', '卖家费用已入账'], kind: 'event' },
  'open-dispute': { label: ['Open dispute', '发起争议'], kind: 'command' },
  'dispute-case': { label: ['Dispute case', '争议工单'], kind: 'entity' },
  'dispute-opened': { label: ['Dispute opened', '争议已受理'], kind: 'event' },
} as const satisfies Record<string, { label: Wording; kind: keyof typeof cardKinds }>

export type Card = keyof typeof cards
export const cardIds = Object.keys(cards) as Card[]
export const laneIds = Object.keys(lanes) as Lane[]

export const classifications = {
  core: ['Core', '核心'],
  supporting: ['Supporting', '支撑'],
  generic: ['Generic', '通用'],
} as const satisfies Record<string, Wording>

type Classification = keyof typeof classifications

export const capabilities = {
  auction: {
    label: ['Auction rules', '竞拍规则'],
    expected: 'core',
    reason: [
      'Proxy bidding and winning-price rules are a source of differentiation. Invest in specialist modeling and concurrency tests.',
      '代理竞价和领先价格规则构成差异化。投入领域专家时间，并重点测试并发出价。',
    ],
  },
  seller: {
    label: ['Seller fee policy', '卖家费率政策'],
    expected: 'core',
    reason: [
      'Seller fee policy helps attract and retain sellers in this strategy. Invest in the fee rules that drive that outcome.',
      '在这一策略里，卖家费率政策有助于吸引和留住卖家。把资源投入真正影响这一结果的计费规则。',
    ],
  },
  listing: {
    label: ['Listing discovery', '查找商品'],
    expected: 'supporting',
    reason: [
      'Finding listed items makes the auction possible. This strategy relies on the auction rules for differentiation, so keep discovery fit for purpose.',
      '买家要能找到商品才能参与竞拍。这一策略的差异化来自竞拍规则，商品发现做到满足业务需要即可。',
    ],
  },
  membership: {
    label: ['Membership registration', '会员注册'],
    expected: 'supporting',
    reason: [
      'Registration enables bidders to participate and supplies eBidder member identities. Fund the auction-specific needs and reuse commodity identity services where they fit.',
      '注册让竞买者得以参与，并提供 eBidder 会员标识。投入专属的竞拍会员需求，适合的身份能力可复用通用服务。',
    ],
  },
  disputes: {
    label: ['Dispute case handling', '争议工单处理'],
    expected: 'generic',
    reason: [
      'The workshop assumes ordinary case tracking fits an existing product. Validate the fit before building a custom system.',
      '本练习假设现有产品可以胜任普通工单跟踪。先确认现成产品的适配程度，再决定是否自研。',
    ],
  },
} as const satisfies Record<string, { label: Wording; expected: Classification; reason: Wording }>

export type Capability = keyof typeof capabilities
export const capabilityIds = Object.keys(capabilities) as Capability[]

export const feeRules = {
  deferred: ['Fees can be posted after close', '允许结拍后入账'],
  'before-confirmation': ['Applicable fees must post before confirmation', '应付费用入账后才能确认结拍'],
} as const satisfies Record<string, Wording>

type FeeRule = keyof typeof feeRules

export const downstreamPatterns = {
  acl: ['Anticorruption Layer (ACL)', '防腐层（ACL）'],
  conformist: ['Conformist', '遵奉者（Conformist）'],
  shared: ['Shared Kernel (joint)', '共享内核（双方共管）'],
} as const satisfies Record<string, Wording>

type Pattern = keyof typeof downstreamPatterns
type RelationId = 'fee' | 'dispute'

export interface RelationChoice {
  ohs: boolean
  downstream: Pattern | ''
}

export interface StormingModel {
  placements: Record<Card, Lane>
  classifications: Partial<Record<Capability, Classification>>
  feeRule: FeeRule
  relations: Record<string, RelationChoice>
}

const defaults: RelationChoice = { ohs: false, downstream: '' }

export function blankModel(): StormingModel {
  const placements = Object.fromEntries(cardIds.map(card => [card, 'unassigned'])) as Record<Card, Lane>
  return { placements, classifications: {}, feeRule: 'deferred', relations: {} }
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function hasKey<T extends object>(value: T, candidate: unknown): candidate is Extract<keyof T, string> {
  return typeof candidate === 'string' && Object.hasOwn(value, candidate)
}

function readModel(candidate: unknown): StormingModel {
  const model = blankModel()
  if (!record(candidate)) return model

  const { placements, classifications: chosen, feeRule, relations } = candidate
  if (record(placements)) {
    for (const card of cardIds) {
      const lane = placements[card]
      if (hasKey(lanes, lane)) model.placements[card] = lane
    }
  }
  if (record(chosen)) {
    for (const capability of capabilityIds) {
      const classification = chosen[capability]
      if (hasKey(classifications, classification)) model.classifications[capability] = classification
    }
  }
  if (hasKey(feeRules, feeRule)) model.feeRule = feeRule
  if (record(relations)) {
    for (const [key, choice] of Object.entries(relations)) {
      const [flow, from, to, extra] = key.split('/')
      if (!record(choice) || extra !== undefined || !hasKey(lanes, from) || !hasKey(lanes, to)
        || from === to || from === 'unassigned' || to === 'unassigned'
        || (flow !== 'fee' && flow !== 'fee-confirmation' && flow !== 'dispute')) continue
      model.relations[key] = {
        ohs: choice.ohs === true,
        downstream: hasKey(downstreamPatterns, choice.downstream) ? choice.downstream : '',
      }
    }
  }
  return model
}

export const stormingStorageKey = 'ddd-interactive-academy:storming-sandbox:v1'
const version = 1
interface SavedModel {
  version: typeof version
  revision: number
  model: StormingModel
}
let inPage: SavedModel | null = null

function readSaved(raw: string | null): SavedModel | null {
  if (!raw) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (!record(value) || value.version !== version || typeof value.revision !== 'number'
      || !Number.isSafeInteger(value.revision) || value.revision < 1 || !record(value.model)) return null
    return { version, revision: value.revision, model: readModel(value.model) }
  } catch {
    return null
  }
}

export function loadStormingModel(): { model: StormingModel; storageAvailable: boolean } {
  let latest = inPage
  let storageAvailable = true
  try {
    const saved = readSaved(window.localStorage.getItem(stormingStorageKey))
    if (saved && (!latest || saved.revision > latest.revision)) latest = saved
  } catch {
    storageAvailable = false
  }
  if (window.location.protocol === 'file:') {
    // Match the course profile's protection against a stale immediate file reload.
    try {
      const tab = readSaved(window.sessionStorage.getItem(stormingStorageKey))
      if (tab && (!latest || tab.revision > latest.revision)) latest = tab
    } catch { /* Local and in-page state still work without the session mirror. */ }
  }
  inPage = latest
  return { model: latest?.model ?? blankModel(), storageAvailable }
}

export function saveStormingModel(model: StormingModel): boolean {
  inPage = { version, revision: Math.max(Date.now(), (inPage?.revision ?? 0) + 1), model }
  const saved = JSON.stringify(inPage)
  if (window.location.protocol === 'file:') {
    try {
      window.sessionStorage.setItem(stormingStorageKey, saved)
    } catch { /* Continue to the durable store. */ }
  }
  try {
    window.localStorage.setItem(stormingStorageKey, saved)
    return true
  } catch {
    return false
  }
}

export interface Relation {
  id: RelationId
  label: Wording
  from: Lane
  to: Lane
  contract: Wording
  meaning: 'distinct' | 'aligned'
  key: string
}

export function stormingRelations({ placements, feeRule }: StormingModel): Relation[] {
  const deferred = feeRule === 'deferred'
  const feeFrom = deferred ? placements['auction-closed'] : placements['fee-recorded']
  const feeTo = deferred ? placements['fee-recorded'] : placements['auction-closed']
  return [{
    id: 'fee',
    label: deferred ? ['Closed auction fact', '竞拍结束事实'] : ['Durable fee receipt', '费用入账凭据'],
    from: feeFrom,
    to: feeTo,
    contract: deferred
      ? ['An auction can close without a sale. The fee owner decides which closes are billable.',
        '竞拍结束时可能未成交。哪些结果可计费，由费用归属方判断。']
      : ['A fee receipt confirms a ledger entry. The auction owner must match it to the close request before confirming.',
        '费用凭据只证明账本已入账。竞拍归属方须核对凭据与结拍请求，再确认结拍。'],
    meaning: 'distinct',
    key: [deferred ? 'fee' : 'fee-confirmation', feeFrom, feeTo].join('/'),
  }, {
    id: 'dispute',
    label: ['Sale ID reference', '成交 ID 引用'],
    from: placements['auction-closed'],
    to: placements['dispute-case'],
    contract: ['A member opens the case later. The ticket uses the sale ID unchanged and the provider owns its format.',
      '之后由会员发起争议。工单沿用成交 ID，其格式由上游决定。'],
    meaning: 'aligned',
    key: ['dispute', placements['auction-closed'], placements['dispute-case']].join('/'),
  }]
}

export function placementOf(relation: Pick<Relation, 'from' | 'to'>) {
  if (relation.from === 'unassigned' || relation.to === 'unassigned') return 'unassigned'
  return relation.from === relation.to ? 'local' : 'crossing'
}

export function relationChoice(model: StormingModel, relation: Relation) {
  return model.relations[relation.key] ?? defaults
}

type Level = 'waiting' | 'sound' | 'review' | 'risk'
export interface Finding {
  level: Level
  message: Wording
}

export function boundaryFindings({ placements: p, feeRule }: StormingModel): Record<string, Finding> {
  const bid: Finding = p.auction === 'unassigned' || p['winning-bid'] === 'unassigned'
    ? {
      level: 'waiting',
      message: ['Place Auction and Winning bid to locate the bid decision.',
        '放置「竞拍」和「领先出价」，再判断由谁决定是否接受出价。'],
    }
    : p.auction === p['winning-bid']
      ? {
        level: 'sound',
        message: ['Auction can check the active period and update the leading bid under one owner. Submit two qualifying bids at the same instant and check the final winner.',
          '同一归属方可以同时检查竞拍有效期并更新领先出价。用两笔同时提交的合格出价检验最终赢家。'],
      }
      : {
        level: 'risk',
        message: ['Each bid must check the active period and update the winner together. A synchronous boundary call would put every bid at the mercy of another deployment. Two bids can race on the same old winner, or an outage can block all bids. Move the authoritative Winning bid to Auction’s context, then race two bids during a dependency outage.',
          '每笔出价都必须检查竞拍有效期并同时更新领先出价。跨边界同步调用会让每笔出价依赖另一个独立部署的系统。两笔出价可能同时根据旧的领先出价作决定，依赖故障也可能阻塞所有出价。把领先出价的权威状态移到竞拍所在上下文，再在依赖故障时测试两笔并发出价。'],
      }
  const listing: Finding = p.listing === 'unassigned' || p.auction === 'unassigned'
    ? {
      level: 'waiting',
      message: ['Place Listing and Auction to compare the two cuts.',
        '放置「商品刊登」和「竞拍」，比较两种划分。'],
    }
    : p.auction === p.listing
      ? {
        level: 'sound',
        message: ['Both aggregates can live in one context, as in the book. Preserve separate roots and check that a change to description leaves the bid rules intact.',
          '两个聚合可以归属同一上下文，原书采用了这种划分。保留独立的聚合根，并验证修改商品描述不会改变竞拍规则。'],
      }
      : {
        level: 'sound',
        message: ['A listing ID can cross this cut. With the bid decision kept local, Auction can tolerate a catalog outage. Test a bid while catalog reads fail.',
          '商品刊登 ID 可以跨过这条边界。只要出价决策仍由竞拍独立完成，目录暂时不可用时也能继续竞拍。让目录查询失败后再测试一次出价。'],
      }
  const producerPairs = [
    ['bid-accepted', 'auction'],
    ['auction-closed', 'auction'],
    ['dispute-opened', 'dispute-case'],
  ] as const
  const misplacedFact = producerPairs.find(([event, owner]) =>
    p[event] !== 'unassigned' && p[owner] !== 'unassigned' && p[event] !== p[owner])
  const producer: Finding = misplacedFact
    ? {
      level: 'risk',
      message: [
        `The ${cards[misplacedFact[0]].label[0]} fact belongs with its writer, ${cards[misplacedFact[1]].label[0]}. Publish from the committing owner; receivers can store projections.`,
        `「${cards[misplacedFact[0]].label[1]}」应与提交它的「${cards[misplacedFact[1]].label[1]}」同属一个上下文。由提交方发布事实，接收方可以保存投影。`,
      ],
    }
    : producerPairs.some(([event, owner]) => p[event] === 'unassigned' || p[owner] === 'unassigned')
      ? {
        level: 'waiting',
        message: ['Place each bid, close and dispute outcome with its proposed writer. Command entry points may delegate to that writer.',
          '放置出价、结拍、争议三类结果及其写入方。命令的入口可以委托给写入方。'],
      }
      : {
        level: 'sound',
        message: ['Each outcome has a local writer in this map. Check that a rejected command emits no success fact, even when the command enters through another context.',
          '三类结果都由所在上下文的写入方提交。测试命令从其他上下文进入并被拒绝时，系统不会发布成功事实。'],
      }
  const feePlacement = placementOf({ from: p['auction-closed'], to: p['fee-recorded'] })
  const fee: Finding = feePlacement === 'unassigned'
    ? {
      level: 'waiting',
      message: ['Place Auction closed and Seller fee recorded to inspect the closing guarantee.',
        '放置「竞拍已结束」和「卖家费用已入账」，检查这张图能否兑现结拍承诺。'],
    }
    : feeRule === 'deferred'
      ? feePlacement === 'crossing'
        ? {
          level: 'sound',
          message: ['Close can commit while the fee owner is unavailable. Deliver the close fact durably and deduplicate by close ID. Pause delivery and replay it twice; only one fee should be posted.',
            '费用归属方离线时仍可提交结拍。可靠传递结拍事实，并按结拍 ID 去重。暂停投递后重放两次，费用应只入账一次。'],
        }
        : {
          level: 'sound',
          message: ['Fee posting can follow close even within one context. Keep the fee decision explicit and check recovery after a crash between the two commits.',
            '即使在同一上下文，费用也可以在结拍后入账。明确计费决策，并测试两次提交之间发生崩溃后的恢复。'],
        }
      : feePlacement === 'crossing'
        ? {
          level: 'risk',
          message: ['Each billable close now depends on a durable fee receipt. A synchronous call can time out after posting the fee, and a context map pattern leaves that failure window intact. Keep confirmation pending until a recoverable receipt arrives, or redesign the commit owner. Drop the reply after posting and retry the close.',
            '现在每次需计费的结拍都依赖持久的入账凭据。同步调用可能已入账却返回超时，上下文映射模式无法消除这个窗口。可以保留待确认状态，等可恢复的入账凭据到达后再确认，或重新设计提交归属。测试入账后丢失响应并重试结拍。'],
        }
        : {
          level: 'review',
          message: ['A local boundary makes one commit feasible. Prove the confirmation and charge can commit together, or keep confirmation pending until a durable receipt exists. Kill the process after the first write and verify recovery.',
            '同一上下文使单次提交成为可能。验证确认与扣费能够共同提交，或保持待确认状态直到拿到持久凭据。在第一次写入后终止进程，检查恢复结果。'],
        }
  return {
    'bid-authority': bid,
    'listing-cut': listing,
    'event-ownership': producer,
    'policy-ownership': policyOwnership(p),
    'closing-fee': fee,
  }
}

function policyOwnership(placements: StormingModel['placements']): Finding {
  const policies = [placements.auction, placements['fee-recorded'], placements['dispute-case']]
  const assigned = policies.filter(lane => lane !== 'unassigned')
  if (new Set(assigned).size < assigned.length) return {
    level: 'review',
    message: [
      'Some auction, billing and dispute policies now share a boundary despite changing for different reasons. One team and release can be reasonable with separately owned modules. Change a fee or dispute policy and check whether bidding code or its release must change with it.',
      '竞拍、计费和争议政策各有变更原因，但其中一些共用了边界。一个团队统一发布也可以，前提是模块的责任各自清楚。更改一条计费或争议政策，检查是否必须跟着改动或发布竞拍代码。',
    ],
  }
  if (assigned.length < policies.length) return {
    level: 'waiting',
    message: [
      'Place Auction, Seller fee recorded and Dispute case to see which policies share a boundary.',
      '放置「竞拍」「卖家费用已入账」和「争议工单」，看看哪些政策共用边界。',
    ],
  }
  return {
    level: 'sound',
    message: [
      'Auction, billing and dispute decisions can evolve under separate owners. Try releasing a fee-rule change against the existing auction contract.',
      '竞拍、计费和争议决策可由各自的归属方演进。尝试沿用现有的竞拍契约，单独发布一项计费规则变更。',
    ],
  }
}

export function mappingFindings(model: StormingModel, relation: Relation, all: Relation[]): Finding[] {
  const placement = placementOf(relation)
  if (placement === 'unassigned') return [{
    level: 'waiting',
    message: ['Place both endpoints on the board to configure this relationship.',
      '把关系两端的卡片放到画板上，再配置映射。'],
  }]
  if (placement === 'local') return [{
    level: 'sound',
    message: ['Both endpoints share a context. Express the flow within its model; a cross-context mapping is unnecessary here.',
      '两端位于同一上下文。可以在该模型内表达这个流程，无需为它配置跨上下文映射。'],
  }]

  const choice = relationChoice(model, relation)
  const findings: Finding[] = []
  if (choice.ohs) {
    const consumers = new Set(all.filter(other => other.from === relation.from && placementOf(other) === 'crossing')
      .map(other => other.to))
    findings.push(consumers.size > 1
      ? {
        level: 'sound',
        message: ['This publisher has multiple mapped consumers. Standardize the fields they share and test backward-compatible changes with both. A consumer can still translate locally.',
          '该上游有多个已映射的使用方。为共用字段定义一致的契约，并与双方一起验证变更的向后兼容性。下游仍可按自己的模型翻译。'],
      }
      : {
        level: 'review',
        message: ['This board shows one consumer of this publisher so far. Compare an open host service’s versioning cost with a smaller explicit contract.',
          '当前图上只看到该上游的一个使用方。比较开放主机服务的版本治理成本与范围更小的显式契约。'],
      })
  }
  switch (choice.downstream) {
    case 'acl':
      findings.push(relation.meaning === 'distinct'
        ? { level: 'sound', message: model.feeRule === 'deferred'
          ? [
            'Translate the close fact at the downstream boundary, then let fee policy decide whether to charge. Send a no-sale close and check that it posts no fee.',
            '在下游边界转换结拍事实，由计费政策决定是否收费。发送一条未成交的结拍事实，确认不会入账。',
          ]
          : [
            'Translate the receipt at the downstream boundary. Let Auction match it to the pending confirmation. Send a receipt for a different auction and check that confirmation stays pending.',
            '在下游边界转换入账凭据，并由竞拍模型将其与待确认的结拍请求匹配。发送另一场竞拍的凭据，确认当前结拍仍为待确认。',
          ],
        }
        : { level: 'review', message: [
          'The sale ID currently has the same meaning on both sides. Compare a full translation layer with a small adapter, and pin the accepted ID format with a contract test.',
          '成交 ID 在双方模型中含义一致。比较完整防腐层和小型适配器的成本，并通过契约测试约束可接受的 ID 格式。',
        ] })
      break
    case 'conformist':
      findings.push(relation.meaning === 'distinct'
        ? { level: 'risk', message: [
          'Adopting the upstream model would import a decision with different meaning. Use a downstream translation and test no-sale closes or a mismatched receipt.',
          '直接沿用上游模型会把含义不同的判断带入下游。改用下游翻译，并测试未成交结拍或凭据与竞拍不匹配的情况。',
        ] }
        : { level: 'sound', message: [
          'Conforming for the sale ID keeps this integration small. The downstream accepts the provider’s format and change policy. Test a compatible update and a format change.',
          '只对成交 ID 遵循上游模型，可以保持集成足够小。下游接受上游的格式和变更政策。分别测试兼容更新和格式变化。',
        ] })
      break
    case 'shared':
      findings.push(relation.meaning === 'distinct'
        ? { level: 'risk', message: [
          'If sharing fee and auction rules makes every policy change require a coordinated release, the two deployable contexts behave like a distributed monolith. Share only concepts with identical meanings under joint ownership. Change a fee rule and see if Auction can still release independently.',
          '如果共享计费和竞拍规则使每次政策变更都要联动发布，两个独立部署的上下文实际会成为分布式单体。只共享含义一致且由双方共同维护的概念。试着更改费率规则，再验证竞拍能否独立发布。',
        ] }
        : { level: 'review', message: [
          'The sale ID could be a small kernel if both teams own it and run both compatibility suites before a change. With independent releases and a simple reference, compare the cost with adopting the published ID.',
          '如果双方共同管理成交 ID，并在变更前运行双方的兼容性测试，它可以成为一个小型共享内核。当前假设独立发布，引用也很简单，先比较共享代码与沿用已发布 ID 的成本。',
        ] })
      break
    default:
      findings.push({
        level: 'waiting',
        message: ['Choose how the downstream uses the contract, or specify joint ownership of the shared model.',
          '选择下游如何使用上游契约，或指定共享模型的双方共管方式。'],
      })
  }
  return findings
}
