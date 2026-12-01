# DDD Interactive Academy

The course follows Scott Millett and Nick Tune’s *Patterns, Principles, and Practices of Domain-Driven Design* in printed order. Each chapter asks the learner to make a design decision, see its consequences, and check the reasoning against the book.

## Source and delivery

| Stage | Deliverable | Status |
| --- | --- | --- |
| 1 · Extract and plan | Page-addressable chapter Markdown, both printed contents lists, native PDF outline, and verified page ownership | Verified |
| 2 · Scaffold | Local React, TypeScript, Vite and Tailwind application with clickable SVGs, study tools, and browser storage | Built and browser-tested |
| 3 · Author | All chapter lessons, three guided labs and two workbench labs | Complete and source-reviewed |
| 4 · Verify | Type check, production build, offline browser checks, and launch instructions | Passed |

The [source PDF](<ddd/Patterns,Principles and Practices of Domain-Driven Design.pdf>) contains 795 physical pages. PDF pages 1–2 have labels C1–C2, pages 3–46 have labels i–xliv, and pages 47–795 have labels 1–749. The chapter links below use physical PDF anchors. Their link text uses the book’s page numbers.

The [complete contents](.cache/chapters/TOC.md) and [machine-readable manifest](.cache/chapters/manifest.json) retain the brief contents on PDF pages 3–4 and the detailed contents on PDF pages 17–36. The latter lists 654 subsections under 26 chapters. Front matter, four Part dividers, the index and publisher end matter also have page owners. The sidebar follows the printed curriculum.

The source SHA-256 is `729cc31b9944c308a610ec062c82737051ccaa9d0a8f65bd2f738ae20a54c559`. All 795 pages have one owner. The 26 chapters occupy 728 of those pages. All 693 native bookmarks match the original outline. The printed table differs from the bookmark nesting on 12 entries. The contents list *Separate Ways* on page 97 and *Using the C# Client Library* on page 627. Their headings appear on pages 98 and 628. The manifest retains both destinations.

## Curriculum

“Sections” counts the chapter’s entries beneath its title in the detailed contents, including *The Salient Points*. Each row identifies the decision to practise. The source reader must keep every listed section accessible, including subsections within longer implementation chapters.

### Part I · The Principles and Practices of Domain-Driven Design

