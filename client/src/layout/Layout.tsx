import { AppBar, Box, Button, Chip, Divider, Drawer, IconButton, Menu, MenuItem, Stack, Toolbar, Tooltip, Typography } from '@mui/material'
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import LightModeIcon from '@mui/icons-material/LightModeOutlined'
import DarkModeIcon from '@mui/icons-material/DarkModeOutlined'
import DashboardIcon from '@mui/icons-material/SpaceDashboardOutlined'
import MenuBookIcon from '@mui/icons-material/MenuBookOutlined'
import RuleIcon from '@mui/icons-material/RuleOutlined'
import BugReportIcon from '@mui/icons-material/BugReportOutlined'
import AssessmentIcon from '@mui/icons-material/AssessmentOutlined'
import SettingsIcon from '@mui/icons-material/SettingsOutlined'
import ScienceIcon from '@mui/icons-material/ScienceOutlined'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesomeOutlined'
import PlayCircleIcon from '@mui/icons-material/PlayCircleOutlined'
import AccountTreeIcon from '@mui/icons-material/AccountTreeOutlined'
import HubIcon from '@mui/icons-material/HubOutlined'
import TerminalIcon from '@mui/icons-material/TerminalOutlined'
import AccountCircleIcon from '@mui/icons-material/AccountCircleOutlined'
import LogoutIcon from '@mui/icons-material/LogoutOutlined'
import HelpIcon from '@mui/icons-material/HelpOutlineOutlined'
import { lazy, Suspense, useState, type ReactNode } from 'react'

import ProviderSwitcher from '../components/ProviderSwitcher'
import EmptyState from '../components/EmptyState'
import { PageTransition } from '../motion/primitives'
import { useColorMode } from '../theme/ColorModeContext'
import { useAuth } from '../app/AuthContext'
import { paths } from '../routes/paths'
import { DEMO_ACTIVE, exitDemo } from '../demo/mode'

import SettingsPage from '../pages/SettingsPage'
import KnowledgebasePage from '../pages/KnowledgebasePage'
import AuthorTestsPage from '../pages/AuthorTestsPage'
import ReportsPage from '../pages/ReportsPage'
import ProjectsPage from '../pages/ProjectsPage'
import FindBugsPage from '../pages/FindBugsPage'
import QaLoopPage from '../pages/QaLoopPage'
import QaRunsPage from '../pages/QaRunsPage'
import QaPipelinesPage from '../pages/QaPipelinesPage'
import SchemaExplorerPage from '../pages/SchemaExplorerPage'
import ScriptsBoardPage from '../pages/ScriptsBoardPage'

// Demo only (VITE_DEMO + ?demo): welcome dialog + guided tour, loaded on demand.
const DemoTour = DEMO_ACTIVE ? lazy(() => import('../demo/DemoTour')) : null

const DRAWER_WIDTH = 244
const COLLAPSED_WIDTH = 64

interface NavItem { label: string; path: string; icon: ReactNode }
const navItems: NavItem[] = [
  { label: 'Dashboard', path: paths.dashboard, icon: <DashboardIcon /> },
  { label: 'Knowledgebase', path: paths.knowledgebase, icon: <MenuBookIcon /> },
  { label: 'QA Loop', path: paths.qaLoop, icon: <AutoAwesomeIcon /> },
  { label: 'QA Runs', path: paths.qaRuns, icon: <PlayCircleIcon /> },
  { label: 'QA Pipelines', path: paths.qaPipelines, icon: <AccountTreeIcon /> },
  { label: 'Schema Explorer', path: paths.schemaExplorer, icon: <HubIcon /> },
  { label: 'Scripts Board', path: paths.scriptsBoard, icon: <TerminalIcon /> },
  { label: 'Author Tests', path: paths.authorTests, icon: <RuleIcon /> },
  { label: 'Find Bugs', path: paths.findBugs, icon: <BugReportIcon /> },
  { label: 'Reports', path: paths.reports, icon: <AssessmentIcon /> },
  { label: 'Settings', path: paths.settings, icon: <SettingsIcon /> },
]

function ColorModeToggle() {
  const { mode, toggle } = useColorMode()
  return (
    <Tooltip title={mode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}>
      <IconButton onClick={toggle} color="inherit" sx={{ ml: 0.5 }}>
        <Box component={motion.span} key={mode}
          initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          sx={{ display: 'flex' }}>
          {mode === 'light' ? <DarkModeIcon /> : <LightModeIcon />}
        </Box>
      </IconButton>
    </Tooltip>
  )
}

// Account menu (only when the login gate is active): shows the signed-in user + a Sign out action.
function AccountMenu() {
  const { session, logout } = useAuth()
  const [anchor, setAnchor] = useState<null | HTMLElement>(null)

  if (!session?.authRequired) return null

  return (
    <>
      <Tooltip title={session.username ?? 'Account'}>
        <IconButton color="inherit" onClick={e => setAnchor(e.currentTarget)} sx={{ ml: 0.5 }}>
          <AccountCircleIcon />
        </IconButton>
      </Tooltip>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
        <Box sx={{ px: 2, py: 0.5 }}>
          <Typography variant="caption" color="text.secondary">Signed in as</Typography>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>{session.username}</Typography>
        </Box>
        <Divider sx={{ my: 0.5 }} />
        <MenuItem onClick={() => { setAnchor(null); void logout() }}>
          <LogoutIcon fontSize="small" style={{ marginRight: 8 }} /> Sign out
        </MenuItem>
      </Menu>
    </>
  )
}

