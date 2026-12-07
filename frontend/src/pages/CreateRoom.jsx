import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Check, Copy } from "lucide-react";
import { roomsApi } from "../api/roomsApi";
import { useRooms } from "../hooks/useRooms";
import { useToast } from "../hooks/useToast";
import Button from "../components/ui/Button";
import RoomIcon, { ROOM_ICON_OPTIONS } from "../components/rooms/RoomIcon";

export default function CreateRoom() {
  const navigate = useNavigate();
  const { setRooms } = useRooms();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    name: "",
    description: "",
    icon: "layers",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [createdRoom, setCreatedRoom] = useState(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError("Room name is required");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const { data } = await roomsApi.create({
        name: form.name.trim(),
        description: form.description.trim(),
        icon: form.icon,
      });
      setCreatedRoom(data);
      setRooms((prev) =>
        prev.some((r) => r._id === data._id) ? prev : [data, ...prev]
      );
      showToast({
        title: "Room created",
        message: `"${data.name}" is ready for your team.`,
        tone: "success",
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.errors?.[0]?.msg ||
          "Could not create room"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const copyCode = async () => {
    if (!createdRoom?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(createdRoom.inviteCode);
      setCopied(true);
      showToast({
        title: "Code copied",
        message: "Share this joining code with members you want to invite.",
        tone: "info",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy to clipboard");
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link to="/rooms">
          <Button variant="ghost" size="sm">
            <ArrowLeft size={15} strokeWidth={1.5} />
            <span>Back to rooms</span>
          </Button>
        </Link>
      </div>

      {!createdRoom ? (
        <section className="tz-surface rounded-2xl p-6 sm:p-7">
          <h2 className="text-[24px] font-medium leading-tight tracking-[-0.015em] text-[var(--text-primary)]">
            Create a room
          </h2>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            Set up a shared workspace and invite teammates with a generated
            joining code.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                Room name
              </label>
              <input
                type="text"
                maxLength={80}
                placeholder="Product Launch Q4"
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: e.target.value }))
                }
                required
                className="tz-input h-10 w-full px-3 text-[14px]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                Description
              </label>
              <textarea
                rows={3}
                maxLength={500}
                placeholder="Optional scope, goals, or team context"
                value={form.description}
                onChange={(e) =>
                  setForm((f) => ({ ...f, description: e.target.value }))
                }
                className="tz-input w-full px-3 py-2 text-[14px]"
              />
            </div>

            <div>
              <label className="mb-2 block text-[12px] font-medium text-[var(--text-secondary)]">
                Room icon
              </label>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                {ROOM_ICON_OPTIONS.map((opt) => {
                  const selected = form.icon === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      title={opt.label}
                      aria-label={opt.label}
                      onClick={() => setForm((f) => ({ ...f, icon: opt.key }))}
                      className={`flex h-11 items-center justify-center rounded-xl border transition-colors duration-150 ease-zen ${
                        selected
                          ? "border-[var(--accent-ink)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                          : "border-[var(--border-hairline)] bg-[var(--bg-raised)]/50 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <RoomIcon name={opt.key} size={18} strokeWidth={1.5} />
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3 py-2 text-[13px] text-[var(--danger)]">
                {error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 border-t border-[var(--border-hairline)] pt-4">
              <Link to="/rooms">
                <Button type="button" variant="ghost" size="md">
                  Cancel
                </Button>
              </Link>
              <Button
                type="submit"
                variant="accent"
                size="md"
                disabled={submitting || !form.name.trim()}
              >
                {submitting ? "Creating..." : "Create room"}
              </Button>
            </div>
          </form>
        </section>
      ) : (
        <section className="tz-surface tz-enter rounded-2xl p-6 sm:p-7">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--accent-soft)] text-[var(--accent-ink)]">
              <RoomIcon name={createdRoom.icon} size={20} strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="text-[20px] font-medium text-[var(--text-primary)]">
                {createdRoom.name}
              </h2>
              <p className="text-[13px] text-[var(--text-secondary)]">
                Room created. Share this joining code to invite members.
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-4">
            <div className="text-[12px] text-[var(--text-muted)]">
              Joining code
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
              <code className="font-mono text-[24px] font-medium tracking-[0.14em] tabular-nums text-[var(--text-primary)]">
                {createdRoom.inviteCode}
              </code>
              <Button variant="secondary" size="md" onClick={copyCode}>
                {copied ? (
                  <>
                    <Check size={15} strokeWidth={1.75} className="text-[var(--positive)]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy size={15} strokeWidth={1.5} />
                    <span>Copy code</span>
                  </>
                )}
              </Button>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
            <Link to="/rooms">
              <Button variant="ghost" size="md">
                All rooms
              </Button>
            </Link>
            <Button
              variant="primary"
              size="md"
              onClick={() => navigate(`/rooms/${createdRoom._id}`)}
            >
              Open room
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
