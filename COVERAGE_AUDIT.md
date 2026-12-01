# DDD Academy content depth audit

26 November 2026 · *Patterns, Principles, and Practices of Domain-Driven Design* · 26 lessons and 728 printed chapter pages.

The largest actionable gaps were in Chapters **21, 12, 22 and 13**. A learner could identify the relevant pattern and still ship the wrong address, duplicate an external action, or misread a committed record. These four formed the first build. The second batch completed Chapters **25, 26, 11 and 10**. Each of the eight has a bilingual worked comparison and an additional scenario that asks for a written decision before revealing the choices. [Open the course](ddd/academy/index.html)

## What changed

| Signal | Before enrichment | Published course |
|---|---:|---:|
| Lesson / book prose words | 10,224 / 161,703 (6.3%) | 13,735 / 161,703 (8.5%) |
| Explicit same-chapter listing IDs / numbered listings | 23/405 (5.7%) | 67/405 (16.5%) |
| Numbered textbook tables represented / total | 0/7 (0.0%) | 7/7 (100.0%) |
| Aligned / detected quantitative prose pages | 2/13 (15.4%) | 6/13 (46.2%) |
| Structured lesson tables / comparison candidates | 0 / 0 | 15 / 9 |
| Worked examples in the added workshop format | 0 | 13 |
| Explicit formula or predicate fields | 0 | 6 |
| Additional Architect’s Dilemma questions | 0 | 8 |

The original 52 before/after code panels and 78 scored questions are still present. The seven numbered book tables have distinct purposes. Tables 13-1 and 13-2 describe HTTP operations and status families. Tables 22-1 and 22-2 contain observations about one customer. Tables 26-1 through 26-3 specify report formats. The new lessons identify authored values inserted into the blank formats and distinguish those from the book’s own data.

## Why these eight

The automatic baseline queue begins with Chapters 12, 22, 19, 10, 11, 21, 4 and 13. It sorts by the number of headings with weak evidence, then the prose ratio and unlinked listings. The editorial order below also asks whether a missing decision can produce a plausible wrong outcome after the existing lesson. That promoted Chapters 25 and 26. Chapter 19 already tests illegal aggregate mutation and stale-version retry. Chapter 4 already tests first versus repeat claims. Their remaining gaps appear in the full chapter review.

