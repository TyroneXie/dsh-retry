/**
 * The edit confirmation popover: a tiny anchored panel with the target
 * preview and two buttons — Cancel (nothing happens) and Edit (runs the
 * rewind + composer refill). One panel at a time; outside click cancels.
 *
 * @module dsh-rewind/client/edit-confirm
 */

import type { RewindKey } from './locales.ts'
import { rewindLog } from './log.ts'
import { CLASS } from './styles.ts'

type Translate = (key: RewindKey, params?: Record<string, unknown>) => string

export interface EditConfirmOptions {
  /** The target message's text (truncated preview inside the panel). */
  readonly text: string
  readonly t: Translate
  /** The element the panel anchors to. */
  readonly anchor: HTMLElement
  /** Runs the rewind + refill after the user confirms. */
  readonly onConfirm: () => void
}

let live: HTMLElement | undefined

/** Close the live confirm panel, if any. Idempotent. */
export function closeEditConfirm(): void {
  if (live === undefined) return
  const node = live
  live = undefined
  document.removeEventListener('pointerdown', onDocDown, true)
  document.removeEventListener('keydown', onDocKey, true)
  node.remove()
}

function onDocDown(event: PointerEvent): void {
  if (live === undefined) return
  if (event.target instanceof Node && live.contains(event.target)) return
  closeEditConfirm()
}

function onDocKey(event: KeyboardEvent): void {
  if (live === undefined) return
  if (event.key === 'Escape') {
    event.stopPropagation()
    closeEditConfirm()
  }
}

/**
 * Open the edit confirmation panel anchored at `anchor`. Opening another
 * one closes the previous; outside pointerdown and Esc cancel.
 */
export function openEditConfirm(options: EditConfirmOptions): void {
  closeEditConfirm()
  const { t } = options
  const root = document.createElement('div')
  root.className = `${CLASS.popover} ${CLASS.popoverBelow} ${CLASS.editConfirm}`
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-label', t('edit.confirm.title'))

  const title = document.createElement('div')
  title.className = CLASS.popoverTitle
  title.textContent = t('edit.confirm.title')

  const target = document.createElement('div')
  target.className = CLASS.popoverTarget
  const preview = options.text.length > 120 ? `${options.text.slice(0, 120)}…` : options.text
  target.textContent = preview

  const actions = document.createElement('div')
  actions.className = CLASS.popoverActions

  const cancel = document.createElement('button')
  cancel.type = 'button'
  cancel.className = CLASS.popoverGhost
  cancel.textContent = t('popover.cancel')
  cancel.addEventListener('click', () => closeEditConfirm())

  const ok = document.createElement('button')
  ok.type = 'button'
  ok.className = CLASS.popoverPrimary
  ok.textContent = t('edit.confirm.ok')
  ok.addEventListener('click', () => {
    closeEditConfirm()
    options.onConfirm()
  })

  actions.append(cancel, ok)
  root.append(title, target, actions)
  document.body.append(root)
  live = root

  document.addEventListener('pointerdown', onDocDown, true)
  document.addEventListener('keydown', onDocKey, true)

  root.style.position = 'fixed'
  root.style.visibility = 'hidden'
  requestAnimationFrame(() => {
    if (live !== root) return
    const rect = options.anchor.getBoundingClientRect()
    const height = root.offsetHeight
    const width = root.offsetWidth
    const inset = 12
    const gap = 6
    let top = rect.bottom + gap
    if (top + height > window.innerHeight - inset) top = Math.max(inset, rect.top - gap - height)
    const left = Math.min(Math.max(inset, rect.right - width), Math.max(inset, window.innerWidth - width - inset))
    root.style.top = `${Math.round(top)}px`
    root.style.left = `${Math.round(left)}px`
    root.style.visibility = 'visible'
    ok.focus()
    rewindLog.debug('edit', 'edit confirm opened')
  })
}