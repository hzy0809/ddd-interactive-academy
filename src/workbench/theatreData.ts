export type TheatreScenarioId = 'rich-model' | 'aggregate' | 'domain-events' | 'cqrs'

type Copy = readonly [english: string, chinese: string]

type Metric = {
  id: string
  label: Copy
  value: Copy
}

export type TheatreOutcome = {
  metrics: readonly Metric[]
  pendingProjection?: boolean
}

type TheatreCase = {
  id: string
  title: Copy
  question: Copy
}

type CaseRun = (id: string, deliverProjection: boolean) => TheatreOutcome

export type TheatreStage = {
  title: Copy
  smell: Copy
  purpose: Copy
  cost: Copy
  pages: readonly number[]
  code: string
  run: CaseRun
}

export type TheatreScenario = {
  title: Copy
  example: Copy
  rule: Copy
  cases: readonly TheatreCase[]
  stages: readonly TheatreStage[]
}

const numeral = (value: number | string): Copy => [String(value), String(value)]
const accepted: Copy = ['Accepted', '已接受']
const denied: Copy = ['Rejected', '已拒绝']

// The auction starts with one winning bid. This slice only exercises that bidder's maximum.
const bidCases = {
  'late-import': { imported: true, minute: 61, maximum: 95 },
  'legal-raise': { imported: false, minute: 59, maximum: 95 },
  'late-live': { imported: false, minute: 61, maximum: 95 },
} as const

function bidRun(owner: 'service' | 'auction' | 'winning-bid', importBypasses: boolean): CaseRun {
  return (id) => {
    const bid = bidCases[id as keyof typeof bidCases]
    let maximum = 80
    const closesAt = 60
    let route: Copy = ['Direct field write', '直接写入字段']

    function attemptRaise() {
      if (!(bid.imported && importBypasses)) {
        route = owner === 'service' ? ['Bidding service', '竞价服务'] : ['Auction', '拍卖']
        if (bid.minute >= closesAt) return denied
        if (owner === 'winning-bid') route = ['Auction → WinningBid', '拍卖 → 当前领先出价']
        if (bid.maximum <= maximum) return denied
      }
      maximum = bid.maximum
      return accepted
    }

    const decision = attemptRaise()
    return { metrics: [
      { id: 'decision', label: ['Maximum raise', '提高最高出价'], value: decision },
      { id: 'maximum', label: ['Stored maximum', '保存的最高出价'], value: numeral(`$${maximum}`) },
      { id: 'route', label: ['Rule path', '规则路径'], value: route },
    ] }
  }
}

