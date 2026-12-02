/**
 * The edit confirmation popover: a small anchored card with Cancel on the
 * left and two stacked choices on the right —
 * - Edit: rewind to this message, put its text (and images) back into the
 *   composer, and leave workspace files alone.
 * - Rewind & restore: the same, plus restoring the workspace files tracked
 *   since that message (opens the impact list for confirmation).
 * One card at a time; outside click and Esc cancel.
 *
 * @module dsh-retry/client/edit-confirm
 */

import type { RewindKey } from './locales.ts'
import { rewindLog } from './log.ts'
import { CLASS } from './styles.ts'

type Translate = (key: RewindKey, params?: Record<string, unknown>) => string

export interface EditConfirmOptions {
  /** The target message's text (truncated preview inside the card). */
  readonly text: string
  readonly t: Translate
  /** The element the card anchors to. */
  readonly anchor: HTMLElement
  /** Option A: rewind and refill the composer, files untouched. */
  readonly onEdit: () => void
  /** Option B: the same, plus the file restore (opens the impact list). */
  readonly onRewindFiles: () => void
}

let live: HTMLElement | undefined

/** Close the live confirm card, if any. Idempotent. */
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

function choice(label: string, hint: string, onClick: () => void): HTMLButtonElement {
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = CLASS.popoverOption
  const lab = document.createElement('span')
  lab.className = CLASS.popoverOptionLabel
  lab.textContent = label
  const hintEl = document.createElement('span')
  hintEl.className = CLASS.popoverOptionHint
  hintEl.textContent = hint
  btn.append(lab, hintEl)
  btn.addEventListener('click', () => {
    closeEditConfirm()
    onClick()
  })
  return btn
}

/**
 * Open the edit confirmation card anchored at `anchor`. Opening another one
 * closes the previous; outside pointerdown and Esc cancel.
 */
export function openEditConfirm(options: EditConfirmOptions): void {
  closeEditConfirm()
  const { t } = options
  const root = document.createElement('div')
  root.className = `${CLASS.popover} ${CLASS.popoverBelow} ${CLASS.editConfirm}`
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-label', t('edit.confirm.title'))

  const cancel = document.createElement('button')
  cancel.type = 'button'
  cancel.className = CLASS.popoverGhost
  cancel.textContent = t('popover.cancel')
  cancel.addEventListener('click', () => closeEditConfirm())

  const choices = document.createElement('div')
  choices.className = CLASS.editConfirmChoices
  choices.append(
    choice(t('edit.option.edit'), t('edit.option.edit.hint'), options.onEdit),
    choice(t('edit.option.rewind'), t('edit.option.rewind.hint'), options.onRewindFiles),
  )

  root.append(cancel, choices)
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
    cancel.focus()
    rewindLog.debug('edit', 'edit confirm card opened')
  })
}