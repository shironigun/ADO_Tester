// Landing page for VITE_DEMO builds. With VITE_DEMO=only it is the whole front door (there is no
// backend to sign in to); with VITE_DEMO=on the sign-in page shows <ExploreDemoButton /> instead.

import { Box, Stack, Typography } from '@mui/material'
import ScienceIcon from '@mui/icons-material/ScienceOutlined'
import RuleIcon from '@mui/icons-material/RuleOutlined'
import BugReportIcon from '@mui/icons-material/BugReportOutlined'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesomeOutlined'
import VerifiedUserIcon from '@mui/icons-material/VerifiedUserOutlined'
import ExploreDemoButton from './ExploreDemoButton'

const FEATURES = [
  { Icon: RuleIcon, text: 'An Analyst and a Tester agent turn an Azure DevOps story into test cases in your house style.' },
  { Icon: BugReportIcon, text: 'Find Bugs checks the code behind a story and drafts bug reports with repro steps.' },
  { Icon: AutoAwesomeIcon, text: 'QA Loop scans a module, maps coverage and generates Playwright API and UI tests.' },
  { Icon: VerifiedUserIcon, text: 'Nothing reaches Azure DevOps until a person has reviewed and approved it.' },
]

export default function DemoLanding() {
  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', bgcolor: 'background.default', px: 2, py: 6 }}>
      <Stack spacing={3.5} sx={{ maxWidth: 560 }}>
        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
          <Box sx={{ width: 36, height: 36, borderRadius: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'primary.main', color: 'primary.contrastText' }}>
            <ScienceIcon />
          </Box>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>Redline</Typography>
        </Stack>
        <Box>
          <Typography variant="h3" component="h1" sx={{ fontWeight: 700, lineHeight: 1.15, fontSize: { xs: 30, sm: 40 } }}>
            From user story to reviewed tests and bugs.
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mt: 1.5 }}>
            Redline is a self-hosted QA workbench for teams that run their work in Azure DevOps. AI agents read a
            story, your team's knowledge and the code behind it, then draft tests and bug reports for a person to approve.
          </Typography>
        </Box>
        <Stack spacing={1.5} component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
          {FEATURES.map(({ Icon, text }) => (
            <Stack key={text} component="li" direction="row" spacing={1.5} sx={{ alignItems: 'flex-start' }}>
              <Box sx={{ color: 'primary.main', mt: 0.25 }}><Icon fontSize="small" /></Box>
              <Typography variant="body2">{text}</Typography>
            </Stack>
          ))}
        </Stack>
        <ExploreDemoButton />
        <Typography variant="caption" color="text.secondary">
          The demo uses a fictional company, Contoso Outdoor, and runs entirely in your browser.
        </Typography>
      </Stack>
    </Box>
  )
}