function NavRow({ item, open }: { item: NavItem; open: boolean }) {
  return (
    <NavLink to={item.path} style={{ textDecoration: 'none' }} data-tour={`nav-${item.path.slice(1)}`}>
      {({ isActive }) => (
        <Box sx={{ position: 'relative', px: 1.5, py: 0.25 }}>
          {isActive && (
            <Box component={motion.div} layoutId="nav-active"
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              sx={{
                position: 'absolute', inset: 0, mx: 1.5,
                borderRadius: 2, bgcolor: 'primary.lighter',
                border: theme => `1px solid ${theme.palette.primary.main}33`,
              }} />
          )}
          <Tooltip title={open ? '' : item.label} placement="right">
            <Stack direction="row"
              sx={{
                position: 'relative', alignItems: 'center', py: 1.1, borderRadius: 2,
                color: isActive ? 'primary.main' : 'text.secondary',
                transition: 'color 200ms',
                '&:hover': { color: isActive ? 'primary.main' : 'text.primary' },
                '& svg': { fontSize: 21 },
              }}>
              <Box sx={{ width: 40, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {item.icon}
              </Box>
              <Typography variant="body2" noWrap
                sx={{ fontWeight: isActive ? 700 : 500, pr: 1.5, opacity: open ? 1 : 0, transition: 'opacity 200ms' }}>
                {item.label}
              </Typography>
            </Stack>
          </Tooltip>
        </Box>
      )}
    </NavLink>
  )
}

export default function Layout() {
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const active = navItems.find(n => location.pathname === n.path || location.pathname.startsWith(n.path + '/'))
  const moduleTitle = active?.label ?? 'QA Automation'

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar position="fixed" sx={{ zIndex: t => t.zIndex.drawer + 1 }}>
        <Toolbar sx={{ gap: 2 }}>
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', flexGrow: 1, minWidth: 0 }}>
            <Box sx={{
              width: 30, height: 30, borderRadius: 2, display: 'flex',
              alignItems: 'center', justifyContent: 'center',
              bgcolor: 'primary.main', color: 'primary.contrastText',
            }}>
              <ScienceIcon sx={{ fontSize: 19 }} />
            </Box>
            <Typography variant="h6" noWrap sx={{ fontFamily: theme => theme.typography.h6.fontFamily }}>
              {moduleTitle}
            </Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ display: { xs: 'none', sm: 'block' } }}>
            LLM
          </Typography>
          {DEMO_ACTIVE && (
            <Tooltip title="Every ticket, person and host here is fictional. Changes stay in this browser tab.">
              <Chip data-tour="demo-badge" size="small" color="warning" variant="outlined" label="Demo · sample data"
                sx={{ display: { xs: 'none', md: 'flex' }, fontWeight: 600 }} />
            </Tooltip>
          )}
          <Box data-tour="provider" sx={{ display: 'flex' }}><ProviderSwitcher /></Box>
          {DEMO_ACTIVE && (
            <>
              <Tooltip title="Take the guided tour">
                <IconButton color="inherit" aria-label="Help" onClick={() => window.dispatchEvent(new Event('demo:tour'))}><HelpIcon /></IconButton>
              </Tooltip>
              <Button color="inherit" size="small" onClick={exitDemo} sx={{ whiteSpace: 'nowrap' }}>Exit demo</Button>
            </>
          )}
          <ColorModeToggle />
          <AccountMenu />
        </Toolbar>
      </AppBar>

      <Drawer variant="permanent"
        onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}
        sx={{ width: COLLAPSED_WIDTH, flexShrink: 0,
              '& .MuiDrawer-paper': {
                width: open ? DRAWER_WIDTH : COLLAPSED_WIDTH, boxSizing: 'border-box', overflowX: 'hidden',
                transition: theme => theme.transitions.create('width', {
                  easing: theme.transitions.easing.sharp, duration: theme.transitions.duration.standard,
                }),
              } }}>
        <Toolbar />
        <Box sx={{ py: 1.5, overflowX: 'hidden', overflowY: 'auto' }}>
          <Stack>
            {navItems.map(item => <NavRow key={item.path} item={item} open={open} />)}
          </Stack>
        </Box>
      </Drawer>

      <Box component="main" data-tour="page" sx={{ flexGrow: 1, minWidth: 0, p: { xs: 2, md: 3 }, mt: 8 }}>
        <AnimatePresence mode="wait">
          <PageTransition key={location.pathname}>
            <Routes location={location}>
              <Route path="/" element={<Navigate to={paths.dashboard} replace />} />
              <Route path={paths.settings} element={<SettingsPage />} />
              {/* Back-compat: old /diagnostics URL still resolves */}
              <Route path="/diagnostics" element={<SettingsPage />} />
              <Route path={paths.dashboard} element={<ProjectsPage />} />
              <Route path={paths.knowledgebase} element={<KnowledgebasePage />} />
              <Route path={paths.qaLoop} element={<QaLoopPage />} />
              <Route path={paths.qaRuns} element={<QaRunsPage />} />
              <Route path={paths.qaPipelines} element={<QaPipelinesPage />} />
              <Route path={paths.schemaExplorer} element={<SchemaExplorerPage />} />
              <Route path={paths.scriptsBoard} element={<ScriptsBoardPage />} />
              <Route path={paths.authorTests} element={<AuthorTestsPage />} />
              <Route path={paths.findBugs} element={<FindBugsPage />} />
              <Route path={paths.reports} element={<ReportsPage />} />
              <Route path="*" element={<EmptyState title="Coming soon" hint="This page isn't available yet." />} />
            </Routes>
          </PageTransition>
        </AnimatePresence>
      </Box>
      {DemoTour && <Suspense fallback={null}><DemoTour /></Suspense>}
    </Box>
  )
}
