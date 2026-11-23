import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TypingIndicator } from '@/features/assistant/TypingIndicator'
import { conversation, message, startChatServer } from '@/test/chatServer'
import { jsonResponse, stubApi } from '@/test/helpers'
import { renderApp, signIn } from '@/test/render'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const box = () => screen.getByRole('textbox', { name: 'Message to ManPath AI' })
const thread = () => screen.getByRole('log', { name: 'Messages' })
const findThread = () => screen.findByRole('log', { name: 'Messages' })
const sentTo = (server: { calls: string[] }) => server.calls.some((call) => /POST \/chat\/conversations\/.+\/messages/.test(call))

describe('assistant: starting out', () => {
  it('says plainly that replies are informational, and what the assistant can and cannot do', async () => {
    signIn()
    startChatServer()
    renderApp('/assistant')

    expect(await screen.findByText(/informational, not clinical advice or a diagnosis/i)).toBeInTheDocument()
    expect(screen.getAllByText(/local emergency services or someone you trust/i).length).toBeGreaterThan(0) // a short and a full wording, one shown per screen size
    expect(screen.getByText(/can't run simulations/i)).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Conversation' })).getByRole('link', { name: 'What-if' })).toHaveAttribute('href', '/what-if')
    expect(screen.getAllByRole('button', { name: /explain my latest result|what changed|affected my score|patterns/i })).toHaveLength(4)
    expect(await screen.findByText('Your conversations will be saved here.')).toBeInTheDocument()
  })

  it('offers an assessment instead of questions when there is nothing to discuss', async () => {
    signIn()
    startChatServer({ hasAssessments: false })
    renderApp('/assistant')

    expect(await screen.findByText(/haven't completed an assessment yet/i)).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Suggested questions' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Start one' })).toHaveAttribute('href', '/assessment')
  })
})