const auction: TheatreScenario = {
  title: ['Rich model', '充血模型'],
  example: ['Raising the winning bid', '提高当前领先出价的上限'],
  rule: [
    'The winning bidder may raise their $80 maximum while the auction is open. You will exercise live bidding and an imported bid against the same auction rule.',
    '拍卖仍在进行时，当前领先者可以提高原本为 $80 的最高出价。你将用实时出价和导入出价检验同一条规则。',
  ],
  cases: [
    { id: 'late-import', title: ['Import a $95 maximum after close', '结束后导入 $95 的最高出价'], question: ['Can the import change a closed auction?', '导入流程能修改已结束的拍卖吗？'] },
    { id: 'legal-raise', title: ['Raise to $95 while open', '进行中提高到 $95'], question: ['Does the current winner still get the higher maximum?', '当前领先者还能成功提高最高出价吗？'] },
    { id: 'late-live', title: ['Raise to $95 live after close', '结束后实时提高到 $95'], question: ['What does the main bidding path already protect?', '实时出价路径原本就保护了什么？'] },
  ],
  stages: [
    {
      title: ['Transaction script', '事务脚本'],
      smell: ['The main service checks the rule, but the import writes a public field.', '主服务检查规则，但导入流程直接写入公开字段。'],
      purpose: ['Run both entry points against the same maximum to find the bypass.', '让两个入口尝试修改同一个最高出价，找出能绕过规则的路径。'],
      cost: ['A new caller has to discover and repeat the checks.', '每个新调用方都要找到并重复这些检查。'],
      pages: [66, 67, 68],
      code: `class Auction {
  public DateTime ClosesAt;
  public Money WinningMaximum;
}

Result RaiseLive(Auction auction, Money max, DateTime now) {
  if (now >= auction.ClosesAt) return Rejected;
  if (max <= auction.WinningMaximum) return Rejected;
  auction.WinningMaximum = max;
  return Accepted;
}

Result ImportRaise(Auction auction, Money max, DateTime now) {
  auction.WinningMaximum = max;
  return Accepted;
}`,
      run: bidRun('service', true),
    },
    {
      title: ['Move the rule', '迁移规则'],
      smell: ['The service still knows both checks and how to change the winning maximum.', '服务掌握两条检查规则，还知道如何修改最高出价。'],
      purpose: ['Give Auction the bidding operation and move the checks with it.', '把出价操作和检查一起交给 Auction。'],
      cost: ['Existing direct writers can still bypass the operation until they migrate.', '直接写入的调用方在迁移前依然可以绕过这个操作。'],
      pages: [64, 68],
      code: `class Auction {
  public DateTime ClosesAt;
  public Money WinningMaximum;

  public Result PlaceBidFor(Money max, DateTime now) {
    if (now >= ClosesAt) return Rejected;
    if (max <= WinningMaximum) return Rejected;
    WinningMaximum = max;
    return Accepted;
  }
}

Result RaiseLive(Auction auction, Money max, DateTime now) {
  return auction.PlaceBidFor(max, now);
}

Result ImportRaise(Auction auction, Money max, DateTime now) {
  auction.WinningMaximum = max;
  return Accepted;
}`,
      run: bidRun('auction', true),
    },
    {
      title: ['Close the bypass', '封住绕行入口'],
      smell: ['The import still has a writable alias to the maximum.', '导入流程仍能直接写入最高出价。'],
      purpose: ['Make the maximum read-only to callers and route the import through PlaceBidFor.', '调用方只能读取最高出价，导入也统一经过 PlaceBidFor。'],
      cost: ['Import now needs the bid timestamp and must handle business rejections.', '导入需要提供出价时间，并处理业务拒绝。'],
      pages: [64, 68],
      code: `class Auction {
  public DateTime ClosesAt { get; private set; }
  public Money WinningMaximum { get; private set; }

  public Result PlaceBidFor(Money max, DateTime now) {
    if (now >= ClosesAt) return Rejected;
    if (max <= WinningMaximum) return Rejected;
    WinningMaximum = max;
    return Accepted;
  }
}

Result RaiseLive(Auction auction, Money max, DateTime now) {
  return auction.PlaceBidFor(max, now);
}

Result ImportRaise(Auction auction, Money max, DateTime now) {
  return auction.PlaceBidFor(max, now);
}`,
      run: bidRun('auction', false),
    },
    {
      title: ['Delegate to WinningBid', '交给 WinningBid'],
      smell: ['Auction owns both the auction window and how a winning bid changes.', 'Auction 同时负责拍卖时限和领先出价的变化规则。'],
      purpose: ['Keep the time check on Auction and give maximum increases to WinningBid.', '由 Auction 检查时间，让 WinningBid 负责提高最高出价。'],
      cost: ['There is one more domain concept to test, worth keeping when bidding rules evolve.', '模型多了一个需要测试的概念。在出价规则会演进时，这一职责划分才有价值。'],
      pages: [64],
      code: `class Auction {
  public DateTime ClosesAt { get; private set; }
  private WinningBid winner;
  public Money WinningMaximum => winner.Maximum;

  public Result PlaceBidFor(Money max, DateTime now) {
    if (now >= ClosesAt) return Rejected;
    return winner.RaiseMaximumTo(max);
  }
}

class WinningBid {
  public Money Maximum { get; private set; }

  internal Result RaiseMaximumTo(Money max) {
    if (max <= Maximum) return Rejected;
    Maximum = max;
    return Accepted;
  }
}

Result RaiseLive(Auction auction, Money max, DateTime now) {
  return auction.PlaceBidFor(max, now);
}

Result ImportRaise(Auction auction, Money max, DateTime now) {
  return auction.PlaceBidFor(max, now);
}`,
      run: bidRun('winning-bid', false),
    },
  ],
}

