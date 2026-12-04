// Scripted agent runs for the demo. Each "start" / "run" / "push" the visitor clicks plays one of
// these scripts into the session's SSE channel at a watchable pace, mutating the in-memory store as
// the real pipeline would (status, currentActivity, analysisJson, drafts…). Pace: ~35–45 s end to end.

import type { Beat, EventInit } from './streams'
import { play, stop } from './streams'
import { contentFor, workItem, SPEC_FILES } from './fixtures'
import {
  persistLog, streamPath, testDrafts, bugDrafts, verdictsFor, apiDrafts, uiDrafts,
  surfaceRows, termLines, newAdoId, UI_ANALYSIS,
  type AnySession, type ModuleKey, type TestDraft, type BugDraft,
} from './store'
import type { ApiTestDraftDto } from '../api/qaLoop'
import type { TestRunDetail } from '../api/qaRuns'
import type { ScriptBoardRunDetail } from '../api/scriptsBoard'
import type { Report } from '../api/reports'
import type { SchemaScan } from '../api/schema'

const ev = (phase: string | null, text: string, more: Partial<EventInit> = {}): EventInit =>
  ({ kind: phase && !more.kind ? 'phase' : 'system', phase, text, ...more })

/** Stream `text` as token deltas, the way an LLM provider does. */
function tokens(phase: string, text: string, ms = 70, size = 34): Beat[] {
  const beats: Beat[] = []
  for (let i = 0; i < text.length; i += size) beats.push({ wait: ms, ev: { kind: 'token', phase, text: text.slice(i, i + size) } })
  return beats
}

function thinking(phase: string, lines: string[]): Beat[] {
  return lines.map(t => ({ wait: 650, ev: { kind: 'thinking', phase, text: `${t}\n` } }))
}

const set = (s: AnySession, patch: Partial<AnySession>) => () => { Object.assign(s, patch, { updatedAt: new Date().toISOString() }) }

/**
 * Start a script. The first beat's store change is applied synchronously, like the real backend
 * flipping the status before it returns: the UI refetches right after the POST and only keeps
 * polling while the status is in flight.
 */
function start(path: string, beats: Beat[], onEvent?: Parameters<typeof play>[2]) {
  const [first, ...rest] = beats
  first?.apply?.()
  play(path, first ? [{ wait: first.wait, ev: first.ev }, ...rest] : rest, onEvent)
}

function run(module: ModuleKey, s: AnySession, beats: Beat[]) {
  start(streamPath(module, s.id), beats, events => persistLog(s, events as never))
}

// ── Author Tests: fetch → retrieve → discover → analyst → tester → dedup ─────
function testerBeats(s: AnySession): Beat[] {
  const c = contentFor(s.workItemId as number)
  const json = JSON.stringify(c.cases.map(x => ({ title: x.title, preconditions: x.preconditions, steps: x.steps })), null, 2)
  return [
    { wait: 900, apply: set(s, { status: 'Drafting', currentActivity: 'Tester drafting test cases' }), ev: ev('tester', 'Tester started (ClaudeCli · sonnet)') },
    ...thinking('tester', ['Turning each acceptance criterion into at least one case.', 'Adding negative cases for the rules marked [ticket].']),
    ...tokens('tester', json, 45, 48),
    { wait: 300, ev: { kind: 'stat', phase: 'tester', text: '', data: { chars: json.length, elapsed: 23 } } },
    { wait: 900, ev: ev('dedup', 'Compared with existing plan cases: 1 skipped, 1 flagged', { data: {
      skipped: [{ title: 'Open the cart page', matchedTitle: 'Cart page loads', matchedAdoId: 2051 }],
      flagged: [{ title: c.cases[0]?.title ?? 'Main flow', matchedTitle: 'Checkout smoke test', matchedAdoId: 2052 }],
    } }) },
    { wait: 900, apply: () => { s.drafts = testDrafts(s.id, c.cases, () => 'Draft') as never; set(s, { status: 'Drafted', currentActivity: null })() },
      ev: { kind: 'result', phase: 'tester', level: 'success', text: `${c.cases.length} test cases drafted — waiting for human review`, data: { terminal: true } } },
  ]
}

