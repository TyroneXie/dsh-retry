/**
 * @vitest-environment jsdom
 *
 * Client-plugin lifecycle wiring: the disposer `apply` yields is exactly what a
 * live disable runs. `tests/client-popover.test.ts` covers `closePopover`
 * itself; this file covers the WIRING — the disposer calling it, the injected
 * `<style>` lifecycle, the Chat-row takeover and its restore, and the action's
 * click → mode-popover path.
 *
 * The client context is a hand fake with exactly the surface `apply` uses; a
 * mount that needs another service fails loudly. The configuration form is
 * served a minimal fake form (the card's own behaviour is covered by
 * `tests/client-settings-card.test.ts`).
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, createElement, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import type { SessionFace } from '@deepseek-ai/dsh-api-session-controller/client'

// jsdom + React act: the environment must opt in so act() does not warn.
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

import { apply, inject, type ClientContext } from '../src/client/index.ts'
import type { RewindFace } from '../src/client/face.ts'
import { closePopover, openPopover, type PopoverOptions } from '../src/client/popover.ts'
import { isRewindInertSession } from '../src/client/rewind-flow.ts'
import { CLASS } from '../src/client/styles.ts'
import { officialRow, ROW_PROPS } from './support/chat-row.ts'

/** A disposer yielded by the plugin's lifecycle generator. */
type Disposer = () => unknown

/** A client command contribution as the fake registry receives it. */
interface FakeContribution {
  readonly name: string
  label?(): string
  description?(): string
  readonly icon?: unknown
  available(session: { readonly sessionId: string }): boolean
  readonly ui: unknown
}

/** What one mounted client plugin registered, plus its teardown. */
interface Mounted {
  readonly ctx: ClientContext
  /** Slot entries registered through `slots.register`, in order. */
  readonly slotEntries: readonly { readonly name: string; readonly id?: string; readonly key?: string }[]
  /** Client command names currently registered in the fake command surface. */
  readonly registered: readonly string[]
  /** The accepted contribution for one command name. */
  contribution(name: string): FakeContribution | undefined
  /** Services the plugin provided on the context (`ctx.provide`). */
  readonly provided: Readonly<Record<string, unknown>>
  /** Subscriptions the cleanup form opened on its configuration scope. */
  readonly formSubscriptions: () => number
  /** Releases of those subscriptions (the model's `dispose`). */
  readonly formUnsubscriptions: () => number
  /** Run every disposer in reverse registration order, as a fiber does. */
  dispose(): void
}

/** Drive one `ctx.effect` callback: a disposer-returning function or a generator. */
function collect(fn: unknown, into: Disposer[]): void {
  if (typeof fn !== 'function') return
  const result = (fn as () => unknown)()
  if (typeof result === 'function') {
    into.push(result as Disposer)
    return
  }
  const next = (result as { next?: unknown } | null)?.next
  if (typeof next !== 'function') return
  const it = result as Iterator<unknown>
  for (;;) {
    const step = it.next()
    if (step.done === true) break
    if (typeof step.value === 'function') into.push(step.value as Disposer)
  }
}

/** One Chat-row ledger entry the mount can take over. */
interface FakeNodeEntry {
  component: unknown
  readonly options: { readonly key?: string }
}

/** Which command surface the mount finds: one that refuses a name, or the shipped one. */
interface MountOptions {
  readonly commandUi?: unknown
  /** Host command names the Session catalog owns (empty when omitted). */
  readonly hostCommands?: readonly string[]
}