const basketCases = {
  'legacy-over-limit': { legacy: true, quantity: 11 },
  'legal-limit': { legacy: true, quantity: 10 },
  'root-over-limit': { legacy: false, quantity: 11 },
} as const

function basketRun(rootExists: boolean, enforcesLimit: boolean, leaksLine: boolean): CaseRun {
  return (id) => {
    const edit = basketCases[id as keyof typeof basketCases]
    const usesRoot = rootExists && !(edit.legacy && leaksLine)
    const permitted = !(usesRoot && enforcesLimit && edit.quantity > 10)
    const stored = permitted ? edit.quantity : 4
    return { metrics: [
      { id: 'decision', label: ['Quantity change', '数量变更'], value: permitted ? accepted : denied },
      { id: 'quantity', label: ['Stored quantity', '保存的数量'], value: numeral(stored) },
      { id: 'valid', label: ['At most 10', '最多 10 件'], value: stored <= 10 ? ['Satisfied', '满足'] : ['Violated', '已违反'] },
      { id: 'route', label: ['Write path', '写入路径'], value: usesRoot ? ['Basket root', 'Basket 聚合根'] : ['Direct line edit', '直接修改篮子条目'] },
    ] }
  }
}

const basket: TheatreScenario = {
  title: ['Aggregate invariant', '聚合不变量'],
  example: ['Changing a basket quantity', '修改购物篮商品数量'],
  rule: [
    'A basket may hold at most 10 units of any one product. One product starts at quantity 4. Try the main screen and the legacy editor that used to hold a reference to the line.',
    '购物篮中每种商品最多 10 件。有一种商品原本为 4 件。请试试主界面，以及曾经持有条目引用的旧版编辑器。',
  ],
  cases: [
    { id: 'legacy-over-limit', title: ['Set 11 in the legacy editor', '旧版编辑器设为 11 件'], question: ['Does a checked root protect an item that callers can still edit directly?', '如果调用方仍能直接修改条目，聚合根的检查能保护规则吗？'] },
    { id: 'legal-limit', title: ['Set exactly 10 in the legacy editor', '旧版编辑器设为恰好 10 件'], question: ['Does the edit at the allowed limit still succeed?', '达到允许上限的修改还能成功吗？'] },
    { id: 'root-over-limit', title: ['Set 11 from the main screen', '主界面设为 11 件'], question: ['At which step does the main path protect the cap?', '主路径从哪一步开始保护这条上限？'] },
  ],
  stages: [
    {
      title: ['Mutable basket lines', '可变的购物篮条目'],
      smell: ['Both screens can mutate an item returned by the basket.', '两个界面都能修改从购物篮取出的条目。'],
      purpose: ['Observe the stored quantity after an over-limit edit.', '观察超限修改后实际保存的数量。'],
      cost: ['Every writer can leave the basket in an invalid state.', '任何写入方都可能使购物篮变成无效状态。'],
      pages: [451],
      code: `class Basket {
  public List<Line> Items;
}

Result EditFromMain(Basket basket, ProductId product, int qty) {
  basket.Items.Find(product).Quantity = qty;
  return Accepted;
}

Result EditFromLegacy(Basket basket, ProductId product, int qty) {
  basket.Items.Find(product).Quantity = qty;
  return Accepted;
}`,
      run: basketRun(false, false, true),
    },
    {
      title: ['Name the root operation', '命名聚合根操作'],
      smell: ['The main screen has to understand how to look up and change a line.', '主界面必须知道如何查找和修改条目。'],
      purpose: ['Introduce ChangeQuantityOf and migrate the main screen without changing outcomes.', '引入 ChangeQuantityOf，迁移主界面，同时保持原有结果。'],
      cost: ['Both write paths still exist during the migration.', '迁移期间，两条写入路径仍然同时存在。'],
      pages: [450, 451],
      code: `class Basket {
  public List<Line> Items;

  public Result ChangeQuantityOf(ProductId product, int qty) {
    Items.Find(product).Quantity = qty;
    return Accepted;
  }
}

Result EditFromMain(Basket basket, ProductId product, int qty) {
  return basket.ChangeQuantityOf(product, qty);
}

Result EditFromLegacy(Basket basket, ProductId product, int qty) {
  basket.Items.Find(product).Quantity = qty;
  return Accepted;
}`,
      run: basketRun(true, false, true),
    },
    {
      title: ['Enforce the cap', '检查数量上限'],
      smell: ['The new root operation accepts any quantity.', '聚合根的新操作仍然接受任意数量。'],
      purpose: ['Reject quantities above 10 before writing. Try the main screen and the legacy editor.', '在写入前拒绝超过 10 的数量。分别试试主界面和旧版编辑器。'],
      cost: ['Checking one path still leaves every leaked line writable.', '检查了一条路径，外部持有的条目仍然可以改写。'],
      pages: [451],
      code: `class Basket {
  public List<Line> Items;

  public Result ChangeQuantityOf(ProductId product, int qty) {
    if (qty > 10) return Rejected;
    Items.Find(product).Quantity = qty;
    return Accepted;
  }
}

Result EditFromMain(Basket basket, ProductId product, int qty) {
  return basket.ChangeQuantityOf(product, qty);
}

Result EditFromLegacy(Basket basket, ProductId product, int qty) {
  basket.Items.Find(product).Quantity = qty;
  return Accepted;
}`,
      run: basketRun(true, true, true),
    },
    {
      title: ['Encapsulate the lines', '封装购物篮条目'],
      smell: ['The old editor can bypass the root with a mutable line reference.', '旧版编辑器能通过可变的条目引用绕过聚合根。'],
      purpose: ['Expose immutable line views and send both editors through the root.', '对外提供不可变的条目视图，让两个编辑器都通过聚合根写入。'],
      cost: ['Existing consumers need a migration. Concurrent storage writes require their own commit protection.', '现有调用方需要迁移。持久化的并发写入还需要提交层保护。'],
      pages: [451, 465, 466],
      code: `class Basket {
  private List<Line> items;
  public IReadOnlyList<LineView> Lines => items.ToImmutableViews();

  public Result ChangeQuantityOf(ProductId product, int qty) {
    if (qty > 10) return Rejected;
    items.Find(product).Quantity = qty;
    return Accepted;
  }
}

Result EditFromMain(Basket basket, ProductId product, int qty) {
  return basket.ChangeQuantityOf(product, qty);
}

Result EditFromLegacy(Basket basket, ProductId product, int qty) {
  return basket.ChangeQuantityOf(product, qty);
}`,
      run: basketRun(true, true, false),
    },
  ],
}

