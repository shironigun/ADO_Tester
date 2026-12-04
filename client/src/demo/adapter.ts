// Demo transport for axios: answers every request the client makes from the in-memory store
// (store.ts) instead of the network. Routes are matched by method + path pattern, in order; the
// first match wins, so specific paths come before parameterised ones.

import { AxiosError, AxiosHeaders, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import {
  AUTOMATION_UNITS, CONFIG, DEMO_USER, ORG, PROJECT, PROVIDERS, REPO, SPEC_FILES, TEST_PLANS, TEST_SUITES,
  WORK_ITEMS, contentFor, specCode, workItem,
} from './fixtures'
import {
  db, findSession, newId, refreshBatch, streamPath, bugDrafts,
  type AnySession, type ModuleKey,
} from './store'
import { seedChannel } from './streams'
import * as R from './runs'
import type { TestRunDetail } from '../api/qaRuns'
import type { ScriptBoardRunDetail } from '../api/scriptsBoard'
import type { Report } from '../api/reports'
import type { SchemaGraph, SchemaProduct, TraceResult } from '../api/schema'

type Req = { params: Record<string, unknown>; body: Record<string, unknown>; m: RegExpMatchArray; config: InternalAxiosRequestConfig }
type Handler = (r: Req) => unknown
const routes: [string, RegExp, Handler][] = []
const on = (method: string, pattern: string, h: Handler) =>
  routes.push([method, new RegExp(`^${pattern.replace(/:\w+/g, '([^/]+)')}/?$`), h])

class HttpError extends Error {
  status: number
  body: unknown
  constructor(status: number, body: unknown) { super(String(status)); this.status = status; this.body = body }
}

const num = (v: unknown) => Number(v)
function omit<T extends object>(o: T, ...keys: string[]): Partial<T> {
  const copy = { ...o } as Record<string, unknown>
  for (const k of keys) delete copy[k]
  return copy as Partial<T>
}
const MODULE_BASE: Record<string, ModuleKey> = { 'author-tests': 'author-tests', 'find-bugs': 'find-bugs', qaloop: 'qa-loop' }

function session(mod: ModuleKey, id: unknown): AnySession {
  const s = findSession(mod, num(id))
  if (!s) throw new HttpError(404, { title: `Session ${id} not found` })
  return s
}

function page<T>(items: T[], params: Record<string, unknown>) {
  const take = params.take != null ? num(params.take) : items.length
  const skip = params.skip != null ? num(params.skip) : 0
  return { total: items.length, items: items.slice(skip, skip + take) }
}

function newSession(mod: ModuleKey, workItemId: number, extra: Partial<AnySession> = {}): AnySession {
  const wi = workItem(workItemId)
  const now = new Date().toISOString()
  const s = {
    id: Math.max(0, ...db.sessions[mod].map(x => x.id)) + 1, projectId: 1, workItemId, workItemTitle: wi?.title ?? `Work item ${workItemId}`,
    // Seeded in-flight, like the real orchestrator, so the UI starts polling straight away.
    status: mod === 'qa-loop' ? 'RetrievingKb' : 'Analyzing', currentActivity: mod === 'qa-loop' ? 'Loading module brief' : 'Fetching work item', analysisJson: null, errorMessage: null, eventLogJson: '[]', createdAt: now, updatedAt: now,
    drafts: [], module: null, activityEnabled: true, hasUiPhase: false, ...extra,
  } as unknown as AnySession
  db.sessions[mod].unshift(s)
  seedChannel(streamPath(mod, s.id), [])
  return s
}

function allDrafts(): { mod: ModuleKey; s: AnySession; d: Record<string, unknown> }[] {
  const out: { mod: ModuleKey; s: AnySession; d: Record<string, unknown> }[] = []
  for (const mod of Object.keys(db.sessions) as ModuleKey[]) for (const s of db.sessions[mod]) for (const d of s.drafts) out.push({ mod, s, d: d as Record<string, unknown> })
  return out
}
function draft(mod: ModuleKey, id: unknown) {
  const hit = allDrafts().find(x => x.mod === mod && x.d.id === num(id))
  if (!hit) throw new HttpError(404, { title: `Draft ${id} not found` })
  return hit
}

// ── Auth ─────────────────────────────────────────────────────────────────────
const AUTH = { authRequired: true, authenticated: true, username: DEMO_USER, token: null, expiresAtUtc: null }
on('get', '/api/auth/session', () => AUTH)
on('post', '/api/auth/login', () => AUTH)
on('post', '/api/auth/logout', () => ({}))

// ── Settings / diagnostics / Claude auth ─────────────────────────────────────
const ACTIVE: Record<string, { model?: string; effort?: string; context?: string }> = {
  ClaudeCli: { model: 'sonnet', effort: 'medium', context: '200k' }, Anthropic: { model: 'claude-sonnet-4-5' },
  AzureOpenAI: { model: 'gpt-4o-demo' }, OpenAICompatible: { model: 'gpt-4o-mini' }, Ollama: { model: 'llama3.1:8b' },
  CopilotCli: { model: 'gpt-5', effort: 'medium', context: '128k' }, CursorCli: { model: 'auto', effort: 'medium', context: '200k' },
}
on('get', '/api/settings/provider', () => ({ current: db.provider, available: PROVIDERS, active: ACTIVE[db.provider] }))
on('put', '/api/settings/provider', ({ body }) => { db.provider = String(body.provider ?? db.provider); return {} })
on('get', '/api/settings/config', () => CONFIG)
on('put', '/api/settings/config', ({ body }) => {
  const values = (body.values ?? {}) as Record<string, string>
  for (const [k, v] of Object.entries(values)) {
    if (/(pat|api_key|webhook_url)$/.test(k)) { if (v) CONFIG[`${k}.set`] = true } else CONFIG[k] = v
  }
  return CONFIG
})
const catalog = (models: string[]) => ({ models: models.map(id => ({ id, label: id, efforts: ['low', 'medium', 'high'].map(v => ({ label: v, value: v })), contexts: ['128k', '200k', '1m'].map(v => ({ label: v, value: v })) })) })
on('get', '/api/settings/claude-cli/models', () => ({ suggestions: ['sonnet', 'opus', 'haiku'] }))
on('get', '/api/settings/copilot-cli/models', () => ({ suggestions: ['gpt-5', 'claude-sonnet-4.5', 'gpt-4.1'] }))
on('get', '/api/settings/claude-cli/catalog', () => catalog(['sonnet', 'opus', 'haiku']))
on('get', '/api/settings/copilot-cli/catalog', () => catalog(['gpt-5', 'claude-sonnet-4.5', 'gpt-4.1']))
on('get', '/api/settings/cursor-cli/catalog', () => catalog(['auto', 'sonnet-4.5', 'gpt-5']))
on('get', '/api/settings/ado/orgs', () => ({ organizations: [ORG] }))
on('get', '/api/settings/ado/projects', () => ({ projects: [{ id: 'p-0001', name: PROJECT }, { id: 'p-0002', name: 'Warehouse' }] }))
on('get', '/api/settings/ado/area-paths', () => ({ areaPaths: ['Storefront', 'Storefront\\Checkout', 'Storefront\\Catalog', 'Storefront\\Accounts', 'Storefront\\Returns'] }))
on('get', '/api/settings/ado/work-item-types', () => ({ workItemTypes: ['Epic', 'Feature', 'User Story', 'Bug', 'Task'] }))
on('get', '/api/settings/ado/repositories', () => ({ repositories: [REPO, 'storefront-api', 'catalog-service'] }))
on('get', '/api/settings/ado/branches', () => ({ branches: ['main', 'release/2024.11', 'feature/checkout-v2'] }))
on('get', '/api/settings/ado/test-plans', () => ({ plans: TEST_PLANS }))
on('get', '/api/settings/ado/test-suites', ({ params }) => ({ suites: TEST_SUITES[num(params.planId)] ?? [] }))

on('get', '/api/diagnostics', () => ({
  activeProvider: db.provider, adoPatPresent: true, anthropicKeyPresent: true, azureOpenAiConfigured: true, ollamaConfigured: true,
  claudeCliAvailable: true, claudeCliVersion: '2.0.14 (demo)', copilotCliAvailable: true, copilotCliVersion: '0.0.339 (demo)',
  cursorCliAvailable: false, cursorCliVersion: null,
}))
on('get', '/api/diagnostics/workitem/:id', ({ m }) => {
  const wi = workItem(num(m[1]))
  if (!wi) throw new HttpError(404, { title: `Work item ${m[1]} not found in the demo project` })
  return wi
})
on('get', '/api/diagnostics/llm', () => ({ provider: db.provider, reply: 'pong (demo mode: no model was called)' }))

const CLAUDE = { available: true, loggedIn: true, authMethod: 'subscription', email: DEMO_USER, orgName: 'Contoso Outdoor (demo)', subscriptionType: 'pro', error: null }
on('get', '/api/claude-auth/status', () => CLAUDE)
on('post', '/api/claude-auth/login/start', () => ({ loginId: 'demo-login', url: 'https://login.example.com/demo' }))
on('post', '/api/claude-auth/login/complete', () => { CLAUDE.loggedIn = true; return { success: true, status: CLAUDE } })
on('post', '/api/claude-auth/logout', () => { CLAUDE.loggedIn = false; return CLAUDE })

// ── Shared pickers ───────────────────────────────────────────────────────────
on('get', '/api/author-tests/plans', () => TEST_PLANS)
on('get', '/api/author-tests/plans/:id/suites', ({ m }) => (TEST_SUITES[num(m[1])] ?? []).map(s => ({ id: s.id, name: s.name })))
on('get', '/api/author-tests/search', ({ params }) => {
  const q = String(params.q ?? '').toLowerCase().replace(/^#/, '')
  return WORK_ITEMS.filter(w => String(w.id).includes(q) || w.title.toLowerCase().includes(q)).map(w => ({ id: w.id, title: w.title, workItemType: w.workItemType, state: w.state }))
})
on('post', '/api/author-tests/plans/:id/rescan', () => ({ scanId: newId(), caseCount: 64, scannedAt: new Date().toISOString() }))
on('get', '/api/author-tests/plans/:id/scan-status', () => ({ scanId: 3, caseCount: 64, scannedAt: new Date(Date.now() - 86_400_000).toISOString() }))

// ── Author Tests / Find Bugs (shared session surface) ────────────────────────
for (const base of ['author-tests', 'find-bugs']) {
  const mod = MODULE_BASE[base]
  on('get', `/api/${base}/sessions/detail/:id`, ({ m }) => session(mod, m[1]))
  on('get', `/api/${base}/sessions/:pid`, ({ params }) => page(db.sessions[mod], params))
  on('patch', `/api/${base}/drafts/:id`, ({ m, body }) => { Object.assign(draft(mod, m[1]).d, body); return {} })
  on('post', `/api/${base}/sessions/:id/approve-all`, ({ m }) => {
    for (const d of session(mod, m[1]).drafts) if (d.status === 'Draft') d.status = 'Approved'
    return {}
  })
  on('post', `/api/${base}/sessions/:id/cancel`, ({ m }) => { R.cancelSession(mod, session(mod, m[1])); return {} })
  on('patch', `/api/${base}/sessions/:id/analysis`, ({ m, body }) => { session(mod, m[1]).analysisJson = JSON.stringify(body); return {} })
}

on('post', '/api/author-tests/:pid/start', ({ body }) => {
  const s = newSession('author-tests', num(body.workItemId), { additionalContext: (body.additionalContext as string) ?? null })
  R.runAuthorTests(s, body.autoHandoff !== false)
  return { sessionId: s.id }
})
on('post', '/api/author-tests/sessions/:id/run-tester', ({ m }) => { R.runAuthorTester(session('author-tests', m[1])); return {} })
on('post', '/api/author-tests/sessions/:id/rerun-analyst', ({ m, body }) => { R.rerunAuthorAnalyst(session('author-tests', m[1]), String(body.feedback ?? '')); return {} })
on('post', '/api/author-tests/sessions/:id/refine-tester', ({ m, body }) => {
  const per = (body.perTest ?? []) as { draftId: number; remove?: boolean }[]
  R.refineAuthorTester(session('author-tests', m[1]), per.filter(p => p.remove).map(p => p.draftId), String(body.overallFeedback ?? ''))
  return {}
})
on('post', '/api/author-tests/sessions/:id/push', ({ m }) => { R.pushAuthor(session('author-tests', m[1])); return {} })
on('post', '/api/author-tests/drafts/:id/push', ({ m }) => {
  const { d } = draft('author-tests', m[1])
  Object.assign(d, { status: 'Pushed', adoTestCaseId: 2400 + num(m[1]) % 500 })
  return {}
})
on('put', '/api/author-tests/sessions/:id/code-behavior', ({ m, body }) => {
  const s = session('author-tests', m[1])
  s.codeBehaviorJson = JSON.stringify(body.items ?? [])
  return s
})

on('post', '/api/find-bugs/:pid/start', ({ body }) => {
  const s = newSession('find-bugs', num(body.workItemId))
  R.runFindBugs(s)
  return { sessionId: s.id }
})
on('get', '/api/find-bugs/sessions/:id/linked-refs', ({ m }) => {
  const s = session('find-bugs', m[1])
  const n = (s.workItemId ?? 1000) % 100
  return {
    pullRequestIds: [String(340 + n)], commitShas: [`a1b2c3${n}d4e5f`],
    changes: [
      { kind: 'pr', id: String(340 + n), title: `${s.workItemTitle} (#${s.workItemId})`, url: `https://dev.azure.com/${ORG}/${PROJECT}/_git/${REPO}/pullrequest/${340 + n}` },
      { kind: 'commit', id: `a1b2c3${n}d4e5f`, title: 'Address review comments', url: `https://dev.azure.com/${ORG}/${PROJECT}/_git/${REPO}/commit/a1b2c3${n}d4e5f` },
    ],
  }
})
on('get', '/api/find-bugs/sessions/:id/test-cases', ({ m }) => {
  const s = session('find-bugs', m[1])
  return contentFor(s.workItemId as number).cases.map((c, i) => ({
    key: `${i % 3 === 0 ? 'plan' : 'draft'}|${c.title}`, title: c.title, preconditions: c.preconditions, source: i % 3 === 0 ? 'plan' : 'draft',
    adoTestCaseId: i % 3 === 0 ? 2101 + i : null, steps: c.steps,
  }))
})
on('post', '/api/find-bugs/sessions/:id/run', ({ m, body }) => { R.runBugWriter(session('find-bugs', m[1]), String(body.actualBehavior ?? '')); return {} })
on('post', '/api/find-bugs/sessions/:id/push', ({ m }) => { R.pushBugs(session('find-bugs', m[1])); return {} })
on('post', '/api/find-bugs/sessions/:id/bug-from-verdict', ({ m, body }) => {
  const s = session('find-bugs', m[1])
  const steps = (body.steps ?? []) as { action: string; expected: string; actual?: string }[]
  const [d] = bugDrafts(s.id, [{
    title: `${body.testCase} fails`, severity: 'High', preconditions: 'From the code verification verdict.',
    repro: steps.map(x => x.action), expected: steps[steps.length - 1]?.expected ?? '', actual: String(body.evidence ?? ''), fix: String(body.reasoning ?? ''),
  }], () => 'Draft')
  s.drafts = [...s.drafts, d] as never
  if (s.status === 'AwaitingActual') s.status = 'Drafted'
  return {}
})

// ── Batches (Epic runs) ──────────────────────────────────────────────────────
on('get', '/api/batches/children-expand', ({ params }) => {
  const parent = workItem(num(params.parentWorkItemId))
  if (!parent) throw new HttpError(404, { title: 'Work item not found in the demo project' })
  const children = WORK_ITEMS.filter(w => w.parentId === parent.id).map(w => ({ id: w.id, title: w.title, workItemType: w.workItemType, state: w.state }))
  return { parentWorkItemId: parent.id, parentTitle: parent.title, children, truncated: false }
})
on('post', '/api/batches/:module/:pid/start', ({ m, body }) => {
  const mod = m[1] as ModuleKey
  const ids = (body.workItemIds ?? []) as number[]
  const sessions = ids.map(id => newSession(mod, id))
  const parent = workItem(num(body.parentWorkItemId))
  const b = {
    id: Math.max(0, ...db.batches.map(x => x.id)) + 1, module: mod, parentWorkItemId: parent?.id ?? null, title: parent?.title ?? `${ids.length} tickets`,
    mode: (body.mode as string) ?? 'auto', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), derivedStatus: 'Running',
    children: sessions.map(s => ({ sessionId: s.id, workItemId: s.workItemId as number, workItemTitle: s.workItemTitle ?? '', status: s.status, currentActivity: null, errorMessage: null, count: 0 })),
  }
  db.batches.unshift(b)
  R.startBatchRun(mod, sessions)
  return { batchId: b.id, sessionIds: sessions.map(s => s.id), skipped: [] }
})
on('get', '/api/batches/detail/:id', ({ m }) => {
  const b = db.batches.find(x => x.id === num(m[1]))
  if (!b) throw new HttpError(404, { title: 'Batch not found' })
  return refreshBatch(b)
})
on('post', '/api/batches/:id/cancel', ({ m }) => {
  const b = db.batches.find(x => x.id === num(m[1]))
  for (const c of b?.children ?? []) {
    const s = findSession(b!.module as ModuleKey, c.sessionId)
    if (s && ['Queued', 'Analyzing', 'Drafting', 'Verifying'].includes(s.status)) R.cancelSession(b!.module as ModuleKey, s)
  }
  return {}
})
on('get', '/api/batches/:pid', ({ params }) => {
  const items = db.batches.map(b => {
    const d = refreshBatch(b)
    return { id: d.id, module: d.module, parentWorkItemId: d.parentWorkItemId, title: d.title, mode: d.mode, createdAt: d.createdAt, childCount: d.children.length,
      doneCount: d.children.filter(c => ['Done', 'Drafted', 'AwaitingTester', 'AwaitingActual'].includes(c.status)).length,
      failedCount: d.children.filter(c => c.status === 'Failed').length,
      runningCount: d.children.filter(c => ['Queued', 'Analyzing', 'Drafting', 'Verifying', 'Pushing'].includes(c.status)).length, derivedStatus: d.derivedStatus }
  })
  return page(items, params)
})

// ── Knowledgebase ────────────────────────────────────────────────────────────
on('get', '/api/knowledgebase/:pid/search', ({ params }) => {
  const words = String(params.q ?? '').toLowerCase().split(/\s+/).filter(Boolean)
  return db.docs
    .map(d => ({ d, score: words.reduce((n, w) => n + (d.body.toLowerCase().includes(w) || d.fileName.includes(w) ? 1 : 0), 0) }))
    .filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, num(params.k ?? 8))
    .map(({ d, score }) => ({ documentId: d.id, fileName: d.folderPath ? `${d.folderPath}/${d.fileName}` : d.fileName, content: d.body, score: Math.round((score / Math.max(words.length, 1)) * 100) / 100 }))
})
on('post', '/api/knowledgebase/:pid/folder', ({ body }) => {
  const items = (Array.isArray(body) ? body : []) as unknown as { folderPath: string; fileName: string; content: string }[]
  const uploaded = items.map(i => {
    const d = { id: newId(), fileName: i.fileName, folderPath: i.folderPath || null, chunkCount: Math.max(1, Math.ceil(i.content.length / 1500)), sizeBytes: i.content.length, uploadedAt: new Date().toISOString(), body: i.content.slice(0, 400) }
    db.docs.push(d)
    return { id: d.id, fileName: d.fileName }
  })
  return { uploaded, failed: [] }
})
on('delete', '/api/knowledgebase/:pid/folder', ({ params }) => {
  const p = String(params.path ?? '')
  const before = db.docs.length
  db.docs = db.docs.filter(d => !(p === '' ? !d.folderPath : (d.folderPath === p || d.folderPath?.startsWith(`${p}/`))))
  return { deleted: before - db.docs.length }
})
on('delete', '/api/knowledgebase/doc/:id', ({ m }) => { db.docs = db.docs.filter(d => d.id !== num(m[1])); return {} })
on('get', '/api/knowledgebase/:pid', () => db.docs.map(d => omit(d, 'body')))
on('post', '/api/knowledgebase/:pid', ({ config }) => {
  const form = config.data
  if (form instanceof FormData) {
    for (const v of form.values()) {
      if (v instanceof File) db.docs.push({ id: newId(), fileName: v.name, folderPath: null, chunkCount: Math.max(1, Math.ceil(v.size / 1500)), sizeBytes: v.size, uploadedAt: new Date().toISOString(), body: `Uploaded in the demo: ${v.name}` })
    }
  }
  return {}
})