/** Mount the client half on a minimal fake context. */
function mountClient(nodes: FakeNodeEntry[] = [], options: MountOptions = {}): Mounted {
  const disposers: Disposer[] = []
  const slotEntries: { name: string; id?: string; key?: string }[] = []
  const registered: string[] = []
  const contributions = new Map<string, FakeContribution>()
  const provided: Record<string, unknown> = {}
  // The cleanup form's subscription to its configuration scope: the plugin must
  // release it on unload, so both ends are counted.
  const subscribeScope = vi.fn(() => () => {})
  const unsubscribeScope = vi.fn(() => {})
  const locale = {
    register: () => () => {},
    bind: () => (key: string) => key,
    subscribe: () => () => {},
  }
  const slots = {
    inject: (_name: string, install: () => () => void) => {
      const off = install()
      if (typeof off === 'function') disposers.push(off)
      return off
    },
    register: (entry: { name: string; id?: string; key?: string }) => {
      slotEntries.push(entry)
      return () => {}
    },
    // The Chat-row ledger the A2 mount reads and ticks. Empty by default, so
    // the baseline mount stays button-free and registers nothing extra.
    entries: (key: string) => (key === 'conversation.chat.node' ? nodes : []),
    subscribe: () => () => {},
  }
  // The shipped command surface: it records every contribution it accepts.
  const shippedCommandUi = {
    register: (contribution: FakeContribution) => {
      if (contributions.has(contribution.name)) {
        throw new Error(`duplicate contribution for /${contribution.name}`)
      }
      contributions.set(contribution.name, contribution)
      registered.push(contribution.name)
      return () => {
        contributions.delete(contribution.name)
        const index = registered.indexOf(contribution.name)
        if (index >= 0) registered.splice(index, 1)
      }
    },
    dismiss: () => {},
  }
  // `commandUi` is a required inject, so the fake always provides it; a probe
  // can swap in a surface that refuses one name.
  const commandUi = options.commandUi ?? shippedCommandUi
  const remote = {
    commands: { list: async () => ({ ok: true as const, value: (options.hostCommands ?? []).map(name => ({ name })) }) },
    $on: () => () => {},
  }
  const ctx = {
    effect: (fn: unknown) => { collect(fn, disposers); return () => {} },
    on: () => () => {},
    locale,
    slots,
    sessions: {
      binding: () => undefined,
      list: { getSnapshot: () => ({ ids: [], byId: {}, phase: 'ready' }), subscribe: () => () => {} },
      using: async (_target: unknown, _options: unknown, operation: (reference: unknown) => unknown) => operation({}),
    },
    get: (name: string) => name === 'commandUi' ? commandUi : name === 'remote' ? remote : undefined,
    provide: (name: string, value?: unknown) => {
      provided[name] = value
      const off = () => { delete provided[name] }
      disposers.push(off)
      return off
    },
    // The per-entry configuration form the cleanup card stages over. A minimal
    // read/write face is enough for the registration probe; the card's own
    // behaviour is covered by tests/client-settings-card.test.ts.
    configForms: {
      get: () => ({
        getSnapshot: () => ({ status: 'ready', value: undefined, base: {}, user: {}, writable: true, revision: 0 }),
        subscribe: (cb: () => void) => {
          subscribeScope()
          return () => { unsubscribeScope(); void cb }
        },
        mutate: async () => true,
      }),
    },
    inject: () => {},
  } as unknown as ClientContext

  return {
    ctx,
    slotEntries,
    registered,
    contribution: name => contributions.get(name),
    provided,
    formSubscriptions: () => subscribeScope.mock.calls.length,
    formUnsubscriptions: () => unsubscribeScope.mock.calls.length,
    dispose: () => {
      for (const dispose of disposers.splice(0).reverse()) void dispose()
    },
  }
}

/** A session face the popover's background preview probe can settle against. */
function fakeSession(): SessionFace {
  return {
    sessionId: 's1',
    command: vi.fn(async () => ({ ok: true, value: { matched: false } })),
    subscribe: vi.fn(() => () => {}),
    getSnapshot: vi.fn(() => ({ subagent: null })),
  } as unknown as SessionFace
}

/** Open the durable mode popover against `session` (no DOM rows needed). */
function open(session: SessionFace, t: PopoverOptions['t']): void {
  openPopover({
    session,
    seq: 5,
    preview: 'hello',
    anchor: document.body,
    t,
    onRewind: () => {},
  })
}

afterEach(() => {
  closePopover()
  document.body.innerHTML = ''
  document.head.querySelectorAll('style[data-plugin]').forEach(node => { node.remove() })
  vi.restoreAllMocks()
})