export function runAuthorTests(s: AnySession, autoHandoff: boolean): void {
  const c = contentFor(s.workItemId as number)
  const wi = workItem(s.workItemId as number)
  const analysis = JSON.stringify(c.analysis, null, 2)
  const beats: Beat[] = [
    { wait: 500, apply: set(s, { status: 'Analyzing', currentActivity: 'Fetching work item' }),
      ev: ev('fetch', `Fetching work item #${s.workItemId}`, { data: { type: wi?.workItemType ?? 'User Story' } }) },
    { wait: 1200, ev: ev(null, `Loaded #${s.workItemId} — ${s.workItemTitle} (${wi?.workItemType ?? 'User Story'}, ${wi?.state ?? 'Active'}, ${wi?.assignedTo ?? 'unassigned'})`) },
    { wait: 1200, apply: set(s, { currentActivity: 'Retrieving knowledgebase' }), ev: ev('retrieve', 'Searching the knowledgebase') },
    { wait: 1600, ev: { kind: 'system', phase: 'retrieve', level: 'success', text: `Retrieved ${c.kbFiles.length * 2} chunks from ${c.kbFiles.length} documents`, data: { files: c.kbFiles } } },
    { wait: 1000, apply: set(s, { currentActivity: 'Discovering code behavior' }), ev: ev('discover', `Reading the linked change in ${'storefront-web'}`) },
    ...c.codeBehavior.map(b => ({ wait: 900, ev: ev(null, `Behaviour: ${b}`) })),
    { wait: 600, apply: set(s, {
        codeContext: c.codeBehavior.join('\n'),
        codeBehaviorJson: JSON.stringify(c.codeBehavior.map((b, i) => ({ id: `b${i + 1}`, behavior: b, comment: '' }))),
        currentActivity: 'Analyst writing analysis',
      }), ev: ev('analyst', 'Analyst started (ClaudeCli · sonnet)') },
    ...thinking('analyst', ['Reading the ticket and the 3 knowledgebase chunks.', 'Separating what the ticket states from what I have to assume.']),
    ...tokens('analyst', analysis),
    { wait: 300, ev: { kind: 'stat', phase: 'analyst', text: '', data: { chars: analysis.length, elapsed: 31 } } },
    { wait: 700, apply: set(s, { analysisJson: JSON.stringify(c.analysis) }), ev: { kind: 'system', phase: 'analyst', level: 'success', text: 'Analysis ready' } },
  ]
  if (autoHandoff) beats.push(...testerBeats(s))
  else beats.push({ wait: 600, apply: set(s, { status: 'AwaitingTester', currentActivity: 'Waiting for analysis review' }),
    ev: { kind: 'system', phase: null, text: 'Paused for analysis review — run the Tester when ready', data: { terminal: true } } })
  run('author-tests', s, beats)
}

export function runAuthorTester(s: AnySession): void {
  run('author-tests', s, [{ wait: 200, apply: set(s, { status: 'Drafting', currentActivity: 'Tester drafting test cases' }) }, ...testerBeats(s)])
}

export function rerunAuthorAnalyst(s: AnySession, feedback: string): void {
  const prev = s.status
  run('author-tests', s, [
    { wait: 300, apply: set(s, { status: 'Analyzing', currentActivity: 'Analyst refining analysis' }), ev: ev('analyst', `Refining the analysis with feedback: “${feedback.slice(0, 80)}”`) },
    ...thinking('analyst', ['Keeping the existing items; adding what the reviewer asked for.']),
    { wait: 1800, apply: () => {
      const a = JSON.parse(s.analysisJson ?? '{}')
      a.edgeCases = [...(a.edgeCases ?? []), `Reviewer request: ${feedback} [assumed]`]
      set(s, { analysisJson: JSON.stringify(a), status: prev === 'Drafted' ? 'Drafted' : 'AwaitingTester', currentActivity: null })()
    }, ev: { kind: 'system', phase: 'analyst', level: 'success', text: 'Analysis updated', data: { terminal: true } } },
  ])
}

export function refineAuthorTester(s: AnySession, removeIds: number[], feedback: string): void {
  run('author-tests', s, [
    { wait: 300, apply: set(s, { status: 'Drafting', currentActivity: 'Tester applying feedback' }), ev: ev('tester', 'Tester applying review feedback') },
    { wait: 2200, apply: () => {
      const drafts = (s.drafts as unknown as TestDraft[]).filter(d => !removeIds.includes(d.id))
      if (feedback) drafts.push(...testDrafts(s.id, [{ title: `Added from feedback: ${feedback.slice(0, 60)}`, preconditions: 'As described in the review feedback.', steps: [{ action: 'Follow the reviewer scenario', expected: 'Behaves as the reviewer expects' }] }], () => 'Draft').map((d, i) => ({ ...d, sortOrder: drafts.length + i })))
      s.drafts = drafts as never
      set(s, { status: 'Drafted', currentActivity: null })()
    }, ev: { kind: 'result', phase: 'tester', level: 'success', text: 'Test cases updated from feedback', data: { terminal: true } } },
  ])
}

