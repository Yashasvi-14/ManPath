/**
 * Test-only, in-memory stand-in for the backend's chat and analytics endpoints.
 * Behaves like the real ones where it matters: the person's message is saved *before* the
 * reply is attempted, a failed reply leaves it saved, lists come back most-recent-first.
 */
import type { Mock } from 'vitest'
import type { ChatMessage, Conversation } from '@/api/types'
import { emptyOverview, overview } from '@/test/fixtures'
import { jsonResponse, stubFetch } from '@/test/helpers'

type Failure = 'upstream' | 'network' | 'create' | null

export interface ChatServer {
  fetchMock: Mock<typeof fetch>
  conversations: Conversation[]
  messages: Record<string, ChatMessage[]>
  calls: string[]
  /** Make the next reply (or conversation creation) fail. */
  failNext: Failure
  /** Hold the next reply open until released. */
  holdReply: (() => void) | null
  hasAssessments: boolean
  /** While a reply is held, reads omit the message being answered (a read that raced the save). */
  staleReadsWhileHeld: boolean
  /** True from the moment a reply is requested until it is released. */
  replyInFlight: boolean
  reply: (question: string) => string
}

let counter = 0
const stamp = () => new Date(Date.UTC(2026, 10, 20, 9, 0, ++counter)).toISOString()

export function conversation(id: string, updated = stamp()): Conversation {
  return { id, title: 'New conversation', created_at: updated, updated_at: updated }
}

export function message(conversationId: string, role: 'user' | 'assistant', content: string): ChatMessage {
  return { id: `m-${++counter}`, conversation_id: conversationId, role, content, created_at: stamp() }
}

export function startChatServer(seed: Partial<Pick<ChatServer, 'conversations' | 'messages' | 'hasAssessments'>> = {}): ChatServer {
  const server: ChatServer = {
    conversations: seed.conversations ?? [],
    messages: seed.messages ?? {},
    calls: [],
    failNext: null,
    holdReply: null,
    hasAssessments: seed.hasAssessments ?? true,
    staleReadsWhileHeld: false,
    replyInFlight: false,
    reply: (question) => `You asked: **${question}**\n\n- First point\n- Second point`,
    fetchMock: undefined as unknown as Mock<typeof fetch>,
  }

  server.fetchMock = stubFetch(async (url, init) => {
    const method = init.method ?? 'GET'
    const path = url.pathname
    server.calls.push(`${method} ${path}`)

    if (path === '/analytics/overview') return jsonResponse(200, server.hasAssessments ? overview() : emptyOverview())

    if (path === '/chat/conversations' && method === 'GET') {
      return jsonResponse(200, [...server.conversations].sort((a, b) => b.updated_at.localeCompare(a.updated_at)))
    }

    if (path === '/chat/conversations' && method === 'POST') {
      if (server.failNext === 'create') {
        server.failNext = null
        return jsonResponse(500, { detail: 'db down' })
      }
      const created = conversation(`c-${server.conversations.length + 1}-${counter}`)
      server.conversations.push(created)
      server.messages[created.id] = []
      return jsonResponse(201, created)
    }

    const match = /^\/chat\/conversations\/([^/]+)(\/messages)?$/.exec(path)
    const id = match?.[1] ?? ''
    const known = server.conversations.some((c) => c.id === id)

    if (match && !match[2] && method === 'DELETE') {
      if (!known) return jsonResponse(404, { detail: 'Conversation not found.' })
      server.conversations = server.conversations.filter((c) => c.id !== id)
      delete server.messages[id]
      return new Response(null, { status: 204 })
    }

    if (match?.[2] && method === 'GET') {
      if (!known) return jsonResponse(404, { detail: 'Conversation not found.' })
      const saved = server.messages[id] ?? []
      return jsonResponse(200, server.replyInFlight && server.staleReadsWhileHeld ? saved.slice(0, -1) : saved)
    }

    if (match?.[2] && method === 'POST') {
      if (!known) return jsonResponse(404, { detail: 'Conversation not found.' })
      const { content } = JSON.parse(String(init.body)) as { content: string }
      const list = (server.messages[id] ??= [])

      if (server.failNext === 'network') {
        server.failNext = null
        return Promise.reject(new TypeError('Failed to fetch'))
      }
      list.push(message(id, 'user', content)) // saved before the reply is attempted

      if (server.holdReply === null && server.failNext === 'upstream') {
        server.failNext = null
        return jsonResponse(503, { detail: 'The AI assistant is temporarily unavailable. Your message has been saved; please try again.' })
      }
      if (server.holdReply) {
        server.replyInFlight = true
        await new Promise<void>((resolve) => (server.holdReply = resolve))
        server.replyInFlight = false
      }
      const reply = message(id, 'assistant', server.reply(content))
      list.push(reply)
      return jsonResponse(200, reply)
    }

    return jsonResponse(599, { detail: `Unexpected request: ${method} ${path}` })
  })

  return server
}