describe('assistant: sending', () => {
  it('creates the conversation with the first message, shows it at once, waits visibly, then renders the reply', async () => {
    signIn()
    const server = startChatServer()
    server.holdReply = () => {} // hold the reply open until released
    const router = renderApp('/assistant')
    const user = userEvent.setup()

    await user.type(await screen.findByRole('textbox', { name: 'Message to ManPath AI' }), 'How am I doing?{Enter}')
    await waitFor(() => expect(sentTo(server)).toBe(true)) // the request is in flight, reply held

    // Optimistic: the message is on screen and the assistant is "typing" while the reply is pending.
    await waitFor(() => expect(within(thread()).getByText('How am I doing?')).toBeInTheDocument())
    expect(screen.getByText(/ManPath AI is replying/)).toBeInTheDocument()
    expect(box()).toBeDisabled()
    expect(box()).toHaveValue('')
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/assistant\/c-/))

    server.holdReply?.() // let the reply through

    const reply = await within(await findThread()).findByText(/You asked:/)
    expect(reply.closest('li')).toHaveTextContent('ManPath AI said:')
    expect(within(thread()).getByText('How am I doing?', { selector: 'strong' })).toBeInTheDocument() // **bold** rendered, not shown as asterisks
    expect(within(thread()).getAllByRole('listitem').some((li) => li.textContent === 'First point')).toBe(true)
    await waitFor(() => expect(screen.queryByText(/ManPath AI is replying/)).not.toBeInTheDocument())
    await waitFor(() => expect(box()).toBeEnabled())

    const create = server.calls.indexOf('POST /chat/conversations')
    const sendIndex = server.calls.findIndex((call) => /POST \/chat\/conversations\/.+\/messages/.test(call))
    expect(create).toBeGreaterThan(-1)
    expect(sendIndex).toBeGreaterThan(create) // created first, then the message
    expect(server.calls.filter((c) => c === 'POST /chat/conversations')).toHaveLength(1)
    expect(await screen.findByRole('navigation', { name: 'Conversations' })).toBeInTheDocument() // now listed
  })

  it("keeps the person's message on screen when a background refresh returns a thread that doesn't have it yet", async () => {
    signIn()
    const c = conversation('c-slow')
    const server = startChatServer({ conversations: [c], messages: { [c.id]: [message(c.id, 'user', 'Earlier')] } })
    server.holdReply = () => {}
    server.staleReadsWhileHeld = true
    renderApp('/assistant/c-slow')
    const user = userEvent.setup()

    await within(await findThread()).findByText('Earlier') // history loaded
    await user.type(await screen.findByRole('textbox', { name: 'Message to ManPath AI' }), 'A slow one{Enter}')
    await waitFor(() => expect(sentTo(server)).toBe(true))
    await waitFor(() => expect(within(thread()).getByText('A slow one')).toBeInTheDocument())

    const reads = () => server.calls.filter((call) => call === 'GET /chat/conversations/c-slow/messages').length
    const before = reads()
    // A reconnect makes React Query refetch active queries: the realistic way a background read races a slow reply.
    act(() => void window.dispatchEvent(new Event('offline')))
    act(() => void window.dispatchEvent(new Event('online')))
    await waitFor(() => expect(reads()).toBeGreaterThan(before))

    expect(within(thread()).getByText('A slow one')).toBeInTheDocument() // not wiped by the stale read
    server.holdReply?.()
    expect(await within(await findThread()).findByText(/You asked:/)).toBeInTheDocument()
    expect(within(thread()).getAllByText('A slow one', { selector: 'p' })).toHaveLength(1) // and never duplicated
  })

  it('shows a repeated message as a new one, not as the earlier identical message', async () => {
    signIn()
    const c = conversation('c-repeat')
    const server = startChatServer({ conversations: [c], messages: { [c.id]: [message(c.id, 'user', 'Hello'), message(c.id, 'assistant', 'Hi there')] } })
    server.holdReply = () => {}
    server.staleReadsWhileHeld = true
    renderApp('/assistant/c-repeat')
    const user = userEvent.setup()

    await within(await findThread()).findByText('Hi there')
    await user.type(screen.getByRole('textbox', { name: 'Message to ManPath AI' }), 'Hello{Enter}')
    await waitFor(() => expect(sentTo(server)).toBe(true))

    // Two "Hello"s: the old one and the one in flight. The old one must not be mistaken for the new one's saved copy.
    await waitFor(() => expect(within(thread()).getAllByText('Hello', { selector: 'p' })).toHaveLength(2))
    server.holdReply?.()
    await within(await findThread()).findByText(/You asked:/)
  })

  it("won't send into a conversation whose history is still loading", async () => {
    signIn()
    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    const c = conversation('c-loading')
    const server = startChatServer({ conversations: [c], messages: { [c.id]: [message(c.id, 'user', 'Earlier')] } })
    const real = server.fetchMock.getMockImplementation()
    server.fetchMock.mockImplementation(async (input, init) => {
      if (String(input).endsWith('/c-loading/messages') && (init?.method ?? 'GET') === 'GET') await gate
      return (real as typeof fetch)(input, init)
    })
    renderApp('/assistant/c-loading')

    expect(await screen.findByRole('textbox', { name: 'Message to ManPath AI' })).toBeDisabled()
    release()
    await within(await findThread()).findByText('Earlier')
    await waitFor(() => expect(box()).toBeEnabled())
  })

  it('sends a suggested question as written', async () => {
    signIn()
    const server = startChatServer()
    renderApp('/assistant')
    await userEvent.click(await screen.findByRole('button', { name: 'What changed since my previous assessment?' }))

    expect(await within(await findThread()).findByText(/You asked:/)).toBeInTheDocument()
    expect(Object.values(server.messages)[0]?.[0]?.content).toBe('What changed since my previous assessment?')
  })

  it('sends trimmed text, treats Shift+Enter as a new line, and ignores empty messages', async () => {
    signIn()
    const server = startChatServer()
    renderApp('/assistant')
    const user = userEvent.setup()
    await screen.findByRole('textbox', { name: 'Message to ManPath AI' })

    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled()
    await user.type(box(), '   ')
    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled()
    await user.keyboard('{Enter}')
    expect(server.calls).not.toContain('POST /chat/conversations')

    await user.clear(box())
    await user.type(box(), '  line one{Shift>}{Enter}{/Shift}line two  ')
    expect(box()).toHaveValue('  line one\nline two  ')
    await user.keyboard('{Enter}')

    await within(await findThread()).findByText(/You asked:/)
    expect(Object.values(server.messages)[0]?.[0]?.content).toBe('line one\nline two')
  })

  it("won't send more than the backend's 10,000-character limit and shows how close you are", async () => {
    signIn()
    startChatServer()
    renderApp('/assistant')
    await screen.findByRole('textbox', { name: 'Message to ManPath AI' })

    fireEvent.change(box(), { target: { value: 'a'.repeat(9500) } })
    expect(screen.getByText('9,500 / 10,000')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send message' })).toBeEnabled()

    fireEvent.change(box(), { target: { value: 'a'.repeat(10001) } })
    expect(screen.getByText('10,001 / 10,000')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled()
  })
})

