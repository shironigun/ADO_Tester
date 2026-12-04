// "Explore the demo" call to action: on the demo landing page (VITE_DEMO=only) and under the
// sign-in form (VITE_DEMO=on). Kept separate so the sign-in page doesn't pull in the landing page.

import { Button, Stack, Typography } from '@mui/material'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import { enterDemo } from './mode'

export default function ExploreDemoButton() {
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' } }}>
      <Button variant="contained" size="large" startIcon={<PlayArrowIcon />} onClick={enterDemo}>Explore the demo</Button>
      <Typography variant="caption" color="text.secondary">Sample data, no sign-up. Includes a guided tour.</Typography>
    </Stack>
  )
}
