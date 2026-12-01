import { ArrowRight, BookOpen, Check, CircleHelp, GitCompareArrows, RotateCcw, Scale, X } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import type { AppliedDilemma, CodePanel, Lesson, LessonWorkshop, Passage } from './course'
import { chapterLink } from './book'
import { useLanguage } from './language'
import {
  answerPractice, answerQuestion, canSeeChoices, checkCriterion, emptyQuiz, replacedItems, retakeQuiz,
  submitDecision, useProfile, writeDecision,
} from './progress'
import './study.css'

type OpenSource = (p: number) => void
type StudyProps = { lesson: Lesson; onSource: OpenSource }
type Diagram = Lesson['diagram']
type Edge = Diagram['edges'][number]
type Annotation = Lesson['code']['annotations'][number]
type CodeSide = Annotation['side']

function PageCitation({ p, onSource }: { p: number; onSource: OpenSource }) {
  const { t } = useLanguage()
  return (
    <button
      type="button"
      className="study-citation"
      aria-label={t(`Open book page ${p}`, `打开原书第 ${p} 页`)}
      onClick={() => onSource(p)}
    >
      <BookOpen size={12} aria-hidden="true" /> {t(`p. ${p}`, `第 ${p} 页`)}
    </button>
  )
}

function CitedText({ passage, onSource }: { passage: Passage; onSource: OpenSource }) {
  return (
    <p>
      {passage.text} <PageCitation p={passage.p} onSource={onSource} />
    </p>
  )
}

function ChapterDecision({ lesson, onSource }: StudyProps) {
  const { t } = useLanguage()
  return (
    <section className="study-decision" aria-label={t('Chapter decision', '本章的设计决策')}>
      <div className="study-decision-pair">
        <div>
          <h3>{t('The problem', '问题')}</h3>
          <CitedText passage={lesson.problem} onSource={onSource} />
        </div>
        <div>
          <h3>{t('The response', '应对方案')}</h3>
          <CitedText passage={lesson.solution} onSource={onSource} />
        </div>
      </div>
      <div className="study-tradeoff">
        <h3>
          <Scale size={16} aria-hidden="true" /> {t('Trade-off', '权衡')}
        </h3>
        <CitedText passage={lesson.tradeoff} onSource={onSource} />
      </div>
    </section>
  )
}

/** Cut DFS back edges for ranking. They still appear in the diagram's outer tracks. */
function diagramLayers({ nodes, edges }: Diagram) {
  const visited = new Set<string>()
  const visiting = new Set<string>()
  const order: string[] = []
  const forward = new Map<string, Edge[]>()
  const ranks = new Map(nodes.map((node) => [node.id, 0] as [string, number]))

  function visit(id: string) {
    if (visited.has(id)) return
    visiting.add(id)
    const outgoing = edges.filter((edge) => edge.from === id && ranks.has(edge.to) && !visiting.has(edge.to))
    forward.set(id, outgoing)
    outgoing.forEach((edge) => visit(edge.to))
    visiting.delete(id)
    visited.add(id)
    order.unshift(id)
  }

  nodes.forEach((node) => visit(node.id))
  for (const id of order) {
    for (const { to } of forward.get(id)!) {
      ranks.set(to, Math.max(ranks.get(to)!, ranks.get(id)! + 1))
    }
  }
  // Short branches can sit beside the decision they feed instead of starting in the first column.
  for (const id of order.reverse()) {
    const outgoing = forward.get(id)!
    if (outgoing.length) ranks.set(id, Math.min(...outgoing.map((edge) => ranks.get(edge.to)! - 1)))
  }
  const lastRank = Math.max(0, ...ranks.values())
  const layers = Array.from({ length: lastRank + 1 }, (_, rank) =>
    nodes.filter((node) => ranks.get(node.id) === rank),
  )
  return { layers, ranks }
}

// CJK glyphs normally advance by a full em, unlike most Latin characters.
function diagramTextWidth(text: string, fontSize: number) {
  return Array.from(text).reduce((width, char) =>
    width + (/[^\u0000-\u00ff]/u.test(char) ? fontSize : fontSize * 0.65), 0)
}

function diagramLabel(label: string, limit: number, fontSize: number) {
  if (diagramTextWidth(label, fontSize) <= limit) return [label]
  const lines: string[] = []
  let line = ''
  // Keep ordinary words together where possible, but allow CJK and long words to wrap.
  const tokens = label.match(/[^\u0000-\u00ff]|\s+|[^\s\u0100-\uffff]+/gu) ?? []
  for (const token of tokens) {
    if (diagramTextWidth(line + token, fontSize) <= limit) {
      line += token
      continue
    }
    if (line.trim()) lines.push(line.trim())
    line = ''
    for (const char of token.trimStart()) {
      if (line && diagramTextWidth(line + char, fontSize) > limit) {
        lines.push(line.trim())
        line = ''
      }
      line += char
    }
  }
  if (line.trim()) lines.push(line.trim())
  return lines.length ? lines : [label]
}