const deliveryCases = {
  'late-unavailable': { minutes: 31, refundServiceUp: false },
  'on-time': { minutes: 29, refundServiceUp: false },
  'late-success': { minutes: 31, refundServiceUp: true },
} as const

type DeliveryGuaranteeFailed = Readonly<{ orderId: string }>

function deliveryRun(method: 'direct' | 'native-event' | 'recorded' | 'explicit-result'): CaseRun {
  return (id) => {
    const { minutes, refundServiceUp } = deliveryCases[id as keyof typeof deliveryCases]
    const orderId = 'P-42'
    let received = false
    let domainReturned = false
    let requests = 0
    let refundsAccepted = 0
    let result: Copy = ['Confirmed', '已确认']

    function requestRefund(_orderId: string) {
      requests += 1
      if (!refundServiceUp) throw new Error('Refund unavailable')
      refundsAccepted += 1
    }

    function confirmReceipt(onLate: (orderId: string) => void) {
      if (received) return
      received = true
      if (minutes > 30) onLate(orderId)
    }

    try {
      if (method === 'direct') {
        confirmReceipt(requestRefund)
        domainReturned = true
      } else if (method === 'native-event') {
        const onGuaranteeFailed = (event: DeliveryGuaranteeFailed) => requestRefund(event.orderId)
        confirmReceipt((lateOrder) => onGuaranteeFailed({ orderId: lateOrder }))
        domainReturned = true
      } else {
        const recorded: DeliveryGuaranteeFailed[] = []
        confirmReceipt((lateOrder) => recorded.push({ orderId: lateOrder }))
        domainReturned = true
        for (const event of recorded) requestRefund(event.orderId)
      }
    } catch {
      result = method === 'explicit-result'
        ? ['Confirmed · refund follow-up required', '已确认 · 需要跟进退款']
        : ['Refund unavailable error', '退款服务不可用错误']
    }

    return { metrics: [
      { id: 'delivery', label: ['In-memory delivery state', '内存中的配送状态'], value: received ? ['Delivered', '已送达'] : ['Pending', '待送达'] },
      { id: 'domain-returned', label: ['Domain call returned', '领域调用正常返回'], value: domainReturned ? ['Yes', '是'] : ['No', '否'] },
      { id: 'refund-attempts', label: ['Refund requests', '退款请求次数'], value: numeral(requests) },
      { id: 'refunds-accepted', label: ['Refund requests accepted', '已受理的退款请求数'], value: numeral(refundsAccepted) },
      { id: 'decision', label: ['Application result', '应用层结果'], value: result },
    ] }
  }
}

