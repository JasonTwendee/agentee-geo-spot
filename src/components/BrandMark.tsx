interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * GEOSpot mark: a radar/spot inside a deep-teal rounded square.
 * Vector-only so it stays crisp in the sidebar, modal and report.
 */
export function BrandMark({ size = 40, className = '' }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role="img"
      aria-label="GEOSpot"
      className={className}
    >
      <rect width="48" height="48" rx="14" fill="#0e4f45" />
      <circle cx="24" cy="24" r="11" fill="none" stroke="#ffd02f" strokeWidth="3" />
      <circle cx="24" cy="24" r="4" fill="#ffd02f" />
      <path
        d="M24 6.5v5.5M24 36v5.5M6.5 24H12M36 24h5.5"
        stroke="#ffffff"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.9"
      />
      <path
        d="M33.5 14.5a13.5 13.5 0 0 1 2.4 4.1"
        stroke="#ffffff"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.55"
      />
    </svg>
  );
}