function placeDiagram(diagram: Diagram, narrow: boolean) {
  const { layers, ranks } = diagramLayers(diagram)
  const layerSize = Math.max(1, ...layers.map((layer) => layer.length))
  // On small screens, a four-option decision reads across with the choices stacked beside it.
  const compact = narrow && layers.length <= 2 && layerSize >= 4
  const vertical = narrow && !compact
  const edges = diagram.edges.filter((edge) => ranks.has(edge.from) && ranks.has(edge.to))
  const jump = (edge: Edge) => ranks.get(edge.to)! - ranks.get(edge.from)!
  const adjacent = edges.filter((edge) => jump(edge) === 1)
  const routed = edges.filter((edge) => jump(edge) !== 1)
  const relativeRows = new Map(
    layers.flatMap((layer) => layer.map((node, index) => [node.id, index - (layer.length - 1) / 2] as const)),
  )
  const tracks = routed.map((edge, index) => {
    const side = relativeRows.get(edge.from)! + relativeRows.get(edge.to)!
    return { edge, before: side === 0 ? index % 2 === 0 : side < 0 }
  })
  const nodeWidth = vertical
    ? (layerSize >= 3 ? 85 : 106)
    : compact
      ? 90
      : Math.max(105, ...diagram.nodes.map((node) => diagramTextWidth(node.label, 14) + 18))
  const nodeFontSize = narrow ? 12.5 : 14
  const nodeLines = new Map(diagram.nodes.map((node) => [
    node.id, diagramLabel(node.label, nodeWidth - 14, nodeFontSize),
  ]))
  const nodeHeight = Math.max(vertical ? 41 : 44, ...Array.from(nodeLines.values(), (lines) => lines.length * 14 + 14))
  const nodeAlong = vertical ? nodeHeight : nodeWidth
  const nodeAcross = vertical ? nodeWidth : nodeHeight
  const edgeFontSize = narrow ? 11 : 12.5
  const edgeLimit = vertical ? 110 : compact ? 78 : Infinity
  const edgeLines = new Map(edges.map((edge) => [edge, diagramLabel(edge.label, edgeLimit, edgeFontSize)]))
  const widestEdge = Math.max(0, ...Array.from(edgeLines.values(), (lines) =>
    Math.max(...lines.map((line) => diagramTextWidth(line, edgeFontSize))) + 10))
  const tallestEdge = Math.max(18, ...Array.from(edgeLines.values(), (lines) => lines.length * 13 + 5))
  const acrossStep = vertical ? nodeAcross + 12 : nodeAcross + 30
  const alongGap = vertical
    ? Math.max(69, tallestEdge + 24)
    : compact
      ? 101
      : Math.max(115, ...adjacent.map((edge) => diagramTextWidth(edge.label, edgeFontSize) + 42))
  const acrossPadding = vertical ? 11 : 18
  const alongPadding = routed.length ? 34 : compact ? 11 : 16
  const trackGap = vertical ? Math.max(71, widestEdge + 8) : Math.max(29, tallestEdge + 8)
  const beforeTracks = tracks.filter((track) => track.before).length
  const afterTracks = tracks.length - beforeTracks
  const coreAcross = (layerSize - 1) * acrossStep + nodeAcross
  const crossCenter = acrossPadding + beforeTracks * trackGap + coreAcross / 2
  const alongSize = layers.length * nodeAlong + (layers.length - 1) * alongGap + alongPadding * 2
  const acrossSize = coreAcross + (beforeTracks + afterTracks) * trackGap + acrossPadding * 2
  const positions = new Map(
    layers.flatMap((layer, rank) =>
      layer.map(
        (node) =>
          [
            node.id,
            {
              along: alongPadding + nodeAlong / 2 + rank * (nodeAlong + alongGap),
              cross: crossCenter + relativeRows.get(node.id)! * acrossStep,
            },
          ] as const,
      ),
    ),
  )
  const point = (along: number, cross: number) =>
    vertical ? ([cross, along] as const) : ([along, cross] as const)
  const at = (along: number, cross: number) => point(along, cross).join(' ')

  function ports(group: Edge[], end: 'from' | 'to') {
    const otherEnd = end === 'from' ? 'to' : 'from'
    return new Map(
      group.map((edge) => {
        const siblings = group
          .filter((candidate) => candidate[end] === edge[end])
          .sort((a, b) => positions.get(a[otherEnd])!.cross - positions.get(b[otherEnd])!.cross)
        const pitch = Math.min(vertical ? 23 : 11, (nodeAcross - 12) / Math.max(1, siblings.length - 1))
        return [
          edge,
          { offset: (siblings.indexOf(edge) - (siblings.length - 1) / 2) * pitch, count: siblings.length },
        ]
      }),
    )
  }

  const fromPorts = ports(adjacent, 'from')
  const toPorts = ports(adjacent, 'to')
  const paths = adjacent.map((edge) => {
    const from = positions.get(edge.from)!
    const to = positions.get(edge.to)!
    const fromPort = fromPorts.get(edge)!
    const toPort = toPorts.get(edge)!
    const a = from.along + nodeAlong / 2 + 1
    const b = to.along - nodeAlong / 2 - 3
    const c = from.cross + fromPort.offset
    const d = to.cross + toPort.offset
    const elbow = (b - a) * (vertical ? 0.22 : 0.4)
    const t =
      vertical && fromPort.count !== toPort.count ? (fromPort.count > toPort.count ? 0.68 : 0.32) : 0.5
    const u = 1 - t
    const weight = 3 * u * t * t + t ** 3
    const labelAlong = u ** 3 * a + 3 * u ** 2 * t * (a + elbow) + 3 * u * t ** 2 * (b - elbow) + t ** 3 * b
    return {
      edge,
      d: `M ${at(a, c)} C ${at(a + elbow, c)} ${at(b - elbow, d)} ${at(b, d)}`,
      labelAt: point(labelAlong, c + (d - c) * weight),
    }
  })

  let beforeIndex = 0
  let afterIndex = 0
  for (const { edge, before } of tracks) {
    const from = positions.get(edge.from)!
    const to = positions.get(edge.to)!
    const direction = jump(edge) >= 0 ? 1 : -1
    const lastFace = jump(edge) === 0 ? direction : -direction
    const cross = before
      ? acrossPadding + (beforeTracks - beforeIndex++ - 0.5) * trackGap
      : acrossSize - acrossPadding - (afterTracks - afterIndex++ - 0.5) * trackGap
    const crossSign = before ? -1 : 1
    const a = from.along + direction * (nodeAlong / 2 + 1)
    const b = to.along + lastFace * (nodeAlong / 2 + 3)
    const c = from.cross + (crossSign * nodeAcross) / 4
    const d = to.cross + crossSign * (jump(edge) === 0 ? -nodeAcross / 4 : nodeAcross / 4)
    const channel = vertical ? 15 : 11
    const aTurn = a + direction * channel
    const bTurn = b + lastFace * channel + (jump(edge) === 0 ? 10 : 0)
    const path = `M ${at(a, c)} L ${at(aTurn, c)} L ${at(aTurn, cross)} L ${at(bTurn, cross)} L ${at(bTurn, d)} L ${at(b, d)}`
    paths.push({ edge, d: path, labelAt: point((aTurn + bTurn) / 2, cross) })
  }

  const [width, height] = point(alongSize, acrossSize)
  const nodes = diagram.nodes.map((node) => {
    const { along, cross } = positions.get(node.id)!
    return { ...node, at: point(along, cross) }
  })
  return { width, height, nodeWidth, nodeHeight, paths, nodes, nodeLines, edgeLines, edgeFontSize }
}

