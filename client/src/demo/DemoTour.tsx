// Demo welcome + guided tour (modelled on Beacon's). One list of steps; each step can open a page and
// highlight an element by its data-tour attribute. A missing target just shows the card.

import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Paper, Stack, Typography } from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import { paths } from '../routes/paths'

interface Step { title: string; body: string; target?: string; route?: string }

const STEPS: Step[] = [
  { title: 'Welcome to Contoso Outdoor', body: 'A fictional outdoor-gear web shop whose QA team uses Redline. Its Azure DevOps project is "Storefront" and every ticket, person and host here is sample data.' },
  { title: 'Dashboard', route: paths.dashboard, target: 'nav-projects',
    body: 'Recent test and bug sessions, reports and knowledgebase documents for the workspace, in one place.' },
  { title: 'Author Tests', route: paths.authorTests, target: 'nav-author-tests',
    body: 'The Analyst reads a story, the knowledgebase and the code; the Tester drafts test cases. Open #48 to approve drafts, or click "New test run" and watch the agents stream live.' },
  { title: 'Human approval', route: paths.authorTests, target: 'page',
    body: 'Drafts stay drafts until a person approves them. Only approved test cases are pushed to the Azure DevOps test plan.' },
  { title: 'Find Bugs', route: paths.findBugs, target: 'nav-find-bugs',
    body: 'Checks each test case against the code behind a story and drafts bug reports with repro steps and a suggested fix.' },
  { title: 'QA Loop', route: paths.qaLoop, target: 'nav-qa-loop',
    body: 'Scans a module, builds a coverage matrix from the code and the test plan, then generates Playwright API and UI tests.' },
  { title: 'QA Runs and Pipelines', route: paths.qaRuns, target: 'nav-qa-runs',
    body: 'Runs the generated tests, triages failures into real bugs or flaky tests, and files the real ones. Pipelines start runs when a build lands.' },
  { title: 'Scripts Board', route: paths.scriptsBoard, target: 'nav-scripts-board',
    body: 'Every Playwright spec on disk, linked to its test case. Pick some and run them with a live terminal.' },
  { title: 'Knowledgebase', route: paths.knowledgebase, target: 'nav-knowledgebase',
    body: "Your team's docs. The agents retrieve from here so their output follows your rules, not guesses." },
  { title: 'Reports', route: paths.reports, target: 'nav-reports',
    body: 'A weekly board-activity report you can open, download or present.' },
  { title: 'Seven AI providers', route: paths.settings, target: 'provider',
    body: 'Switch the model behind every agent here: Claude CLI, Anthropic, Azure OpenAI, OpenAI-compatible, Ollama, Copilot CLI or Cursor CLI.' },
  { title: 'You are in the demo', target: 'demo-badge',
    body: 'Changes you make live only in this browser tab. Reopen this tour from Help, or leave with Exit demo.' },
]

const DIM = 'rgba(0, 0, 0, 0.45)'
const SEEN = 'redline-demo-welcomed'