export function pushAuthor(s: AnySession): void {
  const approved = (s.drafts as unknown as TestDraft[]).filter(d => d.status === 'Approved')
  run('author-tests', s, [
    { wait: 200, apply: set(s, { status: 'Pushing', currentActivity: 'Pushing to Azure DevOps' }), ev: ev('push', `Pushing ${approved.length} approved test cases`) },
    ...approved.map(d => ({ wait: 700, apply: () => { d.status = 'Pushed'; d.adoTestCaseId = newAdoId() }, ev: ev(null, `Created Test Case for “${d.title}” and linked it to #${s.workItemId}`) })),
    { wait: 500, apply: set(s, { status: (s.drafts as unknown as TestDraft[]).every(d => d.status !== 'Draft') ? 'Done' : 'Drafted', currentActivity: null }),
      ev: { kind: 'result', phase: 'push', level: 'success', text: `Pushed ${approved.length} test cases`, data: { terminal: true } } },
  ])
}

// ── Find Bugs: fetch → analyst (pause for actual behaviour) → verify → bug writer ─
export function runFindBugs(s: AnySession): void {
  const c = contentFor(s.workItemId as number)
  const analysis = JSON.stringify(c.analysis, null, 2)
  run('find-bugs', s, [
    { wait: 500, apply: set(s, { status: 'Analyzing', currentActivity: 'Fetching ticket' }), ev: ev('fetch', `Fetching work item #${s.workItemId}`, { data: { type: workItem(s.workItemId as number)?.workItemType ?? 'User Story' } }) },
    { wait: 1200, apply: set(s, { currentActivity: 'Analyst writing analysis' }), ev: ev('analyst', 'Analyst started (ClaudeCli · sonnet)') },
    ...tokens('analyst', analysis, 50, 60),
    { wait: 600, apply: set(s, { analysisJson: JSON.stringify(c.analysis), status: 'AwaitingActual', currentActivity: null }),
      ev: { kind: 'system', phase: 'analyst', level: 'success', text: 'Analysis ready — add the observed behaviour, then run the Bug Writer', data: { terminal: true } } },
  ])
}

export function runBugWriter(s: AnySession, actual: string): void {
  const c = contentFor(s.workItemId as number)
  const verdicts = verdictsFor(s.workItemId as number)
  const bugs = c.bugs.length ? c.bugs : contentFor(1012).bugs.slice(2)
  const json = JSON.stringify(bugs.map(b => ({ title: b.title, severity: b.severity, reproSteps: b.repro, expected: b.expected, actual: b.actual })), null, 2)
  run('find-bugs', s, [
    { wait: 300, apply: set(s, { status: 'Verifying', currentActivity: 'Verifying test cases against the code', actualBehavior: actual }), ev: ev('code-verify', `Verifying ${verdicts.length} test cases against the linked change`) },
    ...verdicts.map(v => ({ wait: 1100, ev: { kind: 'system' as const, phase: 'code-verify', level: (v.status === 'fail' ? 'warn' : 'info') as EventInit['level'], text: `${v.status.toUpperCase()} · ${v.testCase}` } })),
    { wait: 500, apply: set(s, { codeVerificationJson: JSON.stringify(verdicts), status: 'Drafting', currentActivity: 'Bug Writer drafting reports' }), ev: ev('bugwriter', 'Bug Writer started (ClaudeCli · sonnet)') },
    ...tokens('bugwriter', json, 50, 50),
    { wait: 700, apply: () => { s.drafts = bugDrafts(s.id, bugs, () => 'Draft') as never; set(s, { status: 'Drafted', currentActivity: null })() },
      ev: { kind: 'result', phase: 'bugwriter', level: 'success', text: `${bugs.length} bug reports drafted — waiting for human review`, data: { terminal: true } } },
  ])
}

