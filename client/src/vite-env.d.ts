/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Backend API base URL. Empty → same-origin (dev proxy / prod rewrite). See config/env.ts. */
  readonly VITE_QA_API?: string
  /** Sample-data demo: off (default) | on (sign-in + "Explore the demo") | only (demo, no backend). See demo/mode.ts. */
  readonly VITE_DEMO?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
