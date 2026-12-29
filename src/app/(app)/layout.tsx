"use client";

import React, { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  CalendarCheck,
  Compass,
  Grid3X3,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  Shield,
  Sun,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useLibraryStore } from "@/lib/data/store";
import { getPresentStudentIds } from "@/lib/domain/rules";
import { QuickJumpModal } from "@/components/ui/QuickJumpModal";
import { OnboardingTourModal, openOnboardingTour } from "@/components/ui/OnboardingTourModal";
import { en } from "@/i18n/en";

const NAV_ITEMS = [
  { href: "/", label: en.nav.dashboard, icon: LayoutDashboard, ownerOnly: false },
  { href: "/map", label: en.nav.map, icon: Grid3X3, ownerOnly: false },
  { href: "/students", label: en.nav.students, icon: Users, ownerOnly: false },
  { href: "/fees", label: en.nav.fees, icon: IndianRupee, ownerOnly: false },
  { href: "/attendance", label: en.nav.attendance, icon: CalendarCheck, ownerOnly: false },
  { href: "/reports", label: en.nav.reports, icon: BarChart3, ownerOnly: true },
  { href: "/settings", label: en.nav.settings, icon: Settings, ownerOnly: true },
];

const MOBILE_NAV = NAV_ITEMS.slice(0, 5);

const THEME_KEY = "sankalp-theme";
const SIDEBAR_KEY = "sankalp-sidebar-collapsed";

const uiListeners = new Set<() => void>();
function subscribeUI(cb: () => void) {
  uiListeners.add(cb);
  return () => {
    uiListeners.delete(cb);
  };
}
function emitUI() {
  for (const cb of uiListeners) cb();
}

function getThemeSnapshot(): "light" | "dark" {
  try {
    return window.localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}
function getCollapsedSnapshot(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_KEY) === "1";
  } catch {
    return false;
  }
}

