// Demo live transport: an in-memory event bus plus an EventSource stand-in that replays it.
//
// Every SSE URL the client opens (/api/.../stream) is a "channel" keyed by its path. Scripted runs
// (see runs.ts) push events into a channel on a timer; any number of DemoEventSource instances can
// subscribe to the same channel, and each gets the events emitted so far followed by live ones —
// the same contract the real backend gives (replay + live, deduped by seq in useEventStream).

import type { ConsoleEvent } from '../hooks/useEventStream'

export type DemoEvent = Omit<ConsoleEvent, 'kind' | 'phase'> & {
  kind: ConsoleEvent['kind'] | 'term'
  phase: ConsoleEvent['phase'] | string | null
}

export type EventInit = Partial<DemoEvent> & { text: string }

type Listener = (ev: DemoEvent) => void

interface Channel {
  events: DemoEvent[]
  listeners: Set<Listener>
  timer?: ReturnType<typeof setTimeout>
  done: boolean
}

const channels = new Map<string, Channel>()

function keyOf(url: string): string {
  try { return new URL(url, window.location.href).pathname.replace(/\/+$/, '') } catch { return url }
}

function channel(key: string): Channel {
  let ch = channels.get(key)
  if (!ch) { ch = { events: [], listeners: new Set(), done: false }; channels.set(key, ch) }
  return ch
}

/** Pre-load a channel with a finished run's narrative (seeded sessions, reports, runs). */
export function seedChannel(path: string, events: DemoEvent[]): void {
  const ch = channel(keyOf(path))
  ch.events = [...events]
}

export function channelEvents(path: string): DemoEvent[] {
  return channels.get(keyOf(path))?.events ?? []
}

function emit(key: string, init: EventInit): DemoEvent {
  const ch = channel(key)
  const prev = ch.events[ch.events.length - 1]
  const ev: DemoEvent = {
    seq: (prev?.seq ?? 0) + 1,
    ts: Date.now() / 1000,
    sessionKey: key,
    kind: 'system',
    phase: null,
    level: 'info',
    data: null,
    ...init,
  }
  ch.events.push(ev)
  if (ev.data && (ev.data as Record<string, unknown>).terminal) ch.done = true
  ch.listeners.forEach(l => l(ev))
  return ev
}

/** One beat of a scripted run: wait `wait` ms, then emit `ev` and/or run `apply` (store mutation). */
export interface Beat { wait: number; ev?: EventInit; apply?: () => void }

/**
 * Play a script into a channel at a watchable pace. Starting a new script on a channel stops the
 * previous one (re-runs, refine). `onEvent` lets the owner persist the narrative (eventLogJson).
 */
export function play(path: string, beats: Beat[], onEvent?: (all: DemoEvent[]) => void): void {
  const key = keyOf(path)
  const ch = channel(key)
  if (ch.timer) clearTimeout(ch.timer)
  ch.done = false
  // A new run on the same channel continues the narrative; the earlier run's "stream ended" marker
  // must not close fresh subscribers before they reach the new events.
  for (const e of ch.events) {
    const d = e.data as Record<string, unknown> | null | undefined
    if (d?.terminal) e.data = { ...d, terminal: false }
  }
  let i = 0
  const next = () => {
    if (i >= beats.length) { ch.timer = undefined; return }
    const beat = beats[i++]
    ch.timer = setTimeout(() => {
      try {
        beat.apply?.()
        if (beat.ev) {
          emit(key, beat.ev)
          onEvent?.(ch.events)
        }
      } catch (e) {
        console.warn('[demo] script step failed', e)
      }
      next()
    }, beat.wait)
  }
  next()
}

/** Stop a running script (Cancel buttons) and close the stream with a terminal event. */
export function stop(path: string, text = 'Cancelled by user', onEvent?: (all: DemoEvent[]) => void): void {
  const key = keyOf(path)
  const ch = channel(key)
  if (ch.timer) { clearTimeout(ch.timer); ch.timer = undefined }
  emit(key, { kind: 'error', level: 'warn', text, data: { terminal: true } })
  onEvent?.(ch.events)
}

export function isPlaying(path: string): boolean {
  return !!channels.get(keyOf(path))?.timer
}

// ── EventSource stand-in ─────────────────────────────────────────────────────
export class DemoEventSource extends EventTarget {
  static readonly CONNECTING = 0
  static readonly OPEN = 1
  static readonly CLOSED = 2
  readonly CONNECTING = 0
  readonly OPEN = 1
  readonly CLOSED = 2

  readonly url: string
  readonly withCredentials = false
  readyState = 0
  onopen: ((this: EventSource, ev: Event) => unknown) | null = null
  onmessage: ((this: EventSource, ev: MessageEvent) => unknown) | null = null
  onerror: ((this: EventSource, ev: Event) => unknown) | null = null

  private listener: Listener | null = null

  constructor(url: string | URL) {
    super()
    this.url = String(url)
    const key = keyOf(this.url)
    // Open asynchronously, like a real socket.
    setTimeout(() => {
      if (this.readyState === 2) return
      this.readyState = 1
      this.fire(new Event('open'), this.onopen)
      const ch = channel(key)
      for (const ev of [...ch.events]) { if (this.readyState !== 2) this.deliver(ev) }
      if (this.readyState === 2) return
      this.listener = ev => this.deliver(ev)
      ch.listeners.add(this.listener)
    }, 40)
  }

  private fire<E extends Event>(ev: E, handler: ((this: EventSource, ev: E) => unknown) | null) {
    try { handler?.call(this as unknown as EventSource, ev) } catch (e) { console.warn('[demo] stream handler failed', e) }
    this.dispatchEvent(ev)
  }

  private deliver(ev: DemoEvent) {
    this.fire(new MessageEvent('message', { data: JSON.stringify(ev), lastEventId: String(ev.seq) }), this.onmessage)
  }

  close(): void {
    this.readyState = 2
    if (this.listener) {
      channels.forEach(ch => ch.listeners.delete(this.listener as Listener))
      this.listener = null
    }
  }
}
