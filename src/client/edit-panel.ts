/**
 * The inline edit panel: a small popover with the message text prefilled and
 * two buttons — Cancel and Send (Codex-style; no confirmation dialog).
 *
 * Send closes the panel and runs the v1 rewind with the edited draft; the
 * auto-submit happens in the client root's afterFill hook, not here, so the
 * panel stays a pure-intent surface.
 *
 * @module dsh-rewind/client/edit-panel
 */

import type { RewindKey } from './locales.ts'

type Translate = (key: RewindKey, params?: Record<string, unknown>) => string
import { rewindLog } from './log.ts'
import { CLASS } from './styles.ts'

export interface EditPanelOptions {
  /** The target message's current text (prefills the textarea). */
  readonly text: string
  readonly t: Translate
  /** The element the panel anchors to. */
  readonly anchor: HTMLElement
  /** Submit the edited text: runs the rewind + refill + auto-send chain. */
  readonly onSend: (text: string) => void
  /** Return the keyboard to the composer on close. */
  readonly onClose?: () => void
}

interface PanelRefs {
  root: HTMLElement
  textarea: HTMLTextAreaElement
  send: HTMLButtonElement
}

let refs: PanelRefs | undefined

/** Close the live edit panel, if any. Idempotent. */
export function closeEditPanel(): void {
  if (refs === undefined) return
  const node = refs.root
  refs = undefined
  teardown(node)
}

function teardown(node: HTMLElement): void {
  document.removeEventListener('pointerdown', onDocPointerDown, true)
  document.removeEventListener('keydown', onDocKeyDown, true)
  node.remove()
}

function onDocPointerDown(event: PointerEvent): void {
  if (refs === undefined) return
  if (event.target instanceof Node && refs.root.contains(event.target)) return
  closeEditPanel()
}

function onDocKeyDown(event: KeyboardEvent): void {
  if (refs === undefined) return
  if (event.key === 'Escape') {
    event.stopPropagation()
    closeEditPanel()
    return
  }
  if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
    event.preventDefault()
    refs.send.click()
  }
}

/**
 * Open the inline edit panel anchored at `anchor`. One panel exists at a
 * time; opening another closes the previous.
 */
export function openEditPanel(options: EditPanelOptions): void {
  closeEditPanel()
  const { t } = options
  const root = document.createElement('div')
  root.className = `${CLASS.popover} ${CLASS.popoverBelow} ${CLASS.editPanel}`
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-label', t('button.edit.title'))

  const textarea = document.createElement('textarea')
  textarea.className = CLASS.editArea
  textarea.value = options.text
  textarea.placeholder = t('edit.placeholder')
  textarea.rows = Math.min(14, Math.max(5, options.text.split('\n').length + 2))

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
  root.append(textarea, actions)
  document.body.append(root)
  refs = { root, textarea, send }

  document.addEventListener('pointerdown', onDocPointerDown, true)
  document.addEventListener('keydown', onDocKeyDown, true)

  root.style.position = 'fixed'
  root.style.visibility = 'hidden'
  requestAnimationFrame(() => {
    if (refs === undefined || refs.root !== root) return
    const rect = options.anchor.getBoundingClientRect()
    const height = root.offsetHeight
    const width = root.offsetWidth
    const gap = 6
    let top = rect.bottom + gap
    if (top + height > window.innerHeight - 12) top = Math.max(12, rect.top - gap - height)
    // Codex-like placement: under the row, right edge aligned with the row's
    // right edge when that fits, otherwise clamped into the viewport.
    const rightAligned = rect.right - width
    const left = rightAligned >= 12 && rightAligned + width <= window.innerWidth - 12
      ? rightAligned
      : Math.min(Math.max(12, rect.right - width), Math.max(12, window.innerWidth - width - 12))
    root.style.top = `${Math.round(top)}px`
    root.style.left = `${Math.round(left)}px`
    root.style.visibility = 'visible'
    textarea.focus()
    textarea.setSelectionRange(textarea.value.length, textarea.value.length)
    // Gecko fallback: keep the panel inside the viewport after layout.
    rewindLog.debug('edit', 'edit panel opened')
  })
}