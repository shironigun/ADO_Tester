// Redline's mark: a dark rounded square holding three code lines, the middle one red with a red dot.
// The exact drawing (64-unit artwork) used by the README art (assets/readme/generate.mjs), the films and
// Redline's portfolio and LinkedIn card. client/public/favicon.svg is the same drawing.
export default function RedlineMark({ size = 32, title = 'Redline' }: { size?: number; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={title} style={{ flexShrink: 0, display: 'block' }}>
      <rect x="1" y="1" width="62" height="62" rx="13" fill="#0b0e16" stroke="#3a4670" strokeWidth="2" />
      <rect x="12" y="14" width="30" height="6" rx="3" fill="#e7e9f0" />
      <rect x="12" y="29" width="34" height="6" rx="3" fill="#ff3b4e" />
      <circle cx="53" cy="32" r="4" fill="#ff3b4e" />
      <rect x="12" y="44" width="22" height="6" rx="3" fill="#e7e9f0" />
    </svg>
  )
}
