/**
 * The inline edit panel: covers the message row it edits (Claude Code
 * style) instead of pulling the text down to the composer. A textarea is
 * prefilled with the original text; Cancel restores nothing, Send rewinds
 * to the message and submits the edited text through the harness's own
 * submit channel. One panel at a time; outside click and Esc cancel.
 *
 * @module dsh-rewind/client/edit-panel
 */

import type { RewindKey } from './locales.ts'
import { rewindLog } from './log.ts'
import { CLASS } from './styles.ts'

type Translate = (key: RewindKey, params?: Record<string, unknown>) => string

export interface EditPanelOptions {
  /** The target message's current text (prefills the textarea). */
  readonly text: string
  readonly t: Translate
  /** The element the panel anchors to (the message row's action anchor). */
  readonly anchor: HTMLElement
  /** Submit the edited text: runs the rewind + refill + auto-send chain. */
  readonly onSend: (text: string) => void
}

let live: HTMLElement | undefined

/** Close the live edit panel, if any. Idempotent. */
export function closeEditPanel(): void {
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
  closeEditPanel()
}

function onDocKey(event: KeyboardEvent): void {
  if (live === undefined) return
  if (event.key === 'Escape') {
    event.stopPropagation()
    closeEditPanel()
    return
  }
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
    event.preventDefault()
    const node = live
    if (node === undefined) return
    const send = node.querySelector<HTMLButtonElement>(`.${CLASS.popoverPrimary}`)
    send?.click()
  }
}

/**
 * Open the inline edit panel over the message row behind `anchor`. One
 * panel exists at a time; opening another closes the previous.
 */
export function openEditPanel(options: EditPanelOptions): void {
  closeEditPanel()
  const { t } = options
  const root = document.createElement('div')
  root.className = `${CLASS.popover} ${CLASS.editPanel}`
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-label', t('edit.inline.title'))

  const title = document.createElement('div')
  title.className = CLASS.popoverTitle
  title.textContent = t('edit.inline.title')

  const textarea = document.createElement('textarea')
  textarea.className = CLASS.editArea
  textarea.value = options.text
  textarea.rows = Math.min(14, Math.max(4, options.text.split('\n').length + 1))

  const actions = document.createElement('div')
  actions.className = CLASS.popoverActions

  const cancel = document.createElement('button')
  cancel.type = 'button'
  cancel.className = CLASS.popoverGhost
  cancel.textContent = t('popover.cancel')
  cancel.addEventListener('click', () => closeEditPanel())

  const send = document.createElement('button')
  send.type = 'button'
  send.className = CLASS.popoverPrimary
  send.textContent = t('edit.send')
  send.addEventListener('click', () => {
    const text = textarea.value
    closeEditPanel()
    options.onSend(text)
  })

  actions.append(cancel, send)
  root.append(title, textarea, actions)
  document.body.append(root)
  live = root

  document.addEventListener('pointerdown', onDocDown, true)
  document.addEventListener('keydown', onDocKey, true)

  root.style.position = 'fixed'
  root.style.visibility = 'hidden'
  requestAnimationFrame(() => {
    if (live !== root) return
    // Cover the message row: the panel takes the row's box (via the anchor's
    // message container), sitting exactly where the message was.
    const row = options.anchor.closest<HTMLElement>('[data-conversation-session]')
    const rect = options.anchor.getBoundingClientRect()
    const rowRect = row?.getBoundingClientRect()
    const inset = 12
    let left = Math.max(inset, rowRect?.left ?? rect.left)
    let width = Math.min(
      Math.max(360, rowRect?.width ?? 420),
      window.innerWidth - inset * 2,
    )
    if (left + width > window.innerWidth - inset) width = window.innerWidth - inset - left
    const height = root.offsetHeight
    let top = rowRect?.top ?? rect.top
    if (top + height > window.innerHeight - inset) top = Math.max(inset, rect.bottom + 6 - height)
    root.style.top = `${Math.round(top)}px`
    root.style.left = `${Math.round(left)}px`
    root.style.width = `${Math.round(width)}px`
    root.style.visibility = 'visible'
    textarea.focus()
    textarea.setSelectionRange(textarea.value.length, textarea.value.length)
    rewindLog.debug('edit', 'inline edit panel opened')
  })
}