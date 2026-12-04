// Static HTML the demo serves where the real backend serves files: the weekly report (iframe +
// download), the report-format preview window, and Playwright HTML reports. Returned as blob: URLs
// so the browser never requests /api.

import { db } from './store'

const page = (title: string, body: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>
  :root{color-scheme:light dark;--fg:#1d2433;--muted:#5b6678;--bg:#f6f7fb;--card:#fff;--line:#e3e7ef;--accent:#c62828}
  @media (prefers-color-scheme:dark){:root{--fg:#e6e9f0;--muted:#9aa4b5;--bg:#11141b;--card:#1a1f29;--line:#2a3140}}
  body{margin:0;font:15px/1.5 system-ui,-apple-system,Segoe UI,sans-serif;color:var(--fg);background:var(--bg)}
  main{max-width:960px;margin:0 auto;padding:32px 20px}
  h1{margin:0 0 4px;font-size:26px} h2{font-size:17px;margin:28px 0 10px}
  .muted{color:var(--muted)} .banner{background:#fff4e5;color:#7a4b00;border-radius:8px;padding:8px 12px;font-size:13px;margin-bottom:18px}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}
  .card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px}
  .num{font-size:28px;font-weight:700} table{width:100%;border-collapse:collapse;background:var(--card);border-radius:12px;overflow:hidden}
  td,th{padding:8px 10px;border-bottom:1px solid var(--line);text-align:left;font-size:14px} th{color:var(--muted);font-weight:600}
  .pass{color:#2e7d32}.fail{color:var(--accent)} ul{padding-left:20px}
</style></head><body><main><div class="banner">Demo · sample data — Contoso Outdoor is a fictional company.</div>${body}</main></body></html>`

export function reportHtml(id: number): string {
  const r = db.reports.find(x => x.id === id)
  const rows: [number, string, string, string][] = [
    [1012, 'Apply promo codes at checkout', 'Resolved', 'Lena Okafor'],
    [1013, 'Save shipping addresses to the address book', 'Active', 'Tomás Ruiz'],
    [1014, 'Guest checkout with emailed receipt', 'Active', 'Lena Okafor'],
    [1016, 'Estimated delivery date on the cart page', 'Resolved', 'Tomás Ruiz'],
    [1051, 'Promo code field accepts expired codes', 'Active', 'Lena Okafor'],
    [1022, 'Back-in-stock email alerts', 'Active', 'Lena Okafor'],
  ]
  return page(r?.title ?? 'Weekly report', `
    <h1>${r?.title ?? 'Storefront QA — weekly report'}</h1>
    <div class="muted">${r?.boards.replace(/;/g, ' · ') ?? ''} · ${r?.theme ?? 'Executive'} theme</div>
    <h2>At a glance</h2>
    <div class="grid">
      <div class="card"><div class="muted">Tickets moved</div><div class="num">${r?.ticketCount ?? 39}</div></div>
      <div class="card"><div class="muted">Stories resolved</div><div class="num">11</div></div>
      <div class="card"><div class="muted">Bugs opened / closed</div><div class="num">6 / 9</div></div>
      <div class="card"><div class="muted">Test cases added</div><div class="num">27</div></div>
    </div>
    <h2>Summary</h2>
    <p>Checkout v2 is on track: promo codes and the address book shipped, and guest checkout is in test.
    Two high-severity promo-code bugs are still open. The returns-label pilot starts next week.</p>
    <h2>Risks</h2><ul><li>Promo code expiry is checked only when the code is applied (#1051).</li><li>Back-in-stock emails can be sent twice for one alert.</li></ul>
    <h2>Highlights</h2>
    <table><tr><th>ID</th><th>Title</th><th>State</th><th>Assigned to</th></tr>
    ${rows.map(([i, t, s, a]) => `<tr><td>#${i}</td><td>${t}</td><td>${s}</td><td>${a}</td></tr>`).join('')}</table>`)
}

export function previewHtml(theme: string, team: string): string {
  return page('Report preview', `<h1>${team || 'Storefront QA'} — weekly report</h1>
    <div class="muted">Preview of the ${theme} format with sample numbers.</div>
    <h2>At a glance</h2><div class="grid"><div class="card"><div class="muted">Tickets moved</div><div class="num">42</div></div>
    <div class="card"><div class="muted">Stories resolved</div><div class="num">12</div></div></div>`)
}

export function playwrightReportHtml(kind: string, id: number): string {
  const run = kind === 'sb' ? db.sbRuns.find(r => r.id === id) : db.runs.find(r => r.id === id)
  const passed = run?.passed ?? 0, failed = run?.failed ?? 0
  const specs = kind === 'sb' ? (db.sbRuns.find(r => r.id === id)?.specFilePaths ?? []) : ['checkout/promo-codes.endpoint.spec.ts', 'checkout/place-order.workflow.spec.ts', 'catalog/filters.endpoint.spec.ts']
  return page(`Playwright report · run #${id}`, `<h1>Playwright report — run #${id}</h1>
    <div class="muted">chromium · ${((run?.durationMs ?? 0) / 1000).toFixed(1)} s</div>
    <h2><span class="pass">${passed} passed</span> · <span class="fail">${failed} failed</span></h2>
    <table><tr><th>Spec</th><th>Result</th></tr>
    ${specs.map((s, i) => `<tr><td>${s.replace('automation/', '')}</td><td class="${failed && i === 0 ? 'fail">failed' : 'pass">passed'}</td></tr>`).join('')}</table>`)
}

const cache = new Map<string, string>()
function blobUrl(key: string, html: string): string {
  // Reports can change (a new one is generated), so only cache per exact key.
  const hit = cache.get(key)
  if (hit) return hit
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }))
  cache.set(key, url)
  return url
}

/** Map a header-less browser URL (iframe / download / window.open) to local demo content. */
export function resolveDemoUrl(path: string): string | null {
  const u = new URL(path, 'http://demo.local')
  let m: RegExpMatchArray | null
  if ((m = u.pathname.match(/^\/api\/reports\/(?:html|download)\/(\d+)/))) return blobUrl(`report-${m[1]}`, reportHtml(Number(m[1])))
  if (u.pathname === '/api/reports/preview') {
    const theme = u.searchParams.get('theme') ?? 'Executive', team = u.searchParams.get('team') ?? ''
    return blobUrl(`preview-${theme}-${team}`, previewHtml(theme, team))
  }
  if ((m = u.pathname.match(/^\/api\/scripts-board\/runs\/(\d+)\/report/))) return blobUrl(`sb-${m[1]}`, playwrightReportHtml('sb', Number(m[1])))
  if ((m = u.pathname.match(/^\/api\/qaloop\/runs\/(\d+)\/report/))) return blobUrl(`qa-${m[1]}`, playwrightReportHtml('qa', Number(m[1])))
  return null
}