const directDeliveryCode = `class OrderForDelivery {
  private bool delivered;

  public void ConfirmReceipt(int minutes, RefundGateway refunds) {
    if (delivered) return;
    delivered = true;
    if (minutes > 30) refunds.RequestRefund(Id);
  }
}

Result Confirm(OrderForDelivery order, int minutes) {
  order.ConfirmReceipt(minutes, refunds);
  return Confirmed;
}`

const nativeDeliveryCode = `record DeliveryGuaranteeFailed(OrderId Order);

class OrderForDelivery {
  private bool delivered;
  public event Action<DeliveryGuaranteeFailed> GuaranteeFailed;

  public void ConfirmReceipt(int minutes) {
    if (delivered) return;
    delivered = true;
    if (minutes > 30) GuaranteeFailed?.Invoke(new(Id));
  }
}

Result Confirm(OrderForDelivery order, int minutes) {
  order.GuaranteeFailed += RequestRefund;
  try {
    order.ConfirmReceipt(minutes);
    return Confirmed;
  } finally {
    order.GuaranteeFailed -= RequestRefund;
  }
}

void RequestRefund(DeliveryGuaranteeFailed failure) {
  refunds.RequestRefund(failure.Order);
}`

const recordedDeliveryModel = `record DeliveryGuaranteeFailed(OrderId Order);

class OrderForDelivery {
  private bool delivered;
  private List<DeliveryGuaranteeFailed> recorded = new();

  public void ConfirmReceipt(int minutes) {
    if (delivered) return;
    delivered = true;
    if (minutes > 30) recorded.Add(new(Id));
  }

  public IReadOnlyList<DeliveryGuaranteeFailed> TakeRecorded() {
    var pending = recorded.ToArray();
    recorded.Clear();
    return pending;
  }
}`

const recordedRefundHandler = `void RequestRefund(DeliveryGuaranteeFailed failure) {
  refunds.RequestRefund(failure.Order);
}`

