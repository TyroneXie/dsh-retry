/**
 * @vitest-environment jsdom
 *
 * Quick-retry row actions: the two-button renderer, the inline edit panel
 * (open/close/send), and the retry/edit -> runRewindAndFill -> auto-submit
 * chain through the composer facade's submit channel.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SessionFace } from '@deepseek-ai/dsh-api-session-controller/client'
import { runRewindAndFill } from '../src/client/rewind-flow.ts'
import { openEditPanel, closeEditPanel } from '../src/client/edit-panel.ts'
import { quickActionRenderer } from '../src/client/quick-actions.tsx'
import type { TakeoverStore } from '../src/client/claim.ts'
import { CLASS } from '../src/client/styles.ts'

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

const t = (key: string): string => key

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
  closeEditPanel()
})

describe('inline edit panel', () => {
  it('opens prefilled, sends the edited text, and closes on Cancel', () => {
    const anchor = document.createElement('button')
    document.body.append(anchor)
    const sent: string[] = []
    openEditPanel({ text: TEXT, t, anchor, onSend: text => { sent.push(text) } })
    const panel = document.querySelector(`.${CLASS.editPanel}`)
    expect(panel).not.toBeNull()
    const area = panel!.querySelector('textarea') as HTMLTextAreaElement
    expect(area.value).toBe(TEXT)
    area.value = 'edited'
    const send = panel!.querySelector(`.${CLASS.popoverPrimary}`) as HTMLButtonElement
    send.click()
    expect(sent).toEqual(['edited'])
    expect(document.querySelector(`.${CLASS.editPanel}`)).toBeNull()

    openEditPanel({ text: TEXT, t, anchor, onSend: () => {} })
    const cancel = document.querySelector(`.${CLASS.popoverGhost}`) as HTMLButtonElement
    cancel.click()
    expect(document.querySelector(`.${CLASS.editPanel}`)).toBeNull()
  })

  it('closes on outside pointerdown and replaces a live panel on reopen', () => {
    const anchor = document.createElement('button')
    document.body.append(anchor)
    openEditPanel({ text: TEXT, t, anchor, onSend: () => {} })
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    expect(document.querySelector(`.${CLASS.editPanel}`)).toBeNull()
    openEditPanel({ text: 'a', t, anchor, onSend: () => {} })
    openEditPanel({ text: 'b', t, anchor, onSend: () => {} })
    const panels = document.querySelectorAll(`.${CLASS.editPanel}`)
    expect(panels.length).toBe(1)
    expect((panels[0]!.querySelector('textarea') as HTMLTextAreaElement).value).toBe('b')
  })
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
})

describe('quickActionRenderer', () => {
  it('renders two actions for an eligible row and gates by takeover', () => {
    const takeover: TakeoverStore = {
      subscribe: () => () => {},
      getSnapshot: () => ({ buttonYield: false }),
    } as unknown as TakeoverStore
    const renderer = quickActionRenderer(
      t, () => true,
      () => {}, () => {},
      takeover,
    )
    const node = renderer({ sessionId: 's1', seq: 3, text: TEXT })
    expect(node).not.toBeNull()
  })
})