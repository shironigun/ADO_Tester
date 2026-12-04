// In-memory demo database. Seeded once from fixtures.ts when the demo starts; every write the demo
// adapter accepts (approve, push, start a run…) mutates these objects, so the UI reacts exactly as it
// would against the real backend — until the page is reloaded.

import type { ApiSessionDetail, ApiTestDraftDto, SurfaceRow } from '../api/qaLoop'
import type { BatchDetail } from '../api/batches'
import type { TestRunDetail, TestFailureDto } from '../api/qaRuns'
import type { PipelineWatchDto } from '../api/qaPipelines'
import type { ScriptBoardRunDetail } from '../api/scriptsBoard'
import type { Report } from '../api/reports'
import type { Doc } from '../api/knowledgebase'
import type { SchemaScan } from '../api/schema'
import {
  ago, contentFor, KB_DOCS, workItem, SPEC_FILES, type Case, type Bug,
} from './fixtures'
import { seedChannel, type DemoEvent } from './streams'

// ── Draft shapes as the backend returns them ─────────────────────────────────
export interface TestDraft {
  id: number; sessionId: number; title: string; preconditions: string; stepsJson: string
  status: 'Draft' | 'Approved' | 'Pushed' | 'Rejected'; sortOrder: number; adoTestCaseId: number | null
}
export interface BugDraft {
  id: number; sessionId: number; title: string; severity: Bug['severity']; preconditions: string
  reproStepsJson: string; expectedBehavior: string; actualBehavior: string; suggestedFix: string
  status: 'Draft' | 'Approved' | 'Pushed' | 'Rejected'; adoBugId: number | null
}

export type ModuleKey = 'author-tests' | 'find-bugs' | 'qa-loop'

// Sessions are stored per module; drafts are typed loosely because each module has its own shape.
export type AnySession = ApiSessionDetail & { createdAt: string; updatedAt: string }

let nextId = 9000
export const newId = () => ++nextId
let nextAdoId = 2400
export const newAdoId = () => ++nextAdoId

export const db = {
  sessions: { 'author-tests': [] as AnySession[], 'find-bugs': [] as AnySession[], 'qa-loop': [] as AnySession[] },
  batches: [] as BatchDetail[],
  runs: [] as TestRunDetail[],
  watches: [] as PipelineWatchDto[],
  sbRuns: [] as ScriptBoardRunDetail[],
  reports: [] as Report[],
  docs: [] as (Doc & { body: string })[],
  scans: [] as SchemaScan[],
  provider: 'ClaudeCli',
  connections: [
    { environment: 'QA', server: 'sql-qa.example.com', user: 'qa_reader', database: 'storefront_qa' },
    { environment: 'Staging', server: 'sql-staging.example.com', user: 'qa_reader', database: 'storefront_stg' },
  ],
}

export const streamPath = (module: ModuleKey, id: number) =>
  module === 'qa-loop' ? `/api/qaloop/sessions/${id}/stream` : `/api/${module}/sessions/${id}/stream`

export function findSession(module: ModuleKey, id: number): AnySession | undefined {
  return db.sessions[module].find(s => s.id === id)
}

export function persistLog(s: AnySession, events: DemoEvent[]): void {
  s.eventLogJson = JSON.stringify(events)
  s.updatedAt = new Date().toISOString()
}

// ── Builders ─────────────────────────────────────────────────────────────────
export function testDrafts(sessionId: number, cases: Case[], status: (i: number) => TestDraft['status']): TestDraft[] {
  return cases.map((c, i) => {
    const st = status(i)
    return {
      id: newId(), sessionId, title: c.title, preconditions: c.preconditions,
      stepsJson: JSON.stringify(c.steps), status: st, sortOrder: i,
      adoTestCaseId: st === 'Pushed' ? newAdoId() : null,
    }
  })
}

export function bugDrafts(sessionId: number, bugs: Bug[], status: (i: number) => BugDraft['status']): BugDraft[] {
  return bugs.map((b, i) => {
    const st = status(i)
    return {
      id: newId(), sessionId, title: b.title, severity: b.severity, preconditions: b.preconditions,
      reproStepsJson: JSON.stringify(b.repro), expectedBehavior: b.expected, actualBehavior: b.actual,
      suggestedFix: b.fix, status: st, adoBugId: st === 'Pushed' ? newAdoId() + 1000 : null,
    }
  })
}

