// Switches the client onto the demo transport. Loaded (lazily, from main.tsx) only when the demo
// is active, so a normal build never runs any of this.

import axios from 'axios'
import { api } from '../api/client'
import { setToken } from '../api/authToken'
import { setDemoUrlResolver } from './mode'
import { demoAdapter } from './adapter'
import { DemoEventSource } from './streams'
import { resolveDemoUrl } from './html'
import { seed } from './store'

export function installDemo(): void {
  seed()

  // axios: the shared instance and the global default (a few call sites may still use global axios).
  api.defaults.adapter = demoAdapter
  axios.defaults.adapter = demoAdapter

  // A real login token from an earlier visit must never be sent anywhere while in the demo.
  setToken(null)

  // SSE: every `new EventSource(url)` in the app (useEventStream, TermConsole) replays demo runs.
  window.EventSource = DemoEventSource as unknown as typeof EventSource

  // fetch: the error logger posts to /api/logs; in the demo there is no backend, so swallow it.
  const realFetch = window.fetch.bind(window)
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    if (new URL(url, window.location.href).pathname.startsWith('/api/')) {
      return Promise.resolve(new Response(null, { status: 204 }))
    }
    return realFetch(input, init)
  }

  // iframe / download / window.open URLs → local blob: pages.
  setDemoUrlResolver(resolveDemoUrl)
}