// ── Reports ──────────────────────────────────────────────────────────────────
on('get', '/api/reports/:pid', () => db.reports)
on('post', '/api/reports/:pid/generate', ({ body }) => {
  const r: Report = {
    id: Math.max(0, ...db.reports.map(x => x.id)) + 1, projectId: 1, fromUtc: String(body.fromUtc), toUtc: String(body.toUtc),
    boards: ((body.boards ?? []) as string[]).join(';') || 'Storefront', ticketCount: 0, status: 'Generating', htmlPath: null, errorMessage: null,
    createdAt: new Date().toISOString(), title: 'Storefront QA — custom range', trigger: 'Manual', theme: (body.theme as Report['theme']) ?? 'Executive', eventLogJson: '[]',
  }
  db.reports.unshift(r)
  R.playReport(r)
  return {}
})

// ── QA Loop ──────────────────────────────────────────────────────────────────
const QL = (id: unknown) => session('qa-loop', id)
on('get', '/api/qaloop/frontend-modules', () => AUTOMATION_UNITS.map(u => ({ moduleName: u.displayName, routePath: u.routePath, componentPath: `${u.frontendPath}/index.tsx`, url: `https://shop.example.com${u.routePath}` })))
on('get', '/api/qaloop/automation-units', () => AUTOMATION_UNITS)
on('get', '/api/qaloop/automation-git-status', () => ({
  productMode: true, automationRoot: 'automation/', repoRoot: REPO, changedUnderAutomation: ['automation/checkout/promo-codes.endpoint.spec.ts', 'automation/checkout/promo-codes.contract.spec.ts'],
  hint: 'Commit these files on a branch and open a pull request — pushing test cases does not run CI.', automationPipelineUrl: CONFIG['qaloop.automation_pipeline_url'] as string,
  currentBranch: 'qa/checkout-promo-specs', baseBranch: 'main', commitsAheadOfBase: ['Add promo code API specs'], prDraftReminder: 'Open a draft pull request when the specs pass locally.',
}))
on('post', '/api/qaloop/automation-git-sync', () => ({ ok: true, message: 'Already up to date with origin/main (demo).', status: { productMode: true, changedUnderAutomation: [], hint: 'Nothing to commit.', currentBranch: 'qa/checkout-promo-specs', baseBranch: 'main', commitsAheadOfBase: [] } }))
on('get', '/api/qaloop/:pid/frs-modules', () => AUTOMATION_UNITS.map(u => u.slug))
on('post', '/api/qaloop/:pid/scan/start', ({ body }) => {
  const unit = AUTOMATION_UNITS.find(u => u.slug === body.module || u.displayName === body.module)
  const module = unit?.slug ?? String(body.module ?? 'checkout').toLowerCase()
  const s = newSession('qa-loop', num(body.workItemId ?? 1012), {
    module, testPlanId: num(body.testPlanId) || 5001, testSuiteId: num(body.testSuiteId) || null, hasUiPhase: !!body.hasUiPhase, uiStatus: null,
    additionalContext: (body.additionalContext as string) ?? null, frsSlug: null,
  } as Partial<AnySession>)
  R.runQaLoopScan(s)
  return { sessionId: s.id, existingSessionId: null }
})
on('get', '/api/qaloop/sessions/detail/:id', ({ m }) => QL(m[1]))
on('get', '/api/qaloop/sessions/:pid', ({ params }) => page(db.sessions['qa-loop'].map(s => ({ ...s, draftCount: s.drafts.length })), params))
on('patch', '/api/qaloop/sessions/:id/analysis', ({ m, body }) => { QL(m[1]).analysisJson = JSON.stringify({ Module: body.module, Rows: body.rows }); return {} })
on('post', '/api/qaloop/sessions/:id/generate-drafts', ({ m }) => { R.generateQaLoopDrafts(QL(m[1])); return {} })
on('post', '/api/qaloop/sessions/:id/rerun-analyze', ({ m }) => { R.runQaLoopScan(QL(m[1])); return {} })
on('post', '/api/qaloop/sessions/:id/refine-drafts', ({ m, body }) => {
  const s = QL(m[1])
  const remove = new Set(((body.perDraft ?? []) as { draftId: number; remove?: boolean }[]).filter(p => p.remove).map(p => p.draftId))
  s.drafts = s.drafts.filter(d => !remove.has(d.id)) as never
  return {}
})
on('post', '/api/qaloop/sessions/:id/refine-ui-cases', ({ m }) => { R.uiStep(QL(m[1]), 'author'); return {} })
on('patch', '/api/qaloop/drafts/:id', ({ m, body }) => { const { d } = draft('qa-loop', m[1]); Object.assign(d, body); return d })
on('post', '/api/qaloop/drafts/:id/push', ({ m }) => {
  const { d } = draft('qa-loop', m[1])
  const id = 2400 + num(m[1]) % 500
  Object.assign(d, { status: 'Pushed', adoTestCaseId: id, title: String(d.title).replace(/^\[[^\]]+\]/, `[${id}]`) })
  return d
})
on('post', '/api/qaloop/sessions/:id/approve-all', ({ m }) => { for (const d of QL(m[1]).drafts) if (d.status === 'Draft') d.status = 'Approved'; return {} })
on('patch', '/api/qaloop/sessions/:id/plan', ({ m, body }) => Object.assign(QL(m[1]), body))
on('post', '/api/qaloop/sessions/:id/plan-map', ({ m }) => ({ map: { suites: [{ suiteId: 5012, unit: 'checkout' }] }, ambiguousCount: 0, session: QL(m[1]) }))
on('post', '/api/qaloop/sessions/:id/plan-import', ({ m }) => {
  const s = QL(m[1])
  const meta = { thinImproved: 2, richLinked: 3, gapsCreated: 2, selectedUnit: s.module ?? 'checkout' }
  s.planImportMetaJson = JSON.stringify(meta)
  return { meta, session: s }
})
on('post', '/api/qaloop/sessions/:id/push', ({ m, body }) => { R.pushQaLoop(QL(m[1]), body.lane === 'ui' ? 'ui' : 'api'); return {} })
on('post', '/api/qaloop/sessions/:id/cancel', ({ m }) => { R.cancelSession('qa-loop', QL(m[1])); return {} })
on('delete', '/api/qaloop/sessions/:id', ({ m }) => { db.sessions['qa-loop'] = db.sessions['qa-loop'].filter(s => s.id !== num(m[1])); return {} })
on('post', '/api/qaloop/sessions/:id/author-ui-cases', ({ m }) => { R.uiStep(QL(m[1]), 'author'); return {} })
on('post', '/api/qaloop/sessions/:id/generate-ui-scripts', ({ m }) => { R.uiStep(QL(m[1]), 'scripts'); return {} })
on('post', '/api/qaloop/sessions/:id/heal-specs', ({ m }) => { R.uiStep(QL(m[1]), 'heal'); return {} })
on('patch', '/api/qaloop/sessions/:id/ui-suite', ({ m, body }) => { QL(m[1]).uiTestSuiteId = (body.suiteId as number) ?? null; return {} })
on('post', '/api/qaloop/sessions/:id/rerun-ui-analysis', ({ m }) => { R.uiStep(QL(m[1]), 'analyze'); return {} })
on('patch', '/api/qaloop/sessions/:id/ui-analysis', ({ m, body }) => { QL(m[1]).uiAnalysisJson = JSON.stringify(body); return {} })
on('post', '/api/qaloop/sessions/:id/run-ui-scripts', ({ m }) => { R.uiStep(QL(m[1]), 'run'); return {} })
on('post', '/api/qaloop/sessions/:id/explain-failure', ({ body }) => ({
  draftId: num(body.draftId),
  explanation: 'The "Save" button moved into a sticky footer, so the locator getByRole("button", { name: "Save" }) now matches two elements. Scope it to the dialog: page.getByRole("dialog").getByRole("button", { name: "Save" }).',
}))

