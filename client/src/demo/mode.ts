// Demo-mode switch (mirrors Beacon's VITE_DEMO). This file is tiny on purpose: it ships in the main
// bundle, while everything the demo actually runs (fixtures, the fake transport, the tour) lives in
// lazily loaded chunks that are only fetched when the demo is active.
//
//   VITE_DEMO unset / off  → the normal app. DEMO_ACTIVE is a build-time false, nothing below runs.
//   VITE_DEMO=on           → the sign-in page also offers "Explore the demo" (opens ?demo).
//   VITE_DEMO=only         → no backend at all: a landing page, and the demo at ?demo.
//
// The demo starts at ?demo. react-router drops the query string on navigation, so the choice is
// remembered for the tab in sessionStorage until the visitor clicks "Exit demo".

export type DemoSetting = 'off' | 'on' | 'only'

export const DEMO_SETTING: DemoSetting =
  import.meta.env.VITE_DEMO === 'on' || import.meta.env.VITE_DEMO === 'only' ? import.meta.env.VITE_DEMO : 'off'

const FLAG = 'redline-demo'

function readActive(): boolean {
  if (DEMO_SETTING === 'off' || typeof window === 'undefined') return false
  if (new URLSearchParams(window.location.search).has('demo')) {
    try { sessionStorage.setItem(FLAG, '1') } catch { /* storage blocked: demo lasts for this page */ }
    return true
  }
  try { return sessionStorage.getItem(FLAG) === '1' } catch { return false }
}

/** True when this page is running the sample-data demo (never true when VITE_DEMO is off). */
export const DEMO_ACTIVE: boolean = DEMO_SETTING !== 'off' && readActive()

export const enterDemo = () => window.location.assign(`${window.location.pathname}?demo`)

export const exitDemo = () => {
  try { sessionStorage.removeItem(FLAG) } catch { /* ignore */ }
  window.location.assign('/')
}

// Browser-level URLs (report iframe, downloads, the Settings preview window) can't go through the
// axios adapter, so the demo registers a resolver that turns them into local blob: URLs.
type UrlResolver = (path: string) => string | null
let urlResolver: UrlResolver | null = null

export function setDemoUrlResolver(fn: UrlResolver | null): void {
  urlResolver = fn
}

export function demoUrl(path: string): string | null {
  return DEMO_ACTIVE && urlResolver ? urlResolver(path) : null
}
