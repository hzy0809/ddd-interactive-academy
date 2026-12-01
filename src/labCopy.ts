export type BilingualText = [english: string, chinese: string]

export type MappingSection = 'subdomains' | 'relationships'

export const mappingChoices = {
  core: ['Core', '核心子域'],
  supporting: ['Supporting', '支撑子域'],
  generic: ['Generic', '通用子域'],
  anticorruption: ['Anticorruption Layer', '防腐层'],
  'shared-kernel': ['Shared Kernel', '共享内核'],
  'open-host-service': ['Open Host Service', '开放主机服务'],
  conformist: ['Conformist', '遵奉者'],
} satisfies Record<string, BilingualText>

export type MappingChoice = keyof typeof mappingChoices

interface MappingCase {
  id: string
  title: BilingualText
  short: BilingualText
  prompt: BilingualText
  answer: MappingChoice
  rationale: BilingualText
  pages: number[]
}

export const mappingSections: Record<
  MappingSection,
  { title: BilingualText; question: BilingualText; choices: MappingChoice[]; cases: MappingCase[] }
> = {
  subdomains: {
    title: ['Classify capabilities', '判断子域类型'],
    question: ['How would you classify this capability for this business?', '对这家平台而言，这项能力属于哪类子域？'],
    choices: ['core', 'supporting', 'generic'],
    cases: [
      {
        id: 'auction',
        title: ['Run auctions and handle bids', '组织拍卖并处理出价'],
        short: ['Auction', '拍卖'],
        prompt: [
          'This marketplace wins business with its timed auctions and the rules governing how bidders compete.',
          '这家交易平台凭借限时拍卖和竞买规则赢得客户。',
        ],
        answer: 'core',
        rationale: [
          'The auction mechanism is part of the product’s competitive advantage. Invest in modeling its bid and timing rules with domain experts.',
          '拍卖机制是产品竞争优势的一部分。值得与领域专家一起深入建模，明确出价和时间规则。',
        ],
        pages: [34, 35],
      },
      {
        id: 'seller',
        title: ['Manage seller ratings and fees', '管理卖家评级与收费'],
        short: ['Seller', '卖家'],
        prompt: [
          'The marketplace differentiates itself through its seller ratings and its policies for charging seller fees.',
          '这家平台通过独特的卖家评级和收费政策形成差异化。',
        ],
        answer: 'core',
        rationale: [
          'The seller rules help define what makes this marketplace valuable. Give them the same sustained design attention as the auction rules.',
          '卖家规则构成了这家平台的独特价值，值得像拍卖规则一样持续投入设计。',
        ],
        pages: [34, 35],
      },
      {
        id: 'listing',
        title: ['Publish and browse listings', '发布和浏览拍品'],
        short: ['Listings', '拍品'],
        prompt: [
          'The catalogue lets bidders find items for sale. The marketplace competes on the auction and seller experience.',
          '拍品目录让竞买人找到待拍商品。这家平台靠拍卖体验和卖家体验参与竞争。',
        ],
        answer: 'supporting',
        rationale: [
          'Listings help customers reach and use the auction. The auction in this example can rely on a straightforward catalogue.',
          '拍品列表帮助客户找到并参与拍卖。本例用一份简单的目录就能支撑拍卖业务。',
        ],
        pages: [34, 35],
      },
      {
        id: 'membership',
        title: ['Register marketplace members', '注册平台会员'],
        short: ['Membership', '会员注册'],
        prompt: [
          'The bidder needs an account and marketplace preferences before taking part in auctions.',
          '竞买人需要注册账号并设置平台偏好，才能参与拍卖。',
        ],
        answer: 'supporting',
        rationale: [
          'Membership enables people to bid. For this auction site, account registration and member details serve the policies that differentiate the business.',
          '会员功能让用户可以出价。在这家拍卖平台上，注册和会员资料为形成差异化的业务规则提供支撑。',
        ],
        pages: [34, 35],
      },
      {
        id: 'disputes',
        title: ['Track customer dispute tickets', '跟踪客户纠纷工单'],
        short: ['Disputes', '纠纷工单'],
        prompt: [
          'Support staff use a standard ticket queue to track disputes between buyers and sellers. A commercial product meets their needs.',
          '客服人员使用标准的工单队列跟踪买卖双方的纠纷。市售产品就能满足他们的需求。',
        ],
        answer: 'generic',
        rationale: [
          'The required work is ordinary case tracking. An off-the-shelf package leaves the team more time to improve the auction and seller experience.',
          '这里需要的是常规的工单跟踪。采用现成软件，团队就能把更多时间投入拍卖体验和卖家体验。',
        ],
        pages: [35, 37],
      },
      {
        id: 'trust',
        title: ['Resolve disputes at a trust-first marketplace', '在以信任为核心卖点的平台解决纠纷'],
        short: ['New strategy', '新业务策略'],
        prompt: [
          'Imagine a different marketplace. Customers choose it for its unique evidence review and fast resolution of high-value disputes.',
          '设想另一家交易平台。客户选择它，是因为它有独特的证据审核流程，并且能迅速解决高金额交易的纠纷。',
        ],
        answer: 'core',
        rationale: [
          'In this hypothetical business, dispute resolution is what customers come for. Classify the role the capability plays in the specific business.',
          '在这家设想中的平台上，纠纷处理正是吸引客户的能力。要根据这项能力在具体业务中的作用来划分子域。',
        ],
        pages: [37],
      },
    ],
  },
  relationships: {
    title: ['Choose a relationship', '选择上下文关系'],
    question: [
      'Which context mapping pattern best fits this team relationship?',
      '哪种上下文映射模式最适合这种团队关系？',
    ],
    choices: ['anticorruption', 'shared-kernel', 'open-host-service', 'conformist'],
    cases: [
      {
        id: 'legacy',
        title: ['Auction and the legacy seller registry', '拍卖上下文与旧版卖家登记系统'],
        short: ['Legacy registry', '旧版卖家登记'],
        prompt: [
          'Auction depends on seller eligibility from an upstream legacy registry. The registry team cannot change its API. Auction has its own eligibility vocabulary, while the registry exposes internal account and flag codes.',
          '拍卖上下文依赖上游旧系统提供的卖家资格信息。登记系统团队无法更改 API。拍卖上下文有自己的资格术语，而登记系统暴露的是内部账号和标记代码。',
        ],
        answer: 'anticorruption',
        rationale: [
          'Auction can translate at its boundary and keep its eligibility rules in its own model. The Auction team owns the cost of keeping that translation current.',
          '拍卖上下文可以在边界转换数据，让资格规则保留在自己的模型中。拍卖团队负责维护转换规则，使它跟上上游变化。',
        ],
        pages: [95, 96],
      },
      {
        id: 'shared',
        title: ['Auction and the bidding rules team', '拍卖上下文与竞价规则团队'],
        short: ['Shared bid rules', '共享竞价规则'],
        prompt: [
          'Two contexts use exactly the same bid-increment policy. Their teams can jointly approve changes and run both suites whenever the policy changes.',
          '两个限界上下文使用完全相同的加价规则。每当规则发生变化，双方团队都能共同审批修改并运行各自的测试套件。',
        ],
        answer: 'shared-kernel',
        rationale: [
          'Share the small policy with joint ownership. Both teams save duplicate rule maintenance and accept the tighter release and testing dependency.',
          '两支团队可以共享并共同维护这项小规则，避免重复维护，同时接受更紧密的发布和测试依赖。',
        ],
        pages: [96, 97],
      },
      {
        id: 'public',
        title: ['Auction and its result consumers', '拍卖上下文与结果的使用方'],
        short: ['Public results', '公开拍卖结果'],
        prompt: [
          'The Auction team owns bid results. Listings, Receipts and Reporting need the same result fields, and all three are independently mapping the same upstream internals.',
          '拍卖团队负责竞价结果。拍品、收据和报表上下文需要相同的结果字段，却各自映射着同一套上游内部数据。',
        ],
        answer: 'open-host-service',
        rationale: [
          'The upstream Auction team can maintain one explicit contract with a simplified result model. Consumers can reuse it, and Auction must manage contract changes across clients.',
          '上游拍卖团队可以用简化的结果模型维护一份明确的契约。各个使用方可以复用契约，拍卖团队则需要协调变更对各客户端的影响。',
        ],
        pages: [97, 98],
      },
      {
        id: 'supplier',
        title: ['Seller payouts and a payment provider', '卖家结算与支付服务商'],
        short: ['Payment provider', '支付服务商'],
        prompt: [
          'The upstream provider will not change its API for the payouts team. Its vocabulary is adequate for this small workflow, and keeping a separately translated model would cost more than it would save.',
          '上游支付服务商不会为结算团队修改 API。它的术语足以应付这段简单流程，单独维护一套模型并做转换会得不偿失。',
        ],
        answer: 'conformist',
        rationale: [
          'The payouts team can adopt the provider’s model and avoid a translation layer. The team accepts that upstream changes and terminology can shape its downstream implementation.',
          '结算团队可以直接采用支付服务商的模型，省去转换层，同时接受上游的术语与变更会影响下游实现。',
        ],
        pages: [100],
      },
    ],
  },
}
