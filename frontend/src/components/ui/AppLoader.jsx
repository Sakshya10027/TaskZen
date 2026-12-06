import BrandMark from "./BrandMark";

export default function AppLoader() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-page)]">
      <div className="flex flex-col items-center gap-4">
        <BrandMark size={24} />
        <div className="h-1 w-32 overflow-hidden rounded-full bg-[var(--bg-raised)]">
          <div className="h-full w-1/2 rounded-full bg-[var(--accent-ink)] animate-[tz-shimmer_1.2s_ease-in-out_infinite]" />
        </div>
        <span className="font-mono text-xs text-[var(--text-muted)]">
          Loading workspace
        </span>
      </div>
    </div>
  );
}