export function verdictsFor(workItemId: number) {
  const c = contentFor(workItemId)
  return c.cases.map((tc, i) => {
    const failing = c.bugs.length > 0 && i === 1
    return {
      testCase: tc.title,
      status: failing ? 'fail' : i === c.cases.length - 1 && c.cases.length > 3 ? 'inconclusive' : 'pass',
      evidence: failing
        ? 'OrderService.place() charges the cart without re-checking PromoCode.expiresAt (src/api/Checkout/OrderService.cs:118).'
        : `Covered by ${c.kbFiles[0] ?? 'the code path'} and the linked change.`,
      reasoning: failing
        ? 'The code validates the code only when it is applied, so an expiry between apply and place is missed.'
        : 'The implementation matches the expected result for every step.',
      source: i % 3 === 0 ? 'plan' : 'draft',
      adoTestCaseId: i % 3 === 0 ? 2101 + i : undefined,
      failedStepIndex: failing ? tc.steps.length - 1 : null,
      steps: tc.steps.map((s, j) => ({
        ...s,
        status: failing && j === tc.steps.length - 1 ? 'fail' : 'pass',
        actual: failing && j === tc.steps.length - 1 ? 'Order placed with the expired discount' : undefined,
      })),
    }
  })
}

function baseSession(_module: ModuleKey, id: number, workItemId: number, status: string, daysAgo: number): AnySession {
  const wi = workItem(workItemId)
  return {
    id, projectId: 1, workItemId, workItemTitle: wi?.title ?? `Work item ${workItemId}`,
    status, currentActivity: null, analysisJson: null, errorMessage: null, eventLogJson: null,
    createdAt: ago(daysAgo, 3), updatedAt: ago(daysAgo, 2), drafts: [],
    module: null, activityEnabled: true, hasUiPhase: false,
  } as unknown as AnySession
}

// A finished run's narrative, timestamped back from the session's creation time.
function narrative(s: AnySession, lines: { phase: string | null; kind?: DemoEvent['kind']; level?: DemoEvent['level']; text: string; data?: Record<string, unknown> }[]): DemoEvent[] {
  const start = new Date(s.createdAt).getTime() / 1000
  return lines.map((l, i) => ({
    seq: i + 1, ts: start + i * 7, sessionKey: String(s.id), kind: l.kind ?? (l.phase ? 'phase' : 'system'),
    phase: l.phase, level: l.level ?? 'info', text: l.text, data: l.data ?? null,
  }))
}

function authorNarrative(s: AnySession, opts: { tester: boolean; failed?: string }): DemoEvent[] {
  const c = contentFor(s.workItemId as number)
  const wi = workItem(s.workItemId as number)
  const lines: Parameters<typeof narrative>[1] = [
    { phase: 'fetch', text: `Fetched #${s.workItemId} — ${s.workItemTitle}`, data: { type: wi?.workItemType ?? 'User Story' } },
    { phase: 'retrieve', text: `Retrieved ${c.kbFiles.length} knowledgebase documents`, level: 'success', data: { files: c.kbFiles } },
    { phase: 'discover', text: `Read ${c.codeBehavior.length} behaviours from the linked change` },
    { phase: 'analyst', text: 'Analyst started (ClaudeCli · sonnet)' },
    { phase: 'analyst', kind: 'stat', text: '', data: { chars: 2380, elapsed: 41 } },
    { phase: 'analyst', kind: 'system', level: 'success', text: 'Analysis ready' },
  ]
  if (opts.failed) {
    lines.push({ phase: 'tester', text: 'Tester started' }, { phase: 'tester', kind: 'error', level: 'error', text: opts.failed })
  } else if (opts.tester) {
    lines.push(
      { phase: 'tester', text: 'Tester started (ClaudeCli · sonnet)' },
      { phase: 'dedup', text: 'Compared with existing plan cases: 1 skipped, 1 flagged', data: {
        skipped: [{ title: 'Open the cart page', matchedTitle: 'Cart page loads', matchedAdoId: 2051 }],
        flagged: [{ title: c.cases[0]?.title ?? 'Main flow', matchedTitle: 'Checkout smoke test', matchedAdoId: 2052 }],
      } },
      { phase: 'tester', kind: 'result', level: 'success', text: `${c.cases.length} test cases drafted — waiting for human review` },
    )
  } else {
    lines.push({ phase: null, text: 'Paused for analysis review — run the Tester when ready' })
  }
  return narrative(s, lines)
}