describe('assistant: failures', () => {
  async function sendInto(path: string, text: string) {
    renderApp(path)
    const user = userEvent.setup()
    const field = await screen.findByRole('textbox', { name: 'Message to ManPath AI' })
    await waitFor(() => expect(field).toBeEnabled()) // not until the conversation's history has loaded
    await user.type(field, `${text}{Enter}`)
    return user
  }

  it('keeps a message the backend saved when the model fails, explains it, and lets the person retry', async () => {
    signIn()
    const c = conversation('c-existing')
    const server = startChatServer({ conversations: [c], messages: { [c.id]: [] } })
    server.failNext = 'upstream'
    const user = await sendInto('/assistant/c-existing', 'Explain my result')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent("The assistant couldn't reply.")
    expect(alert).toHaveTextContent('Your message has been saved; please try again.')
    expect(within(thread()).getByText('Explain my result')).toBeInTheDocument() // still there: the server kept it

    await user.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await within(await findThread()).findByText(/You asked:/)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(server.messages[c.id]?.filter((m) => m.role === 'user')).toHaveLength(2) // a retry sends it again, as the API requires
  })

  it("admits it doesn't know whether a message went through after a network failure", async () => {
    signIn()
    const c = conversation('c-existing')
    const server = startChatServer({ conversations: [c], messages: { [c.id]: [] } })
    server.failNext = 'network'
    await sendInto('/assistant/c-existing', 'Hello there')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/can't reach the manpath server/i)
    expect(alert).toHaveTextContent('Your message may not have been sent.')
    await waitFor(() => expect(screen.queryByText('Hello there', { selector: 'p' })).not.toBeInTheDocument()) // not shown as sent
  })

  it('keeps what was typed when the conversation could not be created', async () => {
    signIn()
    const server = startChatServer()
    server.failNext = 'create'
    renderApp('/assistant')
    const user = userEvent.setup()
    await user.type(await screen.findByRole('textbox', { name: 'Message to ManPath AI' }), 'Please keep me{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent("The assistant couldn't reply.")
    expect(box()).toHaveValue('Please keep me')
  })
})

describe('assistant: conversations', () => {
  const older = conversation('c-old', '2026-11-18T09:00:00.000Z')
  const newer = conversation('c-new', '2026-11-20T15:30:00.000Z')

  it('lists conversations by date, most recent first, and opens one with its history in order', async () => {
    signIn()
    startChatServer({
      conversations: [older, newer],
      messages: {
        'c-new': [message('c-new', 'user', 'First question'), message('c-new', 'assistant', 'A **clear** answer'), message('c-new', 'user', 'Follow-up')],
        'c-old': [],
      },
    })
    renderApp('/assistant/c-new')

    const links = within(await screen.findByRole('navigation', { name: 'Conversations' })).getAllByRole('link')
    expect(links[0]).toHaveAttribute('href', '/assistant/c-new')
    expect(links[0]).toHaveAttribute('aria-current', 'page')
    expect(links[0]).toHaveTextContent('First question') // the open one is labelled by its first question
    expect(links[1]).toHaveTextContent('Conversation') // the backend gives no titles, so others stay generic
    expect(links[1]).toHaveAttribute('href', '/assistant/c-old')

    const items = within(await screen.findByRole('log', { name: 'Messages' })).getAllByRole('listitem')
    expect(items.map((li) => li.textContent?.replace(/\d{1,2}:\d{2}.*$/, '').trim())).toEqual([
      'You said:First question',
      'ManPath AI said:ManPath AIA clear answer',
      'You said:Follow-up',
    ])
    expect(screen.getByRole('heading', { level: 2, name: 'First question' })).toBeInTheDocument() // titled from the first message
  })

  it('opens the conversation list from the Conversations button (the phone layout) and closes it after choosing one', async () => {
    signIn()
    startChatServer({ conversations: [older, newer], messages: { 'c-new': [message('c-new', 'user', 'Hi')], 'c-old': [message('c-old', 'user', 'Older hello')] } })
    const router = renderApp('/assistant/c-new')
    const user = userEvent.setup()
    await findThread()

    await user.click(screen.getByRole('button', { name: 'Conversations' }))
    const drawer = await screen.findByRole('dialog', { name: 'Conversations' })
    await user.click(within(drawer).getAllByRole('link').find((link) => link.getAttribute('href') === '/assistant/c-old') as HTMLElement)

    await waitFor(() => expect(router.state.location.pathname).toBe('/assistant/c-old'))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await within(await findThread()).findByText('Older hello')).toBeInTheDocument()
  })

  it('deletes only after confirmation, and leaves the open conversation when deleting it', async () => {
    signIn()
    const server = startChatServer({ conversations: [older, newer], messages: { 'c-new': [message('c-new', 'user', 'Hi')], 'c-old': [] } })
    const router = renderApp('/assistant/c-new')
    const user = userEvent.setup()
    await screen.findByRole('log', { name: 'Messages' })

    await user.click(screen.getAllByRole('button', { name: /delete conversation from/i })[1] as HTMLElement) // the older one
    const confirm = screen.getByRole('group', { name: 'Confirm delete' })
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }))
    expect(server.calls.some((c) => c.startsWith('DELETE'))).toBe(false)

    await user.click(screen.getAllByRole('button', { name: /delete conversation from/i })[1] as HTMLElement)
    await user.click(within(screen.getByRole('group', { name: 'Confirm delete' })).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(server.conversations.map((c) => c.id)).toEqual(['c-new']))
    expect(router.state.location.pathname).toBe('/assistant/c-new') // a different one: stay put

    await user.click(screen.getAllByRole('button', { name: /delete conversation from/i })[0] as HTMLElement)
    await user.click(within(screen.getByRole('group', { name: 'Confirm delete' })).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/assistant'))
    expect(await screen.findByText('Your conversations will be saved here.')).toBeInTheDocument()
  })

  it('says so when a conversation no longer exists', async () => {
    signIn()
    startChatServer()
    renderApp('/assistant/c-gone')
    expect(await screen.findByRole('heading', { name: "We can't find that conversation" })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Start a new conversation' })).toHaveAttribute('href', '/assistant')
  })

  it('offers a retry when a conversation fails to load', async () => {
    signIn()
    let calls = 0
    stubApi({
      'GET /analytics/overview': () => jsonResponse(200, { summary: { total_assessments: 1 } }),
      'GET /chat/conversations': () => jsonResponse(200, [older]),
      'GET /chat/conversations/c-old/messages': () => (++calls === 1 ? jsonResponse(500, {}) : jsonResponse(200, [message('c-old', 'user', 'Back again')])),
    })
    renderApp('/assistant/c-old')
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await within(await findThread()).findByText('Back again')).toBeInTheDocument()
  })

  it('never turns assistant text into markup', async () => {
    signIn()
    startChatServer({
      conversations: [older],
      messages: { 'c-old': [message('c-old', 'assistant', '<img src=x onerror=alert(1)> and [a link](http://evil.test)')] },
    })
    const { container } = { container: document.body }
    renderApp('/assistant/c-old')
    expect(await within(await screen.findByRole('log', { name: 'Messages' })).findByText(/<img src=x onerror=alert\(1\)>/)).toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
    expect(within(thread()).queryByRole('link')).not.toBeInTheDocument()
  })
})

describe('typing indicator', () => {
  it('admits when a reply is slow', () => {
    vi.useFakeTimers()
    render(<TypingIndicator />)
    expect(screen.getByRole('status')).toHaveTextContent('ManPath AI is replying…')
    act(() => void vi.advanceTimersByTime(10_500))
    expect(screen.getByRole('status')).toHaveTextContent('This is taking longer than usual…')
  })
})