const delivery: TheatreScenario = {
  title: ['Domain events', '领域事件'],
  example: ['Confirming a late pizza delivery', '确认迟到的披萨配送'],
  rule: [
    'A delivery beyond 30 minutes breaks the promise and calls for a refund request. Try a refund gateway failure and watch where it interrupts confirmation.',
    '送达超过 30 分钟就违反配送承诺，需要发起退款请求。试试退款接口不可用时，会在哪一层打断送达确认。',
  ],
  cases: [
    { id: 'late-unavailable', title: ['31 minutes · refund service unavailable', '31 分钟 · 退款服务不可用'], question: ['When the refund fails, where has confirmation already returned?', '退款失败时，送达确认流程已经从哪一层返回？'] },
    { id: 'on-time', title: ['29 minutes · refund service unavailable', '29 分钟 · 退款服务不可用'], question: ['Does an on-time delivery avoid calling the failing gateway?', '准时送达会避开不可用的退款接口吗？'] },
    { id: 'late-success', title: ['31 minutes · refund service available', '31 分钟 · 退款服务可用'], question: ['Does a late delivery still produce one refund request?', '迟到的配送仍然只发起一次退款请求吗？'] },
  ],
  stages: [
    {
      title: ['Call the gateway directly', '直接调用退款接口'],
      smell: ['The order needs a refund gateway to finish its domain method.', '订单的领域方法要依赖退款接口才能执行完毕。'],
      purpose: ['Isolate the observable effects of the gateway throwing after the order marks delivery.', '让退款接口在订单标记送达后抛出错误，观察影响。'],
      cost: ['A technical failure interrupts the domain call after it changes in-memory state.', '领域代码改变内存状态后，技术故障会打断这次调用。'],
      pages: [406, 411, 424],
      code: directDeliveryCode,
      run: deliveryRun('direct'),
    },
    {
      title: ['Publish a fact', '发布领域事实'],
      smell: ['OrderForDelivery knows exactly how the refund is requested.', 'OrderForDelivery 知道退款请求是怎样发起的。'],
      purpose: ['Publish DeliveryGuaranteeFailed and bind the refund handler in the application.', '发布 DeliveryGuaranteeFailed，由应用层绑定退款处理器。'],
      cost: ['The synchronous callback can still throw inside ConfirmReceipt.', '同步回调仍然可能在 ConfirmReceipt 内抛出错误。'],
      pages: [406, 411, 412],
      code: nativeDeliveryCode,
      run: deliveryRun('native-event'),
    },
    {
      title: ['Record, then dispatch', '记录事件后再分发'],
      smell: ['A synchronous callback interrupts the still-running domain method.', '同步回调会打断尚未返回的领域方法。'],
      purpose: ['Collect pending facts and run handlers after ConfirmReceipt returns.', '先积累待处理的事实，等 ConfirmReceipt 返回后再运行处理器。'],
      cost: ['The application owns dispatch. A handler failure still surfaces to its caller.', '应用层负责分发，处理器失败仍会传给调用方。'],
      pages: [419, 420],
      code: `${recordedDeliveryModel}

Result Confirm(OrderForDelivery order, int minutes) {
  order.ConfirmReceipt(minutes);
  foreach (var failure in order.TakeRecorded()) RequestRefund(failure);
  return Confirmed;
}

${recordedRefundHandler}`,
      run: deliveryRun('recorded'),
    },
    {
      title: ['Report follow-up explicitly', '明确返回待跟进状态'],
      smell: ['A single exception hides which part of the operation finished.', '一个异常让调用方看不出操作的哪一部分已经完成。'],
      purpose: ['In this adaptation, surface the refund failure as a separate follow-up result.', '本练习在应用层单独返回退款待跟进的结果。'],
      cost: ['The caller must handle the follow-up. This simulator only keeps in-memory state.', '调用方要处理待跟进状态。本模拟只保留内存状态。'],
      pages: [419, 420],
      code: `${recordedDeliveryModel}

Result Confirm(OrderForDelivery order, int minutes) {
  order.ConfirmReceipt(minutes);
  try {
    foreach (var failure in order.TakeRecorded()) RequestRefund(failure);
    return Confirmed;
  } catch (RefundUnavailable) {
    return ConfirmedRefundFollowUpRequired;
  }
}

${recordedRefundHandler}`,
      run: deliveryRun('explicit-result'),
    },
  ],
}

const redemptionCases = {
  overdraw: [70],
  'valid-redeem': [20],
  'repeat-redeem': [30, 30],
} as const

function redemptionRun(mode: 'combined' | 'command' | 'same-store' | 'delayed'): CaseRun {
  return (id, deliverProjection) => {
    const amounts = redemptionCases[id as keyof typeof redemptionCases]
    let balance = 50
    let readBalance = balance
    const queuedBalances: number[] = []
    const decisions = amounts.map((amount) => {
      if (amount > balance) return denied
      balance -= amount
      if (mode === 'delayed') queuedBalances.push(balance)
      else readBalance = balance
      return accepted
    })
    if (deliverProjection) {
      for (const remaining of queuedBalances) readBalance = remaining
      queuedBalances.length = 0
    }
    const loaded: Copy = mode === 'combined' || mode === 'command'
      ? ['Customer incl. contact, loyalty and addresses', 'Customer，含联系方式、会员状态和地址']
      : ['Gift balance only', '仅礼券余额']
    const reply: Copy = mode === 'combined'
      ? ['Decision + dashboard', '操作结果和仪表盘']
      : ['Acknowledgement', '操作确认']
    return {
      pendingProjection: queuedBalances.length > 0,
      metrics: [
        { id: 'decision', label: ['Redemption', '礼券兑换'], value: [decisions.map(([en]) => en).join(' → '), decisions.map(([, zh]) => zh).join(' → ')] },
        { id: 'write-balance', label: ['Authoritative balance', '权威余额'], value: numeral(`$${balance}`) },
        { id: 'dashboard', label: ['Dashboard balance', '仪表盘余额'], value: numeral(`$${readBalance}`) },
        { id: 'loaded', label: ['Write loads', '写入侧加载内容'], value: loaded },
        { id: 'reply', label: ['Write response', '写入响应'], value: reply },
      ],
    }
  }
}

