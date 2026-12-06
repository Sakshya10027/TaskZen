const VARIANT_CLASSES = {
  primary:
    "bg-[var(--text-primary)] text-[var(--bg-surface)] border border-transparent hover:opacity-90 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]",
  accent:
    "bg-[var(--accent)] text-white border border-transparent hover:bg-[var(--accent-hover)] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]",
  secondary:
    "bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-raised)]",
  subtle:
    "bg-[var(--bg-raised)] text-[var(--text-primary)] border border-[var(--border-hairline)] hover:bg-[var(--bg-hover)]",
  ghost:
    "bg-transparent text-[var(--text-secondary)] border border-transparent hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]",
  danger:
    "bg-[var(--danger)] text-white border border-transparent hover:opacity-90",
  positive:
    "bg-[var(--positive)] text-white border border-transparent hover:opacity-90",
};

const SIZE_CLASSES = {
  sm: "h-8 px-3 text-[13px] gap-1.5",
  md: "h-9 px-4 text-[14px] gap-2",
  lg: "h-11 px-5 text-[14px] gap-2",
};

export default function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  ...props
}) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center rounded-lg font-medium transition-[background-color,border-color,color,opacity,transform] duration-150 ease-zen active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ink)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--bg-page)] disabled:pointer-events-none disabled:opacity-45 ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
      } ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`}
      {...props}
    />
  );
}
