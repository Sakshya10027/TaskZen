import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import Button from "../components/ui/Button";
import BrandMark from "../components/ui/BrandMark";
import ToggleTheme from "../components/ui/ToggleTheme";
import axiosClient from "../api/axiosClient";

export default function Register() {
  const { register, refreshMe } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    try {
      setError("");
      setSubmitting(true);
      await register(form);
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.message || "Registration failed");
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    const tryInit = () => {
      if (window.google && import.meta.env.VITE_GOOGLE_CLIENT_ID) {
        window.google.accounts.id.initialize({
          client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
          callback: async (resp) => {
            try {
              setError("");
              const { data } = await axiosClient.post("/auth/google", {
                idToken: resp.credential,
              });
              localStorage.setItem("accessToken", data.accessToken);
              localStorage.setItem("refreshToken", data.refreshToken);
              await refreshMe();
              navigate("/");
            } catch (err) {
              setError(err.response?.data?.message || "Google sign up failed");
            }
          },
        });
        window.google.accounts.id.renderButton(
          document.getElementById("googleBtnRegister"),
          {
            theme: "outline",
            size: "large",
          }
        );
      }
    };
    tryInit();
  }, [navigate, refreshMe]);

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]">
      <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
        <BrandMark size={20} />
        <ToggleTheme />
      </header>

      <main className="mx-auto grid max-w-5xl grid-cols-1 items-center gap-10 px-6 py-10 md:grid-cols-2 md:py-20">
        <div className="space-y-4">
          <h1 className="text-[36px] font-medium leading-[1.1] tracking-[-0.02em] text-[var(--text-primary)] sm:text-[42px]">
            A focused home for tasks, timers, and steady progress
          </h1>
          <p className="max-w-md text-[15px] leading-relaxed text-[var(--text-secondary)]">
            Track live deadlines, earn XP as you finish work, and review
            weekly completion trends.
          </p>
        </div>

        <div className="tz-surface mx-auto w-full max-w-md rounded-2xl p-6 sm:p-7">
          <h2 className="text-[20px] font-medium text-[var(--text-primary)]">
            Create account
          </h2>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            Set up your TaskZen profile
          </p>

          <div id="googleBtnRegister" className="mt-5 empty:hidden" />

          <form onSubmit={submit} className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                Name
              </label>
              <input
                type="text"
                placeholder="Your name"
                className="tz-input h-10 w-full px-3 text-[14px]"
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: e.target.value }))
                }
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                Email
              </label>
              <input
                type="email"
                placeholder="you@example.com"
                className="tz-input h-10 w-full px-3 text-[14px]"
                value={form.email}
                onChange={(e) =>
                  setForm((f) => ({ ...f, email: e.target.value }))
                }
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                Password
              </label>
              <input
                type="password"
                placeholder="At least 6 characters"
                className="tz-input h-10 w-full px-3 text-[14px]"
                value={form.password}
                onChange={(e) =>
                  setForm((f) => ({ ...f, password: e.target.value }))
                }
                required
              />
            </div>

            {error && (
              <div className="rounded-lg border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3 py-2 text-[13px] text-[var(--danger)]">
                {error}
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full"
              disabled={submitting}
            >
              {submitting ? "Creating account..." : "Create account"}
            </Button>
          </form>

          <p className="mt-5 text-center text-[13px] text-[var(--text-secondary)]">
            Already have an account?{" "}
            <Link
              to="/login"
              className="font-medium text-[var(--accent-ink)] hover:underline"
            >
              Sign in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
