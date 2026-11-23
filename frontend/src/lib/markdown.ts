/**
 * A deliberately small Markdown subset for assistant replies: paragraphs, headings (shown as bold
 * lines), bullet and numbered lists, **bold**, *italic* and `code`.
 *
 * It produces data, never HTML, so nothing the model writes can inject markup. Links, images and
 * raw HTML are left as plain text. Nested lists are flattened. Underscore emphasis is not
 * supported on purpose, so names like Sleep_Hours_Per_Night are never mangled.
 */

export type Inline =
  | { type: 'text'; text: string }
  | { type: 'bold'; children: Inline[] }
  | { type: 'italic'; children: Inline[] }
  | { type: 'code'; text: string }

export type Block =
  | { type: 'paragraph'; inlines: Inline[] }
  | { type: 'heading'; inlines: Inline[] }
  | { type: 'list'; ordered: boolean; items: Inline[][] }

const TOKEN = /(\*\*[^*]+?\*\*|`[^`]+?`|\*[^*\s][^*]*?\*)/

export function parseInline(text: string): Inline[] {
  const out: Inline[] = []
  for (const part of text.split(TOKEN)) {
    if (!part) continue
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      out.push({ type: 'bold', children: parseInline(part.slice(2, -2)) })
    } else if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      out.push({ type: 'code', text: part.slice(1, -1) })
    } else if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      out.push({ type: 'italic', children: parseInline(part.slice(1, -1)) })
    } else {
      out.push({ type: 'text', text: part })
    }
  }
  return out
}

const BULLET = /^\s*[-*\u2022]\s+(.*)$/
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/
const HEADING = /^\s*#{1,6}\s+(.*)$/

export function parseMarkdown(source: string): Block[] {
  const blocks: Block[] = []
  let paragraph: string[] = []
  let list: { ordered: boolean; items: string[] } | null = null

  const flushParagraph = () => {
    if (paragraph.length > 0) blocks.push({ type: 'paragraph', inlines: parseInline(paragraph.join(' ')) })
    paragraph = []
  }
  const flushList = () => {
    if (list) blocks.push({ type: 'list', ordered: list.ordered, items: list.items.map(parseInline) })
    list = null
  }

  for (const rawLine of source.replace(/\r\n?/g, '\n').split('\n')) {
    const line = rawLine.trimEnd()
    const bullet = BULLET.exec(line)
    const numbered = bullet ? null : NUMBERED.exec(line)
    const heading = bullet || numbered ? null : HEADING.exec(line)

    if (line.trim() === '') {
      flushParagraph()
      flushList()
    } else if (heading) {
      flushParagraph()
      flushList()
      blocks.push({ type: 'heading', inlines: parseInline(heading[1] ?? '') })
    } else if (bullet || numbered) {
      const ordered = numbered !== null
      const text = (bullet ?? numbered)?.[1] ?? ''
      flushParagraph()
      if (list && list.ordered !== ordered) flushList()
      if (!list) list = { ordered, items: [] }
      list.items.push(text)
    } else if (list && /^\s+/.test(rawLine)) {
      // An indented continuation of the previous list item.
      list.items[list.items.length - 1] += ` ${line.trim()}`
    } else {
      flushList()
      paragraph.push(line.trim())
    }
  }
  flushParagraph()
  flushList()
  return blocks
}
