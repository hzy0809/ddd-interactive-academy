import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { loadBook } from './academy-book.mjs'

const technicalAbbreviation = /^(?:DDD|CQRS|C#|C\+\+|\.NET|SQL|XML|JSON|HTTP|HTTPS|HTML|UI|API|REST|GUID|UUID|UML|CRM|ORM|DTO|ACL|OHS|SOA|MSMQ|MVC|MVVM|TCP|AMQP|CRUD)$/i
const platform = '(?:C#|\\.NET|Windows|Linux|Scala|JVM|HTTP|RPC|API|ATOM|MS SQL|SQL Server|Raven DB|NHibernate|NServiceBus|Mass Transit|Play Framework|Ruby on Rails|Nancy|ASP\\.NET MVC)'
const platformLabel = new RegExp(`^${platform}(?:(?:\\s*\\/\\s*|\\s+)${platform})*(?:\\s*\\/)?$`, 'i')

function isLiteral(en) {
  const content = en.replace(/^(?:➤\s*)+/, '')
  return !/[A-Za-z]/.test(en)
    || /^[A-Za-z]$/.test(content)
    || /^\([A-Z]+(?:\/[A-Z]+)+\)$/.test(content)
    || /^[\w.]+-(?:[0-9a-f]-?\s*){32}$/i.test(content)
    || /^(?:https?:\/\/|www\.)\S+$/i.test(content)
    || /^[\w./\\-]+\.(?:cs|csproj|sln|dll|xml|json|sql)$/i.test(content)
    || technicalAbbreviation.test(content)
    || /^I[A-Z][a-z]\w*$/.test(content)
    || /^(?:[A-Z]\w*(?:\.[A-Z]\w*)+)(?: [A-Z]\w*(?:\.[A-Z]\w*)+)*$/.test(content)
    || /^(?:\+[A-Z]\w*|\.[A-Z]\w*|\/[\w/*.-]+)$/.test(content)
    || /^(?:ASP\.NET )?Web API [A-Z]\w*(?:\.[A-Z]\w*)*\.?$/.test(content)
    || platformLabel.test(content)
    || (/^[A-Za-z_][\w.]*$/.test(content) && /[a-z][A-Z]/.test(content))
}

// Diagram labels can contain source code outside the book's fenced listings.
function isCodeLabel(en) {
  const overload = /\(\s*\+\s*\d+\s+overloads?\s*\)/i
  const members = en.replace(overload, '').trim().split(/\s+/)
  if (members.every((name) => /^[A-Z][A-Za-z0-9]*(?:\.{3})?$/.test(name))) {
    const compound = members.filter((name) => /[a-z][A-Z]/.test(name)).length
    const hasId = members.some((name) => name === 'Id' || /(?:Id|ld)$/.test(name))
    if (overload.test(en) || compound >= 2 || (hasId && compound > 0)) return true
  }
  return /^(?:[\w.]+\s+)?(?:GET|POST|PUT|PATCH|DELETE|HEAD)\s+\/\S+$/.test(en)
    || /^(?:GET|POST)(?:, (?:GET|POST))* application\/[\w.+-]+(?: \/\S+)?$/.test(en)
    || /^SELECT\s*\*\s+(?:FROM|WHERE)\s/i.test(en)
    || /^(?:UPDATE\.{3}\s+SET\s+.+|INSERT\.{3})$/.test(en)
    || /^namespace\s+[\w.]+$/.test(en)
    || /^(?:public|private|protected|internal)\s+(?:class\s+\w+$|\w+\s+\w+\s*\()/i.test(en)
    || /^[\w.]+\(\s*(?:[\w.]+(?:,\s*[\w.]+)*)?\s*\);?$/.test(en)
    || /^[A-Z]\w*<[A-Z]\w*>$/.test(en)
}

// This is the reader's paragraph and fenced-code boundary. The digest binds
// a translation to the English actually displayed, independently of its order.
export function sourcePassages(text) {
  const result = []
  for (const part of text.split(/(^```[^\n]*\n[\s\S]*?^```\s*$)/gm)) {
    if (part.trimStart().startsWith('```')) {
      const en = part.trim().replace(/^```[^\n]*\n/, '').replace(/\n```$/, '')
      result.push({ kind: 'code', en })
      continue
    }
    for (const paragraph of part.split(/\n\s*\n/)) {
      const en = paragraph.replace(/\s*\n\s*/g, ' ').trim()
      if (!en) continue
      if (isCodeLabel(en)) result.push({ kind: 'code', en })
      else if (isLiteral(en)) result.push({ kind: 'literal', en })
      else result.push({ kind: 'prose', en, id: createHash('sha256').update(en).digest('hex') })
    }
  }
  return result
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const passages = new Map()
  for (const page of Object.values(loadBook().pages)) {
    for (const { kind, id, en } of sourcePassages(page.text))
      if (kind === 'prose') passages.set(id, { id, en })
  }
  process.stdout.write(JSON.stringify([...passages.values()]) + '\n')
}