// ── Seed ─────────────────────────────────────────────────────────────────────
function seedAuthor() {
  const mk = (id: number, wi: number, status: string, days: number, draftStatus: ((i: number) => TestDraft['status']) | null, extra?: Partial<AnySession>) => {
    const s = baseSession('author-tests', id, wi, status, days)
    const c = contentFor(wi)
    s.analysisJson = JSON.stringify(c.analysis)
    s.codeContext = c.codeBehavior.join('\n')
    s.codeBehaviorJson = JSON.stringify(c.codeBehavior.map((b, i) => ({ id: `b${i + 1}`, behavior: b, comment: '' })))
    if (draftStatus) s.drafts = testDrafts(id, c.cases, draftStatus) as never
    Object.assign(s, extra)
    s.eventLogJson = JSON.stringify(authorNarrative(s, { tester: !!draftStatus, failed: status === 'Failed' ? s.errorMessage ?? undefined : undefined }))
    seedChannel(streamPath('author-tests', id), JSON.parse(s.eventLogJson))
    db.sessions['author-tests'].push(s)
  }
  mk(48, 1012, 'Drafted', 0, i => (i === 0 ? 'Approved' : 'Draft'))
  mk(47, 1013, 'Drafted', 1, i => (i < 2 ? 'Approved' : i === 4 ? 'Rejected' : 'Draft'))
  mk(46, 1022, 'AwaitingTester', 1, null)
  mk(45, 1031, 'Done', 3, () => 'Pushed')
  mk(44, 1014, 'Done', 4, i => (i === 2 ? 'Rejected' : 'Pushed'))
  mk(43, 1016, 'Failed', 6, null, { errorMessage: 'The LLM provider timed out after 900 s. Try again, or switch to an API provider for large tickets.', analysisJson: JSON.stringify(contentFor(1016).analysis) })
  mk(42, 1021, 'Done', 9, () => 'Pushed')
  mk(41, 1032, 'Cancelled', 12, null, { analysisJson: null })
  db.sessions['author-tests'].sort((a, b) => b.id - a.id)
}

function seedBugs() {
  const mk = (id: number, wi: number, status: string, days: number, bugStatus: ((i: number) => BugDraft['status']) | null, extra?: Partial<AnySession>) => {
    const s = baseSession('find-bugs', id, wi, status, days)
    const c = contentFor(wi)
    s.analysisJson = JSON.stringify(c.analysis)
    if (bugStatus) {
      s.codeVerificationJson = JSON.stringify(verdictsFor(wi))
      s.actualBehavior = c.bugs[0]?.actual ?? ''
      s.drafts = bugDrafts(id, c.bugs, bugStatus) as never
    }
    Object.assign(s, extra)
    const lines: Parameters<typeof narrative>[1] = [
      { phase: 'fetch', text: `Fetched #${wi} — ${s.workItemTitle}`, data: { type: workItem(wi)?.workItemType ?? 'User Story' } },
      { phase: 'analyst', text: 'Analyst started (ClaudeCli · sonnet)' },
      { phase: 'analyst', kind: 'system', level: 'success', text: 'Analysis ready — add the observed behaviour to continue' },
    ]
    if (bugStatus) lines.push(
      { phase: 'code-verify', text: `Verifying ${c.cases.length} test cases against the linked change` },
      { phase: 'code-verify', kind: 'system', level: 'warn', text: '1 test case fails against the code' },
      { phase: 'bugwriter', text: 'Bug Writer started' },
      { phase: 'bugwriter', kind: 'result', level: 'success', text: `${c.bugs.length} bug reports drafted — waiting for human review` },
    )
    if (status === 'Done') lines.push({ phase: 'push', kind: 'result', level: 'success', text: 'Pushed approved bugs to Azure DevOps' })
    if (status === 'Failed') lines.push({ phase: 'code-verify', kind: 'error', level: 'error', text: s.errorMessage ?? 'Failed' })
    s.eventLogJson = JSON.stringify(narrative(s, lines))
    seedChannel(streamPath('find-bugs', id), JSON.parse(s.eventLogJson))
    db.sessions['find-bugs'].push(s)
  }
  mk(25, 1012, 'Drafted', 0, () => 'Draft')
  mk(24, 1022, 'Drafted', 2, () => 'Draft')
  mk(23, 1013, 'AwaitingActual', 2, null)
  mk(22, 1051, 'Done', 5, () => 'Pushed', { analysisJson: JSON.stringify(contentFor(1012).analysis) })
  mk(21, 1052, 'Failed', 8, null, { errorMessage: 'No linked pull request or commit found for #1052 — link the fix to the bug and retry.' })
  db.sessions['find-bugs'].sort((a, b) => b.id - a.id)
}

