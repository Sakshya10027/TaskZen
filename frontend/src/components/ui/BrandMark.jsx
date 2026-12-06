export default function BrandMark({ size = 20, showWordmark = true, className = "" }) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="shrink-0 text-[var(--accent-ink)]"
      >
        <rect
          x="3"
          y="3"
          width="18"
          height="18"
          rx="5"
          stroke="currentColor"
          strokeWidth="1.75"
        />
        <path
          d="M8.5 12.25L11 14.75L15.75 9.5"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showWordmark && (
        <span className="text-[17px] font-semibold leading-none tracking-[-0.015em] text-[var(--text-primary)]">
          TaskZen
        </span>
      )}
    </span>
  );
}
