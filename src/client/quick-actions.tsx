/**
 * The quick-retry row actions and the inline edit panel.
 *
 * Two actions replace the single ↶ button on user rows:
 * - ⟳ retry: one click rewinds to this message and resends its original
 *   text (and images) without any popover.
 * - ✏ edit: an inline panel opens under the actions row with the message's
 *   text prefilled; Send rewinds and submits the edited draft, Cancel closes.
 *   Codex-style: no confirmation dialog.
 *
 * The rewind itself still runs through `runRewindAndFill` (the v1 contract:
 * preview → commit → refill), so images restore exactly as before and the
 * session log stays append-only. After a successful refill the composer is
 * submitted through the harness's own `SessionInput.submit()` — the same
 * channel the Enter key uses.
 *
 * @module dsh-rewind/client/inline-retry
 */

import { useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import type { TakeoverStore } from './claim.ts'
import { EditIcon, RetryIcon } from './icon.tsx'
import type { RewindKey } from './locales.ts'
import type { RowAction, RowActionRenderer } from './mount.tsx'
import { CLASS } from './styles.ts'

type Translate = (key: RewindKey, params?: Record<string, unknown>) => string

/** One row's quick actions, wired by the client root. */
export interface QuickActionsProps {
  readonly t: Translate
  /** One-click retry: rewind and resend as-is. */
  readonly onRetry: (anchor: HTMLElement) => void
  /** Open the inline edit panel for this row. */
  readonly onEdit: (anchor: HTMLElement) => void
}

/**
 * The row's two quick actions, matching the official Copy/branch chrome.
 */
export function QuickRowActions({ t, onRetry, onEdit }: QuickActionsProps): ReactNode {
  return (
    <>
      <Tooltip label={t('button.retry.title')} side="bottom">
        <button
          type="button"
          className={CLASS.action}
          aria-label={t('button.retry.aria')}
          onClick={event => {
            event.stopPropagation()
            onRetry(event.currentTarget)
          }}
        >
          <RetryIcon size={15} />
        </button>
      </Tooltip>
      <Tooltip label={t('button.edit.title')} side="bottom">
        <button
          type="button"
          className={CLASS.action}
          aria-label={t('button.edit.aria')}
          onClick={event => {
            event.stopPropagation()
            onEdit(event.currentTarget)
          }}
        >
          <EditIcon size={15} />
        </button>
      </Tooltip>
    </>
  )
}

/**
 * One row's action, gated on the live takeover state (parity with the
 * official single-button gate).
 */
function GatedQuickActions(props: {
  readonly takeover: TakeoverStore
  readonly t: Translate
  readonly onRetry: (anchor: HTMLElement) => void
  readonly onEdit: (anchor: HTMLElement) => void
}): ReactNode {
  const takeover = useSyncExternalStore(props.takeover.subscribe, props.takeover.getSnapshot, props.takeover.getSnapshot)
  if (takeover.buttonYield) return null
  return <QuickRowActions t={props.t} onRetry={props.onRetry} onEdit={props.onEdit} />
}

/**
 * Build the A2 mount's action renderer: two quick actions per eligible row.
 * @param t - the plugin's own translate function.
 * @param eligible - render-time gate: whether a row's session may offer a rewind.
 * @param onRetry - one-click retry for one row.
 * @param onEdit - open the inline edit panel for one row.
 * @param takeover - the live takeover state.
 */
export function quickActionRenderer(
  t: Translate,
  eligible: (sessionId: string) => boolean,
  onRetry: (row: RowAction, anchor: HTMLElement) => void,
  onEdit: (row: RowAction, anchor: HTMLElement) => void,
  takeover: TakeoverStore,
): RowActionRenderer {
  return row => (eligible(row.sessionId) ? (
    <GatedQuickActions
      takeover={takeover}
      t={t}
      onRetry={anchor => onRetry(row, anchor)}
      onEdit={anchor => onEdit(row, anchor)}
    />
  ) : null)
}