// QA Loop coverage matrix (wire shape is PascalCase, see api/qaLoop.ts).
export function surfaceRows(module: string): SurfaceRow[] {
  const base: [number, string][] = module === 'checkout'
    ? [[0, 'POST /api/cart/promo — request/response schema'], [0, 'GET /api/cart — totals shape'], [1, 'POST /api/cart/promo — expired code → 422'],
       [1, 'DELETE /api/cart/promo — removes discount'], [1, 'POST /api/orders — re-validates promo'], [2, 'Apply promo → pay → confirmation email'],
       [2, 'Guest checkout → receipt email'], [3, 'Cart page promo field'], [3, 'Payment step order summary']]
    : module === 'catalog'
      ? [[0, 'GET /api/products — list schema'], [1, 'GET /api/products?filter — remembers selection'], [1, 'POST /api/alerts — back-in-stock subscribe'],
         [2, 'Restock → one email per alert'], [3, 'Product page size picker']]
      : [[0, 'GET /api/account/addresses — schema'], [1, 'POST /api/account/addresses — limit 10'], [1, 'GET /api/orders?page — pagination'],
         [2, 'Save address at checkout → reuse'], [3, 'Address book page'], [3, 'Wishlist share dialog']]
  return base.map(([lvl, label], i) => ({
    Id: `${module}-${i + 1}`, Level: lvl, Label: label,
    Status: i % 3 === 1 ? 'covered' : 'gap', LinkedTestCaseId: i % 3 === 1 ? 2101 + i : null, Selected: i % 3 !== 1,
  }))
}

export function apiDrafts(sessionId: number, module: string, status: (i: number) => ApiTestDraftDto['status']): ApiTestDraftDto[] {
  return surfaceRows(module).filter(r => r.Level < 3 && r.Selected).map((r, i) => {
    const level = ['Contract', 'Endpoint', 'Workflow'][r.Level]
    const st = status(i)
    const spec = SPEC_FILES.find(f => f.module === module && f.level === level)
    return {
      id: newId(), sessionId, status: st, level, title: `[${st === 'Pushed' ? 2140 + i : '<tcId-pending>'}] ${r.Label}`,
      preconditions: 'API base https://api.example.com/storefront, test shopper token.',
      stepsJson: JSON.stringify([
        { action: `Call ${r.Label.split(' — ')[0]}`, expected: 'Responds with the documented status code' },
        { action: 'Validate the response body', expected: r.Label.split(' — ')[1] ?? 'Body matches the schema' },
      ]),
      specCode: spec ? null : null, specFilePath: spec?.path ?? null,
      adoTestCaseId: st === 'Pushed' ? 2140 + i : null, errorMessage: null,
      tags: [`@${module}`, level === 'Workflow' ? '@critical' : '@regression'], sourceRoutes: [`/api/${module}`],
      draftKind: 'api_case', bucket: i % 3 === 0 ? 'gap' : i % 3 === 1 ? 'thin' : 'rich',
    }
  })
}

export function uiDrafts(sessionId: number, kind: 'ui_case' | 'ui_script', status: (i: number) => ApiTestDraftDto['status']): ApiTestDraftDto[] {
  const titles = ['Save an address from the address book page', 'Set a different default address', 'Share a wishlist link and open it signed out']
  return titles.map((t, i) => ({
    id: newId(), sessionId, status: status(i), level: 'Ui', title: `[${status(i) === 'Pushed' ? 2160 + i : '<tcId-pending>'}] ${t}`,
    preconditions: 'Signed-in shopper on https://shop.example.com',
    stepsJson: JSON.stringify([{ action: 'Open My Account', expected: 'Account page loads' }, { action: t, expected: 'Success message is shown' }]),
    specCode: kind === 'ui_script' ? `import { test, expect } from '@playwright/test'\n\ntest('${t}', async ({ page }) => {\n  await page.goto('https://shop.example.com/account')\n  await expect(page.getByRole('heading', { name: 'My account' })).toBeVisible()\n})\n` : null,
    specFilePath: kind === 'ui_script' ? `automation/accounts/ui-${i + 1}.ui.spec.ts` : null,
    adoTestCaseId: status(i) === 'Pushed' ? 2160 + i : null, errorMessage: null,
    tags: ['@ui'], sourceRoutes: ['/account'], draftKind: kind, bucket: ['gap', 'thin', 'rich'][i],
  }))
}