export function pushBugs(s: AnySession): void {
  const approved = (s.drafts as unknown as BugDraft[]).filter(d => d.status === 'Approved')
  run('find-bugs', s, [
    { wait: 200, apply: set(s, { status: 'Pushing', currentActivity: 'Creating bugs in Azure DevOps' }), ev: ev('push', `Creating ${approved.length} bugs`) },
    ...approved.map(d => ({ wait: 800, apply: () => { d.status = 'Pushed'; d.adoBugId = newAdoId() + 1000 }, ev: ev(null, `Created Bug “${d.title}” and linked it to #${s.workItemId}`) })),
    { wait: 500, apply: set(s, { status: 'Done', currentActivity: null }), ev: { kind: 'result', phase: 'push', level: 'success', text: `Pushed ${approved.length} bugs`, data: { terminal: true } } },
  ])
}

// ── QA Loop: KB → plan intake → scan/analyze → review → drafts → push ────────
export function runQaLoopScan(s: AnySession): void {
  const module = s.module ?? 'checkout'
  const rows = surfaceRows(module)
  run('qa-loop', s, [
    { wait: 400, apply: set(s, { status: 'RetrievingKb', currentActivity: 'Loading module brief' }), ev: ev('retrieve-kb', `Loading the ${module} brief, atlas and rules`) },
    { wait: 1800, apply: set(s, { frsSlug: module, status: 'ImportingPlan', currentActivity: 'Importing plan cases' }), ev: ev(null, `Mapping Test Plan #${s.testPlanId} suites to automation units`) },
    { wait: 2000, apply: set(s, { planImportMetaJson: JSON.stringify({ thinImproved: 2, richLinked: 3, gapsCreated: 2, selectedUnit: module }) }), ev: ev(null, 'Imported plan cases: 2 thin improved, 3 rich linked, 2 gaps created') },
    { wait: 800, apply: set(s, { status: 'Scanning', currentActivity: 'Scanning source' }), ev: ev('scan', `Scanning src/features/${module} and api/${module}`) },
    ...['controllers', 'DTOs', 'route table', 'validators'].map(x => ({ wait: 800, ev: ev(null, `Read ${x}`) })),
    { wait: 600, apply: set(s, { status: 'Analyzing', currentActivity: 'Building coverage matrix' }), ev: ev('analyze', 'Analyzer building the coverage matrix') },
    ...tokens('analyze', JSON.stringify(rows.map(r => ({ level: r.Level, label: r.Label, status: r.Status })), null, 2), 45, 60),
    { wait: 600, apply: set(s, { analysisJson: JSON.stringify({ Module: module, Rows: rows }), status: 'AwaitingReview', currentActivity: null }),
      ev: { kind: 'system', phase: 'analyze', level: 'success', text: `${rows.length} surfaces found — review coverage, then generate drafts`, data: { terminal: true } } },
  ])
}

export function generateQaLoopDrafts(s: AnySession): void {
  const module = s.module ?? 'checkout'
  const drafts = apiDrafts(s.id, module, () => 'Draft')
  run('qa-loop', s, [
    { wait: 300, apply: set(s, { status: 'Drafting', currentActivity: 'Generating drafts' }), ev: ev('tester', 'Generating Contract / Endpoint / Workflow drafts') },
    ...drafts.map(d => ({ wait: 900, ev: ev(null, `Drafted ${d.level}: ${d.title.replace(/^\[[^\]]+\]\s*/, '')}`) })),
    { wait: 500, apply: () => { s.drafts = drafts as never; set(s, { status: 'Drafted', currentActivity: null })() },
      ev: { kind: 'result', phase: 'tester', level: 'success', text: `${drafts.length} drafts ready for review`, data: { terminal: true } } },
  ])
}

export function pushQaLoop(s: AnySession, lane: 'api' | 'ui'): void {
  const drafts = s.drafts as unknown as ApiTestDraftDto[]
  const inLane = (d: ApiTestDraftDto) => (lane === 'ui' ? d.draftKind === 'ui_case' || d.draftKind === 'ui_script' : !d.draftKind || d.draftKind === 'api_case')
  const approved = drafts.filter(d => inLane(d) && d.status === 'Approved')
  run('qa-loop', s, [
    { wait: 300, apply: lane === 'ui' ? set(s, { uiStatus: 'Pushing' }) : set(s, { status: 'Pushing', currentActivity: 'Pushing to Azure DevOps' }), ev: ev('push', `Pushing ${approved.length} ${lane.toUpperCase()} drafts to Test Plan #${s.testPlanId}`) },
    ...approved.map(d => ({ wait: 600, apply: () => { const id = newAdoId(); d.status = 'Pushed'; d.adoTestCaseId = id; d.title = d.title.replace(/^\[[^\]]+\]/, `[${id}]`) }, ev: ev(null, `Created Test Case for ${d.title.replace(/^\[[^\]]+\]\s*/, '')}`) })),
    { wait: 500, apply: lane === 'ui' ? set(s, { uiStatus: 'Done', status: 'Done' }) : set(s, { status: s.hasUiPhase ? 'ApiDone' : 'Done', currentActivity: null }),
      ev: { kind: 'result', phase: 'push', level: 'success', text: `Pushed ${approved.length} drafts`, data: { terminal: true } } },
  ])
}

