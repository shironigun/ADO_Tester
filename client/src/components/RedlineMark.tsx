// Redline's mark (the trailer logo): a dark rounded square holding three code lines,
// the middle one red with a red dot. client/public/favicon.svg is the same drawing.
export default function RedlineMark({ size = 32, title = 'Redline' }: { size?: number; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" role="img" aria-label={title} style={{ flexShrink: 0, display: 'block' }}>
      <rect x="1" y="1" width="30" height="30" rx="7" fill="#0b0e16" stroke="#3a4670" strokeWidth="1.5" />
      <path d="M8 10.5h11" stroke="#e7e9f0" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M8 16h12.5" stroke="#ff3b4e" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="24.2" cy="16" r="1.9" fill="#ff3b4e" />
      <path d="M8 21.5h8" stroke="#e7e9f0" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}
