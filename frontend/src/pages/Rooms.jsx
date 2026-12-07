import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  KeyRound,
  Layers,
  Plus,
  Search,
  Users,
} from "lucide-react";
import { useRooms } from "../hooks/useRooms";
import Button from "../components/ui/Button";
import LoadingSkeleton from "../components/ui/LoadingSkeleton";
import RoomIcon from "../components/rooms/RoomIcon";
import { formatDate } from "../utils/formatDate";

export default function Rooms() {
  const { rooms, loading, error, fetchRooms } = useRooms();
  const navigate = useNavigate();
  const [q, setQ] = useState("");

  const filteredRooms = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return rooms;
    return rooms.filter(
      (r) =>
        r.name?.toLowerCase().includes(query) ||
        r.description?.toLowerCase().includes(query) ||
        r.owner?.name?.toLowerCase().includes(query)
    );
  }, [rooms, q]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[28px] font-medium leading-[1.15] tracking-[-0.015em] text-[var(--text-primary)]">
            Rooms
          </h2>
          <p className="mt-1.5 font-mono text-[12px] tabular-nums text-[var(--text-muted)]">
            {rooms.length} {rooms.length === 1 ? "workspace" : "workspaces"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/rooms/join">
            <Button variant="secondary" size="md">
              <KeyRound size={15} strokeWidth={1.5} />
              <span>Join room</span>
            </Button>
          </Link>
          <Link to="/rooms/new">
            <Button variant="primary" size="md">
              <Plus size={16} strokeWidth={1.5} />
              <span>Create room</span>
            </Button>
          </Link>
        </div>
      </div>

      <div className="tz-surface flex items-center gap-3 rounded-xl p-3">
        <div className="relative flex-1">
          <Search
            size={16}
            strokeWidth={1.5}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
          />
          <input
            type="text"
            placeholder="Search rooms"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="tz-input h-9 w-full pl-9 pr-3 text-[14px]"
          />
        </div>
      </div>

      {loading && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <LoadingSkeleton key={i} className="h-44" />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="tz-surface flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--danger-soft)] text-[var(--danger)]">
            <AlertCircle size={18} strokeWidth={1.5} />
          </div>
          <h3 className="text-[15px] font-medium text-[var(--text-primary)]">
            Could not load rooms
          </h3>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            {error}
          </p>
          <Button
            variant="secondary"
            size="md"
            className="mt-4"
            onClick={() => fetchRooms()}
          >
            Try again
          </Button>
        </div>
      )}

      {!loading && !error && filteredRooms.length === 0 && (
        <div className="tz-surface flex flex-col items-center justify-center rounded-2xl px-6 py-14 text-center">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-muted)]">
            <Layers size={18} strokeWidth={1.5} />
          </div>
          <h3 className="text-[15px] font-medium text-[var(--text-primary)]">
            {rooms.length === 0 ? "No rooms yet" : "No matching rooms"}
          </h3>
          <p className="mt-1 max-w-sm text-[13px] text-[var(--text-secondary)]">
            {rooms.length === 0
              ? "Create a collaborative room to assign tasks, or join an existing team with an invitation code."
              : "Try a different room name or description."}
          </p>
          {rooms.length === 0 && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <Link to="/rooms/join">
                <Button variant="secondary" size="md">
                  Join with code
                </Button>
              </Link>
              <Link to="/rooms/new">
                <Button variant="accent" size="md">
                  Create room
                </Button>
              </Link>
            </div>
          )}
        </div>
      )}

      {!loading && !error && filteredRooms.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredRooms.map((room) => {
            const recentDate =
              room.stats?.lastTaskActivityAt || room.updatedAt || room.createdAt;
            return (
              <article
                key={room._id}
                onClick={() => navigate(`/rooms/${room._id}`)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    navigate(`/rooms/${room._id}`);
                  }
                }}
                className="tz-surface group flex cursor-pointer flex-col rounded-2xl p-5 transition-[border-color,background-color] duration-150 ease-zen hover:border-[var(--border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ink)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--accent-ink)]">
                      <RoomIcon name={room.icon} size={18} strokeWidth={1.5} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-[16px] font-medium text-[var(--text-primary)]">
                        {room.name}
                      </h3>
                      <p className="truncate text-[12px] text-[var(--text-muted)]">
                        Owner · {room.owner?.name || "Member"}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px] font-medium ${
                      room.myRole === "OWNER"
                        ? "bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                        : "border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {room.myRole === "OWNER" ? "Owner" : "Member"}
                  </span>
                </div>

                {room.description ? (
                  <p className="mt-3 line-clamp-2 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                    {room.description}
                  </p>
                ) : (
                  <p className="mt-3 text-[13px] text-[var(--text-muted)]">
                    No description
                  </p>
                )}

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)]/50 px-3 py-2.5">
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Members
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 font-mono text-[14px] font-medium tabular-nums text-[var(--text-primary)]">
                      <Users size={13} strokeWidth={1.5} className="text-[var(--text-muted)]" />
                      <span>{room.memberCount ?? 1}</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Pending
                    </div>
                    <div className="mt-0.5 font-mono text-[14px] font-medium tabular-nums text-[var(--warning)]">
                      {room.stats?.pendingTasks ?? 0}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Done
                    </div>
                    <div className="mt-0.5 font-mono text-[14px] font-medium tabular-nums text-[var(--positive)]">
                      {room.stats?.completedTasks ?? 0}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3 text-[12px]">
                  <span className="font-mono tabular-nums text-[var(--text-muted)]">
                    {recentDate ? `Active ${formatDate(recentDate)}` : "New room"}
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-[var(--accent-ink)] group-hover:underline">
                    <span>Open room</span>
                    <ArrowRight size={14} strokeWidth={1.5} />
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
