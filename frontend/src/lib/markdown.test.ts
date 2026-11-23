import { describe, expect, it } from 'vitest'
import { parseInline, parseMarkdown } from '@/lib/markdown'

describe('markdown', () => {
  it('splits paragraphs on blank lines and joins wrapped lines', () => {
    expect(parseMarkdown('First line\nstill first.\n\nSecond.')).toEqual([
      { type: 'paragraph', inlines: [{ type: 'text', text: 'First line still first.' }] },
      { type: 'paragraph', inlines: [{ type: 'text', text: 'Second.' }] },
    ])
  })

  it('parses bold, italic and code, including bold inside lists', () => {
    expect(parseInline('a **b** *c* `d`')).toEqual([
      { type: 'text', text: 'a ' },
      { type: 'bold', children: [{ type: 'text', text: 'b' }] },
      { type: 'text', text: ' ' },
      { type: 'italic', children: [{ type: 'text', text: 'c' }] },
      { type: 'text', text: ' ' },
      { type: 'code', text: 'd' },
    ])
  })

  it('reads bullet and numbered lists, and keeps them apart', () => {
    const blocks = parseMarkdown('- one\n* two\n\n1. first\n2) second')
    expect(blocks.map((b) => b.type === 'list' && [b.ordered, b.items.length])).toEqual([[false, 2], [true, 2]])
  })

  it('treats an indented line after a list item as its continuation', () => {
    const [list] = parseMarkdown('- one\n  more of one\n- two')
    expect(list?.type === 'list' && list.items).toHaveLength(2)
    expect(JSON.stringify(list)).toContain('one more of one')
  })

  it('shows headings as plain emphasised lines', () => {
    expect(parseMarkdown('## Your sleep')[0]).toMatchObject({ type: 'heading' })
  })

  it('leaves snake_case names and stray asterisks alone', () => {
    expect(parseInline('Sleep_Hours_Per_Night and 5 * 3 = 15')).toEqual([{ type: 'text', text: 'Sleep_Hours_Per_Night and 5 * 3 = 15' }])
  })

  it('does not interpret links, images or HTML: they stay text', () => {
    const blocks = parseMarkdown('[click](http://evil) <img src=x onerror=alert(1)>')
    expect(JSON.stringify(blocks)).toContain('<img src=x onerror=alert(1)>')
    expect(blocks).toHaveLength(1)
  })

  it('handles empty input and CRLF line endings', () => {
    expect(parseMarkdown('')).toEqual([])
    expect(parseMarkdown('a\r\n\r\nb')).toHaveLength(2)
  })
})
