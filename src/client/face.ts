/**
 * The page-level client face exposed as `ctx.dshRewind`: the button takeover
 * service. (The client command face was removed — the row actions cover both
 * rewind modes.)
 *
 * @module dsh-retry/client/face
 */

import type { RewindButtons } from './button-face.ts'

/** The `ctx.dshRewind` service face (client half only). */
export interface RewindFace {
  /** The row-action button face: hide the trigger, open the engine panel. */
  readonly buttons: RewindButtons
}

declare module '@deepseek-ai/cordis' {
  interface Context {
    /** The page-level button-face takeover service (client half only). */
    dshRewind: RewindFace
  }
}