function SidebarNav({ collapsed }: { collapsed: boolean }) {
  const pathname = usePathname();
  const { state } = useLibraryStore();

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-4">
      {!collapsed && (
        <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
          Workspace
        </p>
      )}
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.href);
        const hiddenForStaff = item.ownerOnly && state.role === "staff";
        return (
          <Link
            key={item.href}
            href={item.href}
            title={collapsed ? item.label : undefined}
            className={`flex items-center rounded-xl py-2.5 text-sm font-semibold transition ${
              collapsed ? "justify-center px-2" : "justify-between px-3"
            } ${
              active
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-950/40"
                : "text-slate-300 hover:bg-white/10 hover:text-white"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </span>
            {!collapsed && hiddenForStaff && (
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                  active ? "bg-white/20 text-white" : "bg-amber-400 text-slate-950"
                }`}
              >
                Owner
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function MobileBottomNav() {
  const pathname = usePathname();
  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <nav className="no-print fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-800 bg-slate-950 px-1 pb-[env(safe-area-inset-bottom)] pt-1 lg:hidden">
      {MOBILE_NAV.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[10px] font-semibold transition ${
              active ? "text-white" : "text-slate-400"
            }`}
          >
            <span
              className={`flex h-7 w-10 items-center justify-center rounded-full transition ${
                active ? "bg-indigo-600 text-white" : ""
              }`}
            >
              <Icon className="h-4 w-4" />
            </span>
            <span>{item.label === "Seat Map" ? "Map" : item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export default function AppShellLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const {
    state,
    hydrated,
    dbMode,
    authStatus,
    currentUser,
    isSyncing,
    syncError,
    setRole,
    resetDemoData,
    logout,
    refreshFromServer,
  } = useLibraryStore();
  const theme = useSyncExternalStore(subscribeUI, getThemeSnapshot, () => "light");
  const collapsed = useSyncExternalStore(subscribeUI, getCollapsedSnapshot, () => false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const insideCount = hydrated ? getPresentStudentIds(state.attendance).size : 0;
  const isMock = dbMode === "mock";

  useEffect(() => {
    if (authStatus === "needsSetup" || authStatus === "unauthenticated") {
      router.replace("/login");
    }
  }, [authStatus, router]);

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setQuickOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {
      // ignore
    }
    emitUI();
  };

  const toggleCollapsed = () => {
    const next = collapsed ? "0" : "1";
    try {
      window.localStorage.setItem(SIDEBAR_KEY, next);
    } catch {
      // ignore
    }
    if (next === "1") {
      document.documentElement.setAttribute("data-sidebar-collapsed", "1");
    } else {
      document.documentElement.removeAttribute("data-sidebar-collapsed");
    }
    emitUI();
  };

  return (
    <div className="flex min-h-screen bg-[#eef2f6] transition-colors dark:bg-[#070b14]">
      {/* High-Contrast Collapsible Dark Obsidian Sidebar */}
      <aside
        data-sidebar="main"
        className={`no-print sticky top-0 hidden h-screen shrink-0 flex-col border-r border-slate-800 bg-slate-950 text-white transition-[width] duration-200 lg:flex ${
          hydrated && collapsed ? "w-16" : "w-56"
        }`}
      >
        <div
          className={`flex items-center border-b border-white/10 py-4 ${
            collapsed ? "justify-center px-2" : "gap-3 px-4"
          }`}
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <BookOpen className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-bold leading-tight text-white">
                {state.settings.libraryName}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[10px] font-medium text-emerald-400">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                {en.app.tagline}
              </p>
            </div>
          )}
        </div>

        <Suspense fallback={<div className="flex-1 px-3 py-4" />}>
          <SidebarNav collapsed={collapsed} />
        </Suspense>

        <div className="border-t border-white/10 p-2.5">
          {!collapsed ? (
            <div className="rounded-xl border border-white/10 bg-slate-900 p-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
                  {currentUser?.role === "staff" ? (
                    <UserCheck className="h-4 w-4" />
                  ) : (
                    <Shield className="h-4 w-4" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-white">
                    {currentUser?.name ?? (authStatus === "loading" ? "Checking..." : "Signed out")}
                  </p>
                  <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-indigo-300">
                    {currentUser?.role === "staff" ? "Staff Account" : "Admin Account"}
                  </p>
                </div>
              </div>
              {currentUser?.email && (
                <p className="mt-2 truncate text-[11px] text-slate-400">{currentUser.email}</p>
              )}
            </div>
          ) : (
            <div
              title={currentUser ? `${currentUser.name} (${currentUser.role === "owner" ? "Admin" : "Staff"})` : "Account"}
              className="mb-1 flex w-full items-center justify-center rounded-xl bg-slate-900 p-2.5 text-indigo-400"
            >
              {currentUser?.role === "staff" ? <UserCheck className="h-4 w-4" /> : <Shield className="h-4 w-4" />}
            </div>
          )}

          <div className={`mt-2 flex items-center ${collapsed ? "flex-col gap-1" : "justify-between gap-1"}`}>
            {isMock ? (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(en.settings.resetConfirm)) resetDemoData();
                }}
                title="Reset Demo Data"
                className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-indigo-300 transition hover:bg-white/10 hover:text-white ${
                  collapsed ? "w-full justify-center" : ""
                }`}
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                {!collapsed && "Reset Demo"}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleLogout}
                title="Sign Out"
                className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white ${
                  collapsed ? "w-full justify-center" : ""
                }`}
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                {!collapsed && "Sign Out"}
              </button>
            )}
            <button
              type="button"
              onClick={toggleCollapsed}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar (more room for seat map)"}
              className="flex items-center justify-center rounded-xl p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Crisp High-Contrast Top Header */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-300/80 bg-white px-4 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors dark:border-slate-800 dark:bg-slate-900 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-950 text-white dark:bg-indigo-600">
              <BookOpen className="h-4 w-4" />
            </div>
            <span className="truncate text-sm font-bold text-slate-950 dark:text-white">
              {state.settings.libraryName}
            </span>
          </div>

          <div className="hidden items-center gap-2.5 lg:flex">
            <button
              type="button"
              onClick={() => setQuickOpen(true)}
              className="inline-flex w-72 items-center justify-between gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-indigo-500 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-500 dark:hover:bg-slate-700/80"
            >
              <span className="inline-flex items-center gap-2">
                <Search className="h-3.5 w-3.5" />
                Jump to seat, student, or page...
              </span>
              <kbd className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 ring-1 ring-slate-300 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
                Ctrl K
              </kbd>
            </button>
            <span
              className={`hidden items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold xl:inline-flex ${
                dbMode === "neon"
                  ? syncError
                    ? "bg-rose-600 text-white"
                    : isSyncing
                      ? "bg-amber-500 text-slate-950"
                      : "bg-emerald-600 text-white"
                  : dbMode === "mock"
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
              }`}
              title={syncError ?? undefined}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isSyncing ? "animate-pulse bg-slate-950" : "bg-white/90"
                }`}
              />
              {dbMode === "neon"
                ? syncError
                  ? "Sync Error"
                  : isSyncing
                    ? "Saving to Neon..."
                    : "Live · Neon DB"
                : dbMode === "mock"
                  ? en.app.prototypeBadge
                  : "Connecting..."}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden min-w-[118px] items-center justify-center gap-1.5 rounded-full border border-emerald-600/30 bg-emerald-50 px-2.5 py-1 text-xs font-bold tabular-nums text-emerald-900 sm:inline-flex dark:border-emerald-500/40 dark:bg-emerald-950/60 dark:text-emerald-300">
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-600 dark:bg-emerald-400" />
              {hydrated ? `${insideCount} Inside Now` : "Loading..."}
            </span>

            {/* Mobile Quick Search */}
            <button
              type="button"
              onClick={() => setQuickOpen(true)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 lg:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              aria-label="Quick search"
            >
              <Search className="h-4 w-4" />
            </button>

            {/* Manual Sync / Refresh button */}
            {dbMode === "neon" && (
              <button
                type="button"
                onClick={() => void refreshFromServer()}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                title="Sync latest data from Neon DB"
                aria-label="Refresh from database"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`} />
              </button>
            )}

            {/* Replay First-Visit Tutorial / Roadmap Button (available anytime) */}
            <button
              type="button"
              onClick={openOnboardingTour}
              className="hidden h-8 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 text-xs font-bold text-indigo-800 transition hover:bg-indigo-100 sm:inline-flex dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
              title="Open Quick Tour & Setup Roadmap"
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Tour</span>
            </button>

            {/* Light / Dark Mode Toggle (hydration-safe icon) */}
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700"
              title={hydrated && theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
              aria-label="Toggle color theme"
            >
              {hydrated && theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            {/* Clean Mobile Menu Button (replaces crammed header icons on phone) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 transition hover:bg-slate-100 lg:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              aria-label="Open menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Mobile Slide-Down Sheet Menu (Reports, Settings, Role/Demo, Sync, Sign Out) */}
        {mobileMenuOpen && (
          <div className="no-print border-b border-slate-200 bg-white px-4 py-3 shadow-lg lg:hidden dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-950 dark:text-white">
                  {currentUser?.name ?? "Demo User"}
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                  {state.role === "staff" ? "Staff Mode" : "Admin Mode"}
                  {hydrated ? ` · ${insideCount} inside now` : ""}
                </p>
              </div>
              {dbMode === "neon" && (
                <button
                  type="button"
                  onClick={() => {
                    void refreshFromServer();
                    setMobileMenuOpen(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                  Sync
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/reports"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <BarChart3 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                {en.nav.reports}
              </Link>
              <Link
                href="/settings"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <Settings className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                {en.nav.settings}
              </Link>
            </div>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                openOnboardingTour();
              }}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-800 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
            >
              <Compass className="h-3.5 w-3.5" />
              Quick Tour &amp; Roadmap
            </button>

            {isMock ? (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRole(state.role === "owner" ? "staff" : "owner");
                    setMobileMenuOpen(false);
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-indigo-500"
                >
                  <Shield className="h-3.5 w-3.5" />
                  Try {state.role === "owner" ? "Staff" : "Admin"} View
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(en.settings.resetConfirm)) resetDemoData();
                    setMobileMenuOpen(false);
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Demo
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void handleLogout();
                }}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-950 px-3 py-2.5 text-xs font-bold text-white dark:bg-rose-600"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            )}
          </div>
        )}

        {/* Interactive Client Demo Mode Banner (only shown when deployed without DATABASE_URL) */}
        {isMock && (
          <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs text-indigo-950 sm:px-5 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-200">
            <div className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                Live Demo
              </span>
              <span className="truncate font-medium">
                Sample data saved only in your browser — click anything freely.
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <div className="inline-flex rounded-lg border border-indigo-300 bg-white p-0.5 dark:border-indigo-700 dark:bg-slate-900">
                {(["owner", "staff"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold capitalize transition ${
                      state.role === r
                        ? "bg-indigo-600 text-white"
                        : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                    }`}
                  >
                    {r === "owner" ? "Admin" : "Staff"}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(en.settings.resetConfirm)) resetDemoData();
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-indigo-300 bg-white px-2 py-1 text-[10px] font-bold text-indigo-800 hover:bg-indigo-100 dark:border-indigo-700 dark:bg-slate-900 dark:text-indigo-300 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1640px] flex-1 px-3.5 pb-24 pt-4 sm:px-5 lg:pb-10">
          {syncError && (
            <div
              role="alert"
              className="no-print mb-4 flex items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
            >
              <span>Sync issue: {syncError}</span>
              <button
                type="button"
                onClick={() => void refreshFromServer()}
                className="shrink-0 rounded-lg bg-rose-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-600"
              >
                Retry
              </button>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <Suspense fallback={null}>
        <MobileBottomNav />
      </Suspense>

      <QuickJumpModal open={quickOpen} onClose={() => setQuickOpen(false)} />
      <OnboardingTourModal />
    </div>
  );
}