const largeCustomer = `class Customer {
  public ContactDetails Contact;
  public LoyaltyStatus Loyalty;
  public AddressBook Addresses;
  public Money GiftBalance;

  public Ack Redeem(Money amount) {
    if (amount > GiftBalance) return Rejected;
    GiftBalance -= amount;
    return Accepted;
  }
}`

const namedRedemption = `record RedeemGiftCertificate(CustomerId Customer, Money Amount);`

const giftBalanceModel = `class GiftBalance {
  public Money Remaining { get; private set; }

  public Ack Redeem(Money amount) {
    if (amount > Remaining) return Rejected;
    Remaining -= amount;
    return Accepted;
  }
}`

const redemption: TheatreScenario = {
  title: ['CQRS', 'CQRS'],
  example: ['Redeeming a gift certificate', '兑换礼券余额'],
  rule: [
    'A customer has a $50 gift balance. Redemption checks the available balance. The customer dashboard also shows contact, loyalty and address details.',
    '客户有 $50 礼券余额。兑换时必须检查可用余额。客户仪表盘还显示联系方式、会员状态和地址。',
  ],
  cases: [
    { id: 'overdraw', title: ['Attempt a $70 redemption', '尝试兑换 $70'], question: ['Can a request spend more than the available balance?', '请求能花掉超过可用余额的金额吗？'] },
    { id: 'valid-redeem', title: ['Redeem $20', '兑换 $20'], question: ['When does the dashboard reflect the accepted redemption?', '兑换成功后，仪表盘什么时候显示新余额？'] },
    { id: 'repeat-redeem', title: ['Redeem $30, then try another $30', '先兑换 $30，再尝试兑换 $30'], question: ['If the dashboard is stale, which balance decides the second request?', '仪表盘还未更新时，第二笔请求以哪个余额为准？'] },
  ],
  stages: [
    {
      title: ['One customer model', '共用一个客户模型'],
      smell: ['The write loads a customer model shaped around everything on the dashboard.', '写入加载的客户模型包含仪表盘上的全部信息。'],
      purpose: ['Inspect what a redemption loads and returns, and check the balance rule.', '查看兑换加载和返回的内容，并检查余额规则。'],
      cost: ['A screen requirement can enlarge the write model.', '界面新增需求就可能让写入模型变大。'],
      pages: [674, 675],
      code: `${largeCustomer}

RedemptionReply RedeemAndShow(CustomerId customerId, Money amount) {
  var customer = customers.Load(customerId);
  var result = customer.Redeem(amount);
  if (result == Accepted) customers.Save(customer);
  return new(result, MapDashboard(customer));
}

Dashboard Show(CustomerId customerId) {
  return MapDashboard(customers.Load(customerId));
}`,
      run: redemptionRun('combined'),
    },
    {
      title: ['Name the command', '明确写入命令'],
      smell: ['RedeemAndShow combines a business task and a report.', 'RedeemAndShow 把业务任务和报表查询合并在一个操作里。'],
      purpose: ['Make redemption a named command that acknowledges the outcome. Call Show separately.', '把兑换写成命令并返回处理结果，另外调用 Show 获取仪表盘。'],
      cost: ['The client makes a separate query. The write still loads the full Customer.', '客户端要单独发起查询。写入仍然加载完整的 Customer。'],
      pages: [673, 675],
      code: `${namedRedemption}

${largeCustomer}

Ack Handle(RedeemGiftCertificate command) {
  var customer = customers.Load(command.Customer);
  var result = customer.Redeem(command.Amount);
  if (result == Accepted) customers.Save(customer);
  return result;
}

Dashboard Show(CustomerId customerId) {
  return MapDashboard(customers.Load(customerId));
}`,
      run: redemptionRun('command'),
    },
    {
      title: ['Split the models', '拆分读写模型'],
      smell: ['The write still loads presentation data that the redemption rule never reads.', '写入仍加载兑换规则用不到的界面数据。'],
      purpose: ['Load only the gift balance for commands. Query a dashboard DTO directly from the same store.', '命令只加载礼券余额。查询从同一存储直接读取仪表盘 DTO。'],
      cost: ['The query has its own mapping. The dashboard still sees the saved balance immediately.', '查询有了单独的映射。仪表盘仍然立即看到保存的新余额。'],
      pages: [675, 676, 679],
      code: `${namedRedemption}

${giftBalanceModel}

Ack Handle(RedeemGiftCertificate command) {
  var balance = balances.Load(command.Customer);
  var result = balance.Redeem(command.Amount);
  if (result == Accepted) balances.Save(balance);
  return result;
}

Dashboard Show(CustomerId customerId) {
  return store.SelectDashboard(customerId);
}`,
      run: redemptionRun('same-store'),
    },
    {
      title: ['Try a delayed projection', '尝试延迟更新投影'],
      smell: ['If reporting needs independent scaling, it still reads from the shared store.', '如果报表需要独立扩展，目前仍要读取共享存储。'],
      purpose: ['Queue an updated balance for a separate dashboard projection and advance it by hand.', '将更新后的余额放入队列，供单独的仪表盘投影使用，再手动处理队列。'],
      cost: ['The screen can lag the write. A production queue needs reliable delivery and freshness monitoring.', '仪表盘可能落后于写入。生产队列还需要可靠交付和新鲜度监测。'],
      pages: [678, 679, 681],
      code: `${namedRedemption}
record GiftBalanceChanged(CustomerId Customer, Money Remaining);

${giftBalanceModel}

Ack Handle(RedeemGiftCertificate command) {
  var balance = balances.Load(command.Customer);
  var result = balance.Redeem(command.Amount);
  if (result == Accepted) {
    balances.Save(balance);
    queue.Enqueue(new GiftBalanceChanged(command.Customer, balance.Remaining));
  }
  return result;
}

Dashboard Show(CustomerId customerId) {
  return projection.SelectDashboard(customerId);
}

void Apply(GiftBalanceChanged change) {
  projection.SetGiftBalance(change.Customer, change.Remaining);
}`,
      run: redemptionRun('delayed'),
    },
  ],
}

