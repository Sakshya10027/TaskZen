import { Link } from "react-router-dom";
import BrandMark from "../components/ui/BrandMark";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-page)] px-6 text-center text-[var(--text-primary)]">
      <BrandMark size={22} className="mb-6" />
      <div className="font-mono text-[40px] font-medium leading-none tabular-nums text-[var(--text-primary)]">
        404
      </div>
      <p className="mt-3 max-w-sm text-[14px] text-[var(--text-secondary)]">
        The page you requested could not be found
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex h-9 items-center justify-center rounded-lg bg-[var(--text-primary)] px-4 text-[14px] font-medium text-[var(--bg-surface)] transition-opacity duration-150 ease-zen hover:opacity-90"
      >
        Back to tasks
      </Link>
    </div>
  );
}
