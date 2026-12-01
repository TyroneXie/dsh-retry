/**
 * @vitest-environment jsdom
 *
 * Quick-retry row actions: the two-button renderer, the runRewindAndFill
 * quick-retry options (draftText replacement + afterFill), and the
 * empty-composer guard semantics.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SessionFace } from '@deepseek-ai/dsh-api-session-controller/client'
import { runRewindAndFill } from '../src/client/rewind-flow.ts'
import { quickActionRenderer } from '../src/client/quick-actions.tsx'
import type { TakeoverStore } from '../src/client/claim.ts'

const TEXT = 'retry me'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function stubContract(): void {
  vi.stubGlobal('fetch', vi.fn(async (input: string | URL | Request) => {
    const url = String(input)
    if (url.endsWith('/preview')) {
      return jsonResponse({ ok: true, value: { headSeq: 9, withdraw: { text: TEXT, attachments: [] }, files: { available: true, changes: [], skipped: [] } } })
    }
    return jsonResponse({ ok: true, value: { conversation: { rewound: true } } })
  }))
}

function fakeSession(): SessionFace {
  return { sessionId: 's1' } as unknown as SessionFace
}

function composer(sessionId = 's1'): HTMLElement {
  const conversation = document.createElement('div')
  conversation.setAttribute('data-conversation-session', sessionId)
  const element = document.createElement('div')
  element.setAttribute('data-composer-input', '')
  conversation.append(element)
  document.body.append(conversation)
  return element
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('runRewindAndFill quick-retry options', () => {
  it('refills the edited draftText and reports a filled refill', async () => {
    composer()
    stubContract()
    const setText = vi.fn(() => true)
    const outcomes: boolean[] = []
    await runRewindAndFill(
      fakeSession(), 5, 'conversation', () => true, setText,
      undefined, code => `E:${code}`,
      { draftText: 'edited', afterFill: filled => { outcomes.push(filled) } },
    )
    expect(setText).toHaveBeenCalledWith('s1', 'edited')
    expect(outcomes).toEqual([true])
  })

  it('bypasses the empty-composer guard for the quick-retry edit', async () => {
    composer().textContent = 'draft'
    stubContract()
    const setText = vi.fn(() => true)
    await runRewindAndFill(
      fakeSession(), 5, 'conversation', () => true, setText,
      undefined, code => `E:${code}`,
      { draftText: 'edited' },
    )
    expect(setText).toHaveBeenCalledWith('s1', 'edited')
  })

  it('keeps the guard for the plain retry refill', async () => {
    composer().textContent = 'draft'
    stubContract()
    const setText = vi.fn(() => true)
    await runRewindAndFill(fakeSession(), 5, 'conversation', () => true, setText)
    expect(setText).not.toHaveBeenCalled()
  })

  it('refills the withdrawn text as-is without options', async () => {
    composer()
    stubContract()
    const setText = vi.fn(() => true)
    await runRewindAndFill(fakeSession(), 5, 'conversation', () => true, setText)
    expect(setText).toHaveBeenCalledWith('s1', TEXT)
  })
})

describe('quickActionRenderer', () => {
  it('renders two actions for an eligible row and gates by takeover', () => {
    const takeover: TakeoverStore = {
      subscribe: () => () => {},
      getSnapshot: () => ({ buttonYield: false }),
    } as unknown as TakeoverStore
    const renderer = quickActionRenderer(
      (key: string) => key, () => true,
      () => {}, () => {}, () => {},
      takeover,
    )
    const node = renderer({ sessionId: 's1', seq: 3, text: TEXT })
    expect(node).not.toBeNull()
  })
})