function Tour({ at, onAt, onClose }: { at: number; onAt: (i: number) => void; onClose: () => void }) {
  const step = STEPS[at]
  const navigate = useNavigate()
  const [rect, setRect] = useState<DOMRect | null>(null)

  useEffect(() => {
    if (step.route) navigate(step.route)
    let el: Element | null = null
    const measure = () => setRect(el ? el.getBoundingClientRect() : null)
    const t0 = setTimeout(() => setRect(null), 0)
    const t1 = setTimeout(() => {
      el = step.target ? document.querySelector(`[data-tour="${step.target}"]`) : null
      measure()
    }, 450)
    const t2 = setTimeout(measure, 900)
    window.addEventListener('resize', measure)
    return () => { clearTimeout(t0); clearTimeout(t1); clearTimeout(t2); window.removeEventListener('resize', measure) }
  }, [step, navigate])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' && at < STEPS.length - 1) onAt(at + 1)
      if (e.key === 'ArrowLeft' && at > 0) onAt(at - 1)
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [at, onAt, onClose])

  const last = at === STEPS.length - 1
  const pad = 6
  const z = 2000
  return (
    <>
      {rect ? (
        <>
          {[
            { top: 0, left: 0, right: 0, height: Math.max(0, rect.top - pad) },
            { top: rect.bottom + pad, left: 0, right: 0, bottom: 0 },
            { top: rect.top - pad, left: 0, width: Math.max(0, rect.left - pad), height: rect.height + pad * 2 },
            { top: rect.top - pad, left: rect.right + pad, right: 0, height: rect.height + pad * 2 },
          ].map((style, i) => <Box key={i} sx={{ position: 'fixed', zIndex: z, pointerEvents: 'none', bgcolor: DIM, ...style }} />)}
          <Box sx={{ position: 'fixed', zIndex: z, pointerEvents: 'none', borderRadius: 2, boxShadow: t => `0 0 0 3px ${t.palette.primary.main}`,
            top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }} />
        </>
      ) : <Box sx={{ position: 'fixed', inset: 0, zIndex: z, pointerEvents: 'none', bgcolor: DIM }} />}
      <Paper role="dialog" aria-label="Guided tour" elevation={12}
        sx={{ position: 'fixed', zIndex: z + 1, bottom: 16, left: '50%', transform: 'translateX(-50%)', width: 'min(30rem, calc(100vw - 2rem))', p: 2.25 }}>
        <Stack direction="row" sx={{ alignItems: 'center', mb: 0.5 }}>
          <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>Step {at + 1} of {STEPS.length}</Typography>
          <IconButton size="small" aria-label="Close tour" onClick={onClose}><CloseIcon fontSize="small" /></IconButton>
        </Stack>
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{step.title}</Typography>
        <Typography variant="body2" sx={{ mt: 0.5 }}>{step.body}</Typography>
        <Stack direction="row" spacing={1} sx={{ mt: 2, alignItems: 'center' }}>
          <Button size="small" onClick={onClose}>Skip tour</Button>
          <Box sx={{ flex: 1 }} />
          <Button size="small" variant="outlined" disabled={at === 0} onClick={() => onAt(at - 1)}>Back</Button>
          <Button size="small" variant="contained" onClick={() => (last ? onClose() : onAt(at + 1))}>{last ? 'Finish' : 'Next'}</Button>
        </Stack>
      </Paper>
    </>
  )
}

/** Welcome choice on first open (per tab) + the tour. The app bar's Help button reopens the tour. */
export default function DemoTour() {
  const [welcome, setWelcome] = useState(() => {
    try { return sessionStorage.getItem(SEEN) !== '1' } catch { return true }
  })
  const [at, setAt] = useState<number | null>(null)

  useEffect(() => {
    const open = () => { setWelcome(false); setAt(0) }
    window.addEventListener('demo:tour', open)
    return () => window.removeEventListener('demo:tour', open)
  }, [])

  const choose = (tour: boolean) => {
    try { sessionStorage.setItem(SEEN, '1') } catch { /* ignore */ }
    setWelcome(false)
    if (tour) setAt(0)
  }

  return (
    <>
      <Dialog open={welcome} onClose={() => choose(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Welcome to the Redline demo</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            This is a fictional QA team's workspace with sample data. Take a two-minute guided tour of every
            module, or explore on your own. Start a run anywhere to watch the agents work.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1, flexDirection: { xs: 'column', sm: 'row' }, alignItems: 'stretch' }}>
          <Button variant="contained" onClick={() => choose(true)} sx={{ flex: 1 }}>Take the tour</Button>
          <Button variant="outlined" onClick={() => choose(false)} sx={{ flex: 1, ml: '0 !important' }}>Explore</Button>
        </DialogActions>
      </Dialog>
      {at != null && <Tour at={at} onAt={setAt} onClose={() => setAt(null)} />}
    </>
  )
}
