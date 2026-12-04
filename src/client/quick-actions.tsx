/**
 * The row's two quick actions (retry / edit) with two-line hover hints.
 *
 * The hint text mirrors what the action actually does: retry resends the
 * message as-is from the host, edit offers the two rewind modes.
 *
 * @module dsh-retry/client/quick-actions
 */

import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import type { TakeoverStore } from './claim.ts'
import { attachHint } from './hint-tip.ts'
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
  /** Open the edit card for this row. */
  readonly onEdit: (anchor: HTMLElement) => void
}

/** One action button with its attached two-line hint. */
function HintButton(props: {
  readonly title: string
  readonly detail: string
  readonly ariaLabel: string
  readonly onPress: (anchor: HTMLElement) => void
  readonly children: ReactNode
}): ReactNode {
  const ref = useRef<HTMLButtonElement | null>(null)
  useEffect(() => {
    const node = ref.current
    if (node === null) return
    return attachHint(node, props.title, props.detail)
  }, [props.title, props.detail])
  return (
    <button
      ref={ref}
      type="button"
      className={CLASS.action}
      aria-label={props.ariaLabel}
      onClick={event => {
        event.stopPropagation()
        props.onPress(event.currentTarget)
      }}
    >
      {props.children}
    </button>
  )
}

/** The row's two actions, matching the official Copy/branch chrome. */
export function QuickRowActions({ t, onRetry, onEdit }: QuickActionsProps): ReactNode {
  return (
    <>
      <HintButton
        title={t('button.retry.title')}
        detail={t('button.retry.hint')}
        ariaLabel={t('button.retry.aria')}
        onPress={onRetry}
      >
        <RetryIcon size={15} />
      </HintButton>
      <HintButton
        title={t('button.edit.title')}
        detail={t('button.edit.hint')}
        ariaLabel={t('button.edit.aria')}
        onPress={onEdit}
      >
        <EditIcon size={15} />
      </HintButton>
    </>
  )
}

/** Gate on the live takeover state (parity with the official single button). */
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
 * Build the mount's action renderer: two quick actions per eligible row.
 * @param t - the plugin's own translate function.
 * @param eligible - render-time gate: whether a row's session may offer a rewind.
 * @param onRetry - one-click retry for one row.
 * @param onEdit - open the edit card for one row.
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
