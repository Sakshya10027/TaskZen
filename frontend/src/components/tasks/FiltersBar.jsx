import { useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import Button from "../ui/Button";

export default function FiltersBar({ onFilterChange, loading }) {
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [q, setQ] = useState("");

  const hasFilters = Boolean(status || priority || q.trim());

  const apply = (e) => {
    if (e) e.preventDefault();
    onFilterChange({ status, priority, q: q.trim() });
  };

  const reset = () => {
    setStatus("");
    setPriority("");
    setQ("");
    onFilterChange({ status: "", priority: "", q: "" });
  };

  return (
    <form
      onSubmit={apply}
      className="tz-surface flex flex-col gap-2.5 rounded-xl p-3 sm:flex-row sm:items-center"
    >
      <div className="relative flex-1">
        <Search
          size={16}
          strokeWidth={1.5}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
        />
        <input
          type="text"
          placeholder="Search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="tz-input h-9 w-full pl-9 pr-3 text-[14px]"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="tz-input h-9 px-3 text-[13px]"
        >
          <option value="">All status</option>
          <option value="todo">To do</option>
          <option value="in-progress">In progress</option>
          <option value="done">Done</option>
        </select>

        <select
          aria-label="Filter by priority"
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          className="tz-input h-9 px-3 text-[13px]"
        >
          <option value="">All priority</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>

        <Button type="submit" variant="secondary" size="md" disabled={loading}>
          Apply
        </Button>

        {hasFilters && (
          <Button
            type="button"
            variant="ghost"
            size="md"
            onClick={reset}
            disabled={loading}
            aria-label="Reset filters"
          >
            <RotateCcw size={15} strokeWidth={1.5} />
            <span>Reset</span>
          </Button>
        )}
      </div>
    </form>
  );
}
