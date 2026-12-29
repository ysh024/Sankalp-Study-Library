"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Grid3X3,
  Loader2,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
  User,
  Users,
} from "lucide-react";
import { useLibraryStore } from "@/lib/data/store";
import { en } from "@/i18n/en";

const THEME_KEY = "sankalp-theme";
const themeListeners = new Set<() => void>();
function subscribeTheme(cb: () => void) {
  themeListeners.add(cb);
  return () => {
    themeListeners.delete(cb);
  };
}
function getThemeSnapshot(): "light" | "dark" {
  try {
    return window.localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: "", color: "bg-slate-200 dark:bg-slate-700" };
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 1) return { score: 1, label: "Weak", color: "bg-rose-500" };
  if (score === 2) return { score: 2, label: "Fair", color: "bg-amber-500" };
  if (score === 3) return { score: 3, label: "Good", color: "bg-blue-500" };
  return { score: 4, label: "Strong", color: "bg-emerald-500" };
}

export default function LoginPage() {
  const router = useRouter();
  const { authStatus, refreshAuth, state, hydrated } = useLibraryStore();
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, () => "light");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useEffect(() => {
    if (authStatus === "authenticated") {
      router.replace("/");
    }
  }, [authStatus, router]);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {
      // ignore
    }
    for (const cb of themeListeners) cb();
  };

  const isSetup = authStatus === "needsSetup";
  const strength = getPasswordStrength(password);

  const handleKeyCheck = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === "function") {
      setCapsLockOn(e.getModifierState("CapsLock"));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!email.trim() || !email.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (isSetup) {
      if (!name.trim()) {
        setError("Enter your full name.");
        return;
      }
      if (password.length < 8) {
        setError("Password must be at least 8 characters.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
    } else if (!password) {
      setError("Enter your password.");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isSetup ? "/api/auth/setup" : "/api/auth/login";
      const payload = isSetup
        ? { name: name.trim(), email: email.trim(), password }
        : { email: email.trim(), password };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || "Sign in failed. Please check your credentials.");
        return;
      }
      await refreshAuth();
      router.replace("/");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputBase =
    "h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm font-medium text-slate-950 placeholder:text-slate-400 transition-[border-color,box-shadow] focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800/90 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-indigo-500";

  return (
    <div className="relative flex min-h-screen w-full bg-[#eef2f6] dark:bg-[#070b14]">
      {/* Theme Toggle (Top Right) */}
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Toggle color theme"
        className="absolute right-4 top-4 z-20 inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 shadow-xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-amber-300 dark:hover:bg-slate-800"
      >
        {hydrated && theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      {/* Left Brand Showcase Panel (Desktop lg+) */}
      <aside className="relative hidden w-[46%] flex-col justify-between overflow-hidden bg-slate-950 p-10 text-white lg:flex xl:p-14">
        {/* Subtle indigo ambient glow */}
        <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-indigo-600/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-0 h-80 w-80 rounded-full bg-blue-500/20 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 shadow-lg shadow-indigo-900/50">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <p className="text-lg font-extrabold tracking-tight">{state.settings.libraryName}</p>
            <p className="text-xs font-medium text-indigo-300">{en.app.tagline}</p>
          </div>
        </div>

        <div className="relative z-10 my-8 space-y-6">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold text-indigo-200">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Single-Hall Control Center
            </span>
            <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight xl:text-4xl">
              Manage all 72 seats, fees, and attendance in one glance.
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-300">
              Built for modern study libraries — zero paper registers, instant fee receipts, WhatsApp reminders, and strict Admin + Staff access.
            </p>
          </div>

          {/* Mini Seat Blueprint Visual Preview */}
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
            <div className="mb-2.5 flex items-center justify-between text-[11px] font-semibold text-slate-300">
              <span>Live Hall Blueprint Preview</span>
              <span className="text-emerald-400">4 Rows × 18 Seats</span>
            </div>
            <div className="space-y-1.5">
              {[
                "paid,paid,free,paid,due,paid,paid,free,paid,paid,paid,due,free,paid,paid,paid,paid,free",
                "paid,free,paid,paid,paid,over,paid,paid,free,paid,due,paid,paid,free,paid,paid,free,paid",
                "free,paid,paid,paid,free,paid,paid,due,paid,paid,free,paid,paid,paid,over,paid,paid,free",
                "paid,paid,paid,free,paid,paid,free,paid,paid,paid,paid,free,paid,due,paid,paid,paid,off",
              ].map((rowStr, rIdx) => (
                <div key={rIdx} className="grid grid-cols-[repeat(18,minmax(0,1fr))] gap-1">
                  {rowStr.split(",").map((st, cIdx) => (
                    <span
                      key={cIdx}
                      className={`h-2.5 rounded-[3px] ${
                        st === "paid"
                          ? "bg-blue-500/80"
                          : st === "free"
                            ? "bg-emerald-400/80"
                            : st === "due"
                              ? "bg-amber-400/90"
                              : st === "over"
                                ? "bg-rose-500"
                                : "bg-slate-700"
                      }`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 text-xs text-slate-200 sm:grid-cols-3">
            {[
              { icon: Grid3X3, label: "No Double Booking" },
              { icon: Users, label: "Admin + 1 Staff" },
              { icon: CheckCircle2, label: "Aadhaar Safe" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 font-semibold"
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
                  <span className="truncate">{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <p className="relative z-10 text-[11px] font-medium text-slate-400">
          Secured with scrypt hashing · HttpOnly signed sessions · Neon Serverless PostgreSQL
        </p>
      </aside>

      {/* Right Authentication Form Panel */}
      <main className="flex flex-1 items-center justify-center p-5 sm:p-8 lg:p-12">
        <div className="w-full max-w-[420px]">
          {/* Mobile Brand Header */}
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-lg font-extrabold tracking-tight text-slate-950 dark:text-white">
                {state.settings.libraryName}
              </p>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {en.app.tagline}
              </p>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-8 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/40">
            {authStatus === "loading" ? (
              <div className="space-y-4 py-8">
                <div className="h-6 w-40 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
                <div className="h-11 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70" />
                <div className="h-11 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70" />
                <div className="h-11 w-full animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
              </div>
            ) : (
              <>
                <div className="mb-6">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300">
                    {isSetup ? <ShieldCheck className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                    {isSetup ? "First-Time Admin Setup" : "Private Workspace · Admin & Staff"}
                  </span>
                  <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                    {isSetup ? "Create Admin Account" : "Welcome back"}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {isSetup
                      ? "Set up your single Admin account. You can assign up to 1 Staff login inside Settings later."
                      : "Sign in with your Admin or assigned Staff credentials to open the library dashboard."}
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  {isSetup && (
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Admin Name
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          required
                          value={name}
                          onChange={(e) => {
                            setName(e.target.value);
                            setError("");
                          }}
                          placeholder="e.g. Rajesh Kumar"
                          className={inputBase}
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          setError("");
                        }}
                        placeholder="you@example.com"
                        className={inputBase}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Password
                      </label>
                      {capsLockOn && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                          <AlertTriangle className="h-3 w-3" /> Caps Lock ON
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        autoComplete={isSetup ? "new-password" : "current-password"}
                        value={password}
                        onKeyUp={handleKeyCheck}
                        onKeyDown={handleKeyCheck}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setError("");
                        }}
                        placeholder={isSetup ? "Minimum 8 characters" : "Enter your password"}
                        className={`${inputBase} pr-11`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-white"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>

                    {isSetup && password.length > 0 && (
                      <div className="mt-2 flex items-center gap-2">
                        <div className="grid flex-1 grid-cols-4 gap-1">
                          {[1, 2, 3, 4].map((idx) => (
                            <span
                              key={idx}
                              className={`h-1 rounded-full transition-colors ${
                                idx <= strength.score
                                  ? strength.color
                                  : "bg-slate-200 dark:bg-slate-700"
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                          {strength.label}
                        </span>
                      </div>
                    )}
                  </div>

                  {isSetup && (
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Confirm Password
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          type={showPassword ? "text" : "password"}
                          required
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => {
                            setConfirmPassword(e.target.value);
                            setError("");
                          }}
                          placeholder="Repeat password"
                          className={inputBase}
                        />
                      </div>
                    </div>
                  )}

                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                    >
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 text-sm font-bold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Signing in...
                      </>
                    ) : (
                      <>
                        {isSetup ? "Create Admin Account & Enter" : "Sign In to Workspace"}
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-5 border-t border-slate-100 pt-4 text-center text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  No public signup · Authorized library staff only
                </div>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
