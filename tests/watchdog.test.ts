/**
 * The stalled-turn watchdog: the seq-based liveness signal, the retry budget,
 * and the off switch.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { startWatchdog } from '../src/watchdog.ts'

/** A fake agent whose seq and status the test drives. */
function fakeAgent(sessionId: string): { agent: Agent; setSeq(n: number): void; setStatus(s: 'idle' | 'running'): void } {
  const state = { seq: 10, status: 'running' as 'idle' | 'running' }
  const agent = {
    session: {
      get id() { return sessionId },
      get seq() { return state.seq },
    },
    get status() { return state.status },
  } as unknown as Agent
  return {
    agent,
    setSeq: n => { state.seq = n },
    setStatus: s => { state.status = s },
  }
}

afterEach(() => { vi.useRealTimers() })

describe('watchdog', () => {
  it('retries a turn that stays silent past the window', async () => {
    vi.useFakeTimers()
    const { agent } = fakeAgent('s1')
    const retries: number[] = []
    const dog = startWatchdog({
      enabled: () => true,
      timeoutSeconds: () => 5,
      maxAttempts: () => 2,
      retry: async (_a, seq) => { retries.push(seq) },
      log: () => {},
    })
    dog.arm(agent, 9)
    // The window is 5s at a 2s poll, so three silent polls must elapse; 10s of
    // timer time covers it with margin.
    await vi.advanceTimersByTimeAsync(10000)
    // The retry targets the seq the turn is currently at (the armed one), which is
    // what the engine needs to rewind to the message that opened this turn.
    expect(retries).toEqual([10])
    dog.dispose()
  })

  it('treats a growing seq as proof of life', async () => {
    vi.useFakeTimers()
    const { agent, setSeq } = fakeAgent('s2')
    const retries: number[] = []
    const dog = startWatchdog({
      enabled: () => true,
      timeoutSeconds: () => 5,
      maxAttempts: () => 2,
      retry: async (_a, seq) => { retries.push(seq) },
      log: () => {},
    })
    dog.arm(agent, 9)
    // Grow the seq BEFORE each poll: the watchdog samples it at the tick, so the
    // activity must already be visible when the tick runs.
    for (let i = 0; i < 10; i++) {
      setSeq(11 + i)
      await vi.advanceTimersByTimeAsync(2000)
    }
    expect(retries).toEqual([])
    dog.dispose()
  })

  it('stops after the retry budget', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(0))
    const { agent } = fakeAgent('s3')
    const retries: number[] = []
    const dog = startWatchdog({
      enabled: () => true,
      timeoutSeconds: () => 5,
      maxAttempts: () => 2,
      retry: async (_a, seq) => { retries.push(seq) },
      log: () => {},
    })
    dog.arm(agent, 9)
    await vi.advanceTimersByTimeAsync(30000)
    expect(retries).toHaveLength(2)
    dog.dispose()
  })

  it('never fires while disabled', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(0))
    const { agent } = fakeAgent('s4')
    const retries: number[] = []
    const dog = startWatchdog({
      enabled: () => false,
      timeoutSeconds: () => 5,
      maxAttempts: () => 2,
      retry: async (_a, seq) => { retries.push(seq) },
      log: () => {},
    })
    dog.arm(agent, 9)
    await vi.advanceTimersByTimeAsync(30000)
    expect(retries).toEqual([])
    dog.dispose()
  })

  it('ignores an idle agent', async () => {
    vi.useFakeTimers()
    const { agent, setStatus } = fakeAgent('s5')
    setStatus('idle')
    const retries: number[] = []
    const dog = startWatchdog({
      enabled: () => true,
      timeoutSeconds: () => 5,
      maxAttempts: () => 2,
      retry: async (_a, seq) => { retries.push(seq) },
      log: () => {},
    })
    dog.arm(agent, 9)
    await vi.advanceTimersByTimeAsync(30000)
    expect(retries).toEqual([])
    dog.dispose()
  })
})