// ── QA Loop pipelines ────────────────────────────────────────────────────────
on('get', '/api/qaloop/pipelines/:pid', () => ({ total: db.watches.length, items: db.watches }))
on('post', '/api/qaloop/pipelines/:pid', ({ body }) => {
  const w = { id: newId(), projectId: 1, adoPipelineId: num(body.adoPipelineId), adoPipelineName: String(body.adoPipelineName), module: String(body.module), lastSeenBuildId: null, lastPollAt: null, lastPollError: null, enabled: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
  db.watches.push(w)
  return w
})
on('patch', '/api/qaloop/pipelines/:id', ({ m, body }) => Object.assign(db.watches.find(w => w.id === num(m[1])) ?? {}, body, { updatedAt: new Date().toISOString() }))
on('delete', '/api/qaloop/pipelines/:id', ({ m }) => { db.watches = db.watches.filter(w => w.id !== num(m[1])); return {} })
on('post', '/api/qaloop/pipelines/:id/run-latest', ({ m }) => {
  const w = db.watches.find(x => x.id === num(m[1]))
  const r = startQaRun({ moduleFilter: w?.module, profile: 'qa' }, 'pipeline')
  if (w) { w.lastSeenBuildId = (w.lastSeenBuildId ?? 900) + 1; w.lastPollAt = new Date().toISOString() }
  return { runId: r.id, buildId: w?.lastSeenBuildId ?? undefined }
})
on('post', '/api/qaloop/pipelines/:id/skip-to-latest', ({ m }) => {
  const w = db.watches.find(x => x.id === num(m[1]))
  if (w) { w.lastSeenBuildId = (w.lastSeenBuildId ?? 900) + 1; w.lastPollAt = new Date().toISOString() }
  return { buildId: w?.lastSeenBuildId ?? undefined }
})

// ── QA runs ──────────────────────────────────────────────────────────────────
function startQaRun(body: Record<string, unknown>, trigger = 'manual'): TestRunDetail {
  const id = Math.max(0, ...db.runs.map(x => x.id)) + 1
  const now = new Date().toISOString()
  const r: TestRunDetail = {
    id, projectId: 1, module: (body.moduleFilter as string) || null, levelFilter: (body.levelFilter as string) || null, profile: String(body.profile ?? 'qa'),
    triggerSource: trigger, status: 'Queued', passed: 0, failed: 0, skipped: 0, durationMs: 0, adoTestRunId: 7700 + id, errorMessage: null,
    startedAt: null, finishedAt: null, createdAt: now, activityEnabled: true, tagFilter: (body.tagFilter as string) || null, testPlanId: 5001, testSuiteId: 5012,
    triggerPipelineId: null, triggerBuildId: null, triggerCommitSha: null, impactAnalysisJson: null, junitPath: null, reportPath: `runs/${id}/report/index.html`, eventLogJson: '[]', failures: [],
  }
  db.runs.unshift(r)
  seedChannel(`/api/qaloop/runs/${id}/stream`, [])
  R.playQaRun(r)
  return r
}
on('get', '/api/qaloop/runs/facets', () => ({ modules: AUTOMATION_UNITS.map(u => u.slug), levels: ['Contract', 'Endpoint', 'Workflow', 'Ui'], profiles: ['qa', 'staging'], tags: ['@smoke', '@regression', '@critical', '@ui'], defaultProfile: 'qa', adoBaseUrl: `https://dev.azure.com/${ORG}/${PROJECT}` }))
on('post', '/api/qaloop/runs/start', ({ body }) => ({ runId: startQaRun(body).id }))
on('post', '/api/qaloop/runs/preview-impact', () => ({ impactedDraftIds: [301, 302, 303], reasoning: 'The change touches PromoService and OrderService, which the three checkout specs exercise.', confidence: 'high' }))
on('get', '/api/qaloop/runs/detail/:id', ({ m }) => {
  const r = db.runs.find(x => x.id === num(m[1]))
  if (!r) throw new HttpError(404, { title: 'Run not found' })
  return r
})
on('get', '/api/qaloop/runs/:id/impact', ({ m }) => {
  const r = db.runs.find(x => x.id === num(m[1]))
  if (!r || r.triggerSource !== 'pipeline') return { hasImpact: false, skippedReason: 'Manual runs select tests directly; impact analysis applies to pipeline-triggered runs.' }
  return {
    hasImpact: true, confidence: 'high', fallback: false, impactedCount: 3,
    reasoning: 'Commit "Re-check promo expiry when placing an order" changes PromoService.cs and OrderService.cs; the promo and place-order specs cover those paths.',
    trigger: { source: 'pipeline', buildId: r.triggerBuildId, commitSha: r.triggerCommitSha, pipelineId: r.triggerPipelineId },
    tests: SPEC_FILES.filter(s => s.module === 'checkout' && s.tc).slice(0, 3).map(s => ({ id: s.draft ?? 0, title: s.path.split('/').pop() ?? s.path, level: s.level, adoTestCaseId: s.tc })),
  }
})
on('post', '/api/qaloop/runs/:id/cancel', ({ m }) => {
  const r = db.runs.find(x => x.id === num(m[1]))
  if (r && ['Queued', 'Running'].includes(r.status)) { r.status = 'Cancelled'; r.finishedAt = new Date().toISOString() }
  return { cancelled: true }
})
on('delete', '/api/qaloop/runs/:id', ({ m }) => { db.runs = db.runs.filter(r => r.id !== num(m[1])); return {} })
on('post', '/api/qaloop/runs/:id/triage', ({ m }) => {
  const r = db.runs.find(x => x.id === num(m[1]))
  for (const f of r?.failures ?? []) if (f.classification === 'Unclassified') {
    Object.assign(f, { classification: 'RealBug', confidence: 'medium', reason: `${f.reason} — the element is rendered but covered by the cookie banner.`,
      bugDraftJson: JSON.stringify({ Title: 'Cookie banner covers the checkout button on small screens', Severity: 'Medium', ReproSteps: ['Open the cart at 375px width', 'Do not dismiss the banner'], Expected: 'Checkout button is clickable', Observations: ['Banner overlaps the button'] }) })
  }
  const failures = r?.failures ?? []
  return { triagedCount: failures.length, realBugCount: failures.filter(f => f.classification === 'RealBug').length, failures }
})
on('post', '/api/qaloop/runs/:id/file-bugs', ({ m, body }) => {
  const r = db.runs.find(x => x.id === num(m[1]))
  const ids = (body.failureIds ?? []) as number[]
  const bugIds: number[] = []
  for (const f of r?.failures ?? []) if (ids.includes(f.id)) { f.bugId = 3400 + (f.id % 100); bugIds.push(f.bugId) }
  return { filedCount: bugIds.length, bugIds }
})
on('get', '/api/qaloop/runs/:pid', ({ params }) => page(db.runs.map(r => omit(r, 'failures', 'eventLogJson', 'impactAnalysisJson')), params))

// ── Scripts Board ────────────────────────────────────────────────────────────
on('get', '/api/scripts-board/inventory', () => ({
  total: SPEC_FILES.length,
  items: SPEC_FILES.map(s => ({
    specFilePath: s.path, module: s.module, type: s.type, level: s.level, bucket: s.bucket, adoTestCaseId: s.tc, draftId: s.draft, tags: s.tags, reconcileState: s.state,
    meta: s.state === 'no_meta' ? null : { module: s.module, type: s.type, level: s.level, bucket: s.bucket ?? undefined, tcId: s.tc, draftId: s.draft, hash: 'c0ffee' },
  })),
}))
on('get', '/api/scripts-board/spec-content', ({ params }) => {
  const s = SPEC_FILES.find(x => x.path === params.path)
  return { specFilePath: String(params.path), code: specCode(String(params.path)), draftId: s?.draft ?? null, adoTestCaseId: s?.tc ?? null, reconcileState: s?.state ?? 'no_meta', meta: s ? { module: s.module, type: s.type, level: s.level, tcId: s.tc, draftId: s.draft } : null }
})
on('post', '/api/scripts-board/runs', ({ body }) => {
  const paths = ((body.specFilePaths as string[] | undefined)?.length ? body.specFilePaths as string[]
    : SPEC_FILES.filter(s => (!body.module || s.module === body.module) && (!body.level || s.level === body.level) && (!body.type || s.type === body.type)).map(s => s.path))
  const id = Math.max(0, ...db.sbRuns.map(x => x.id)) + 1
  const now = new Date().toISOString()
  const r: ScriptBoardRunDetail = {
    id, selectionSummary: `${paths.length} spec${paths.length === 1 ? '' : 's'}`, module: (body.module as string) ?? null, headed: !!body.headed, workers: (body.workers as number) ?? 2,
    profile: (body.profile as string) ?? 'qa', status: 'Queued', passed: 0, failed: 0, skipped: 0, durationMs: 0, reportPath: null, errorMessage: null,
    startedAt: null, finishedAt: null, createdAt: now, specFilePaths: paths, junitPath: null, eventLogJson: null,
  }
  db.sbRuns.unshift(r)
  seedChannel(`/api/scripts-board/runs/${id}/stream`, [])
  R.playScriptsRun(r)
  return { runId: id }
})
on('get', '/api/scripts-board/runs/:id', ({ m }) => {
  const r = db.sbRuns.find(x => x.id === num(m[1]))
  if (!r) throw new HttpError(404, { title: 'Run not found' })
  return r
})
on('post', '/api/scripts-board/runs/:id/cancel', ({ m }) => {
  const r = db.sbRuns.find(x => x.id === num(m[1]))
  if (r && ['Queued', 'Running'].includes(String(r.status))) { r.status = 'Cancelled'; r.finishedAt = new Date().toISOString() }
  return { cancelled: true }
})
on('get', '/api/scripts-board/runs', ({ params }) => page(db.sbRuns, params))

// ── Schema Explorer ──────────────────────────────────────────────────────────
const product = (): SchemaProduct => ({
  id: 1, name: 'Storefront', adoProject: PROJECT, adoRepository: REPO, defaultBranch: 'main', description: 'Contoso Outdoor web shop (sample)',
  createdAt: new Date(Date.now() - 40 * 86_400_000).toISOString(), updatedAt: new Date().toISOString(), latestScan: db.scans[0] ?? null,
})
const col = (name: string, dataType: string, pk = false, fk: [string, string] | null = null, nullable = false) =>
  ({ name, dataType, isPrimaryKey: pk, isNullable: nullable, isForeignKey: !!fk, referencesTable: fk?.[0] ?? null, referencesColumn: fk?.[1] ?? null })
const GRAPH: Omit<SchemaGraph, 'scanId'> = {
  services: [
    { id: 1, name: 'Orders', dbContextClass: 'OrdersDbContext', sourcePath: 'api/Orders/Data/OrdersDbContext.cs', tableCount: 5 },
    { id: 2, name: 'Catalog', dbContextClass: 'CatalogDbContext', sourcePath: 'api/Catalog/Data/CatalogDbContext.cs', tableCount: 4 },
    { id: 3, name: 'Customers', dbContextClass: 'CustomersDbContext', sourcePath: 'api/Customers/Data/CustomersDbContext.cs', tableCount: 3 },
  ],
  tables: [
    { id: 1, serviceId: 1, name: 'Orders', sqlSchema: 'sales', isKeyless: false, columns: [col('OrderId', 'int', true), col('CustomerId', 'int', false, ['Customers', 'CustomerId']), col('PlacedAt', 'datetime2'), col('Total', 'decimal(10,2)'), col('PromoCodeId', 'int', false, ['PromoCodes', 'PromoCodeId'], true)] },
    { id: 2, serviceId: 1, name: 'OrderLines', sqlSchema: 'sales', isKeyless: false, columns: [col('OrderLineId', 'int', true), col('OrderId', 'int', false, ['Orders', 'OrderId']), col('VariantId', 'int', false, ['Variants', 'VariantId']), col('Quantity', 'int'), col('UnitPrice', 'decimal(10,2)')] },
    { id: 3, serviceId: 1, name: 'PromoCodes', sqlSchema: 'sales', isKeyless: false, columns: [col('PromoCodeId', 'int', true), col('Code', 'nvarchar(32)'), col('PercentOff', 'int', false, null, true), col('ExpiresAt', 'datetime2')] },
    { id: 4, serviceId: 1, name: 'Returns', sqlSchema: 'sales', isKeyless: false, columns: [col('ReturnId', 'int', true), col('OrderId', 'int', false, ['Orders', 'OrderId']), col('Reason', 'nvarchar(200)'), col('LabelTracking', 'nvarchar(40)', false, null, true)] },
    { id: 5, serviceId: 1, name: 'Payments', sqlSchema: 'sales', isKeyless: false, columns: [col('PaymentId', 'int', true), col('OrderId', 'int', false, ['Orders', 'OrderId']), col('Method', 'nvarchar(20)'), col('Amount', 'decimal(10,2)')] },
    { id: 6, serviceId: 2, name: 'Products', sqlSchema: 'catalog', isKeyless: false, columns: [col('ProductId', 'int', true), col('Name', 'nvarchar(120)'), col('Brand', 'nvarchar(60)'), col('CategoryId', 'int', false, ['Categories', 'CategoryId'])] },
    { id: 7, serviceId: 2, name: 'Variants', sqlSchema: 'catalog', isKeyless: false, columns: [col('VariantId', 'int', true), col('ProductId', 'int', false, ['Products', 'ProductId']), col('Size', 'nvarchar(10)'), col('Colour', 'nvarchar(20)'), col('Stock', 'int')] },
    { id: 8, serviceId: 2, name: 'Categories', sqlSchema: 'catalog', isKeyless: false, columns: [col('CategoryId', 'int', true), col('Name', 'nvarchar(60)')] },
    { id: 9, serviceId: 2, name: 'StockAlerts', sqlSchema: 'catalog', isKeyless: false, columns: [col('AlertId', 'int', true), col('VariantId', 'int', false, ['Variants', 'VariantId']), col('Email', 'nvarchar(200)')] },
    { id: 10, serviceId: 3, name: 'Customers', sqlSchema: 'crm', isKeyless: false, columns: [col('CustomerId', 'int', true), col('Email', 'nvarchar(200)'), col('DisplayName', 'nvarchar(100)'), col('IsMember', 'bit')] },
    { id: 11, serviceId: 3, name: 'Addresses', sqlSchema: 'crm', isKeyless: false, columns: [col('AddressId', 'int', true), col('CustomerId', 'int', false, ['Customers', 'CustomerId']), col('PostalCode', 'nvarchar(12)'), col('IsDefault', 'bit')] },
    { id: 12, serviceId: 3, name: 'Wishlists', sqlSchema: 'crm', isKeyless: false, columns: [col('WishlistId', 'int', true), col('CustomerId', 'int', false, ['Customers', 'CustomerId']), col('ShareToken', 'nvarchar(40)', false, null, true)] },
  ],
  relations: [
    [1, 10, 'CustomerId'], [1, 3, 'PromoCodeId'], [2, 1, 'OrderId'], [2, 7, 'VariantId'], [4, 1, 'OrderId'], [5, 1, 'OrderId'],
    [7, 6, 'ProductId'], [6, 8, 'CategoryId'], [9, 7, 'VariantId'], [11, 10, 'CustomerId'], [12, 10, 'CustomerId'],
  ].map(([s, t, c], i) => ({ id: i + 1, sourceTableId: s as number, targetTableId: t as number, sourceColumn: c as string, kind: 'ManyToOne' })),
}
const ENTITIES = [
  { id: 1, key: 'order', displayName: 'Order', rootTableName: 'Orders', idColumn: 'OrderId', scopeColumn: null, displayColumns: ['PlacedAt', 'Total'], confidence: 0.96, source: 'inferred', isEnabled: true },
  { id: 2, key: 'customer', displayName: 'Customer', rootTableName: 'Customers', idColumn: 'CustomerId', scopeColumn: null, displayColumns: ['Email', 'DisplayName'], confidence: 0.94, source: 'inferred', isEnabled: true },
  { id: 3, key: 'product', displayName: 'Product', rootTableName: 'Products', idColumn: 'ProductId', scopeColumn: null, displayColumns: ['Name', 'Brand'], confidence: 0.91, source: 'inferred', isEnabled: true },
  { id: 4, key: 'return', displayName: 'Return', rootTableName: 'Returns', idColumn: 'ReturnId', scopeColumn: null, displayColumns: ['Reason'], confidence: 0.82, source: 'manual', isEnabled: true },
]
function trace(entityKey: string, id: string): TraceResult {
  const e = ENTITIES.find(x => x.key === entityKey) ?? ENTITIES[0]
  const t = (table: string, schema: string, service: string, direction: string, match: string | null, columns: string[], rows: Record<string, unknown>[]) =>
    ({ table, schema, service, direction, matchColumn: match, sql: `SELECT TOP 50 * FROM [${schema}].[${table}] WHERE [${match ?? e.idColumn}] = ${Number(id) || `'${id}'`}`, rowCount: rows.length, columns, rows, error: null })
  const root = e.key === 'order'
    ? t('Orders', 'sales', 'Orders', 'root', 'OrderId', ['OrderId', 'CustomerId', 'PlacedAt', 'Total', 'PromoCodeId'], [{ OrderId: Number(id) || 70412, CustomerId: 5108, PlacedAt: '2024-11-14 09:12', Total: 224.10, PromoCodeId: 12 }])
    : t(e.rootTableName ?? 'Customers', 'crm', 'Customers', 'root', e.idColumn, ['CustomerId', 'Email', 'DisplayName', 'IsMember'], [{ CustomerId: Number(id) || 5108, Email: 'sam.hiker@example.com', DisplayName: 'Sam Hiker', IsMember: true }])
  const linked = e.key === 'order'
    ? [t('OrderLines', 'sales', 'Orders', 'child', 'OrderId', ['OrderLineId', 'VariantId', 'Quantity', 'UnitPrice'], [{ OrderLineId: 1, VariantId: 3301, Quantity: 1, UnitPrice: 249 }]),
       t('Payments', 'sales', 'Orders', 'child', 'OrderId', ['PaymentId', 'Method', 'Amount'], [{ PaymentId: 9, Method: 'card', Amount: 224.10 }]),
       t('Customers', 'crm', 'Customers', 'parent', 'CustomerId', ['CustomerId', 'Email'], [{ CustomerId: 5108, Email: 'sam.hiker@example.com' }])]
    : [t('Addresses', 'crm', 'Customers', 'child', 'CustomerId', ['AddressId', 'PostalCode', 'IsDefault'], [{ AddressId: 1, PostalCode: '98101', IsDefault: true }])]
  return { entity: e.key, rootTable: root.table, idColumn: e.idColumn ?? 'Id', idValue: id, found: true, root, linked, linkedTableCount: linked.length, totalRows: linked.reduce((n, l) => n + l.rowCount, root.rowCount), truncated: null }
}
on('get', '/api/schema/product', () => product())
on('get', '/api/schema/products', () => ({ total: 1, items: [product()] }))
on('get', '/api/schema/products/:id', () => product())
on('post', '/api/schema/products', () => product())
on('patch', '/api/schema/products/:id', () => product())
on('delete', '/api/schema/products/:id', () => ({}))
on('get', '/api/schema/products/:id/scans', () => ({ total: db.scans.length, items: db.scans }))
on('post', '/api/schema/products/:id/scan', () => {
  const scan = { id: Math.max(0, ...db.scans.map(s => s.id)) + 1, productId: 1, status: 'Queued', phase: null, commitId: '7b2d4e1a', branch: 'main', serviceCount: 0, tableCount: 0, relationCount: 0, entityCount: 0, errorMessage: null, startedAt: null, completedAt: null, createdAt: new Date().toISOString() }
  db.scans.unshift(scan)
  seedChannel(`/api/schema/scans/${scan.id}/stream`, [])
  R.playSchemaScan(scan)
  return { scanId: scan.id }
})
on('get', '/api/schema/scans/:id/graph', ({ m }) => ({ scanId: num(m[1]), ...GRAPH }))
on('get', '/api/schema/scans/:id', ({ m }) => {
  const scan = db.scans.find(s => s.id === num(m[1]))
  if (!scan) throw new HttpError(404, { title: 'Scan not found' })
  return { scan, inventory: { commitId: scan.commitId, branch: 'main', totalFiles: 412, otherCount: 331, buckets: {
    dbContexts: GRAPH.services.map(s => s.sourcePath ?? ''), entityConfigs: GRAPH.tables.slice(0, 6).map(t => `api/${t.sqlSchema}/Config/${t.name}Configuration.cs`),
    migrations: ['api/Orders/Migrations/20241102_AddPromoCodes.cs'], sql: [], entities: GRAPH.tables.map(t => `api/Model/${t.name}.cs`), controllers: ['api/Orders/OrdersController.cs'], frontendApi: ['src/api/orders.ts'],
  } } }
})
on('get', '/api/schema/products/:id/entities', () => ({ total: ENTITIES.length, items: ENTITIES }))
on('get', '/api/schema/products/:id/connections', () => ({ items: db.connections }))
on('put', '/api/schema/products/:id/connections', ({ body }) => {
  const c = { environment: String(body.environment), server: String(body.server ?? ''), user: String(body.user ?? ''), database: String(body.database ?? '') }
  db.connections = [...db.connections.filter(x => x.environment !== c.environment), c]
  return c
})
on('delete', '/api/schema/products/:id/connections/:env', ({ m }) => { db.connections = db.connections.filter(c => c.environment !== decodeURIComponent(m[2])); return {} })
on('post', '/api/schema/products/:id/connections/test', () => ({ ok: true }))
on('post', '/api/schema/products/:id/trace', ({ body }) => trace(String(body.entityKey), String(body.id ?? '')))

// ── The adapter ──────────────────────────────────────────────────────────────
function parseBody(data: unknown): Record<string, unknown> {
  if (typeof data === 'string') { try { return JSON.parse(data) } catch { return {} as never } }
  return (data && typeof data === 'object' && !(data instanceof FormData) ? data : {}) as never
}

export const demoAdapter: AxiosAdapter = async (config) => {
  const method = (config.method ?? 'get').toLowerCase()
  const path = new URL(config.url ?? '', 'http://demo.local').pathname
  const params = { ...Object.fromEntries(new URL(config.url ?? '', 'http://demo.local').searchParams), ...(config.params ?? {}) }
  await new Promise(r => setTimeout(r, 120 + Math.random() * 180))
  const respond = (status: number, data: unknown): AxiosResponse => ({
    // Clone: React Query structurally shares results, so handing out live store objects would hide changes.
    data: data === undefined ? '' : JSON.parse(JSON.stringify(data)), status, statusText: status < 400 ? 'OK' : 'Error',
    headers: new AxiosHeaders({ 'content-type': 'application/json' }), config, request: {},
  })
  for (const [m, re, handler] of routes) {
    if (m !== method) continue
    const match = path.match(re)
    if (!match) continue
    try {
      return respond(200, handler({ params, body: parseBody(config.data), m: match, config }))
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500
      const body = e instanceof HttpError ? e.body : { title: 'Demo error', detail: String(e) }
      const res = respond(status, body)
      throw new AxiosError(`Request failed with status code ${status}`, AxiosError.ERR_BAD_REQUEST, config, {}, res)
    }
  }
  console.info(`[demo] no sample data for ${method.toUpperCase()} ${path}`)
  const res = respond(404, { title: 'Not available in the demo' })
  throw new AxiosError('Request failed with status code 404', AxiosError.ERR_BAD_REQUEST, config, {}, res)
}