/** UI lane steps: short state transitions with a line or two of activity. */
export function uiStep(s: AnySession, step: 'analyze' | 'author' | 'scripts' | 'run' | 'heal'): void {
  const T: Record<typeof step, [string, string, () => void]> = {
    analyze: ['AnalyzingUi', 'UI Analyst mapping pages and journeys', () => set(s, { uiAnalysisJson: JSON.stringify(UI_ANALYSIS), uiStatus: 'AwaitingUiAnalysisReview' })()],
    author: ['Authoring', 'Authoring UI test cases', () => { s.drafts = [...(s.drafts as unknown as ApiTestDraftDto[]).filter(d => d.draftKind !== 'ui_case'), ...uiDrafts(s.id, 'ui_case', () => 'Draft')] as never; set(s, { uiStatus: 'AwaitingReview' })() }],
    scripts: ['Drafting', 'Generating Playwright scripts', () => { s.drafts = [...(s.drafts as unknown as ApiTestDraftDto[]).filter(d => d.draftKind !== 'ui_script'), ...uiDrafts(s.id, 'ui_script', () => 'Draft')] as never; set(s, { uiStatus: 'Drafted' })() }],
    run: ['RunningUiScripts', 'Running UI scripts (headless chromium)', () => set(s, { uiStatus: 'Drafted' })()],
    heal: ['Drafting', 'Healing selected specs', () => set(s, { uiStatus: 'Drafted' })()],
  }
  const [status, text, finish] = T[step]
  run('qa-loop', s, [
    { wait: 200, apply: set(s, { uiStatus: status }), ev: ev(step === 'run' ? 'run-ui' : 'analyze-ui', text) },
    { wait: 2500, ev: ev(null, step === 'run' ? '3 passed (14.2s)' : 'Working…') },
    { wait: 1500, apply: finish, ev: { kind: 'result', phase: step === 'run' ? 'run-ui' : 'analyze-ui', level: 'success', text: 'Done', data: { terminal: true } } },
  ])
}

export function cancelSession(module: ModuleKey, s: AnySession): void {
  stop(streamPath(module, s.id), 'Cancelled by user', events => persistLog(s, events as never))
  Object.assign(s, { status: 'Cancelled', currentActivity: 'Cancelled by user', updatedAt: new Date().toISOString() })
}

// ── Batches ──────────────────────────────────────────────────────────────────
export function startBatchRun(module: ModuleKey, sessions: AnySession[]): void {
  sessions.forEach((s, i) => setTimeout(() => (module === 'find-bugs' ? runFindBugs(s) : runAuthorTests(s, true)), i * 4000))
}

// ── QA runs (Playwright) ─────────────────────────────────────────────────────
export function playQaRun(r: TestRunDetail, total = 9): void {
  const failIdx = total > 4 ? 3 : -1
  const beats: Beat[] = [
    { wait: 300, apply: () => { r.status = 'Running'; r.startedAt = new Date().toISOString() }, ev: { kind: 'phase', phase: 'run', text: `Run #${r.id} started (${r.triggerSource}, profile ${r.profile})` } },
    { wait: 1000, ev: { kind: 'system', phase: 'run', text: `npx playwright test --project=chromium --grep "${r.levelFilter ?? '.*'}"` } },
  ]
  for (let i = 0; i < total; i++) {
    const spec = SPEC_FILES[i % SPEC_FILES.length]
    const failed = i === failIdx
    beats.push({ wait: 900, apply: () => { if (failed) r.failed++; else r.passed++; r.durationMs += 2100 },
      ev: { kind: 'system', phase: 'run', level: failed ? 'warn' : 'info', text: `${failed ? '✘' : '✓'} ${spec.path.replace('automation/', '')} › main flow` } })
  }
  beats.push({ wait: 600, apply: () => {
    r.status = r.failed ? 'Failed' : 'Passed'; r.finishedAt = new Date().toISOString()
    if (r.failed) r.failures = [{ id: r.id * 10, runId: r.id, testTitle: `[chromium] › ${SPEC_FILES[failIdx % SPEC_FILES.length].path.replace('automation/', '')}:31 › main flow`, adoTestCaseId: SPEC_FILES[failIdx % SPEC_FILES.length].tc, classification: 'Unclassified', confidence: 'low', reason: 'expect(locator).toBeVisible() timed out after 5000ms', bugDraftJson: null, bugId: null }]
  }, ev: { kind: 'result', phase: 'run', level: 'success', text: 'Run finished', data: { terminal: true } } })
  start(`/api/qaloop/runs/${r.id}/stream`, beats, events => { r.eventLogJson = JSON.stringify(events) })
}