function DiagramSvg({
  diagram,
  vertical,
  selected,
  select,
  detailId,
}: {
  diagram: Diagram
  vertical: boolean
  selected: string
  select: (id: string) => void
  detailId: string
}) {
  const marker = useId()
  const description = useId()
  const { width, height, nodeWidth, nodeHeight, paths, nodes, nodeLines, edgeLines, edgeFontSize } = placeDiagram(diagram, vertical)
  const labels = new Map(nodes.map((node) => [node.id, node.label]))
  return (
    <svg
      className={vertical ? 'study-diagram-svg study-diagram-narrow' : 'study-diagram-svg study-diagram-wide'}
      viewBox={`0 0 ${width} ${height}`}
      style={{ maxWidth: width }}
      role="group"
      aria-label={diagram.title}
      aria-describedby={description}
    >
      <desc id={description}>
        {paths
          .map(({ edge }) => `${labels.get(edge.from)} → ${labels.get(edge.to)} (${edge.label})`)
          .join('. ')}
      </desc>
      <defs>
        <marker
          id={marker}
          viewBox="0 0 8 8"
          refX="7"
          refY="4"
          markerWidth="8"
          markerHeight="8"
          markerUnits="userSpaceOnUse"
          orient="auto"
        >
          <path className="study-diagram-arrow" d="M 1 1 L 7 4 L 1 7 Z" />
        </marker>
      </defs>
      <g aria-hidden="true">
        {paths.map(({ edge, d }, index) => (
          <path
            key={index}
            className="study-diagram-edge"
            d={d}
            markerEnd={`url(#${marker})`}
            data-related={edge.from === selected || edge.to === selected}
          />
        ))}
        {paths.map(({ edge, labelAt: [x, y] }, index) => {
          const lines = edgeLines.get(edge)!
          const labelWidth = Math.max(...lines.map((line) => diagramTextWidth(line, edgeFontSize))) + 10
          const labelHeight = lines.length * 13 + 5
          return (
            <g
              key={index}
              transform={`translate(${x} ${y})`}
              className="study-diagram-edge-label"
              data-related={edge.from === selected || edge.to === selected}
            >
              <rect rx="5" x={-labelWidth / 2} y={-labelHeight / 2} width={labelWidth} height={labelHeight} />
              <text textAnchor="middle" dominantBaseline="central">
                {lines.map((line, lineIndex) => (
                  <tspan key={lineIndex} x="0" y={(lineIndex - (lines.length - 1) / 2) * 13}>
                    {line}
                  </tspan>
                ))}
              </text>
            </g>
          )
        })}
      </g>
      {nodes.map((node) => {
        const lines = nodeLines.get(node.id)!
        return (
          <g
            key={node.id}
            role="button"
            tabIndex={0}
            aria-label={node.label}
            aria-pressed={node.id === selected}
            aria-controls={detailId}
            className="study-diagram-node"
            transform={`translate(${node.at.join(' ')})`}
            onClick={() => select(node.id)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                select(node.id)
              }
            }}
          >
            <rect rx="9" x={-nodeWidth / 2} y={-nodeHeight / 2} width={nodeWidth} height={nodeHeight} />
            <text textAnchor="middle" dominantBaseline="central" aria-hidden="true">
              {lines.map((line, index) => (
                <tspan
                  key={index}
                  x="0"
                  y={(index - (lines.length - 1) / 2) * 13}
                >
                  {line}
                </tspan>
              ))}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function LessonDiagram({ diagram, onSource }: { diagram: Diagram; onSource: OpenSource }) {
  const { t } = useLanguage()
  const detailId = useId()
  const titleId = useId()
  const [selected, select] = useState(diagram.nodes[0].id)
  const node = diagram.nodes.find((item) => item.id === selected) ?? diagram.nodes[0]
  return (
    <section className="study-card study-diagram" aria-labelledby={titleId}>
      <header className="study-card-heading">
        <div>
          <h3 id={titleId}>{diagram.title}</h3>
          <p>{t('Select a node to see its role.', '选择节点以查看它的作用。')}</p>
        </div>
        <PageCitation p={diagram.p} onSource={onSource} />
      </header>
      <div className="study-diagram-stage">
        <DiagramSvg
          diagram={diagram}
          vertical={false}
          selected={node.id}
          select={select}
          detailId={detailId}
        />
        <DiagramSvg diagram={diagram} vertical selected={node.id} select={select} detailId={detailId} />
      </div>
      <div className="study-diagram-detail" id={detailId} aria-live="polite">
        <h4>{node.label}</h4>
        <CitedText passage={{ text: node.detail, p: node.p }} onSource={onSource} />
      </div>
    </section>
  )
}

const csharpTokens =
  /(\/\/[^\n]*|\/\*.*?\*\/|"(?:\\.|[^"\\])*"|\b(?:abstract|as|base|bool|case|catch|class|decimal|default|else|enum|false|for|foreach|get|if|in|int|interface|internal|is|new|null|out|private|protected|public|readonly|return|sealed|set|static|string|struct|switch|this|throw|true|try|using|var|void|while)\b|\b\d+(?:\.\d+)?\b)/g

function CodeText({ line }: { line: string }) {
  return (
    <code>
      {line.split(csharpTokens).map((part, index) =>
        index % 2 === 0 ? (
          part
        ) : (
          <span
            key={index}
            className={
              part.startsWith('/')
                ? 'study-code-comment'
                : /^\d|^"/.test(part)
                  ? 'study-code-literal'
                  : 'study-code-keyword'
            }
          >
            {part}
          </span>
        ),
      )}
    </code>
  )
}

function CodeExample({
  side,
  panel,
  annotations,
  onSource,
}: {
  side: CodeSide
  panel: CodePanel
  annotations: Annotation[]
  onSource: OpenSource
}) {
  const { t } = useLanguage()
  const calloutId = useId()
  const titleId = useId()
  const [line, select] = useState(annotations[0]?.line)
  const note = annotations.find((annotation) => annotation.line === line)
  const annotationsByLine = new Map(annotations.map((annotation) => [annotation.line, annotation]))
  const label = side === 'before' ? t('Before', '修改前') : t('After', '修改后')
  return (
    <section className={`study-code-example study-code-${side}`} aria-labelledby={titleId}>
      <header className="study-code-caption">
        <div>
          <span className="study-code-side">{label}</span>
          <h4 id={titleId}>{panel.label}</h4>
        </div>
        <PageCitation p={panel.p} onSource={onSource} />
      </header>
      <div className="study-code-scroll" tabIndex={0} aria-label={t(`${label} C# code`, `${label}的 C# 代码`)} role="region">
        <div className="study-code-lines">
          {panel.code.split(/\r?\n/).map((text, index) => {
            const number = index + 1
            const content = (
              <>
                <span className="study-code-number" aria-hidden="true">
                  {number}
                </span>
                <CodeText line={text} />
              </>
            )
            return annotationsByLine.has(number) ? (
              <button
                type="button"
                className="study-code-line study-code-annotated"
                key={number}
                aria-pressed={line === number}
                aria-controls={calloutId}
                aria-label={t(`Explain ${label.toLowerCase()} line ${number}: ${text.trim()}`, `解释${label}第 ${number} 行：${text.trim()}`)}
                onClick={() => select(number)}
              >
                {content}
              </button>
            ) : (
              <div key={number} className="study-code-line">
                {content}
              </div>
            )
          })}
        </div>
      </div>
      <div id={calloutId} className="study-code-callout" aria-live="polite">
        {note && (
          <>
            <h4>{t(`Line ${note.line}`, `第 ${note.line} 行`)}</h4>
            <CitedText passage={note} onSource={onSource} />
          </>
        )}
      </div>
    </section>
  )
}

function CodeComparison({ code, onSource }: { code: Lesson['code']; onSource: OpenSource }) {
  const { t } = useLanguage()
  const titleId = useId()
  const lineCount = Math.max(code.before.code.split('\n').length, code.after.code.split('\n').length)
  return (
    <section className="study-card study-code" aria-labelledby={titleId}>
      <header className="study-card-heading">
        <div>
          <h3 id={titleId}>{code.title}</h3>
          <p>{t('Compare the C# examples. Select a marked line to read its explanation.', '比较 C# 示例。选择标记的代码行以阅读解释。')}</p>
        </div>
      </header>
      <div className="study-code-pair" style={{ '--study-code-rows': lineCount } as React.CSSProperties}>
        <CodeExample
          side="before"
          panel={code.before}
          annotations={code.annotations.filter((note) => note.side === 'before')}
          onSource={onSource}
        />
        <span className="study-code-divider" aria-hidden="true">
          <GitCompareArrows size={16} />
        </span>
        <CodeExample
          side="after"
          panel={code.after}
          annotations={code.annotations.filter((note) => note.side === 'after')}
          onSource={onSource}
        />
      </div>
      <p className="study-code-origin">
        <BookOpen size={14} aria-hidden="true" /> {code.origin}
      </p>
    </section>
  )
}

function WorkedCases({ workshop, onSource }: { workshop: LessonWorkshop; onSource: OpenSource }) {
  const { t } = useLanguage()
  return (
    <section className="study-card worked-cases">
      <h3>{t('Worked examples and comparisons', '实例推演与对照')}</h3>
      {workshop.tables.map(table => (
        <div className="worked-table" key={table.title}>
          <div className="table-scroll" role="region" aria-label={table.title} tabIndex={0}>
            <table>
              <caption>{table.title}</caption>
              <thead><tr>{table.columns.map((heading, i) => <th key={i} scope="col">{heading}</th>)}</tr></thead>
              <tbody>{table.rows.map((row, i) => (
                <tr key={i}>
                  <th scope="row">{row[0]}</th>
                  {row.slice(1).map((cell, j) => <td key={j}>{cell}</td>)}
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div className="case-sources">
            {table.sourceTable && <span>{t('Book table', '原书表格')} {table.sourceTable}</span>}
            {table.pages.map(p => <PageCitation key={p} p={p} onSource={onSource} />)}
          </div>
        </div>
      ))}
      {workshop.examples.map(example => (
        <article className="worked-example" key={example.title}>
          <h4>{example.title}</h4>
          <ol>{example.steps.map((step, i) => <li key={i}>{step}</li>)}</ol>
          {example.formula && <p className="case-formula">{example.formula}</p>}
          {example.code && <pre tabIndex={0} aria-label={example.title}><code>{example.code}</code></pre>}
          <div className="case-sources">
            {example.listings?.length ? <span>{t('Listings', '原书清单')} {example.listings.join(', ')}</span> : null}
            {example.pages.map(p => <PageCitation key={p} p={p} onSource={onSource} />)}
          </div>
        </article>
      ))}
    </section>
  )
}

export function LessonStudy({ lesson, onSource }: StudyProps) {
  const { t } = useLanguage()
  const reasoningId = useId()
  const takeawaysId = useId()
  return (
    <div className="study-lesson" key={lesson.id}>
      <ChapterDecision lesson={lesson} onSource={onSource} />
      <LessonDiagram diagram={lesson.diagram} onSource={onSource} />
      <CodeComparison code={lesson.code} onSource={onSource} />
      <section className="study-reasoning" aria-labelledby={reasoningId}>
        <h3 id={reasoningId}>{t('Chapter reasoning', '本章推理')}</h3>
        <div className="study-reasoning-grid">
          {lesson.sections.map((section) => (
            <article key={section.title}>
              <h4>{section.title}</h4>
              <CitedText passage={section} onSource={onSource} />
              {section.related && (
                <a href={chapterLink(section.related.chapter, section.related.tab)}>
                  {t(`Chapter ${section.related.chapter}`, `第 ${section.related.chapter} 章`)} · {
                    section.related.tab === 'lab' ? t('Practice lab', '动手实验') :
                    section.related.tab === 'quiz' ? t('Try the decision exercise', '尝试决策练习') :
                    t('Worked example', '阅读示例')
                  }
                </a>
              )}
            </article>
          ))}
        </div>
      </section>
      {lesson.workshop && <WorkedCases workshop={lesson.workshop} onSource={onSource} />}
      <section className="study-takeaways" aria-labelledby={takeawaysId}>
        <h3 id={takeawaysId}>{t('Put it into practice', '付诸实践')}</h3>
        <ul>
          {lesson.takeaways.map((passage) => (
            <li key={`${passage.p}-${passage.text}`}>
              <ArrowRight size={16} aria-hidden="true" />
              <CitedText passage={passage} onSource={onSource} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function WrittenDecision({ lesson, onSource }: StudyProps) {
  const { t } = useLanguage()
  const record = useProfile().decisions[lesson.id]
  const exercise = lesson.decision!
  const submitted = record?.submitted ?? []
  const current = submitted.length
  const ready = canSeeChoices(lesson.id, current)
  const input = useRef<HTMLTextAreaElement>(null)
  const rubricHeading = useRef<HTMLHeadingElement>(null)
  const id = useId()
  const totalCriteria = exercise.steps.reduce((count, step) => count + step.rubric.length, 0)
  const met = record?.checked.flat().filter(Boolean).length ?? 0
  return (
    <section className="written-decision" aria-labelledby={id}>
      <h3 id={id}>{t('Authored decision exercise', '原创决策练习')}</h3>
      {exercise.steps.slice(0, current + 1).map((step, i) => (
        <div className="decision-step" key={i}>
          {exercise.steps.length > 1 && <strong>{t(`Case ${i + 1}`, `案例 ${i + 1}`)}</strong>}
          <p id={id + '-case-' + i}>{step.prompt}</p>
          {i < current ? (
            <div className="submitted-decision">
              <strong>{t('Your submitted reasoning', '已提交的推理')}</strong>
              <p>{submitted[i]}</p>
            </div>
          ) : (
            <form onSubmit={(event) => {
              event.preventDefault()
              submitDecision(lesson.id, i)
              requestAnimationFrame(() => (input.current ?? rubricHeading.current)?.focus())
            }}>
              <label htmlFor={id + '-draft'}>{t('Your decision and reasoning', '你的决策和理由')}</label>
              <textarea id={id + '-draft'} ref={input} rows={4} aria-describedby={id + '-case-' + i}
                value={record?.draft ?? ''} onChange={(e) => writeDecision(lesson.id, i, e.target.value)} />
              <button type="submit" className="primary-btn" disabled={!record?.draft.trim()}>
                {i + 1 < exercise.steps.length ? t('Submit and try the next case', '提交并进入下一个案例') :
                  t('Submit and compare reasoning', '提交并对照评判标准')}
              </button>
            </form>
          )}
        </div>
      ))}
      {ready && (
        <section className="decision-rubric" aria-labelledby={id + '-rubric'}>
          <h4 id={id + '-rubric'} ref={rubricHeading} tabIndex={-1}>{t('Compare your reasoning', '对照你的推理')}</h4>
          <p>{t('Mark each criterion your submitted answer meets. Full self-assessed credit requires every criterion.',
            '勾选你提交的答案满足的每项标准。满足全部标准时，自评为满分。')}</p>
          {exercise.steps.map((step, i) => (
            <fieldset key={i}>
              <legend>{exercise.steps.length > 1 ? t(`Case ${i + 1}`, `案例 ${i + 1}`) : t('Criteria', '评判标准')}</legend>
              {step.rubric.map((criterion, j) => (
                <label key={j}><input type="checkbox" checked={record?.checked[i]?.[j] === true}
                  onChange={(e) => checkCriterion(lesson.id, i, j, e.target.checked)} />{criterion}</label>
              ))}
            </fieldset>
          ))}
          <p role="status">{t(`Self-assessment: ${met}/${totalCriteria}`, `自评：${met}/${totalCriteria}`)}</p>
          <div className="decision-sources">{t('Book evidence', '原书依据')}
            {exercise.pages.map(p => <PageCitation key={p} p={p} onSource={onSource} />)}
          </div>
          {record?.first.some((text, i) => text !== submitted[i]) && (
            <details><summary>{t('Your first attempt', '你的首次作答')}</summary>
              {record.first.map((text, i) => <p className="decision-original" key={i}>{text}</p>)}
            </details>
          )}
        </section>
      )}
    </section>
  )
}

function PriorQuiz({ lesson, reveal }: { lesson: Lesson; reveal: boolean }) {
  const previous = useProfile().previousQuizzes[lesson.id]
  const { t, language } = useLanguage()
  if (!previous) return null
  return (
    <details className="prior-quiz">
      <summary>{t('Previous edition quiz history', '旧版测验记录')}</summary>
      <p>{t(`Best ${previous.best ?? '—'}/3 · Latest ${previous.latest ?? '—'}/3 · Attempts ${previous.attempts}`,
        `最高 ${previous.best ?? '—'}/3 · 最近 ${previous.latest ?? '—'}/3 · 已完成 ${previous.attempts} 次`)}</p>
      {reveal ? <ul>{Object.entries(previous.answers).map(([key, selected]) => {
        const index = Number(key)
        const replaced = replacedItems[lesson.id]?.[index]
        const item = replaced?.[language] ?? lesson.quiz[index]
        const correct = replaced?.correct ?? lesson.quiz[index].correct
        return <li key={key}>{item.prompt} <strong>{item.options[selected]}</strong> · {selected === correct ?
          t('Correct', '回答正确') : t('Incorrect', '回答错误')}</li>
      })}</ul> : <p>{t('Submit your reasoning to review your earlier selections.', '提交推理后可查看旧版的选项记录。')}</p>}
    </details>
  )
}

function PracticeDilemma({ chapter, question, onSource }: {
  chapter: number
  question: AppliedDilemma
  onSource: OpenSource
}) {
  const { t } = useLanguage()
  const record = useProfile().practice[question.id]
  const promptId = useId()
  const firstChoice = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const selected = record?.choice ?? null
  return (
    <article className="study-card practice-dilemma" aria-labelledby={promptId}>
      <h3 id={promptId}>{t('Architect’s Dilemma · Further practice', '架构师的两难 · 进阶练习')}</h3>
      <p>{t('Authored case. This practice result is recorded separately from the chapter score.',
        '原创案例。本练习的结果与章节测验分开记录。')}</p>
      <h4>{question.prompt}</h4>
      {record?.submitted ? (
        <>
          <div className="submitted-decision"><strong>{t('Your decision and reasoning', '你的决策与理由')}</strong><p>{record.reasoning}</p></div>
          <div className="practice-choices" role="group" aria-label={t('Compare your decision', '对照你的决策')}>
            {question.options.map((option, i) => (
              <button type="button" key={i} ref={i === 0 ? firstChoice : undefined}
                aria-pressed={selected === i} aria-disabled={selected !== null}
                onClick={() => answerPractice(chapter, { type: 'choose', choice: i })}>
                {option}
              </button>
            ))}
          </div>
        </>
      ) : (
        <form className="practice-form" onSubmit={event => {
          event.preventDefault()
          answerPractice(chapter, { type: 'submit' })
          requestAnimationFrame(() => firstChoice.current?.focus())
        }}>
          <label htmlFor={promptId + '-reason'}>{t('Your decision and reasoning', '你的决策与理由')}</label>
          <textarea id={promptId + '-reason'} ref={input} rows={3} value={record?.reasoning ?? ''}
            onChange={event => answerPractice(chapter, { type: 'write', text: event.target.value })} />
          <button className="primary-btn" type="submit" disabled={!record?.reasoning.trim()}>
            {t('Submit and compare choices', '提交并对照选项')}
          </button>
        </form>
      )}
      {selected !== null && (
        <div className="practice-result" role="status">
          <strong>{selected === question.correct ? t('Correct', '回答正确') : t('Incorrect', '回答错误')}</strong>
          {selected !== question.correct && <p>{t('Correct choice', '正确选项')} · {question.options[question.correct]}</p>}
          <p>{question.explanation}</p>
          <div className="case-sources">{question.pages.map(p => <PageCitation key={p} p={p} onSource={onSource} />)}</div>
          {record?.first !== record?.reasoning && <details><summary>{t('Your first response', '你的首次作答')}</summary><p>{record?.first}</p></details>}
          <button type="button" className="study-quiz-retake" onClick={() => {
            answerPractice(chapter, { type: 'retry' })
            requestAnimationFrame(() => input.current?.focus())
          }}>{t('Retry this case', '重做此案例')}</button>
        </div>
      )}
    </article>
  )
}

export function QuizStudy({ lesson, onSource }: StudyProps) {
  const { t } = useLanguage()
  const profile = useProfile()
  const quiz = profile.quizzes[lesson.id] ?? emptyQuiz()
  const reveal = canSeeChoices(lesson.id, profile.decisions[lesson.id]?.submitted.length)
  const container = useRef<HTMLElement>(null)
  const firstPrompt = useRef<HTMLHeadingElement>(null)
  const quizId = useId()
  const answered = lesson.quiz.filter((_, index) => quiz.answers[index] !== undefined).length
  const total = lesson.quiz.length
  const finished = answered === total
  const score = lesson.quiz.filter((question, index) => quiz.answers[index] === question.correct).length

  return (
    <section ref={container} className="study-quiz" aria-labelledby={`${quizId}-title`}>
      <div className="study-quiz-header">
        <div>
          <h3 id={`${quizId}-title`}>{t('Knowledge check', '知识自测')}</h3>
          <p>{reveal ? t('Choose one answer per question.', '每题选择一个答案。') :
            t('Write your decision before revealing the rubric and choices.', '先写下你的决策和理由，再查看评判标准与选项。')}</p>
        </div>
        <div className="study-quiz-progress">
          <span id={`${quizId}-progress`}>
            {t(`${answered} of ${total} answered`, `已回答 ${answered} / ${total} 题`)}
          </span>
          <progress value={answered} max={total} aria-labelledby={`${quizId}-progress`} />
          {quiz.best !== null && (
            <small>
              {t(`Best score ${quiz.best}/${total}`, `最佳成绩 ${quiz.best}/${total}`)}
            </small>
          )}
        </div>
      </div>
      {lesson.decision && <WrittenDecision lesson={lesson} onSource={onSource} />}
      <PriorQuiz lesson={lesson} reveal={reveal} />
      {reveal && lesson.quiz.map((question, index) => {
        const value = quiz.answers[index]
        const hasAnswer = value !== undefined
        const success = value === question.correct
        const promptId = `${quizId}-prompt-${index}`
        return (
          <article
            className={`study-question${question.dilemma ? ' study-dilemma' : ''}`}
            key={index}
            aria-labelledby={promptId}
          >
            <div className="study-question-body">
              <div className="study-question-kicker">
                {question.dilemma ? (
                  <>
                    <Scale size={15} aria-hidden="true" /> {t('Architect’s Dilemma', '架构师的两难')}
                  </>
                ) : (
                  t(`Question ${index + 1}`, `第 ${index + 1} 题`)
                )}
              </div>
              <h4
                ref={index === 0 ? firstPrompt : undefined}
                tabIndex={index === 0 ? -1 : undefined}
                id={promptId}
              >
                {question.prompt}
              </h4>
              <div className="study-options" role="group" aria-labelledby={promptId}>
                {question.options.map((option, optionIndex) => {
                  const selected = value === optionIndex
                  const correct = hasAnswer && optionIndex === question.correct
                  return (
                    <button
                      key={optionIndex}
                      type="button"
                      className="study-option"
                      aria-disabled={hasAnswer}
                      aria-pressed={selected}
                      data-result={correct ? 'correct' : selected ? 'incorrect' : undefined}
                      onClick={() => {
                        if (!hasAnswer) answerQuestion(lesson.id, index, optionIndex)
                      }}
                    >
                      <span className="study-option-letter" aria-hidden="true">
                        {String.fromCharCode(65 + optionIndex)}
                      </span>
                      <span>{option}</span>
                      {correct && (
                        <span className="study-option-result">
                          <Check size={16} aria-hidden="true" /> {t('Correct answer', '正确答案')}
                        </span>
                      )}
                      {selected && !correct && (
                        <span className="study-option-result">
                          <X size={16} aria-hidden="true" /> {t('Your answer', '你的答案')}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
            <div
              aria-live="polite"
              className="study-feedback"
              data-result={hasAnswer ? (success ? 'correct' : 'incorrect') : undefined}
            >
              {hasAnswer && (
                <>
                  <h5>
                    {success ? (
                      <Check size={16} aria-hidden="true" />
                    ) : (
                      <CircleHelp size={16} aria-hidden="true" />
                    )}
                    {success ? t('Correct', '回答正确') : t('Incorrect', '回答错误')}
                  </h5>
                  <CitedText passage={{ text: question.explanation, p: question.p }} onSource={onSource} />
                </>
              )}
            </div>
          </article>
        )
      })}
      <div className="study-quiz-finish" hidden={!reveal || !finished}>
        <div role="status">
          <h4>{t('Quiz complete', '自测完成')}</h4>
          <p>
            <strong>
              {score}/{total}
            </strong>{' '}
            {t('correct this attempt', '本次答对')}
          </p>
        </div>
        <button
          type="button"
          className="study-quiz-retake"
          onClick={() => {
            retakeQuiz(lesson.id)
            requestAnimationFrame(() => (container.current?.querySelector('textarea') ?? firstPrompt.current)?.focus())
          }}
        >
          <RotateCcw size={16} aria-hidden="true" /> {t('Retake quiz', '重新自测')}
        </button>
      </div>
      {reveal && lesson.workshop && <PracticeDilemma chapter={lesson.id} question={lesson.workshop.dilemma} onSource={onSource} />}
    </section>
  )
}
