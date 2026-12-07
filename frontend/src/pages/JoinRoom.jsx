import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, KeyRound } from "lucide-react";
import { roomsApi } from "../api/roomsApi";
import { useRooms } from "../hooks/useRooms";
import { useToast } from "../hooks/useToast";
import Button from "../components/ui/Button";

export default function JoinRoom() {
  const navigate = useNavigate();
  const { fetchRooms } = useRooms();
  const { showToast } = useToast();

  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [joinedRoom, setJoinedRoom] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (cleaned.length < 4) {
      setError("Enter a valid invitation code");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const { data } = await roomsApi.join(cleaned);
      setJoinedRoom(data);
      await fetchRooms();
      showToast({
        title: "Joined room",
        message: `You are now a member of "${data.name}".`,
        tone: "success",
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.errors?.[0]?.msg ||
          "Could not join room"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <Link to="/rooms">
          <Button variant="ghost" size="sm">
            <ArrowLeft size={15} strokeWidth={1.5} />
            <span>Back to rooms</span>
          </Button>
        </Link>
      </div>

      {!joinedRoom ? (
        <section className="tz-surface rounded-2xl p-6 sm:p-7">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--accent-ink)]">
              <KeyRound size={18} strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="text-[22px] font-medium leading-tight tracking-[-0.015em] text-[var(--text-primary)]">
                Join a room
              </h2>
              <p className="text-[13px] text-[var(--text-secondary)]">
                Enter the invitation code shared by the room owner.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                Joining code
              </label>
              <input
                type="text"
                placeholder="ABCD1234"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase());
                  if (error) setError("");
                }}
                maxLength={24}
                required
                className="tz-input h-11 w-full px-3.5 font-mono text-[16px] tracking-[0.12em] uppercase"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3 py-2 text-[13px] text-[var(--danger)]">
                {error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <Link to="/rooms">
                <Button type="button" variant="ghost" size="md">
                  Cancel
                </Button>
              </Link>
              <Button
                type="submit"
                variant="accent"
                size="md"
                disabled={submitting || !code.trim()}
              >
                {submitting ? "Joining..." : "Join room"}
              </Button>
            </div>
          </form>
        </section>
      ) : (
        <section className="tz-surface tz-enter rounded-2xl p-6 sm:p-7">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--positive-soft)] text-[var(--positive)]">
              <CheckCircle2 size={20} strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="text-[20px] font-medium text-[var(--text-primary)]">
                Joined {joinedRoom.name}
              </h2>
              <p className="text-[13px] text-[var(--text-secondary)]">
                You now have access to your assigned tasks and room updates.
              </p>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end gap-2">
            <Link to="/rooms">
              <Button variant="ghost" size="md">
                All rooms
              </Button>
            </Link>
            <Button
              variant="primary"
              size="md"
              onClick={() => navigate(`/rooms/${joinedRoom._id}`)}
            >
              Open room
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