export const theatreScenarios: Record<TheatreScenarioId, TheatreScenario> = {
  'rich-model': auction,
  aggregate: basket,
  'domain-events': delivery,
  cqrs: redemption,
}

export type DiffLine = { kind: 'context' | 'add' | 'remove'; text: string; before?: number; after?: number }

export function diffSnapshots(previous: string | null, current: string): DiffLine[] {
  const after = current.split('\n')
  if (previous === null) return after.map((line, index) => ({ kind: 'context', text: line, after: index + 1 }))

  const before = previous.split('\n')
  // Retain the longest common subsequence so a projection of each side reconstructs its snapshot.
  const shared = Array.from({ length: before.length + 1 }, () => Array<number>(after.length + 1).fill(0))
  for (let i = before.length - 1; i >= 0; i -= 1) {
    for (let j = after.length - 1; j >= 0; j -= 1) {
      shared[i][j] = before[i] === after[j] ? shared[i + 1][j + 1] + 1 : Math.max(shared[i + 1][j], shared[i][j + 1])
    }
  }

  const lines: DiffLine[] = []
  let i = 0
  let j = 0
  while (i < before.length || j < after.length) {
    if (i < before.length && j < after.length && before[i] === after[j]) {
      lines.push({ kind: 'context', text: before[i], before: i + 1, after: j + 1 })
      i += 1
      j += 1
    } else if (i < before.length && (j === after.length || shared[i + 1][j] >= shared[i][j + 1])) {
      lines.push({ kind: 'remove', text: before[i], before: i + 1 })
      i += 1
    } else {
      lines.push({ kind: 'add', text: after[j], after: j + 1 })
      j += 1
    }
  }
  return lines
}