export const UI_ANALYSIS = {
  features: [
    { id: 'F1', name: 'Address book', description: 'List, add, edit and delete saved addresses; choose a default.' },
    { id: 'F2', name: 'Wishlist sharing', description: 'Create a read-only link to a wishlist.' },
  ],
  flows: [
    { name: 'Add an address', trigger: 'My Account → Addresses → Add', steps: ['Fill the form', 'Save', 'See it in the list'], breaks: ['Invalid postal code', 'Limit of 10 reached'] },
    { name: 'Share a wishlist', trigger: 'Wishlist → Share', steps: ['Copy the link', 'Open it signed out'], breaks: ['Link revoked'] },
  ],
  screens: [
    { name: 'Addresses', route: '/account/addresses', components: ['AddressList', 'AddressForm'] },
    { name: 'Wishlist', route: '/account/wishlist', components: ['WishlistGrid', 'ShareDialog'] },
  ],
  mustTest: ['Default address badge', 'Postal code validation', 'Share link works signed out'],
  mustNotTest: ['Payment methods (covered by the Checkout unit)'],
  openQuestions: ['Should a revoked link show a 404 or a friendly page?'],
  authPermissionsSummary: 'Signed-in shoppers only; shared wishlists are public read-only.',
  tenantVariantsSummary: 'Same behaviour in the US and CA storefronts.',
}

function seedQaLoop() {
  const mk = (id: number, module: string, wi: number, status: string, days: number, extra: Partial<AnySession>) => {
    const s = baseSession('qa-loop', id, wi, status, days)
    Object.assign(s, {
      module, testPlanId: 5001, testSuiteId: 5012, frsSlug: module, additionalContext: null,
      analysisJson: JSON.stringify({ Module: module, Rows: surfaceRows(module) }),
      planImportMetaJson: JSON.stringify({ thinImproved: 3, richLinked: 4, gapsCreated: 2, selectedUnit: module }),
      suiteUnitMapJson: null, inventoryJson: null, discoveryJson: null, hasUiPhase: false, uiStatus: null,
      uiAnalysisJson: null, uiTestSuiteId: null, lastUiRunId: null, lastFeedback: null, generateContext: null,
    }, extra)
    const lines: Parameters<typeof narrative>[1] = [
      { phase: 'retrieve-kb', text: `Loaded the ${module} module brief and rules from the knowledgebase` },
      { phase: 'retrieve-kb', kind: 'system', text: 'Imported plan cases: 3 thin improved, 4 rich linked, 2 gaps created' },
      { phase: 'scan', text: `Scanned ${module === 'checkout' ? 38 : 24} source files under src/features/${module}` },
      { phase: 'analyze', text: 'Analyzer built the coverage matrix' },
      { phase: 'analyze', kind: 'system', level: 'success', text: `${surfaceRows(module).length} surfaces found — review coverage` },
    ]
    if (s.drafts.length) lines.push({ phase: 'tester', kind: 'result', level: 'success', text: `${s.drafts.length} drafts generated` })
    if (status === 'Done' || status === 'ApiDone') lines.push({ phase: 'push', kind: 'result', level: 'success', text: 'Pushed approved drafts to Test Plan #5001' })
    s.eventLogJson = JSON.stringify(narrative(s, lines))
    seedChannel(streamPath('qa-loop', id), JSON.parse(s.eventLogJson))
    db.sessions['qa-loop'].push(s)
  }
  mk(14, 'checkout', 1012, 'AwaitingReview', 0, {})
  mk(13, 'catalog', 1022, 'Drafted', 1, { drafts: apiDrafts(13, 'catalog', i => (i === 0 ? 'Approved' : 'Draft')) as never })
  mk(12, 'accounts', 1013, 'ApiDone', 2, {
    hasUiPhase: true, uiStatus: 'Drafted', uiAnalysisJson: JSON.stringify(UI_ANALYSIS), uiTestSuiteId: 5013,
    drafts: [
      ...apiDrafts(12, 'accounts', () => 'Pushed'),
      ...uiDrafts(12, 'ui_case', () => 'Approved'),
      ...uiDrafts(12, 'ui_script', i => (i === 2 ? 'Draft' : 'Approved')),
    ] as never,
  })
  mk(11, 'returns', 1031, 'Done', 6, { drafts: apiDrafts(11, 'accounts', () => 'Pushed') as never })
  db.sessions['qa-loop'].sort((a, b) => b.id - a.id)
}