| Priority · chapter | Failure the baseline lesson left unresolved | Restored decision or test | Book evidence |
|---|---|---|---|
| 1 · [Ch. 21](src/data/chapters/21.json) | A rejected bid can leave committed audit history. The book devotes 116 listings to this chapter. The old code panel explicitly linked two. | All four historical adapters face the same two bids. Hold a retry to inspect history after a zero-row update. Verify that the EF token advances and that the RavenDB index is current before interpreting a fresh read. | [p. 530](.cache/chapters/chapter-21.md#pdf-576) · [p. 550](.cache/chapters/chapter-21.md#pdf-596) · [p. 567](.cache/chapters/chapter-21.md#pdf-613) · [p. 570](.cache/chapters/chapter-21.md#pdf-616) · [p. 587](.cache/chapters/chapter-21.md#pdf-633) · [p. 591](.cache/chapters/chapter-21.md#pdf-637) |
| 2 · [Ch. 12](src/data/chapters/12.json) | A version cutover can drop delayed orders or make Shipping use a later address. | Four rollout phases, a frozen Billing consumer, two input versions, a local address join and independent retry/duplicate traces. | [p. 217](.cache/chapters/chapter-12.md#pdf-263) · [p. 220](.cache/chapters/chapter-12.md#pdf-266) · [p. 229](.cache/chapters/chapter-12.md#pdf-275) · [p. 232](.cache/chapters/chapter-12.md#pdf-278) |
| 3 · [Ch. 22](src/data/chapters/22.json) | The displayed zero, the entitled five minutes and the corrected balance answer different questions. | Both source tables, their inconsistent historical cell, a versioned snapshot/suffix trace and a backdated-correction dilemma. | [p. 596](.cache/chapters/chapter-22.md#pdf-642) · [p. 597](.cache/chapters/chapter-22.md#pdf-643) · [p. 598](.cache/chapters/chapter-22.md#pdf-644) · [p. 608](.cache/chapters/chapter-22.md#pdf-654) |
| 4 · [Ch. 13](src/data/chapters/13.json) | The HTTP caller and the Atom subscriber cross different failure boundaries. A single retry rule can duplicate a follow or a notification. | Both original HTTP tables, durable append versus lost POST response, and recovery when the last feed entry is in an archive. | [p. 266](.cache/chapters/chapter-13.md#pdf-312) · [p. 267](.cache/chapters/chapter-13.md#pdf-313) · [p. 290](.cache/chapters/chapter-13.md#pdf-336) · [p. 301](.cache/chapters/chapter-13.md#pdf-347) |
| 5 · [Ch. 25](src/data/chapters/25.json) | A pre-commit “after” log gives an attractive but insufficient answer to a caller. | Compare command decorators, local policy events and request/reply. The transfer case adds a commit timeout, a stale replica and one request identity. | [p. 703](.cache/chapters/chapter-25.md#pdf-749) · [p. 704](.cache/chapters/chapter-25.md#pdf-750) · [p. 705](.cache/chapters/chapter-25.md#pdf-751) · [p. 707](.cache/chapters/chapter-25.md#pdf-753) |
| 6 · [Ch. 26](src/data/chapters/26.json) | A one-month SQL test agrees with the requested rate even when the query gives the wrong result over two months. | All three report layouts, one run with two monthly populations, a quarter with an empty month, and missing-versus-zero territory counts. | [p. 721](.cache/chapters/chapter-26.md#pdf-767) · [p. 722](.cache/chapters/chapter-26.md#pdf-768) · [p. 726](.cache/chapters/chapter-26.md#pdf-772) · [p. 734](.cache/chapters/chapter-26.md#pdf-780) |
| 7 · [Ch. 11](src/data/chapters/11.json) | Database sharing and later synchronization give different promises during a legacy outage. The old lesson concentrated on messaging availability. | Compare Bubble, Autonomous Bubble and Open Host Service against who owns the data and which operations can safely continue. | [p. 158](.cache/chapters/chapter-11.md#pdf-204) · [p. 159](.cache/chapters/chapter-11.md#pdf-205) · [p. 160](.cache/chapters/chapter-11.md#pdf-206) · [p. 161](.cache/chapters/chapter-11.md#pdf-207) |
| 8 · [Ch. 10](src/data/chapters/10.json) | A generic modeling cycle elides the coupon boundary and the distinction between eligibility and the discount base. | Revisit the original coupon examples, separate the two calculations and change one business fact before choosing the model. | [p. 137](.cache/chapters/chapter-10.md#pdf-183) · [p. 141](.cache/chapters/chapter-10.md#pdf-187) |

## Measurements for all 26 chapters

The table gives the **pre-enrichment baseline**. Each chapter link opens its extracted text. The five heading counts are exact primary titles / explained secondary labels / topical candidates / page-only / no signal. For code, the left side counts explicitly linked own-chapter listing IDs. The 52 standalone course panels also include adaptations and examples borrowed from other chapters. For quantities, a match requires relevant terms and a matching quantity or computed-share cue on the cited printed page. A dash means no detected source denominator.

| Ch. | Printed pages | Lesson / book prose | Heading counts | Linked / source listings | Linked / source tables | Aligned / candidate quantity pages |
|---|---:|---:|---:|---:|---:|---:|
| [1 · What Is Domain-Driven Design?](.cache/chapters/chapter-01.md) | 3–14 | 336/4,268 (7.9%) | 0/0/2/24/0 | — | — | — |
| [2 · Distilling the Problem Domain](.cache/chapters/chapter-02.md) | 15–30 | 329/6,590 (5.0%) | 0/1/2/11/13 | — | — | 1/2 |
| [3 · Focusing on the Core Domain](.cache/chapters/chapter-03.md) | 31–40 | 216/3,660 (5.9%) | 0/0/1/14/2 | — | — | — |
| [4 · Model-Driven Design](.cache/chapters/chapter-04.md) | 41–58 | 306/6,678 (4.6%) | 0/1/1/15/13 | — | — | — |
| [5 · Domain Model Implementation Patterns](.cache/chapters/chapter-05.md) | 59–72 | 352/3,456 (10.2%) | 0/3/4/1/1 | 1/6 | — | — |
| [6 · Maintaining the Integrity of Domain Models with Bounded Contexts](.cache/chapters/chapter-06.md) | 73–90 | 288/4,992 (5.8%) | 0/0/2/12/3 | — | — | — |
| [7 · Context Mapping](.cache/chapters/chapter-07.md) | 91–104 | 433/4,067 (10.6%) | 0/3/4/13/4 | — | — | — |
| [8 · Application Architecture](.cache/chapters/chapter-08.md) | 105–120 | 296/4,105 (7.2%) | 0/1/5/11/5 | — | — | — |
| [9 · Common Problems for Teams Starting Out with Domain-Driven Design](.cache/chapters/chapter-09.md) | 121–130 | 307/4,687 (6.6%) | 0/0/1/15/9 | — | — | — |
| [10 · Applying the Principles, Practices, and Patterns of DDD](.cache/chapters/chapter-10.md) | 131–148 | 317/7,423 (4.3%) | 0/0/0/24/14 | 2/2 | — | 0/1 |
| [11 · Introduction to Bounded Context Integration](.cache/chapters/chapter-11.md) | 151–180 | 319/10,237 (3.1%) | 0/1/2/10/25 | — | — | 0/1 |
| [12 · Integrating via Messaging](.cache/chapters/chapter-12.md) | 181–244 | 409/14,331 (2.9%) | 0/0/1/17/37 | 3/27 | — | 0/1 |
| [13 · Integrating via HTTP with RPC and REST](.cache/chapters/chapter-13.md) | 245–306 | 389/13,933 (2.8%) | 0/0/1/3/23 | 1/30 | 0/2 | — |
| [14 · Introducing the Domain Modeling Building Blocks](.cache/chapters/chapter-14.md) | 309–328 | 471/3,744 (12.6%) | 0/0/4/6/4 | 1/7 | — | — |
| [15 · Value Objects](.cache/chapters/chapter-15.md) | 329–360 | 477/5,764 (8.3%) | 0/1/1/12/8 | 1/31 | — | — |
| [16 · Entities](.cache/chapters/chapter-16.md) | 361–388 | 443/6,316 (7.0%) | 0/0/1/8/10 | 1/22 | — | — |
| [17 · Domain Services](.cache/chapters/chapter-17.md) | 389–404 | 414/3,046 (13.6%) | 0/0/1/10/6 | 2/16 | — | — |
| [18 · Domain Events](.cache/chapters/chapter-18.md) | 405–426 | 401/3,994 (10.0%) | 0/0/3/8/9 | 1/23 | — | — |
| [19 · Aggregates](.cache/chapters/chapter-19.md) | 427–468 | 571/10,510 (5.4%) | 0/0/3/19/21 | 1/13 | — | 0/2 |
| [20 · Factories](.cache/chapters/chapter-20.md) | 469–478 | 289/1,574 (18.4%) | 0/0/1/5/2 | 2/8 | — | — |
| [21 · Repositories](.cache/chapters/chapter-21.md) | 479–594 | 833/11,915 (7.0%) | 0/0/6/14/15 | 2/116 | — | — |
| [22 · Event Sourcing](.cache/chapters/chapter-22.md) | 595–642 | 548/9,297 (5.9%) | 0/0/4/21/28 | 1/36 | 0/2 | 0/4 |
| [23 · Architecting Application User Interfaces](.cache/chapters/chapter-23.md) | 645–668 | 370/3,036 (12.2%) | 0/0/1/8/1 | 1/15 | — | — |
| [24 · CQRS: An Architecture of a Bounded Context](.cache/chapters/chapter-24.md) | 669–686 | 289/4,295 (6.7%) | 0/0/1/15/10 | 1/6 | — | — |
| [25 · Commands: Application Service Patterns for Processing Business Use Cases](.cache/chapters/chapter-25.md) | 687–712 | 290/4,751 (6.1%) | 0/1/0/6/8 | 1/29 | — | — |
| [26 · Queries: Domain Reporting](.cache/chapters/chapter-26.md) | 713–736 | 531/5,034 (10.5%) | 0/0/5/11/1 | 1/18 | 0/3 | 1/2 |

### Changed chapters after enrichment

| Ch. | Lesson / book prose | Heading counts | Linked / source listings | Worked examples (with code) | Lesson tables (linked / source) | Quantity pages (formula fields) |
|---|---:|---:|---:|---:|---:|---:|
| [10](src/data/chapters/10.json) | 606/7,423 (8.2%) | 0/0/0/28/10 | 2/2 | 1 (1) | 1 (—) | 1/1 (1) |
| [11](src/data/chapters/11.json) | 636/10,237 (6.2%) | 0/1/4/13/20 | — | 1 (0) | 1 (—) | 0/1 (0) |
| [12](src/data/chapters/12.json) | 1,051/14,331 (7.3%) | 0/0/3/22/30 | 10/27 | 2 (1) | 2 (—) | 0/1 (0) |
| [13](src/data/chapters/13.json) | 1,061/13,933 (7.6%) | 0/0/1/9/17 | 11/30 | 2 (1) | 2 (2/2) | — (0) |
| [21](src/data/chapters/21.json) | 1,284/11,915 (10.8%) | 0/0/8/12/15 | 13/116 | 1 (1) | 1 (—) | — (1) |
| [22](src/data/chapters/22.json) | 1,060/9,297 (11.4%) | 0/0/4/25/24 | 7/36 | 2 (0) | 3 (2/2) | 2/4 (2) |
| [25](src/data/chapters/25.json) | 578/4,751 (12.2%) | 0/1/1/9/4 | 9/29 | 2 (1) | 1 (—) | — (0) |
| [26](src/data/chapters/26.json) | 871/5,034 (17.3%) | 0/0/5/11/1 | 3/18 | 2 (1) | 4 (3/3) | 2/2 (2) |

The workshops target particular decisions within each selected chapter. For example, Chapter 12 still leaves the historical retry configuration in Listing 12-14 to the source reader. Chapter 21 traces the bid conflict across four adapters with different persistence semantics. Other repository listings, including read-only query implementations, remain available in the original. Chapter 22’s single-user daily call projection remains briefly treated. The counts above and the heading inventory expose the remaining scope.

## What the existing lessons taught and where depth was lost

These are source-checked observations of the baseline. The chapter links open the lesson data. The page links lead to the relevant original section, including topics still available for later study in the other eighteen chapters.

| Course | Existing evidence | Missing section, compressed choice or counterexample | Source section and printed page |
|---|---|---|---|
| [Ch. 1](src/data/chapters/01.json) | The late-bid exercise asks who decides the cutoff. | Figure 1-1 distinguishes domain complexity from complexity introduced by the design. The lesson gives no change to classify. | The Challenges of Creating Software for Complex Problem Domains · A Lack of Organization [p. 4](.cache/chapters/chapter-01.md#pdf-50) · [p. 5](.cache/chapters/chapter-01.md#pdf-51) |
| [Ch. 2](src/data/chapters/02.json) | The free-delivery case tests both sides of $60 and an expert’s discount clarification. | Impact mapping gets a definition. The learner never tests whether faster checkout changed abandonment or bicycle sales. | Impact Mapping · Model Exploration Whirlpool [p. 25](.cache/chapters/chapter-02.md#pdf-71) · [p. 29](.cache/chapters/chapter-02.md#pdf-75) |
| [Ch. 3](src/data/chapters/03.json) | The mapping lab changes the strategy and makes disputes a core concern. | The book also considers an organization with no core domain and an interface that lets a supporting implementation be replaced. | Build Subdomains for Replacement Rather than Reuse · What if You Have no Core Domain? [p. 38](.cache/chapters/chapter-03.md#pdf-84) · [p. 40](.cache/chapters/chapter-03.md#pdf-86) |
| [Ch. 4](src/data/chapters/04.json) | First and repeat lost-delivery claims already exercise how a model changes behavior. | The domestic/international paperwork example distinguishes a business variation from swapping courier gateways. That contrast lacks a worked application. | Focus Your Code at the Right Level of Abstraction · Abstract Behavior Not Implementations [p. 54](.cache/chapters/chapter-04.md#pdf-100) · [p. 55](.cache/chapters/chapter-04.md#pdf-101) |
| [Ch. 5](src/data/chapters/05.json) | The code places bid increments inside or outside the model. A functional basket is mentioned. | An immutable-looking basket can share a mutable item list through a shallow copy. Keeping the old basket and adding a duplicate would expose the difference. | Anemic Domain Model and Functional Programming · Table Module [p. 67](.cache/chapters/chapter-05.md#pdf-113) · [p. 70](.cache/chapters/chapter-05.md#pdf-116) |
| [Ch. 6](src/data/chapters/06.json) | Promotion and Loyalty own different meanings of Product. | The Context Game first elicits responsibilities separately. The course does not walk the conflicting definitions or the book’s non-one-to-one context/subdomain map. | Context Game · The Difference between a Subdomain and a Bounded Context [p. 85](.cache/chapters/chapter-06.md#pdf-131) · [p. 88](.cache/chapters/chapter-06.md#pdf-134) |
| [Ch. 7](src/data/chapters/07.json) | The map and lab already exercise supplier influence, translation and published contracts. | Separate Ways and Partnership are absent as integration choices. The lesson cannot test a decision to avoid integration altogether. | Separate Ways · Partnership [p. 98](.cache/chapters/chapter-07.md#pdf-144) · [p. 99](.cache/chapters/chapter-07.md#pdf-145) |
| [Ch. 8](src/data/chapters/08.json) | A persistence-adapter swap tests the port and domain behavior. | Figures 8-10 through 8-12 show three read paths. The reporting section does not compare domain mapping, direct queries and a separate event-fed view on one request. | Domain Reporting · Read Models versus Transactional Models [p. 116](.cache/chapters/chapter-08.md#pdf-162) · [p. 118](.cache/chapters/chapter-08.md#pdf-164) |
| [Ch. 9](src/data/chapters/09.json) | Duplicate product selection gives the learner an expert answer that changes a test. | The book’s noniterative counterexample remains implicit. A single expert handoff leaves no opportunity to challenge the model with a second case. | Attempting Collaboration When a Domain Expert Is Not Behind the Project · Learning in a Noniterative Development Methodology [p. 128](.cache/chapters/chapter-09.md#pdf-174) |
| [Ch. 10](src/data/chapters/10.json) | The overseas quantity limit already distinguishes 49 + 1 from 50 + 1. | The distinct coupon example on p. 137 was absent. It separates strict eligibility at $50 from the amount on which the 10% discount is calculated. | Select a Behavior and Model Around a Concrete Scenario · Rinse and Repeat [p. 137](.cache/chapters/chapter-10.md#pdf-183) · [p. 141](.cache/chapters/chapter-10.md#pdf-187) |
| [Ch. 11](src/data/chapters/11.json) | The order scenario distinguishes accepting work from guaranteeing payment while Billing is down. | The migration options did not compare data ownership, legacy outages, synchronization and the cost of a common service contract. | Autonomous Bubble Context · Exposing Legacy Systems as Services [p. 158](.cache/chapters/chapter-11.md#pdf-204) · [p. 160](.cache/chapters/chapter-11.md#pdf-206) |
| [Ch. 12](src/data/chapters/12.json) | The payment lesson already tests a crash after charging but before a local handoff. | A frozen Billing endpoint, delayed V1 delivery and Shipping’s local order/address join were never tested together. | Handling Versioning with NServiceBus’s Polymorphic Handlers · Bounded Contexts Store All the Data They Need Locally [p. 216](.cache/chapters/chapter-12.md#pdf-262) · [p. 232](.cache/chapters/chapter-12.md#pdf-278) |
| [Ch. 13](src/data/chapters/13.json) | The WCF boundary, HAL entry point and a moved link relation were exercised. | No resource-method or status-family table. Losing a POST response and losing an Atom checkpoint were mentioned without tracing their different side effects. | REST Fully Embraces HTTP · Building Event‐Driven REST Systems with ASP.NET Web API [p. 266](.cache/chapters/chapter-13.md#pdf-312) · [p. 304](.cache/chapters/chapter-13.md#pdf-350) |
| [Ch. 14](src/data/chapters/14.json) | Product identity, Money addition and atomic activation of a verified name/address pair were worked. | Module cohesion was omitted. No worked shipping-band selection includes both parcel contents and box weight. | Domain Services · Modules [p. 317](.cache/chapters/chapter-14.md#pdf-363) · [p. 319](.cache/chapters/chapter-14.md#pdf-365) |
| [Ch. 15](src/data/chapters/15.json) | Canonical value equality, hashing and an inclusive bid threshold were exercised. | Only one bid band edge was worked. Same-row, serialized and separate-table persistence were named without round-tripping a value or querying a component. | Enhancing Explicitness · Flat Denormalization [p. 332](.cache/chapters/chapter-15.md#pdf-378) · [p. 358](.cache/chapters/chapter-15.md#pdf-404) |
| [Ch. 16](src/data/chapters/16.json) | The lesson distinguishes book editions and copies and diagnoses the unassigned LastNight property. | The booking decision stops at the prohibition. It never compares a named policy exception with exposing different operations in different states. | Implementing Validation and Invariants with Specifications · Avoid the State Pattern; Use Explicit Modeling [p. 375](.cache/chapters/chapter-16.md#pdf-421) · [p. 385](.cache/chapters/chapter-16.md#pdf-431) |
| [Ch. 17](src/data/chapters/17.json) | A team winner breaks Winners.Single() in the gaming example. | The booking notification lacks a three-way trace through application orchestration, an explicit method dependency and a subscriber. | Applying Double Dispatch · Decoupling with Domain Events [p. 398](.cache/chapters/chapter-17.md#pdf-444) · [p. 403](.cache/chapters/chapter-17.md#pdf-449) |
| [Ch. 18](src/data/chapters/18.json) | First versus repeated late confirmation and rollback of an outbox entry were exercised. | Dispatch and subscription lifetimes under two overlapping operations were only named. Which handler receives each event is unresolved. | Handling Threading Issues · Application Service Layer Testing [p. 415](.cache/chapters/chapter-18.md#pdf-461) · [p. 424](.cache/chapters/chapter-18.md#pdf-470) |
| [Ch. 19](src/data/chapters/19.json) | The auction lab rejects an illegal direct mutation. The decision tests stale-version retry. | Loyalty’s delayed activation lacks a worked threshold crossing or replay. The earlier $100 illustration and the later $1,000 example use different policies. | Rules That Span Multiple Aggregates · Asynchronous Eventual Consistency [p. 439](.cache/chapters/chapter-19.md#pdf-485) · [p. 465](.cache/chapters/chapter-19.md#pdf-511) |
| [Ch. 20](src/data/chapters/20.json) | Basket.Add creates a child or increments an existing item. The delivery-option fallback is exercised. | The alternative order factory’s compensation is missing. The next legal action after restoring a placeholder delivery option is also unexplored. | Factory Methods on Aggregates · Factories for Reconstitution [p. 474](.cache/chapters/chapter-20.md#pdf-520) · [p. 476](.cache/chapters/chapter-20.md#pdf-522) |
| [Ch. 21](src/data/chapters/21.json) | The existing decision distinguishes tracked entities from detached objects using a fresh read. | The adapter summaries never follow both history inserts and the conditional auction update for one rejected bid. A correct visible winner can hide leaked history. | NHibernate Example · Micro ORM Example [p. 528](.cache/chapters/chapter-21.md#pdf-574) · [p. 592](.cache/chapters/chapter-21.md#pdf-638) |
| [Ch. 22](src/data/chapters/22.json) | First-append concurrency was exercised. The lab also performs a full synthetic replay. | The phone dispute, its historical cutoff, and a snapshot plus its exact suffix had no learner trace. A current allowance cannot explain an earlier display. | Temporal Queries · Adding Snapshot Persistence and Reloading [p. 596](.cache/chapters/chapter-22.md#pdf-642) · [p. 609](.cache/chapters/chapter-22.md#pdf-655) |
| [Ch. 23](src/data/chapters/23.json) | The checkout-owned markup exercise and a partial Promotion failure clarify UI ownership. | Autonomous event-fed screens and authoritative reads on access were not tested at the same outage and freshness requirement. | Autonomous · Authoritative [p. 646](.cache/chapters/chapter-23.md#pdf-692) · [p. 649](.cache/chapters/chapter-23.md#pdf-695) |
| [Ch. 24](src/data/chapters/24.json) | The flow lab distinguishes commit from a delayed read projection. | Read-side lag after a successful write and a queued command that might later be rejected never face the learner side by side. | Scaling the Read Side: An Eventually Consistent Read Model · Scaling the Write Side: Using Asynchronous Commands [p. 678](.cache/chapters/chapter-24.md#pdf-724) · [p. 685](.cache/chapters/chapter-24.md#pdf-731) |
| [Ch. 25](src/data/chapters/25.json) | There was already an annotation warning that an inner completion log precedes commit. | The caller’s observable result after that log was missing. The processor stack, local policy event and request/reply mapping need different evidence of success. | Command Processor · Request/Reply Pattern [p. 696](.cache/chapters/chapter-25.md#pdf-742) · [p. 712](.cache/chapters/chapter-25.md#pdf-758) |
| [Ch. 26](src/data/chapters/26.json) | The diagnosis decision already computes a changing monthly share under two cutoffs. | Listing 26-7 uses range-wide denominators for monthly rows. The lesson lacked a two-month check and a territory example separating a missing feed from a confirmed zero. | Querying a Datastore · Composed UI [p. 721](.cache/chapters/chapter-26.md#pdf-767) · [p. 735](.cache/chapters/chapter-26.md#pdf-781) |

## Reading the ratios

**Headings.** All 654 printed contents entries were located in the chapter bodies. At baseline, 12 had an exact explained secondary label and 57 had a topical match. Another 313 had only a page overlap and 272 had no automated signal. Multiple headings can share a printed page. A lesson can use a different title, or cover a concept in a later chapter. For example, Chapter 7’s diagram explains Open Host Service, but the chapter does not teach the Separate Ways decision. The audit script prints the status, printed interval and strongest candidate lesson units for every heading.

**Prose and code.** Identical lesson passages within a chapter count once. Source-reader copies, the contents list, code, table cells and quiz option text do not increase the lesson prose numerator. The book-side filter removes page furniture, code fences, identified headings and known table areas. Extracted figure labels and irregular layout can still contribute words. Explicit code provenance includes an identified listing used by a panel or traced in a worked example. One panel can combine listings and a short adaptation can cite several. An unlinked ID can still be mentioned in an annotation. For example, the Chapter 15 lessons explain rounded equality beyond the single listing explicitly attributed by its original code panel.

**Quantitative rules.** The prose detector found 13 candidate pages. It misses rules embedded in listings and source tables, and can count numeric illustrations such as the bicycle-sales target on p. 26. Independently, a manual pass recorded 28 named calculations, boundary rules or numerical settings across the book. At baseline, 7 had a worked course application, 16 received brief treatment and 5 were missing. That yields 25.0% worked coverage in this selected sample. The sample favors rules with observable inputs and results. It cannot provide a whole-book formula denominator.

| Sample rule | Before | What can be checked |
|---|---|---|
| Free delivery at $60 | Worked | Start at $50. Adding $11 or $9 produces different delivery messages. [p. 23](.cache/chapters/chapter-02.md#pdf-69) |
| Coupon eligibility and amount | Absent | Exactly $50 fails the strict eligibility test. At $60 the stated 10% example gives $6. [p. 137](.cache/chapters/chapter-10.md#pdf-183) |
| Bid increment and rounded length | Worked | A price of 1.00 accepts 1.20 at the threshold. Values 1.231 and 1.234 agree after two-decimal canonicalization. The prose detector misses both listing-based cases. [p. 332](.cache/chapters/chapter-15.md#pdf-378) · [p. 334](.cache/chapters/chapter-15.md#pdf-380) |
| Loyalty policy thresholds | Brief | The earlier $100 and later $1,000 thresholds belong to different examples, both with a 10% discount. [p. 439](.cache/chapters/chapter-19.md#pdf-485) · [p. 463](.cache/chapters/chapter-19.md#pdf-509) |
| Conditional auction update | Brief | The new scenario distinguishes a zero-row conflict from rolling back the BidHistory writes. [p. 587](.cache/chapters/chapter-21.md#pdf-633) · [p. 591](.cache/chapters/chapter-21.md#pdf-637) |
| Allowance at a dispute cutoff | Absent | 20 − 10 − 5 gives 5 minutes owed, against 0 displayed. The later corrected replay reaches 82. [p. 596](.cache/chapters/chapter-22.md#pdf-642) · [p. 597](.cache/chapters/chapter-22.md#pdf-643) · [p. 598](.cache/chapters/chapter-22.md#pdf-644) |
| Monthly profit / purchase shares | Brief | With two months, A contributes 2/5 = 40% of its month but only 2/15 ≈ 13.33% against the full range. [p. 721](.cache/chapters/chapter-26.md#pdf-767) · [p. 722](.cache/chapters/chapter-26.md#pdf-768) |
| Diagnosis share | Worked | The existing exercise holds the diagnosis and cutoff fixed while changing the monthly denominator. [p. 726](.cache/chapters/chapter-26.md#pdf-772) · [p. 732](.cache/chapters/chapter-26.md#pdf-778) |

<details><summary>All 28 manual samples and baseline judgments</summary>

Worked means the course exhibits the result for a concrete input or a discriminating boundary. Brief means the mechanism or rule is mentioned with too little evidence to trace the selected case. Absent means the inspection found no teaching of that particular rule in the chapter.

| Ch. | Sample | Baseline | Printed source |
|---|---|---|---|
| 2 | Free delivery at $60, adding $11 or $9 to $50 | Worked | [p. 23](.cache/chapters/chapter-02.md#pdf-69) |
| 5 | Place the qualifying bid-increment predicate in the domain operation | Brief | [p. 66](.cache/chapters/chapter-05.md#pdf-112) |
| 10 | Strict $50 coupon gate and 10% of basket value | Absent | [p. 137](.cache/chapters/chapter-10.md#pdf-183) |
| 10 | Overseas quantity cap with 49 + 1 and 50 + 1 | Worked | [p. 145](.cache/chapters/chapter-10.md#pdf-191) |
| 12 | Six delayed retries with a configured 10-minute increase in Listing 12-14 | Absent | [p. 215](.cache/chapters/chapter-12.md#pdf-261) |
| 13 | Resume after the last Atom ID by starting at the next entry | Brief | [p. 301](.cache/chapters/chapter-13.md#pdf-347) |
| 14 | Add same-currency Money and reject mixed currencies | Worked | [p. 315](.cache/chapters/chapter-14.md#pdf-361) |
| 14 | Choose a shipping band after adding box weight | Brief | [p. 318](.cache/chapters/chapter-14.md#pdf-364) |
| 15 | Bid minimum equals the current price plus its band’s increment | Worked | [p. 332](.cache/chapters/chapter-15.md#pdf-378) |
| 15 | Two-decimal equality and consistent hashing | Worked | [p. 334](.cache/chapters/chapter-15.md#pdf-380) |
| 15 | Convert metres to kilometres and yards | Absent | [p. 334](.cache/chapters/chapter-15.md#pdf-380) |
| 15 | 200 + 300 and 50 − 49 produce new Money values | Brief | [p. 340](.cache/chapters/chapter-15.md#pdf-386) |
| 16 | Stay duration and the three-day minimum in Listing 16-6 | Brief | [p. 370](.cache/chapters/chapter-16.md#pdf-416) |
| 16 | Historical two-leg result and away-goal tiebreak | Brief | [p. 375](.cache/chapters/chapter-16.md#pdf-421) |
| 17 | Add 200 to the winner and subtract 200 from the loser | Brief | [p. 391](.cache/chapters/chapter-17.md#pdf-437) |
| 17 | Apply a strict top-100 score threshold to one winner | Brief | [p. 393](.cache/chapters/chapter-17.md#pdf-439) |
| 17 | Add 250 for a blood-type match in the illustrative scoring rule | Brief | [p. 395](.cache/chapters/chapter-17.md#pdf-441) |
| 19 | First illustration, annual spend above $100 and 10% discount | Brief | [p. 439](.cache/chapters/chapter-19.md#pdf-485) |
| 19 | Later implementation, annual spend above $1,000 and next-working-day activation | Brief | [p. 463](.cache/chapters/chapter-19.md#pdf-509) |
| 20 | Increment an existing basket item by one or construct a new one | Worked | [p. 471](.cache/chapters/chapter-20.md#pdf-517) |
| 21 | Proxy bidding against the two maxima and the allowed increment | Absent | [p. 519](.cache/chapters/chapter-21.md#pdf-565) |
| 21 | Exactly one row for the expected version, then increment the stored version | Brief | [p. 587](.cache/chapters/chapter-21.md#pdf-633) |
| 22 | Pay-as-you-go dispute, 20 − 10 − 5 versus displayed zero | Absent | [p. 597](.cache/chapters/chapter-22.md#pdf-643) |
| 22 | Replay begins at snapshot version + 1 | Brief | [p. 608](.cache/chapters/chapter-22.md#pdf-654) |
| 22 | Sum call minutes for one user stream and date | Brief | [p. 633](.cache/chapters/chapter-22.md#pdf-679) |
| 26 | Monthly loyalty profit and purchase shares | Brief | [p. 722](.cache/chapters/chapter-26.md#pdf-768) |
| 26 | Diagnosis count over the same month’s total at the same cutoff | Worked | [p. 732](.cache/chapters/chapter-26.md#pdf-778) |
| 26 | Add streams and downloads for the same label and territory | Brief | [p. 734](.cache/chapters/chapter-26.md#pdf-780) |

</details>

**Tables and comparisons.** The book offers many architectural comparisons through figures, listings and adjacent prose. A chapter with zero numbered tables can still need a comparison. The audit keeps a separate count of structured course tables. The new Bubble/Autonomous Bubble/Open Host comparison is derived from three designs in the text. In Chapter 22 the source’s inconsistent prior-allowance cell is retained and discussed. In Chapter 26 the month, diagnosis and territory fields come from the three printed layouts. The course labels the new example measurements where it fills in blanks.

## Reproduce the audit

Run these from the workspace root. The default Markdown output includes the inventory of all 654 headings. JSON also exposes source captions, listing continuations, external references, candidate arithmetic passages, denominators and chapter-level evidence. The last command drops the optional workshop field in memory. For this edition it reproduces the hash of the frozen English pre-edit files.

```sh
node scripts/audit-coverage.mjs
node scripts/audit-coverage.mjs --json
node scripts/audit-coverage.mjs --without-workshops --json
npm run build
npm run verify:offline
```

| Input or artifact | SHA-256 |
|---|---|
| Original PDF | `729cc31b9944c308a610ec062c82737051ccaa9d0a8f65bd2f738ae20a54c559` |
| Extraction manifest | `70c55da4190362957a833bbdebd21bb6686e2935988f714e7ef8181e41b3215d` |
| 26 extracted chapter files in order | `b52b9a308a03511e02aca1c006de75c089ba1ab405f95b007337bc90b9be7584` |
| 26 English lesson files before | `fc9cdb4688bfc0e21e73a6e07d360359579a129678b88288fd15b0fa8ac59cc8` |
| 26 English lesson files after | `af6374a414298ef4ad4885ba335b15d2f09f3cd3cb83881127d61396988f1c48` |
| Published offline HTML before | `c35f1f6933638722dcba296a31b027f50d9998fbcc81b82e973dc168831ccc72` |
| Published offline HTML after | `61b71a87122000d03c354ef9b286fb1ebe615641611823260ba764c63c74b2e9` |

## Verification

The first four-chapter build and the eight-chapter build both passed. The build checked the bilingual course data and TypeScript, then generated the offline HTML and original PDF. Vite emitted two module-directive warnings from lucide-react.

The published course retained all 78 prior questions in both languages. Removing the eight added workshop objects reproduced all original lesson records byte for byte. All 18 other lessons in each language matched the captured files directly. Every new listing ID resolved to the original chapter and an appropriate printed page.

A local SQLite control reproduced the two-month denominator error while agreeing with the requested formula on a single month. A second control isolated the bid history leak by moving two inserts outside the transaction. These experiments test the stated arithmetic and transaction mechanism. The original .NET frameworks, payment provider and carrier were outside the execution scope.

The final `npm run verify:offline` run passed through the published file and local Vite entry points. Chromium exercised all 26 lesson routes and 78 scored answers in each language. For the eight workshops it checked every rendered table cell and worked example, followed 174 citation links per language, inspected their printed and physical page targets, and exercised drafts, incorrect answers, retakes, first responses and correct feedback. At a 390-pixel viewport, the nine-column diagnosis table scrolled by keyboard within its region and its last column could be reached. The whole page stayed 390 pixels wide.

In a separate upgrade check, a private browser profile completed Chapter 10 in the captured previous edition, started a retake and saved a note. The enriched edition, opened at the same offline file URL, retained the 3/3 best score, partial answers, completion and note after answering and reloading the added dilemma.

The audit's raw-caption control independently enumerated the 405 distinct numbered listings and seven numbered tables. Deliberately adding a contents copy, a bare glossary label or an incorrectly cited table did not earn the corresponding teaching credit. A share formula for warehouse occupancy on the loyalty-report page also failed to match the book's profit measure. On the eight new questions a text-length-only rule selected the correct option twice in English and twice in Chinese. Learner transfer and the quality of students’ written explanations have not been measured.

## Appendix · baseline headings with no automated signal

Expand a chapter to inspect the printed headings that received no lexical or page evidence. The chapter diagnosis above gives the human finding. For page-only matches and matches with positive evidence, the default audit output includes the candidate lesson units.

<details><summary>Chapter 1 · 0 headings</summary>

Every heading had at least a page signal.

</details>

<details><summary>Chapter 2 · 13 headings</summary>

- Deeper Understanding for the Business [p. 19](.cache/chapters/chapter-02.md#pdf-65)
- Engaging with Your Domain Experts [p. 19](.cache/chapters/chapter-02.md#pdf-65)
- Patterns for Effective Knowledge Crunching [p. 19](.cache/chapters/chapter-02.md#pdf-65)
- Focus on the Most Interesting Conversations [p. 19](.cache/chapters/chapter-02.md#pdf-65)
- Start from the Use Cases [p. 20](.cache/chapters/chapter-02.md#pdf-66)
- Ask Powerful Questions [p. 20](.cache/chapters/chapter-02.md#pdf-66)
- Sketching [p. 20](.cache/chapters/chapter-02.md#pdf-66)
- Class Responsibility Collaboration Cards [p. 21](.cache/chapters/chapter-02.md#pdf-67)
- Defer the Naming of Concepts in Your Model [p. 21](.cache/chapters/chapter-02.md#pdf-67)
- Understanding the Business Model [p. 27](.cache/chapters/chapter-02.md#pdf-73)
- Deliberate Discovery [p. 28](.cache/chapters/chapter-02.md#pdf-74)
- Model Exploration Whirlpool [p. 29](.cache/chapters/chapter-02.md#pdf-75)
- The Salient Points [p. 29](.cache/chapters/chapter-02.md#pdf-75)

</details>

<details><summary>Chapter 3 · 2 headings</summary>

- Core Domains [p. 35](.cache/chapters/chapter-03.md#pdf-81)
- The Salient Points [p. 40](.cache/chapters/chapter-03.md#pdf-86)

</details>

<details><summary>Chapter 4 · 13 headings</summary>

- The Analysis Model [p. 43](.cache/chapters/chapter-04.md#pdf-89)
- Using a Ubiquitous Language to Bind the Analysis to the Code Model [p. 47](.cache/chapters/chapter-04.md#pdf-93)
- A Language Will Outlive Your Software [p. 47](.cache/chapters/chapter-04.md#pdf-93)
- The Language of the Business [p. 48](.cache/chapters/chapter-04.md#pdf-94)
- Translation between the Developers and the Business [p. 48](.cache/chapters/chapter-04.md#pdf-94)
- Collaborating on a Ubiquitous Language [p. 48](.cache/chapters/chapter-04.md#pdf-94)
- Model Only What Is Relevant [p. 54](.cache/chapters/chapter-04.md#pdf-100)
- Domain Models Are Temporarily Useful [p. 54](.cache/chapters/chapter-04.md#pdf-100)
- Be Explicit with Terminology [p. 54](.cache/chapters/chapter-04.md#pdf-100)
- Limit Your Abstractions [p. 54](.cache/chapters/chapter-04.md#pdf-100)
- Focus Your Code at the Right Level of Abstraction [p. 55](.cache/chapters/chapter-04.md#pdf-101)
- Focus on the Core Domain [p. 57](.cache/chapters/chapter-04.md#pdf-103)
- The Salient Points [p. 57](.cache/chapters/chapter-04.md#pdf-103)

</details>

<details><summary>Chapter 5 · 1 headings</summary>

- The Salient Points [p. 71](.cache/chapters/chapter-05.md#pdf-117)

</details>

<details><summary>Chapter 6 · 3 headings</summary>

- Ambiguity in the Language of the Model [p. 75](.cache/chapters/chapter-06.md#pdf-121)
- Your Domain Model Is not Your Enterprise Model [p. 79](.cache/chapters/chapter-06.md#pdf-125)
- The Salient Points [p. 89](.cache/chapters/chapter-06.md#pdf-135)

</details>

<details><summary>Chapter 7 · 4 headings</summary>

- The Strategic Importance of Context Maps [p. 101](.cache/chapters/chapter-07.md#pdf-147)
- Retaining Integrity [p. 101](.cache/chapters/chapter-07.md#pdf-147)
- The Basis for a Plan of Attack [p. 101](.cache/chapters/chapter-07.md#pdf-147)
- The Salient Points [p. 103](.cache/chapters/chapter-07.md#pdf-149)

</details>

<details><summary>Chapter 8 · 5 headings</summary>

- Testing in Isolation [p. 109](.cache/chapters/chapter-08.md#pdf-155)
- Business Use Case Coordination [p. 115](.cache/chapters/chapter-08.md#pdf-161)
- Application Services Represent Use Cases, Not Create, Read, Update, and Delete [p. 115](.cache/chapters/chapter-08.md#pdf-161)
- Application Clients [p. 117](.cache/chapters/chapter-08.md#pdf-163)
- The Salient Points [p. 120](.cache/chapters/chapter-08.md#pdf-166)

</details>

<details><summary>Chapter 9 · 9 headings</summary>

- Disregarding CRUD as an Antipattern [p. 127](.cache/chapters/chapter-09.md#pdf-173)
- Using the Domain Model Pattern for Every Bounded Context [p. 127](.cache/chapters/chapter-09.md#pdf-173)
- Ask Yourself: Is It Worth This Extra Complexity? [p. 127](.cache/chapters/chapter-09.md#pdf-173)
- Applying DDD to Every Problem [p. 129](.cache/chapters/chapter-09.md#pdf-175)
- Sacrificing Pragmatism for Needless Purity [p. 129](.cache/chapters/chapter-09.md#pdf-175)
- Wasted Effort by Seeking Validation [p. 129](.cache/chapters/chapter-09.md#pdf-175)
- Always Striving for Beautiful Code [p. 130](.cache/chapters/chapter-09.md#pdf-176)
- DDD Is About Providing Value [p. 130](.cache/chapters/chapter-09.md#pdf-176)
- The Salient Points [p. 130](.cache/chapters/chapter-09.md#pdf-176)

</details>

<details><summary>Chapter 10 · 14 headings</summary>

- Selling DDD [p. 132](.cache/chapters/chapter-10.md#pdf-178)
- Educating Your Team [p. 132](.cache/chapters/chapter-10.md#pdf-178)
- All Problems Are Not Created Equal [p. 136](.cache/chapters/chapter-10.md#pdf-182)
- Engaging with an Expert [p. 136](.cache/chapters/chapter-10.md#pdf-182)
- Select a Behavior and Model Around a Concrete Scenario [p. 137](.cache/chapters/chapter-10.md#pdf-183)
- Collaborate with the Domain Expert on the Most Interesting Parts [p. 137](.cache/chapters/chapter-10.md#pdf-183)
- Evolve UL to Remove Ambiguity [p. 138](.cache/chapters/chapter-10.md#pdf-184)
- Carve Out an Area of Safety [p. 140](.cache/chapters/chapter-10.md#pdf-186)
- Integrate the Model Early and Often [p. 140](.cache/chapters/chapter-10.md#pdf-186)
- Nontechnical Refactoring [p. 140](.cache/chapters/chapter-10.md#pdf-186)
- Decompose Your Solution Space [p. 140](.cache/chapters/chapter-10.md#pdf-186)
- Good Is Good Enough [p. 147](.cache/chapters/chapter-10.md#pdf-193)
- Practice, Practice, Practice [p. 147](.cache/chapters/chapter-10.md#pdf-193)
- The Salient Points [p. 147](.cache/chapters/chapter-10.md#pdf-193)

</details>

<details><summary>Chapter 11 · 25 headings</summary>

- How to Integrate Bounded Contexts [p. 152](.cache/chapters/chapter-11.md#pdf-198)
- Bounded Contexts Are Autonomous [p. 153](.cache/chapters/chapter-11.md#pdf-199)
- The Challenges of Integrating Bounded Contexts at the Code Level [p. 153](.cache/chapters/chapter-11.md#pdf-199)
- Multiple Bounded Contexts Exist within a Solution [p. 153](.cache/chapters/chapter-11.md#pdf-199)
- Namespaces or Projects to Keep Bounded Contexts Separate [p. 154](.cache/chapters/chapter-11.md#pdf-200)
- Integrating via the Database [p. 155](.cache/chapters/chapter-11.md#pdf-201)
- Multiple Teams Working in a Single Codebase [p. 156](.cache/chapters/chapter-11.md#pdf-202)
- Integrating with Legacy Systems [p. 158](.cache/chapters/chapter-11.md#pdf-204)
- Bubble Context [p. 158](.cache/chapters/chapter-11.md#pdf-204)
- Autonomous Bubble Context [p. 158](.cache/chapters/chapter-11.md#pdf-204)
- Exposing Legacy Systems as Services [p. 160](.cache/chapters/chapter-11.md#pdf-206)
- Integrating Distributed Bounded Contexts [p. 161](.cache/chapters/chapter-11.md#pdf-207)
- Flat File Integration [p. 163](.cache/chapters/chapter-11.md#pdf-209)
- RPC [p. 164](.cache/chapters/chapter-11.md#pdf-210)
- Messaging [p. 165](.cache/chapters/chapter-11.md#pdf-211)
- REST [p. 165](.cache/chapters/chapter-11.md#pdf-211)
- RPC Is Harder to Make Resilient [p. 167](.cache/chapters/chapter-11.md#pdf-213)
- Distributed Transactions Hurt Scalability and Reliability [p. 169](.cache/chapters/chapter-11.md#pdf-215)
- Bounded Contexts Don’t Have to Be Consistent with Each Other [p. 169](.cache/chapters/chapter-11.md#pdf-215)
- SOA and Reactive DDD [p. 174](.cache/chapters/chapter-11.md#pdf-220)
- View Your Bounded Contexts as SOA Services [p. 175](.cache/chapters/chapter-11.md#pdf-221)
- Decompose Bounded Contexts into Business Components [p. 175](.cache/chapters/chapter-11.md#pdf-221)
- Decompose Business Components into Components [p. 176](.cache/chapters/chapter-11.md#pdf-222)
- Going Even Further with Micro Service Architecture [p. 178](.cache/chapters/chapter-11.md#pdf-224)
- The Salient Points [p. 180](.cache/chapters/chapter-11.md#pdf-226)

</details>

<details><summary>Chapter 12 · 37 headings</summary>

- Messaging Fundamentals [p. 182](.cache/chapters/chapter-12.md#pdf-228)
- Commands and Events [p. 185](.cache/chapters/chapter-12.md#pdf-231)
- Eventual Consistency [p. 186](.cache/chapters/chapter-12.md#pdf-232)
- Building an E-Commerce Application with NServiceBus [p. 186](.cache/chapters/chapter-12.md#pdf-232)
- Designing the System [p. 187](.cache/chapters/chapter-12.md#pdf-233)
- Domain-Driven Design [p. 187](.cache/chapters/chapter-12.md#pdf-233)
- Containers Diagrams [p. 188](.cache/chapters/chapter-12.md#pdf-234)
- Evolutionary Architecture [p. 191](.cache/chapters/chapter-12.md#pdf-237)
- Sending Commands from a Web Application [p. 192](.cache/chapters/chapter-12.md#pdf-238)
- Creating a Web Application to Send Messages with NServiceBus [p. 192](.cache/chapters/chapter-12.md#pdf-238)
- Eventual Consistency in Practice [p. 215](.cache/chapters/chapter-12.md#pdf-261)
- Dealing with Inconsistency [p. 215](.cache/chapters/chapter-12.md#pdf-261)
- Rolling Forward into New States [p. 215](.cache/chapters/chapter-12.md#pdf-261)
- Bounded Contexts Store All the Data They Need Locally [p. 216](.cache/chapters/chapter-12.md#pdf-262)
- Storage Is Cheap—Keep a Local Copy [p. 217](.cache/chapters/chapter-12.md#pdf-263)
- Common Data Duplication Concerns [p. 223](.cache/chapters/chapter-12.md#pdf-269)
- Pulling It All Together in the UI [p. 224](.cache/chapters/chapter-12.md#pdf-270)
- Business Components Need Their Own APIs [p. 225](.cache/chapters/chapter-12.md#pdf-271)
- Be Wary of Server-Side Orchestration [p. 226](.cache/chapters/chapter-12.md#pdf-272)
- UI Composition with AJAX Data [p. 226](.cache/chapters/chapter-12.md#pdf-272)
- UI Composition with AJAX HTML [p. 226](.cache/chapters/chapter-12.md#pdf-272)
- Sharing Your APIs with the Outside World [p. 227](.cache/chapters/chapter-12.md#pdf-273)
- Maintaining a Messaging Application [p. 227](.cache/chapters/chapter-12.md#pdf-273)
- Message Versioning [p. 228](.cache/chapters/chapter-12.md#pdf-274)
- Monitoring and Scaling [p. 233](.cache/chapters/chapter-12.md#pdf-279)
- Monitoring Errors [p. 233](.cache/chapters/chapter-12.md#pdf-279)
- Monitoring SLAs [p. 234](.cache/chapters/chapter-12.md#pdf-280)
- Scaling Out [p. 235](.cache/chapters/chapter-12.md#pdf-281)
- Integrating a Bounded Context with Mass Transit [p. 235](.cache/chapters/chapter-12.md#pdf-281)
- Messaging Bridge [p. 236](.cache/chapters/chapter-12.md#pdf-282)
- Mass Transit [p. 236](.cache/chapters/chapter-12.md#pdf-282)
- Installing and Configuring Mass Transit [p. 236](.cache/chapters/chapter-12.md#pdf-282)
- Linking the Systems with a Messaging Bridge [p. 240](.cache/chapters/chapter-12.md#pdf-286)
- Publishing Events [p. 242](.cache/chapters/chapter-12.md#pdf-288)
- Testing It Out [p. 243](.cache/chapters/chapter-12.md#pdf-289)
- Where to Learn More about Mass Transit [p. 243](.cache/chapters/chapter-12.md#pdf-289)
- The Salient Points [p. 243](.cache/chapters/chapter-12.md#pdf-289)

</details>

<details><summary>Chapter 13 · 23 headings</summary>

- Why Prefer HTTP? [p. 247](.cache/chapters/chapter-13.md#pdf-293)
- No Platform Coupling [p. 247](.cache/chapters/chapter-13.md#pdf-293)
- Everyone Understands HTTP [p. 247](.cache/chapters/chapter-13.md#pdf-293)
- Lots of Mature Tooling and Libraries [p. 247](.cache/chapters/chapter-13.md#pdf-293)
- Dogfooding Your APIs [p. 247](.cache/chapters/chapter-13.md#pdf-293)
- RPC [p. 248](.cache/chapters/chapter-13.md#pdf-294)
- Implementing RPC over HTTP [p. 248](.cache/chapters/chapter-13.md#pdf-294)
- Plain XML or JSON: The Modern Approach to RPC [p. 259](.cache/chapters/chapter-13.md#pdf-305)
- Choosing a Flavor of RPC [p. 263](.cache/chapters/chapter-13.md#pdf-309)
- REST [p. 264](.cache/chapters/chapter-13.md#pdf-310)
- Demystifying REST [p. 264](.cache/chapters/chapter-13.md#pdf-310)
- Resources [p. 264](.cache/chapters/chapter-13.md#pdf-310)
- Hypermedia [p. 265](.cache/chapters/chapter-13.md#pdf-311)
- Statelessness [p. 265](.cache/chapters/chapter-13.md#pdf-311)
- REST Fully Embraces HTTP [p. 266](.cache/chapters/chapter-13.md#pdf-312)
- What REST Is Not [p. 267](.cache/chapters/chapter-13.md#pdf-313)
- REST for Bounded Context Integration [p. 268](.cache/chapters/chapter-13.md#pdf-314)
- Designing for REST [p. 268](.cache/chapters/chapter-13.md#pdf-314)
- Maintaining REST Applications [p. 303](.cache/chapters/chapter-13.md#pdf-349)
- Versioning [p. 303](.cache/chapters/chapter-13.md#pdf-349)
- Monitoring and Metrics [p. 303](.cache/chapters/chapter-13.md#pdf-349)
- Drawbacks with REST for Bounded Context Integration [p. 304](.cache/chapters/chapter-13.md#pdf-350)
- Less Fault Tolerance Out of the Box [p. 304](.cache/chapters/chapter-13.md#pdf-350)

</details>

<details><summary>Chapter 14 · 4 headings</summary>

- Tactical Patterns [p. 310](.cache/chapters/chapter-14.md#pdf-356)
- Patterns to Model Your Domain [p. 310](.cache/chapters/chapter-14.md#pdf-356)
- Event Sourcing [p. 326](.cache/chapters/chapter-14.md#pdf-372)
- The Salient Points [p. 327](.cache/chapters/chapter-14.md#pdf-373)

</details>

<details><summary>Chapter 15 · 8 headings</summary>

- Defining Characteristics [p. 333](.cache/chapters/chapter-15.md#pdf-379)
- Identity-Less [p. 333](.cache/chapters/chapter-15.md#pdf-379)
- Testable [p. 344](.cache/chapters/chapter-15.md#pdf-390)
- Common Modeling Patterns [p. 345](.cache/chapters/chapter-15.md#pdf-391)
- NoSQL [p. 352](.cache/chapters/chapter-15.md#pdf-398)
- SQL [p. 353](.cache/chapters/chapter-15.md#pdf-399)
- Normalizing into Separate Tables [p. 357](.cache/chapters/chapter-15.md#pdf-403)
- The Salient Points [p. 359](.cache/chapters/chapter-15.md#pdf-405)

</details>

<details><summary>Chapter 16 · 10 headings</summary>

- Understanding Entities [p. 362](.cache/chapters/chapter-16.md#pdf-408)
- Domain Concepts with Identity and Continuity [p. 362](.cache/chapters/chapter-16.md#pdf-408)
- Context-Dependent [p. 363](.cache/chapters/chapter-16.md#pdf-409)
- Implementing Entities [p. 363](.cache/chapters/chapter-16.md#pdf-409)
- Assigning Identifiers [p. 363](.cache/chapters/chapter-16.md#pdf-409)
- Avoiding the “Model the Real-World” Fallacy [p. 377](.cache/chapters/chapter-16.md#pdf-423)
- Avoid the State Pattern; Use Explicit Modeling [p. 382](.cache/chapters/chapter-16.md#pdf-428)
- Avoiding Getters and Setters with the Memento Pattern [p. 385](.cache/chapters/chapter-16.md#pdf-431)
- Favor Hidden-Side-Effect-Free Functions [p. 386](.cache/chapters/chapter-16.md#pdf-432)
- The Salient Points [p. 388](.cache/chapters/chapter-16.md#pdf-434)

</details>

<details><summary>Chapter 17 · 6 headings</summary>

- Understanding Domain Services [p. 390](.cache/chapters/chapter-17.md#pdf-436)
- When to Use a Domain Service [p. 390](.cache/chapters/chapter-17.md#pdf-436)
- Using Dependency Injection [p. 400](.cache/chapters/chapter-17.md#pdf-446)
- Decoupling with Domain Events [p. 402](.cache/chapters/chapter-17.md#pdf-448)
- Should Entities Even Know About Domain Services? [p. 403](.cache/chapters/chapter-17.md#pdf-449)
- The Salient Points [p. 403](.cache/chapters/chapter-17.md#pdf-449)

</details>

<details><summary>Chapter 18 · 9 headings</summary>

- Event Handling Actions [p. 409](.cache/chapters/chapter-18.md#pdf-455)
- Invoke Domain Logic [p. 409](.cache/chapters/chapter-18.md#pdf-455)
- Invoke Application Logic [p. 410](.cache/chapters/chapter-18.md#pdf-456)
- Domain Events’ Implementation Patterns [p. 410](.cache/chapters/chapter-18.md#pdf-456)
- Use the .Net Framework’s Events Model [p. 410](.cache/chapters/chapter-18.md#pdf-456)
- Handling Threading Issues [p. 417](.cache/chapters/chapter-18.md#pdf-463)
- Use an IoC Container as an Event Dispatcher [p. 421](.cache/chapters/chapter-18.md#pdf-467)
- Testing Domain Events [p. 422](.cache/chapters/chapter-18.md#pdf-468)
- The Salient Points [p. 425](.cache/chapters/chapter-18.md#pdf-471)

</details>

<details><summary>Chapter 19 · 21 headings</summary>

- Managing Complex Object Graphs [p. 428](.cache/chapters/chapter-19.md#pdf-474)
- Favoring a Single Traversal Direction [p. 428](.cache/chapters/chapter-19.md#pdf-474)
- Large Aggregates Are More Susceptible to Concurrency Conflicts [p. 442](.cache/chapters/chapter-19.md#pdf-488)
- Large Aggregates May Not Scale Well [p. 442](.cache/chapters/chapter-19.md#pdf-488)
- Defining Aggregate Boundaries [p. 442](.cache/chapters/chapter-19.md#pdf-488)
- Aligning with Transactions and Consistency [p. 446](.cache/chapters/chapter-19.md#pdf-492)
- Ignoring User Interface Influences [p. 448](.cache/chapters/chapter-19.md#pdf-494)
- Implementing Aggregates [p. 450](.cache/chapters/chapter-19.md#pdf-496)
- Protecting Internal State [p. 453](.cache/chapters/chapter-19.md#pdf-499)
- Allowing Only Roots to Have Global Identity [p. 454](.cache/chapters/chapter-19.md#pdf-500)
- Referencing Other Aggregates [p. 454](.cache/chapters/chapter-19.md#pdf-500)
- Nothing Outside An Aggregate’s Boundary May Hold a Reference to Anything Inside [p. 455](.cache/chapters/chapter-19.md#pdf-501)
- The Aggregate Root Can Hand Out Transient References to the Internal Domain Objects [p. 456](.cache/chapters/chapter-19.md#pdf-502)
- Objects within the Aggregate Can Hold References to Other Aggregate Roots [p. 456](.cache/chapters/chapter-19.md#pdf-502)
- A Delete Operation Must Remove Everything within the Aggregate Boundary at Once [p. 461](.cache/chapters/chapter-19.md#pdf-507)
- Avoiding Lazy Loading [p. 461](.cache/chapters/chapter-19.md#pdf-507)
- Implementing Transactional Consistency [p. 462](.cache/chapters/chapter-19.md#pdf-508)
- Implementing Eventual Consistency [p. 463](.cache/chapters/chapter-19.md#pdf-509)
- Rules That Span Multiple Aggregates [p. 463](.cache/chapters/chapter-19.md#pdf-509)
- Asynchronous Eventual Consistency [p. 464](.cache/chapters/chapter-19.md#pdf-510)
- The Salient Points [p. 468](.cache/chapters/chapter-19.md#pdf-514)

</details>

<details><summary>Chapter 20 · 2 headings</summary>

- Use Factories Pragmatically [p. 477](.cache/chapters/chapter-20.md#pdf-523)
- The Salient Points [p. 477](.cache/chapters/chapter-20.md#pdf-523)

</details>

<details><summary>Chapter 21 · 15 headings</summary>

- The Difference between a Domain Model and a Persistence Model [p. 482](.cache/chapters/chapter-21.md#pdf-528)
- Aggregate Persistence Strategies [p. 486](.cache/chapters/chapter-21.md#pdf-532)
- Using a Persistence Framework That Can Map the Domain Model to the Data Model without Compromise [p. 486](.cache/chapters/chapter-21.md#pdf-532)
- Using a Persistence Framework That Cannot Map the Domain Model Directly without Compromise [p. 487](.cache/chapters/chapter-21.md#pdf-533)
- Public Getters and Setters [p. 487](.cache/chapters/chapter-21.md#pdf-533)
- Event Streams [p. 491](.cache/chapters/chapter-21.md#pdf-537)
- Other Responsibilities of a Repository [p. 500](.cache/chapters/chapter-21.md#pdf-546)
- Entity ID Generation [p. 500](.cache/chapters/chapter-21.md#pdf-546)
- Collection Summaries [p. 502](.cache/chapters/chapter-21.md#pdf-548)
- Concurrency [p. 503](.cache/chapters/chapter-21.md#pdf-549)
- Audit Trails [p. 506](.cache/chapters/chapter-21.md#pdf-552)
- Repository Antipatterns [p. 506](.cache/chapters/chapter-21.md#pdf-552)
- Repository Implementations [p. 508](.cache/chapters/chapter-21.md#pdf-554)
- Persistence Framework Can Map Domain Model to Data Model without Compromise [p. 509](.cache/chapters/chapter-21.md#pdf-555)
- The Salient Points [p. 593](.cache/chapters/chapter-21.md#pdf-639)

</details>

<details><summary>Chapter 22 · 28 headings</summary>

- Projections [p. 599](.cache/chapters/chapter-22.md#pdf-645)
- Adding Snapshot Support [p. 604](.cache/chapters/chapter-22.md#pdf-650)
- Persisting and Rehydrating [p. 605](.cache/chapters/chapter-22.md#pdf-651)
- Creating an Event-Sourcing Repository [p. 605](.cache/chapters/chapter-22.md#pdf-651)
- Adding Snapshot Persistence and Reloading [p. 607](.cache/chapters/chapter-22.md#pdf-653)
- Creating Event Streams [p. 614](.cache/chapters/chapter-22.md#pdf-660)
- Appending to Event Streams [p. 614](.cache/chapters/chapter-22.md#pdf-660)
- Querying Event Streams [p. 615](.cache/chapters/chapter-22.md#pdf-661)
- Adding Snapshot Support [p. 616](.cache/chapters/chapter-22.md#pdf-662)
- A SQL Server-Based Event Store [p. 621](.cache/chapters/chapter-22.md#pdf-667)
- Choosing a Schema [p. 621](.cache/chapters/chapter-22.md#pdf-667)
- Creating a Stream [p. 622](.cache/chapters/chapter-22.md#pdf-668)
- Saving Events [p. 623](.cache/chapters/chapter-22.md#pdf-669)
- Loading Events from a Stream [p. 624](.cache/chapters/chapter-22.md#pdf-670)
- Snapshots [p. 625](.cache/chapters/chapter-22.md#pdf-671)
- Is Building Your Own Event Store a Good Idea? [p. 627](.cache/chapters/chapter-22.md#pdf-673)
- Running Temporal Queries [p. 632](.cache/chapters/chapter-22.md#pdf-678)
- CQRS with Event Sourcing [p. 637](.cache/chapters/chapter-22.md#pdf-683)
- Using Projections to Create View Caches [p. 638](.cache/chapters/chapter-22.md#pdf-684)
- CQRS and Event Sourcing Synergy [p. 638](.cache/chapters/chapter-22.md#pdf-684)
- Event Streams as Queues [p. 639](.cache/chapters/chapter-22.md#pdf-685)
- No Two-Phase Commits [p. 639](.cache/chapters/chapter-22.md#pdf-685)
- Recapping the Benefits of Event Sourcing [p. 639](.cache/chapters/chapter-22.md#pdf-685)
- Competitive Business Advantage [p. 639](.cache/chapters/chapter-22.md#pdf-685)
- New Technologies to Learn and Master [p. 641](.cache/chapters/chapter-22.md#pdf-687)
- Greater Data Storage Requirements [p. 641](.cache/chapters/chapter-22.md#pdf-687)
- Additional Learning Resources [p. 641](.cache/chapters/chapter-22.md#pdf-687)
- The Salient Points [p. 641](.cache/chapters/chapter-22.md#pdf-687)

</details>

<details><summary>Chapter 23 · 1 headings</summary>

- Authoritative [p. 647](.cache/chapters/chapter-23.md#pdf-693)

</details>

<details><summary>Chapter 24 · 10 headings</summary>

- The Challenges of Maintaining a Single Model for Two Contexts [p. 670](.cache/chapters/chapter-24.md#pdf-716)
- A Better Architecture for Complex Bounded Contexts [p. 670](.cache/chapters/chapter-24.md#pdf-716)
- The Command Side: Business Tasks [p. 672](.cache/chapters/chapter-24.md#pdf-718)
- Your Models Need to Be Event Sourced [p. 680](.cache/chapters/chapter-24.md#pdf-726)
- Commands Should Be Asynchronous [p. 680](.cache/chapters/chapter-24.md#pdf-726)
- CQRS Only Works with Messaging Systems [p. 680](.cache/chapters/chapter-24.md#pdf-726)
- You Need to Use Domain Events with CQRS [p. 680](.cache/chapters/chapter-24.md#pdf-726)
- Impact to the User Experience [p. 684](.cache/chapters/chapter-24.md#pdf-730)
- Scaling It All [p. 684](.cache/chapters/chapter-24.md#pdf-730)
- The Salient Points [p. 685](.cache/chapters/chapter-24.md#pdf-731)

</details>

<details><summary>Chapter 25 · 8 headings</summary>

- Differentiating Application Logic and Domain Logic [p. 689](.cache/chapters/chapter-25.md#pdf-735)
- Domain Logic from an Application Service’s Perspective [p. 700](.cache/chapters/chapter-25.md#pdf-746)
- Publish/Subscribe [p. 704](.cache/chapters/chapter-25.md#pdf-750)
- Request/Reply Pattern [p. 706](.cache/chapters/chapter-25.md#pdf-752)
- async/await [p. 708](.cache/chapters/chapter-25.md#pdf-754)
- Testing Application Services [p. 709](.cache/chapters/chapter-25.md#pdf-755)
- Use Domain Terminology [p. 709](.cache/chapters/chapter-25.md#pdf-755)
- The Salient Points [p. 712](.cache/chapters/chapter-25.md#pdf-758)

</details>

<details><summary>Chapter 26 · 1 headings</summary>

- The Salient Points [p. 736](.cache/chapters/chapter-26.md#pdf-782)

</details>
