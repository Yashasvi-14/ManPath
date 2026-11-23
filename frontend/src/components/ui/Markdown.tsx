import type { ReactNode } from 'react'
import { parseMarkdown, type Block, type Inline } from '@/lib/markdown'

function renderInlines(inlines: Inline[]): ReactNode {
  return inlines.map((inline, index) => {
    switch (inline.type) {
      case 'text':
        return inline.text
      case 'bold':
        return <strong key={index} className="font-semibold">{renderInlines(inline.children)}</strong>
      case 'italic':
        return <em key={index}>{renderInlines(inline.children)}</em>
      case 'code':
        return <code key={index} className="rounded bg-sunken px-1 py-0.5 text-[0.85em]">{inline.text}</code>
    }
  })
}

function renderBlock(block: Block, index: number): ReactNode {
  switch (block.type) {
    case 'paragraph':
      return <p key={index}>{renderInlines(block.inlines)}</p>
    case 'heading':
      return <p key={index} className="font-semibold">{renderInlines(block.inlines)}</p>
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul'
      return (
        <Tag key={index} className={block.ordered ? 'list-decimal space-y-1 pl-5' : 'list-disc space-y-1 pl-5'}>
          {block.items.map((item, itemIndex) => <li key={itemIndex}>{renderInlines(item)}</li>)}
        </Tag>
      )
    }
  }
}

/** Renders assistant text. Output is built from React elements, never injected HTML. */
export function Markdown({ children }: { children: string }) {
  return <div className="space-y-3">{parseMarkdown(children).map(renderBlock)}</div>
}