// ── Derived batch status from child sessions ─────────────────────────────────
const IN_FLIGHT = ['Analyzing', 'Drafting', 'Pushing', 'Verifying', 'Queued']
export function refreshBatch(b: BatchDetail): BatchDetail {
  const mod = b.module as ModuleKey
  b.children = b.children.map(c => {
    const s = findSession(mod, c.sessionId)
    return s ? { ...c, status: s.status, currentActivity: s.currentActivity, errorMessage: s.errorMessage, count: s.drafts.length } : c
  })
  const running = b.children.some(c => IN_FLIGHT.includes(c.status))
  const failed = b.children.filter(c => c.status === 'Failed').length
  b.derivedStatus = running ? 'Running' : failed === b.children.length ? 'Failed' : failed ? 'PartiallyFailed' : 'Done'
  return b
}

function seedBatches() {
  const child = (mod: ModuleKey, id: number) => {
    const s = findSession(mod, id)!
    return { sessionId: id, workItemId: s.workItemId as number, workItemTitle: s.workItemTitle ?? '', status: s.status, currentActivity: null, errorMessage: s.errorMessage, count: s.drafts.length }
  }
  db.batches.push(refreshBatch({ id: 7, module: 'author-tests', parentWorkItemId: 1001, title: 'Checkout v2', mode: 'auto', createdAt: ago(4), updatedAt: ago(0, 2), derivedStatus: 'Done',
    children: [child('author-tests', 44), child('author-tests', 47), child('author-tests', 48)] }))
  db.batches.push(refreshBatch({ id: 8, module: 'find-bugs', parentWorkItemId: 1001, title: 'Checkout v2', mode: 'auto', createdAt: ago(2), updatedAt: ago(0, 5), derivedStatus: 'Done',
    children: [child('find-bugs', 25), child('find-bugs', 24)] }))
}

// ── QA runs, pipelines, scripts board, reports, KB, schema ───────────────────
function failure(runId: number, title: string, tc: number | null, cls: string, reason: string, bug?: Record<string, unknown>, bugId: number | null = null): TestFailureDto {
  return { id: newId(), runId, testTitle: title, adoTestCaseId: tc, classification: cls, confidence: cls === 'RealBug' ? 'high' : 'medium', reason, bugDraftJson: bug ? JSON.stringify(bug) : null, bugId }
}

export function runNarrative(run: TestRunDetail): DemoEvent[] {
  const start = new Date(run.startedAt ?? run.createdAt).getTime() / 1000
  const lines = [
    `Run #${run.id} queued (${run.triggerSource}, profile ${run.profile})`,
    `Selected tests: module=${run.module ?? 'all'} level=${run.levelFilter ?? 'all'}`,
    'npx playwright test --reporter=junit,html',
    `${run.passed} passed, ${run.failed} failed, ${run.skipped} skipped`,
  ]
  return lines.map((text, i) => ({ seq: i + 1, ts: start + i * 9, sessionKey: `run-${run.id}`, kind: i === 0 ? 'phase' : i === 3 ? 'result' : 'system', phase: 'run', level: i === 3 ? (run.failed ? 'warn' : 'success') : 'info', text, data: null }))
}