describe('client plugin lifecycle', () => {
  it('declares the remote namespaces the command gate reads', () => {
    expect(inject).toContain('remote')
    expect(inject).toContain('remote.commands')
  })

  it('registers the configuration card, the pending bridge and no client commands', () => {
    const mounted = mountClient()
    apply(mounted.ctx)
    // The durable action is not a slot entry (it lives in the official rows via
    // the component takeover). The two registrations are the configuration card
    // and the zero-UI bridge that mounts the pending retract layer.
    expect(mounted.slotEntries.map(entry => entry.name))
      .toEqual(['plugins.bundle.config', 'conversation.session.header.actions'])
    expect(mounted.slotEntries[0]?.key).toBe('dsh-retry')
    expect(mounted.slotEntries[1]?.id).toBe('dsh-rewind-pending')
    expect(mounted.registered).toEqual([])
    mounted.dispose()
  })


  it('exposes the button takeover service and restores the trigger', () => {
    const mounted = mountClient()
    apply(mounted.ctx)
    const face = mounted.provided['dshRewind'] as RewindFace

    const permission = face.buttons.takeover()
    expect(permission).not.toBeNull()
    permission!.dispose()

    const again = face.buttons.takeover()
    expect(again).not.toBeNull()
    again!.dispose()

    // No session is bound in this harness, so the panel entry refuses.
    expect(face.buttons.open({ sessionId: 's1', seq: 1, anchor: document.body })).toBe(false)
    mounted.dispose()
  })

  it('takes over the user and steering row renderers and restores them on unload', () => {
    // The A2 action is a child of the official actions row, so the plugin
    // replaces the two row component identities in the ledger — and must give
    // them back exactly, leaving other kinds alone.
    const officialUser = (): null => null
    const officialSteering = (): null => null
    const assistant = (): null => null
    const nodes: FakeNodeEntry[] = [
      { component: officialUser, options: { key: 'user' } },
      { component: assistant, options: { key: 'assistant-step' } },
      { component: officialSteering, options: { key: 'steering' } },
    ]
    const mounted = mountClient(nodes)
    apply(mounted.ctx)
    expect(nodes[0]!.component).not.toBe(officialUser)
    expect(nodes[2]!.component).not.toBe(officialSteering)
    expect(nodes[1]!.component).toBe(assistant)
    mounted.dispose()
    expect(nodes[0]!.component).toBe(officialUser)
    expect(nodes[2]!.component).toBe(officialSteering)
  })

  it('renders the two quick actions for the row that owns them', () => {
    // The end-to-end wiring of the new surface: takeover -> render -> the
    // retry and edit actions, gated by eligibility.
    vi.spyOn(console, 'warn').mockReturnValue(undefined)
    const nodes: FakeNodeEntry[] = [{ component: officialRow, options: { key: 'user' } }]
    const mounted = mountClient(nodes)
    ;(mounted.ctx.sessions as unknown as { binding: (id: string) => unknown }).binding =
      () => ({ session: fakeSession() })
    apply(mounted.ctx)

    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    act(() => { root.render(createElement(nodes[0]!.component as () => ReactNode, ROW_PROPS)) })
    const actions = container.querySelectorAll<HTMLButtonElement>('button.dsh-rewind-action')
    expect(actions.length).toBe(2)
    expect(actions[0]!.getAttribute('aria-label')).toBe('button.retry.aria')
    expect(actions[1]!.getAttribute('aria-label')).toBe('button.edit.aria')

    act(() => { root.unmount() })
    mounted.dispose()
  })

  it('releases the configuration form subscription on unload', () => {
    // The staged form model subscribes to its entry's shared form on
    // construction; a fiber that unmounts must release it instead of leaving the
    // card's listener reachable through the scope.
    const mounted = mountClient()
    apply(mounted.ctx)
    // One subscription feeds the staged settings card; one feeds the live
    // takeover policy (uiOwner). Both must be released on unload.
    expect(mounted.formSubscriptions()).toBe(2)
    expect(mounted.formUnsubscriptions()).toBe(0)
    mounted.dispose()
    expect(mounted.formUnsubscriptions()).toBe(2)
  })

  it('installs and removes its style on unload', () => {
    const mounted = mountClient()
    apply(mounted.ctx)
    expect(document.head.querySelector('style[data-plugin="dsh-retry"]')).not.toBeNull()
    mounted.dispose()
    expect(document.head.querySelector('style[data-plugin="dsh-retry"]')).toBeNull()
  })

  it('closes an open mode popover when the plugin is unloaded', () => {
    vi.spyOn(console, 'warn').mockReturnValue(undefined)
    const mounted = mountClient()
    apply(mounted.ctx)
    const t = ((key: string) => key) as unknown as PopoverOptions['t']
    open(fakeSession(), t)
    expect(document.querySelector(`.${CLASS.popover}`)).not.toBeNull()

    // Exactly what a live disable runs.
    mounted.dispose()
    expect(document.querySelector(`.${CLASS.popover}`)).toBeNull()
  })
})

describe('rewind-inert gate', () => {
  it('treats a direct-subagent session as inert and a plain session as usable', () => {
    expect(isRewindInertSession({ subagent: null })).toBe(false)
    expect(isRewindInertSession({ subagent: undefined })).toBe(false)
    expect(isRewindInertSession({ subagent: { address: { mode: 'continuable' } } })).toBe(true)
  })
})