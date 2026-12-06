import { useMemo, useRef, useState } from "react";
import { LogOut, UploadCloud } from "lucide-react";
import axiosClient from "../api/axiosClient";
import { useAuth } from "../hooks/useAuth";
import { useTasks } from "../hooks/useTasks";
import Button from "../components/ui/Button";

export default function Profile() {
  const { user, logout, refreshMe } = useAuth();
  const { tasks } = useTasks();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [progress, setProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  const stats = useMemo(() => {
    const active = tasks.filter((t) => t.status !== "done").length;
    const completed = tasks.filter((t) => t.status === "done").length;
    return { active, completed };
  }, [tasks]);

  const avatarSrc = useMemo(() => {
    if (preview) return preview;
    if (!user?.avatar) return null;
    return user.avatar.startsWith("/uploads")
      ? `${import.meta.env.VITE_API_URL}${user.avatar}`
      : user.avatar;
  }, [preview, user?.avatar]);

  const onFile = (f) => {
    setFile(f);
    setPreview(f ? URL.createObjectURL(f) : null);
    setError("");
  };

  const upload = async (e) => {
    e.preventDefault();
    if (!file) return;
    setSaving(true);
    setError("");
    try {
      const form = new FormData();
      form.append("avatar", file);
      await axiosClient.put("/auth/profile/avatar", form, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (evt) => {
          if (evt.total) {
            setProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        },
      });
      await refreshMe();
    } catch (err) {
      setError(err.response?.data?.message || "Upload failed");
    } finally {
      setSaving(false);
      setProgress(0);
      setPreview(null);
      setFile(null);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="tz-surface flex flex-col gap-5 rounded-2xl p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-raised)]">
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={user?.name || "User avatar"}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center font-mono text-[24px] font-medium text-[var(--accent-ink)]">
                {user?.name?.[0]?.toUpperCase() || "U"}
              </div>
            )}
          </div>

          <div className="min-w-0">
            <h2 className="truncate text-[22px] font-medium tracking-[-0.01em] text-[var(--text-primary)]">
              {user?.name}
            </h2>
            <p className="truncate text-[13px] text-[var(--text-secondary)]">
              {user?.email}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2 py-0.5 text-[12px] font-medium capitalize text-[var(--text-secondary)]">
                {user?.role || "User"}
              </span>
              <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[12px] font-medium tabular-nums text-[var(--accent-ink)]">
                {user?.xp ?? 0} XP
              </span>
            </div>
          </div>
        </div>

        <Button variant="secondary" size="md" onClick={logout}>
          <LogOut size={15} strokeWidth={1.5} />
          <span>Log out</span>
        </Button>
      </section>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <section className="tz-surface rounded-2xl p-5 md:col-span-2">
          <h3 className="text-[15px] font-medium text-[var(--text-primary)]">
            Profile photo
          </h3>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            PNG or JPG, up to 5 MB
          </p>

          <form onSubmit={upload} className="mt-4 space-y-4">
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => onFile(e.target.files?.[0] || null)}
            />

            <div
              role="button"
              tabIndex={0}
              onClick={() => inputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  inputRef.current?.click();
                }
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) onFile(dropped);
              }}
              className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-raised)]/50 px-6 py-8 text-center transition-colors duration-150 ease-zen hover:border-[var(--accent-ink)] hover:bg-[var(--bg-raised)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ink)]"
            >
              {preview ? (
                <img
                  src={preview}
                  alt="Avatar preview"
                  className="mb-3 h-24 w-24 rounded-xl border border-[var(--border-hairline)] object-cover"
                />
              ) : (
                <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)]">
                  <UploadCloud size={18} strokeWidth={1.5} />
                </div>
              )}

              <div className="text-[13px] font-medium text-[var(--text-primary)]">
                Choose an image or drop it here
              </div>

              {file && (
                <div className="mt-1.5 font-mono text-[12px] tabular-nums text-[var(--text-muted)]">
                  {file.name} · {Math.max(1, Math.round(file.size / 1024))} KB
                </div>
              )}
            </div>

            {progress > 0 && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-raised)]">
                <div
                  className="h-full rounded-full bg-[var(--accent-ink)] transition-[width] duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}

            {error && (
              <p className="text-[13px] text-[var(--danger)]">{error}</p>
            )}

            <div className="flex items-center gap-2">
              <Button
                type="submit"
                variant="accent"
                size="md"
                disabled={saving || !file}
              >
                {saving ? "Uploading..." : "Save avatar"}
              </Button>
              {file && (
                <Button
                  type="button"
                  variant="ghost"
                  size="md"
                  onClick={() => {
                    setFile(null);
                    setPreview(null);
                    setError("");
                  }}
                >
                  Clear
                </Button>
              )}
            </div>
          </form>
        </section>

        <section className="tz-surface flex flex-col justify-between rounded-2xl p-5">
          <div>
            <h3 className="text-[15px] font-medium text-[var(--text-primary)]">
              Workspace summary
            </h3>
            <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
              Live progress across your tasks
            </p>

            <div className="mt-4 space-y-2.5">
              <div className="flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)]/50 px-3.5 py-3">
                <span className="text-[13px] text-[var(--text-secondary)]">
                  Active tasks
                </span>
                <span className="font-mono text-[18px] font-medium tabular-nums text-[var(--text-primary)]">
                  {stats.active}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)]/50 px-3.5 py-3">
                <span className="text-[13px] text-[var(--text-secondary)]">
                  Completed
                </span>
                <span className="font-mono text-[18px] font-medium tabular-nums text-[var(--positive)]">
                  {stats.completed}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-raised)]/50 px-3.5 py-3">
                <span className="text-[13px] text-[var(--text-secondary)]">
                  Total XP
                </span>
                <span className="font-mono text-[18px] font-medium tabular-nums text-[var(--accent-ink)]">
                  {user?.xp ?? 0}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-6 border-t border-[var(--border-hairline)] pt-4">
            <Button
              variant="danger"
              size="md"
              className="w-full"
              onClick={logout}
            >
              Log out
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