export function playScriptsRun(r: ScriptBoardRunDetail): void {
  const final = { ...r, passed: r.specFilePaths.length * 2 - (r.specFilePaths.length > 2 ? 1 : 0), failed: r.specFilePaths.length > 2 ? 1 : 0, durationMs: r.specFilePaths.length * 3400 }
  const lines = termLines(final)
  start(`/api/scripts-board/runs/${r.id}/stream`, [
    { wait: 300, apply: () => { r.status = 'Running'; r.startedAt = new Date().toISOString() } },
    ...lines.map(text => ({ wait: 700, ev: { kind: 'term' as const, text } })),
    { wait: 300, apply: () => { Object.assign(r, { status: final.failed ? 'Failed' : 'Passed', passed: final.passed, failed: final.failed, durationMs: final.durationMs, finishedAt: new Date().toISOString(), reportPath: `sb/${r.id}/report/index.html` }) },
      ev: { kind: 'system', text: 'done', data: { terminal: true } } },
  ])
}

export function playReport(r: Report): void {
  start(`/api/reports/${r.id}/stream`, [
    { wait: 400, ev: { kind: 'phase', phase: 'fetch', text: `Querying ${r.boards.split(';').length} boards for ${new Date(r.fromUtc).toLocaleDateString()} – ${new Date(r.toUtc).toLocaleDateString()}` } },
    { wait: 1500, apply: () => { r.ticketCount = 39 }, ev: { kind: 'system', phase: 'fetch', text: 'Found 39 tickets (24 stories, 15 bugs)' } },
    { wait: 1200, ev: { kind: 'phase', phase: 'summarize', text: 'Summarizing themes, risks and wins' } },
    ...tokens('summarize', 'Checkout v2 is on track: promo codes and the address book shipped; guest checkout is in test. Two high-severity promo bugs are open. Returns labels start next week.', 60, 30),
    { wait: 800, apply: () => { r.status = 'Done'; r.htmlPath = `reports/${r.id}.html` }, ev: { kind: 'result', phase: 'summarize', level: 'success', text: 'Report ready', data: { terminal: true } } },
  ], events => { r.eventLogJson = JSON.stringify(events) })
}

export function playSchemaScan(scan: SchemaScan): void {
  start(`/api/schema/scans/${scan.id}/stream`, [
    { wait: 400, apply: () => { scan.status = 'Running'; scan.phase = 'Inventory'; scan.startedAt = new Date().toISOString() }, ev: { kind: 'phase', phase: 'fetch', text: 'Listing storefront-web@main' } },
    { wait: 1500, ev: { kind: 'system', phase: 'fetch', text: 'Found 3 DbContexts, 41 entity configurations, 18 migrations' } },
    { wait: 1200, apply: () => { scan.phase = 'Parse' }, ev: { kind: 'phase', phase: 'analyst', text: 'Parsing DbContexts and entities' } },
    { wait: 1800, ev: { kind: 'system', phase: 'analyst', text: 'Parsed 12 tables in 3 services' } },
    { wait: 1200, apply: () => { scan.phase = 'Infer' }, ev: { kind: 'phase', phase: 'analyst', text: 'Inferring relations' } },
    { wait: 1500, apply: () => { Object.assign(scan, { status: 'Succeeded', serviceCount: 3, tableCount: 12, relationCount: 11, entityCount: 4, completedAt: new Date().toISOString() }) },
      ev: { kind: 'result', phase: 'analyst', level: 'success', text: 'Scan complete: 3 services, 12 tables, 11 relations', data: { terminal: true } } },
  ])
}