function seedRuns() {
  const mk = (id: number, module: string | null, level: string | null, trigger: string, status: TestRunDetail['status'], p: number, f: number, sk: number, days: number, failures: TestFailureDto[] = [], extra: Partial<TestRunDetail> = {}) => {
    const r: TestRunDetail = {
      id, projectId: 1, module, levelFilter: level, profile: 'qa', triggerSource: trigger, status, passed: p, failed: f, skipped: sk,
      durationMs: (p + f + sk) * 2300 + 4100, adoTestRunId: 7700 + id, errorMessage: null, startedAt: ago(days, 1), finishedAt: ago(days, 0.9), createdAt: ago(days, 1),
      activityEnabled: true, tagFilter: null, testPlanId: 5001, testSuiteId: 5012, triggerPipelineId: trigger === 'pipeline' ? 31 : null,
      triggerBuildId: trigger === 'pipeline' ? 880 + id : null, triggerCommitSha: trigger === 'pipeline' ? `9f${id}c2a7e41b` : null,
      impactAnalysisJson: null, junitPath: `runs/${id}/junit.xml`, reportPath: `runs/${id}/report/index.html`, eventLogJson: null, failures, ...extra,
    }
    r.eventLogJson = JSON.stringify(runNarrative(r))
    seedChannel(`/api/qaloop/runs/${id}/stream`, JSON.parse(r.eventLogJson))
    db.runs.push(r)
  }
  mk(112, 'checkout', null, 'pipeline', 'Failed', 21, 2, 1, 0, [
    failure(112, '[chromium] › checkout/promo-codes.endpoint.spec.ts:24 › promo › [2102] expired code returns 422', 2102, 'RealBug',
      'Expected 422 but got 200: the API accepted WINTER23, which expired yesterday.',
      { Title: 'Expired promo code accepted by POST /api/cart/promo', Severity: 'High', Preconditions: 'Code WINTER23 expired yesterday.', ReproSteps: ['POST /api/cart/promo { code: "WINTER23" }'], Expected: '422 with "code expired"', Observations: ['200 OK, discount applied'], FoundBy: 'QA Loop run #112', AutomatedTest: 'promo-codes.endpoint.spec.ts', AdoTestCaseId: 2102 }),
    failure(112, '[chromium] › checkout/guest-checkout.ui.spec.ts:40 › guest › receipt email arrives', 2104, 'Flaky',
      'Timed out after 30 s waiting for the email in the test inbox; passed on retry.'),
  ])
  mk(111, null, 'Endpoint', 'manual', 'Passed', 34, 0, 2, 1)
  mk(110, 'catalog', null, 'pipeline', 'Failed', 12, 1, 0, 2, [
    failure(110, '[chromium] › catalog/back-in-stock.workflow.spec.ts:18 › restock sends one email', 2112, 'RealBug',
      'Two emails were delivered for a single alert.', { Title: 'Duplicate back-in-stock emails', Severity: 'Medium', ReproSteps: ['Subscribe twice', 'Restock'], Expected: 'One email', Observations: ['Two emails'] }, 3412),
  ])
  mk(109, 'accounts', 'Ui', 'manual', 'Cancelled', 3, 0, 0, 3)
  mk(108, null, null, 'schedule', 'Passed', 58, 0, 3, 5)
  mk(107, 'returns', null, 'pipeline', 'Error', 0, 0, 0, 6, [], { errorMessage: 'Playwright could not reach https://shop-qa.example.com (DNS lookup failed).' })

  db.watches.push(
    { id: 31, projectId: 1, adoPipelineId: 31, adoPipelineName: 'storefront-web CI', module: 'checkout', lastSeenBuildId: 992, lastPollAt: ago(0, 0.2), lastPollError: null, enabled: true, createdAt: ago(30), updatedAt: ago(0, 0.2) },
    { id: 32, projectId: 1, adoPipelineId: 32, adoPipelineName: 'catalog-service CI', module: 'catalog', lastSeenBuildId: 990, lastPollAt: ago(0, 0.2), lastPollError: null, enabled: true, createdAt: ago(21), updatedAt: ago(0, 0.2) },
    { id: 33, projectId: 1, adoPipelineId: 33, adoPipelineName: 'returns-service nightly', module: 'returns', lastSeenBuildId: 412, lastPollAt: ago(1), lastPollError: 'Pipeline 33 returned 404 (it may have been renamed).', enabled: false, createdAt: ago(14), updatedAt: ago(1) },
  )
}

export function termLines(run: ScriptBoardRunDetail): string[] {
  const g = '\x1b[32m', r = '\x1b[31m', d = '\x1b[90m', x = '\x1b[0m'
  const lines = [`${d}$ npx playwright test ${run.specFilePaths.join(' ')} --workers=${run.workers ?? 2}${x}\r\n`, `\r\nRunning ${run.specFilePaths.length * 2} tests using ${run.workers ?? 2} workers\r\n\r\n`]
  run.specFilePaths.forEach((p, i) => {
    const failed = run.failed > 0 && i === 0
    lines.push(`  ${failed ? `${r}✘` : `${g}✓`}${x}  ${i * 2 + 1} [chromium] › ${p.replace('automation/', '')}:12 › main flow ${d}(${(1.2 + i * 0.4).toFixed(1)}s)${x}\r\n`)
    lines.push(`  ${g}✓${x}  ${i * 2 + 2} [chromium] › ${p.replace('automation/', '')}:28 › rejects bad input ${d}(${(0.6 + i * 0.2).toFixed(1)}s)${x}\r\n`)
  })
  lines.push(`\r\n  ${run.failed ? `${r}${run.failed} failed${x}\r\n  ` : ''}${g}${run.passed} passed${x} ${d}(${(run.durationMs / 1000).toFixed(1)}s)${x}\r\n`)
  return lines
}