| Ch. | Printed chapter title | Book pages | Sections | Learning activity |
| ---: | --- | --- | ---: | --- |
| 1 | What Is Domain-Driven Design? | [3–14](.cache/chapters/chapter-01.md#pdf-49) | 26 | Trace a language mismatch from an expert’s explanation into code. Identify which kind of complexity DDD can address. |
| 2 | Distilling the Problem Domain | [15–30](.cache/chapters/chapter-02.md#pdf-61) | 27 | Choose a discovery technique that could settle a specific uncertainty, then identify what an expert could correct. |
| 3 | Focusing on the Core Domain | [31–40](.cache/chapters/chapter-03.md#pdf-77) | 17 | Classify capabilities by their contribution to a business advantage. Reconsider an answer when the business changes. |
| 4 | Model-Driven Design | [41–58](.cache/chapters/chapter-04.md#pdf-87) | 30 | Follow a term from a conversation into a model and use an example to test the fit. |
| 5 | Domain Model Implementation Patterns | [59–72](.cache/chapters/chapter-05.md#pdf-105) | 9 | Compare Transaction Script, Active Record and Domain Model against different levels of business complexity. |
| 6 | Maintaining the Integrity of Domain Models with Bounded Contexts | [73–90](.cache/chapters/chapter-06.md#pdf-119) | 17 | Give a concept with conflicting meanings a model boundary and decide what can cross it. |
| 7 | Context Mapping | [91–104](.cache/chapters/chapter-07.md#pdf-137) | 24 | Map upstream influence, then choose how to translate, share, or adopt a model given the teams’ relationship. |
| 8 | Application Architecture | [105–120](.cache/chapters/chapter-08.md#pdf-151) | 22 | Trace a request across the application boundary and identify the component that owns a business decision. |
| 9 | Common Problems for Teams Starting Out with Domain-Driven Design | [121–130](.cache/chapters/chapter-09.md#pdf-167) | 25 | Diagnose a team spending its effort on tactical patterns while a business uncertainty remains. |
| 10 | Applying the Principles, Practices, and Patterns of DDD | [131–148](.cache/chapters/chapter-10.md#pdf-177) | 38 | Choose an experiment that could expose a missing concept and explain its value to a stakeholder. |

### Part II · Strategic Patterns: Communicating Between Bounded Contexts

| Ch. | Printed chapter title | Book pages | Sections | Learning activity |
| ---: | --- | --- | ---: | --- |
| 11 | Introduction to Bounded Context Integration | [151–180](.cache/chapters/chapter-11.md#pdf-197) | 38 | Follow a business update across process boundaries and locate the cost of synchronous coordination. |
| 12 | Integrating via Messaging | [181–244](.cache/chapters/chapter-12.md#pdf-227) | 55 | Follow a message through the e-commerce example. Inspect what changes when a handler fails or a message returns. |
| 13 | Integrating via HTTP with RPC and REST | [245–306](.cache/chapters/chapter-13.md#pdf-291) | 27 | Compare client knowledge in RPC and REST interactions, using the chapter’s requests and representations. |

### Part III · Tactical Patterns: Creating Effective Domain Models

| Ch. | Printed chapter title | Book pages | Sections | Learning activity |
| ---: | --- | --- | ---: | --- |
| 14 | Introducing the Domain Modeling Building Blocks | [309–328](.cache/chapters/chapter-14.md#pdf-355) | 14 | Assign identity, value, behavior and lifecycle responsibilities in one model. |
| 15 | Value Objects | [329–360](.cache/chapters/chapter-15.md#pdf-375) | 22 | Compare two independently created values, change a value, and explain what equality must preserve. |
| 16 | Entities | [361–388](.cache/chapters/chapter-16.md#pdf-407) | 19 | Follow an entity through a state change and distinguish identity from mutable attributes. |
| 17 | Domain Services | [389–404](.cache/chapters/chapter-17.md#pdf-435) | 17 | Place a policy that spans domain concepts and separate it from orchestration. |
| 18 | Domain Events | [405–426](.cache/chapters/chapter-18.md#pdf-451) | 20 | Follow a past-tense fact to its handlers and decide what the originating test should observe. |
| 19 | Aggregates | [427–468](.cache/chapters/chapter-19.md#pdf-473) | 43 | Try a legal and an illegal state transition through a root and a direct mutation. Inspect the resulting state. |
| 20 | Factories | [469–478](.cache/chapters/chapter-20.md#pdf-515) | 8 | Move multi-step construction behind an intention-revealing operation. Identify the first valid state. |
| 21 | Repositories | [479–594](.cache/chapters/chapter-21.md#pdf-525) | 35 | Compare repository contracts, units of work and persistence strategies across the chapter’s implementations. |
| 22 | Event Sourcing | [595–642](.cache/chapters/chapter-22.md#pdf-641) | 53 | Rebuild aggregate state from ordered events, inspect a version conflict, and weigh the cost of keeping history. |

### Part IV · Design Patterns for Effective Applications

| Ch. | Printed chapter title | Book pages | Sections | Learning activity |
| ---: | --- | --- | ---: | --- |
| 23 | Architecting Application User Interfaces | [645–668](.cache/chapters/chapter-23.md#pdf-691) | 10 | Compare the chapter’s server-composed HTML and client-composed data examples. Identify who owns each fragment. |
| 24 | CQRS: An Architecture of a Bounded Context | [669–686](.cache/chapters/chapter-24.md#pdf-715) | 26 | Separate a business task from a reporting query. Compare shared storage with an asynchronously maintained view. |
| 25 | Commands: Application Service Patterns for Processing Business Use Cases | [687–712](.cache/chapters/chapter-25.md#pdf-733) | 15 | Trace a command through an application service. Decide where to reject a business rule violation. |
| 26 | Queries: Domain Reporting | [713–736](.cache/chapters/chapter-26.md#pdf-759) | 17 | Select a reporting path, then explain its coupling, query cost and behavior across contexts. |

## Interactive labs

| Lab | Chapters | Learner action and observable outcome |
| --- | --- | --- |
| Subdomains and context mapping | 3, 6, 7 | Classify capabilities for a specified business, then select a relationship for two teams. Feedback explains the differentiator, upstream influence and cost of the choice. |
| Aggregate boundaries and invariants | 19 | Try the same sequence through a public child mutation and through the root. Inspect accepted and rejected operations and the invariant after each step. |
| CQRS and event sourcing | 22, 24, 26 | Issue a command, inspect the resulting fact, append it and advance the projection. Pause between append and projection to compare history and visible state. Replay the stream and compare the rebuilt result. |
| Multi-Step Refactoring Theatre | 5, 18, 19, 24 | Compare successive C# adaptations, then run the same case against each stage. A late auction bid, an eleventh basket item, a failed refund handler and a delayed balance display exercise different design decisions. |
| Bounded Context & Event Storming Sandbox | 2, 3, 6, 7, 19 | Place eBidder commands, facts and domain objects into contexts. Classify capabilities and map relationships. Change a boundary or fee-confirmation rule and inspect which decisions now need synchronous coordination. |

## Authoring and acceptance

Read one batch from the extracted Markdown at a time. Each lesson needs a chapter-specific problem and response, an explicit trade-off, practical takeaways, an inspectable diagram, an annotated comparison, a knowledge check and an Architect’s Dilemma. Each explanation, diagram node, code annotation, quiz answer and glossary definition must carry a book page the learner can open. Label authored counterexamples and shortened C# adaptations. For a conceptual chapter without a suitable listing, name the tactical chapter and page that supply its worked example.

| Batch | Chapters | Status |
| --- | --- | --- |
| I a | 1–3 | Authored and data-checked |
| I b | 4–6 | Authored and data-checked |
| I c | 7–8 | Authored and data-checked |
| I d | 9–10 | Authored and data-checked |
| II | 11–13 | Authored and data-checked |
| III a | 14–16 | Authored and data-checked |
| III b | 17–19 | Authored and data-checked |
| III c | 20–22 | Authored and data-checked |
| IV a | 23–24 | Authored and data-checked |
| IV b | 25–26 | Authored and data-checked |

Completion and mastery are independent. A completion checkbox records the learner’s reading decision. Quiz scores come from submitted answers. Notes, results, completion and resume state must survive a reload on the same browser origin. The final verification covers direct source navigation, correct and incorrect answers, lab boundary cases, theme switching and local operation with external networking disabled.

## Open the course

Choose **English** or **简体中文** in the language menu at the top of the course. A new learner starts in the first supported browser language, with English as the fallback. The same browser profile stores the choice, notes, completion and quiz scores.

**Due today** opens scheduled flashcards followed by up to ten new terms per local day. Reveal the definition and rate your recall. Forgotten and Fuzzy cards return for a follow-up. Their next scheduled date uses the original [SM-2 interval and ease rules](https://www.super-memory.com/english/ol/sm2.htm).

The **Mastery radar** shows the latest answer to each distinct quiz question or workshop dilemma, alongside the number attempted in each Part. Open **Mistake notebook** to retry a single missed item. A correction updates its Part’s radar and keeps the original chapter score.

Open **ADR / Study summary** in a chapter header or expanded Part. Each Part keeps a separate decision record and study summary. Add a chapter reference and download a Markdown copy for your project.

Open a citation or select a heading under **Book sections**. The source reader pairs each English paragraph with its Simplified Chinese study translation. On a phone, the Chinese appears directly beneath the English. The **Reading view** menu also offers English only. Code listings appear once in their original formatting. **Original PDF** opens the physical PDF page for the printed page currently in view. For example, *Separate Ways* begins on printed page 98, which opens PDF page 144.

The Chinese column combines the course’s translated headings, locally generated translations and passages edited against the English. Prose translations are keyed to the SHA-256 of the displayed English paragraph. Both languages ship in the HTML. The translation model used during authoring was [Tencent HY-MT1.5-1.8B, Q4_K_M](https://huggingface.co/tencent/HY-MT1.5-1.8B-GGUF/tree/265b2e615a7dc9b06c435dc878829ad99a512ba2).

Paste this address into a Windows browser to open the built course directly.

```text
file://wsl.localhost/Ubuntu-24.04/home/hzy/book_learning/ddd/academy/index.html
```

To move the course, copy the entire `ddd/academy/` directory. The HTML contains the application, fonts, lessons and 728 chapter source pages. When the original PDF is supplied at build time, the adjacent `book.pdf` also provides the original layouts and figures. Continue studying at the same address in the same browser to retain the same local progress record. The file address and the Vite address have separate records.

To run the development version in this workspace, use the following commands and open [the local course](http://127.0.0.1:5173/).

```bash
cd /home/hzy/book_learning
npm run dev -- --port 5173 --strictPort
```

On a fresh checkout, install dependencies with `npm ci` and start the course with `npm run dev`. Both the server and the offline build read the tracked chapter data in `src/data/reader-book.json`. To run the full Chromium checks, attach the original PDF before building and install Playwright’s Chromium binary. The [visual launch guide](ddd/DDD-Academy-launch-guide.html) also opens the portable course.

```bash
cd /home/hzy/book_learning
npm run build
npm run verify:offline
```

The [extraction script](scripts/extract_academy_source.py) uses the workspace’s PyMuPDF 2.0 environment. To reproduce the cache and compare it with the supplied PDF, run both commands from the workspace root.

```bash
pdf-reader/.venv/bin/python scripts/extract_academy_source.py
pdf-reader/.venv/bin/python scripts/verify_academy_source.py --mutations
```

## Verified coverage

| Check | Result |
| --- | --- |
| PDF extraction | 795 physical pages and 693 native bookmarks reconciled. An independent verifier checked 26 chapter starts, 223 sampled indented code lines and four deliberately damaged page excerpts. |
| Course data | 26 lessons include 26 selectable diagrams, 26 annotated C# comparisons, 78 questions and 89 glossary and flashcard entries. The source reader follows all 654 printed subsections. Each After example was checked against its source page or named figure. |
| Bilingual source reader | Offline Chromium traversed all 728 packaged chapter pages and matched 7,228 English–Chinese pairs, 680 code blocks and 325 shared literals to their catalog entries. The PDF link followed every page turn. Clicking it opened physical pages 144 and 674 in Chromium’s built-in viewer for the headings on printed pages 98 and 628. The reader kept the active passage in view when resizing between two columns and the stacked mobile layout. |
| Translation review | Reviewers compared selected passages from every chapter with the English, including conditional rules, payment order, event handling and code identifiers. The final catalog passed Simplified Chinese normalization and checks for missing source IDs. |
| English and Simplified Chinese | Offline Chromium opened every chapter and answered all 78 questions in each language. The Chinese section lists matched all 654 translated headings. Switching languages preserved the active quiz answer, selected diagram node, code annotation, flashcard and lab state. A saved profile from before language support retained its notes, quiz scores and completion. |
| Production runtime | Chromium loaded the built file with networking disabled, visited every lesson, selected nodes and code annotations, opened 52 source destinations and answered all 78 questions. The run observed zero browser exceptions and zero HTTP or WebSocket requests. |
| Persistence and navigation | A reload retained editor notes, completion, an unfinished quiz, the best score after a retake, the resume chapter and the theme. Search reached the corrected heading page. All seven chapter lab entries fit a 360-pixel viewport. |
| Labs | The auction root rejected a higher bid at closing while the direct child accepted it. A stale stream append failed, a fresh decision succeeded, and replay rebuilt the projection without appending a second copy of the events. |

Study estimates use approximately 210 extracted words per minute plus five minutes of practice per chapter, rounded up to five-minute increments. These are planning estimates. The C# panels are teaching excerpts or labeled adaptations. The original PDF preserves code layout and figures, including artwork with no searchable text layer.
