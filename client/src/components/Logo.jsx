// Brand mark: a "K" whose arm rises towards a small sun (skill growing). Matches public/favicon.svg.
export default function Logo({ size = 36, withName = true }) {
  return (
    <span className="logo">
      <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
        <defs>
          <linearGradient id="kaushal-mark" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#4f46e5" />
            <stop offset="1" stopColor="#7c3aed" />
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="14" fill="url(#kaushal-mark)" />
        <path d="M15 12v24" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
        <path d="M17 27l15-13M22 24l11 12" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="36.5" cy="10.5" r="4.6" fill="#ffc53d" />
      </svg>
      {withName && (
        <span className="logo-name">Kaushal<small lang="hi">कौशल</small></span>
      )}
    </span>
  );
}