function seedScriptsBoard() {
  const mk = (id: number, paths: string[], status: string, p: number, f: number, days: number, headed = false) => {
    const r: ScriptBoardRunDetail = {
      id, selectionSummary: `${paths.length} spec${paths.length === 1 ? '' : 's'}`, module: paths[0]?.split('/')[1] ?? null, headed, workers: 2, profile: 'qa',
      status, passed: p, failed: f, skipped: 0, durationMs: (p + f) * 1900, errorMessage: null, startedAt: ago(days, 2), finishedAt: ago(days, 1.95), createdAt: ago(days, 2),
      specFilePaths: paths, junitPath: `sb/${id}/junit.xml`, reportPath: `sb/${id}/report/index.html`, eventLogJson: null,
    }
    const term: DemoEvent[] = termLines(r).map((text, i) => ({ seq: i + 1, ts: Date.now() / 1000, sessionKey: `sb-${id}`, kind: 'term', phase: null, level: 'info', text, data: null }))
    term.push({ seq: term.length + 1, ts: Date.now() / 1000, sessionKey: `sb-${id}`, kind: 'system', phase: null, level: 'info', text: 'done', data: { terminal: true } })
    seedChannel(`/api/scripts-board/runs/${id}/stream`, term)
    db.sbRuns.push(r)
  }
  const checkout = SPEC_FILES.filter(s => s.module === 'checkout').map(s => s.path)
  mk(56, checkout.slice(0, 3), 'Failed', 5, 1, 0)
  mk(55, SPEC_FILES.filter(s => s.module === 'catalog').map(s => s.path), 'Passed', 8, 0, 1, true)
  mk(54, [SPEC_FILES[9].path, SPEC_FILES[10].path], 'Passed', 4, 0, 2)
  mk(53, [SPEC_FILES[12].path], 'Cancelled', 0, 0, 4)
}

function seedReports() {
  const mk = (id: number, days: number, theme: Report['theme'], count: number, trigger: string, status: Report['status'] = 'Done', err: string | null = null): Report => ({
    id, projectId: 1, fromUtc: ago(days + 7), toUtc: ago(days), boards: 'Storefront\\Checkout;Storefront\\Catalog', ticketCount: count, status,
    htmlPath: status === 'Done' ? `reports/${id}.html` : null, errorMessage: err, createdAt: ago(days), title: `Storefront QA — week ending ${new Date(ago(days)).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`,
    trigger, theme, eventLogJson: null,
  })
  db.reports.push(mk(19, 0, 'Executive', 42, 'Schedule'), mk(18, 7, 'Standup', 37, 'Schedule'), mk(17, 9, 'Branded', 12, 'Manual'), mk(16, 14, 'Executive', 51, 'Schedule'),
    mk(15, 16, 'Executive', 0, 'Manual', 'Failed', 'Area path "Storefront\\Payments" was not found in the project.'))
}

function seedKb() {
  KB_DOCS.forEach((d, i) => db.docs.push({ id: 600 + i, fileName: d.fileName, folderPath: d.folderPath, chunkCount: d.chunks, sizeBytes: d.size, uploadedAt: ago(20 - i), body: d.body }))
}

function seedSchema() {
  db.scans.push({ id: 4, productId: 1, status: 'Succeeded', phase: 'Infer', commitId: '3e1f9a0c', branch: 'main', serviceCount: 3, tableCount: 12, relationCount: 11, entityCount: 4, errorMessage: null, startedAt: ago(3), completedAt: ago(3), createdAt: ago(3) })
}

let seeded = false
export function seed(): void {
  if (seeded) return
  seeded = true
  seedAuthor(); seedBugs(); seedQaLoop(); seedBatches(); seedRuns(); seedScriptsBoard(); seedReports(); seedKb(); seedSchema()
}
