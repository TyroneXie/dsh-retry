/**
 * Two-line hover hints for the row actions: a bold title over a muted line of
 * explanation, matching Claude Code's message-action tooltips.
 *
 * The harness `Tooltip` primitive accepts a single string, so this module owns
 * the richer bubble: it portals to <body>, flips above the anchor when the
 * viewport runs out below, and never intercepts pointer events.
 *
 * @module dsh-retry/client/hint-tip
 */

/** One bubble at a time, keyed by the anchor that owns it. */
let live: { anchor: HTMLElement; node: HTMLElement } | undefined
let showTimer: number | undefined

const SHOW_DELAY_MS = 320

function dismiss(): void {
  if (showTimer !== undefined) {
    window.clearTimeout(showTimer)
    showTimer = undefined
  }
  if (live === undefined) return
  const { anchor, node } = live
  live = undefined
  node.remove()
  anchor.removeAttribute('aria-describedby')
}

/**
 * Attach the two-line hint to one anchor element.
 * @param anchor - the button the hint describes.
 * @param title - the bold first line (what the action does).
 * @param detail - the muted second line (what changes, what is left alone).
 * @returns a disposer that removes the listeners and any live bubble.
 */
export function attachHint(anchor: HTMLElement, title: string, detail: string): () => void {
  const show = (): void => {
    dismiss()
    const node = document.createElement('div')
    node.className = 'dsh-rewind-hint'
    node.setAttribute('role', 'tooltip')
    const titleEl = document.createElement('div')
    titleEl.className = 'dsh-rewind-hint-title'
    titleEl.textContent = title
    const detailEl = document.createElement('div')
    detailEl.className = 'dsh-rewind-hint-detail'
    detailEl.textContent = detail
    node.append(titleEl, detailEl)
    document.body.append(node)

    // Place under the anchor; flip above when the bubble would leave the viewport.
    const rect = anchor.getBoundingClientRect()
    const box = node.getBoundingClientRect()
    const gap = 8
    const inset = 8
    let top = rect.bottom + gap
    if (top + box.height > window.innerHeight - inset) top = rect.top - gap - box.height
    let left = rect.left + rect.width / 2 - box.width / 2
    left = Math.max(inset, Math.min(left, window.innerWidth - box.width - inset))
    node.style.top = `${Math.round(Math.max(inset, top))}px`
    node.style.left = `${Math.round(left)}px`

    const id = `dsh-rewind-hint-${Math.random().toString(36).slice(2, 9)}`
    node.id = id
    anchor.setAttribute('aria-describedby', id)
    live = { anchor, node }
  }
  const schedule = (): void => {
    if (showTimer !== undefined) window.clearTimeout(showTimer)
    showTimer = window.setTimeout(show, SHOW_DELAY_MS)
  }
  const hide = (): void => { dismiss() }

  anchor.addEventListener('pointerenter', schedule)
  anchor.addEventListener('pointerleave', hide)
  anchor.addEventListener('focus', schedule)
  anchor.addEventListener('blur', hide)
  anchor.addEventListener('click', hide)

  return () => {
    dismiss()
    anchor.removeEventListener('pointerenter', schedule)
    anchor.removeEventListener('pointerleave', hide)
    anchor.removeEventListener('focus', schedule)
    anchor.removeEventListener('blur', hide)
    anchor.removeEventListener('click', hide)
  }
}

/** Remove any live hint (the plugin's unload path). */
export function closeHint(): void {
  dismiss()
}
