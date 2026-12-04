/**
 * Stalled-turn watchdog: when a turn produces no new session event for longer
 * than the configured window, retry the message that started it.
 *
 * The signal is the session's own event seq. A healthy turn appends events
 * continuously (chunks, tool calls, tool results), so an unchanged seq across
 * the whole window is the one condition that means "nothing is happening"
 * rather than "the model is thinking hard". A bare timer cannot tell them apart.
 *
 * Retrying is destructive — the rewind cancels the running turn — so the
 * watchdog is off by default, bounded by a retry budget per turn, and the
 * budget resets whenever the turn shows new activity.
 *
 * @module dsh-retry/watchdog
 */

import type { Agent } from '@deepseek-ai/dsh-agent'

/** Poll interval: fine enough to honour the window, coarse enough to be free. */
const POLL_MS = 2000

/** Defaults for the stalled-turn watchdog. */
export const DEFAULT_AUTO_RETRY = {
  /** Off by default: a retry cancels the running turn, so it is opt-in. */
  enabled: false,
  /** Silence window in seconds before a retry is considered. */
  timeoutSeconds: 60,
  /** Retries per silent stretch. */
  maxAttempts: 2,
} as const

/** One armed session. */
interface Armed {
  readonly agent: Agent
  /** Seq observed at the last poll; growth means the turn is alive. */
  lastSeq: number
  /** Polls elapsed without new activity — a monotonic silence counter. */
  silentPolls: number
  /** Retries already spent on the current silence. */
  attempts: number
}

export interface WatchdogOptions {
  /** Whether the watchdog runs at all. */
  enabled(): boolean
  /** Silence window in seconds before a retry is considered. */
  timeoutSeconds(): number
  /** Maximum retries per silent stretch. */
  maxAttempts(): number
  /** Ask the engine to retry the message at `seq`. */
  retry(agent: Agent, seq: number): Promise<void>
  /** Diagnostics. */
  log(message: string): void
}

/** The handle the mount keeps. */
export interface Watchdog {
  /** Arm one session from the message that opened its turn. */
  arm(agent: Agent, seq: number): void
  /** Disarm one session (turn finished, or the user took over). */
  disarm(sessionId: string): void
  /** Stop the timer and forget every session. */
  dispose(): void
}

/**
 * Watch every live agent for a stalled turn.
 * @param options - policy readers plus the retry hook.
 * @returns the watchdog handle.
 */
export function startWatchdog(options: WatchdogOptions): Watchdog {
  const armed = new Map<string, Armed>()
  let disposed = false

  const tick = (): void => {
    if (disposed) return
    if (!options.enabled()) {
      armed.clear()
      return
    }
    // Silence is counted in polls, not wall-clock: a jump in the system clock
    // can neither fake nor suppress a retry, and the window stays exact.
    const needed = Math.max(1, Math.ceil((Math.max(5, options.timeoutSeconds()) * 1000) / POLL_MS))
    const budget = Math.max(1, options.maxAttempts())

    for (const [sessionId, state] of [...armed]) {
      const { agent } = state
      const seq = agent.session.seq
      // Any new event is proof of life: reset the silence and the budget.
      if (seq !== state.lastSeq) {
        state.lastSeq = seq
        state.silentPolls = 0
        state.attempts = 0
        continue
      }
      // Only a running turn can be stalled; an idle agent is simply waiting.
      if (agent.status !== 'running') {
        state.silentPolls = 0
        continue
      }
      state.silentPolls += 1
      if (state.silentPolls < needed) continue
      if (state.attempts >= budget) {
        armed.delete(sessionId)
        options.log(`watchdog: ${sessionId} still silent after ${state.attempts} retries; giving up`)
        continue
      }
      state.attempts += 1
      state.silentPolls = 0
      options.log(`watchdog: ${sessionId} silent ${Math.round((needed * POLL_MS) / 1000)}s; retry ${state.attempts}/${budget}`)
      void options.retry(agent, state.lastSeq).catch((error: unknown) => {
        options.log(`watchdog: retry for ${sessionId} failed: ${error instanceof Error ? error.message : String(error)}`)
      })
    }
  }

  const timer = setInterval(tick, POLL_MS)
  timer.unref?.()

  return {
    arm(agent, seq) {
      if (disposed) return
      armed.set(agent.session.id, { agent, lastSeq: seq, silentPolls: 0, attempts: 0 })
    },
    disarm(sessionId) {
      armed.delete(sessionId)
    },
    dispose() {
      disposed = true
      clearInterval(timer)
      armed.clear()
    },
  }
}
