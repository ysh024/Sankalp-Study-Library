"use client";

import React, { useMemo, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeftRight,
  Ban,
  Clock,
  LayoutGrid,
  Maximize2,
  Search,
} from "lucide-react";
import type { ComputedSeatInfo, Payment, RowLetter, Seat, SeatVisualState } from "@/types";
import { useLibraryStore } from "@/lib/data/store";
import { computeSeatMap } from "@/lib/domain/rules";
import { firstName, formatINR, formatShortDate, formatTime12h } from "@/lib/format";
import { SEAT_STATE_META } from "@/components/ui/primitives";
import { AssignSeatModal } from "@/components/seat-map/AssignSeatModal";
import { SeatActionDrawer } from "@/components/seat-map/SeatActionDrawer";
import { CollectFeeModal } from "@/components/modals/CollectFeeModal";
import { ReceiptModal } from "@/components/modals/ReceiptModal";
import { en } from "@/i18n/en";

// Isolated hover/focus pub-sub so hovering across seats NEVER re-renders the 72-seat grid or shifts layout (0.000 CLS)
let hoveredSeatRef: ComputedSeatInfo | null = null;
const hoverListeners = new Set<() => void>();
function setHoveredSeat(info: ComputedSeatInfo | null) {
  if (hoveredSeatRef?.seat.id === info?.seat.id && hoveredSeatRef?.state === info?.state) return;
  hoveredSeatRef = info;
  for (const cb of hoverListeners) cb();
}
function subscribeHover(cb: () => void) {
  hoverListeners.add(cb);
  return () => {
    hoverListeners.delete(cb);
  };
}
function getHoveredSeatSnapshot() {
  return hoveredSeatRef;
}

/** Clean architectural door with swing arc placed right beside Seat 1 */
function EntranceDoor({ align = "left", vertical = false }: { align?: "left" | "right"; vertical?: boolean }) {
  if (vertical) {
    return (
      <div className="mt-2 flex items-center justify-center gap-2 rounded-xl border border-emerald-400 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
        <svg viewBox="0 0 28 28" className="h-5 w-5 shrink-0" aria-hidden="true">
          <path d="M4 24 V4" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M4 4 A20 20 0 0 1 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 2" />
          <path d="M4 24 H24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <span>Main Door · Starts at Seat 1</span>
      </div>
    );
  }

  return (
    <div
      className={`flex w-14 shrink-0 flex-col items-center justify-center border border-emerald-400 bg-emerald-50/90 py-1.5 text-center dark:border-emerald-700 dark:bg-emerald-950/50 ${
        align === "left" ? "rounded-l-xl" : "rounded-r-xl"
      }`}
      title="Main Entrance Door — Seat 1 starts here"
    >
      <svg
        viewBox="0 0 36 36"
        className={`h-7 w-7 text-emerald-700 dark:text-emerald-400 ${align === "right" ? "-scale-x-100" : ""}`}
        aria-hidden="true"
      >
        <line x1="6" y1="6" x2="6" y2="30" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        <line x1="6" y1="30" x2="29" y2="30" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        <path
          d="M6 6 A24 24 0 0 1 29 30"
          fill="rgba(16,185,129,0.14)"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="3 2"
        />
        <path
          d="M16 17 H27 M23 13 L27 17 L23 21"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="mt-0.5 text-[7.5px] font-extrabold uppercase leading-none text-emerald-800 dark:text-emerald-300">
        Door
      </span>
      <span className="text-[7px] font-semibold leading-tight text-emerald-700 dark:text-emerald-400">
        Seat 1
      </span>
    </div>
  );
}

/** Sleek laminated office study desk counter (for wall edges & double-sided middle table) */
function DeskStrip({
  count,
  label,
  middle = false,
}: {
  count: number;
  label?: string;
  middle?: boolean;
}) {
  return (
    <div
      className={`desk-surface relative grid w-full grid-cols-[repeat(18,minmax(0,1fr))] overflow-hidden rounded-[4px] border ${
        middle ? "h-[16px]" : "h-[9px]"
      }`}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className={idx > 0 ? "border-l border-[#8f6c47]/40 dark:border-[#8f7154]/35" : ""}
        />
      ))}
      {middle && (
        <div className="pointer-events-none absolute inset-x-0 top-1/2 h-[1.5px] -translate-y-1/2 bg-[#6f4f2f]/70 dark:bg-[#b5916e]/60" />
      )}
      {label && middle && (
        <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded bg-[#f6f3ee]/95 px-2.5 text-[7px] font-bold uppercase tracking-[0.18em] text-[#6d5133] dark:bg-[#1a211e]/95 dark:text-amber-200/80">
          {label}
        </span>
      )}
    </div>
  );
}

/** Fixed-height Live Seat Inspector Strip — zero floating popovers, zero layout shift, zero grid re-renders */
function SeatInspectorBar({ defaultHint }: { defaultHint: string }) {
  const info = useSyncExternalStore(subscribeHover, getHoveredSeatSnapshot, () => null);
  const meta = info ? SEAT_STATE_META[info.state] : null;

  return (
    <div
      style={{ contain: "layout style" }}
      className="neo-inset mt-3 hidden h-10 items-center justify-between gap-3 overflow-hidden rounded-xl px-3.5 text-xs md:flex"
    >
      {info && meta ? (
        <>
          <div className="flex min-w-0 items-center gap-2.5">
            <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${meta.pillBg}`}>
              {meta.label}
            </span>
            <span className="shrink-0 font-bold tabular-nums text-slate-950 dark:text-white">
              Seat {info.seat.displayLabel} · Row {info.seat.row}
            </span>
            {info.student ? (
              <span className="truncate font-medium text-slate-700 dark:text-slate-300">
                {info.student.name} · {info.student.mobile} · {info.student.exam}
              </span>
            ) : info.state === "disabled" ? (
              <span className="text-slate-500 dark:text-slate-400">Out of service · click to enable</span>
            ) : (
              <span className="font-medium text-emerald-700 dark:text-emerald-400">
                Available · click to assign seat
              </span>
            )}
            {info.isPresentNow && (
              <span className="shrink-0 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                Inside Now
              </span>
            )}
          </div>
          {info.allotment && (
            <div className="flex shrink-0 items-center gap-3 tabular-nums">
              <span className="text-slate-500 dark:text-slate-400">
                Until {formatShortDate(info.allotment.paidUntil)}
              </span>
              <span
                className={
                  info.balanceDue > 0
                    ? "font-bold text-rose-600 dark:text-rose-400"
                    : "font-semibold text-emerald-700 dark:text-emerald-400"
                }
              >
                {info.balanceDue > 0 ? `${formatINR(info.balanceDue)} due` : "Paid"}
              </span>
            </div>
          )}
        </>
      ) : (
        <span className="truncate text-slate-500 dark:text-slate-400">{defaultHint}</span>
      )}
    </div>
  );
}

const SeatTile = React.memo(function SeatTile({
  info,
  zoom,
  deskEdge,
  highlighted,
  dimmed,
  gridPos,
  onClick,
  onHover,
  onLeave,
}: {
  info: ComputedSeatInfo;
  zoom: boolean;
  deskEdge: "top" | "bottom" | "none";
  highlighted: boolean;
  dimmed: boolean;
  gridPos?: string;
  onClick: () => void;
  onHover: () => void;
  onLeave: () => void;
}) {
  const meta = SEAT_STATE_META[info.state];
  const isOverdue = info.state === "overdue";

  const shape =
    deskEdge === "top"
      ? "rounded-t-md rounded-b-xl"
      : deskEdge === "bottom"
        ? "rounded-t-xl rounded-b-md"
        : "rounded-xl";

  return (
    <button
      type="button"
      data-grid-pos={gridPos}
      onClick={onClick}
      onMouseEnter={onHover}
      onMouseLeave={onLeave}
      onFocus={onHover}
      onBlur={onLeave}
      style={{ contain: "layout style" }}
      className={`neo-seat group relative flex flex-col items-center justify-between overflow-hidden text-center transition-[background-color,border-color,opacity] duration-150 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-indigo-500 ${shape} ${
        zoom
          ? "h-[78px] w-[70px] shrink-0 px-1.5 py-2"
          : "h-[68px] w-full min-w-0 px-0.5 py-2 md:h-[64px] 2xl:h-[74px]"
      } ${meta.bg} ${meta.border} ${meta.text} ${
        highlighted ? "ring-2 ring-inset ring-indigo-600" : ""
      } ${dimmed ? "opacity-20" : "hover:ring-2 hover:ring-inset hover:ring-indigo-500/80"}`}
      aria-label={`Seat ${info.seat.displayLabel} ${meta.label}${info.student ? ` - ${info.student.name}` : ""}`}
    >
      {/* Absolute 4px top accent bar — never changes border width or shifts inner layout */}
      <span className={`pointer-events-none absolute inset-x-0 top-0 h-[4px] ${meta.topBar}`} />

      {info.isPresentNow && (
        <span
          className={`pointer-events-none absolute right-1 top-1.5 h-2 w-2 rounded-full ${
            isOverdue
              ? "bg-emerald-300 ring-1 ring-red-900 shadow-[0_0_6px_rgba(110,231,183,0.9)]"
              : "bg-emerald-400 ring-1 ring-white shadow-[0_0_6px_rgba(16,185,129,0.85)] dark:ring-[#1a211e]"
          }`}
        />
      )}

      <span className={`font-bold leading-none tabular-nums ${zoom ? "mt-1 text-base" : "mt-0.5 text-[13px] xl:text-[15px]"}`}>
        {info.seat.displayLabel}
      </span>

      <span
        className={`block h-[11px] w-full truncate font-medium leading-[11px] ${meta.subtext} ${
          zoom ? "text-[10px]" : "text-[8.5px] md:hidden lg:block"
        }`}
      >
        {info.student ? firstName(info.student.name) : info.state === "disabled" ? "—" : "+"}
      </span>

      <span
        className={`text-[7.5px] font-bold uppercase leading-none tracking-wider ${
          isOverdue
            ? "text-red-50"
            : info.state === "paid"
              ? "text-blue-700 dark:text-blue-400"
              : info.state === "due"
                ? "text-amber-800 dark:text-amber-300"
                : info.state === "available"
                  ? "text-emerald-700/85 dark:text-emerald-400/85"
                  : "text-slate-500"
        }`}
      >
        {info.state === "available" ? "Free" : info.state === "disabled" ? "Off" : meta.label}
      </span>
    </button>
  );
});

export function HallMapView() {
  const searchParams = useSearchParams();
  const { state, todayISO } = useLibraryStore();

  const activeShift = state.shifts.find((s) => s.isActive) ?? state.shifts[0] ?? null;
  const focusParam = searchParams.get("focus") ?? "";

  const [stateFilter, setStateFilter] = useState<SeatVisualState | "all" | "active" | "inside">("all");
  const [searchQuery, setSearchQuery] = useState(focusParam);
  const [zoom, setZoom] = useState(false);
  const [flipHorizontal, setFlipHorizontal] = useState(false);

  const [assignSeatTarget, setAssignSeatTarget] = useState<Seat | null>(null);
  const [drawerSeatId, setDrawerSeatId] = useState<string | null>(null);
  const [collectAllotmentId, setCollectAllotmentId] = useState<string | null>(null);
  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);

  const seatInfos = useMemo(
    () =>
      activeShift
        ? computeSeatMap({
            seats: state.seats,
            shifts: state.shifts,
            allotments: state.allotments,
            students: state.students,
            payments: state.payments,
            attendance: state.attendance,
            selectedShiftId: activeShift.id,
            todayISO,
            dueWarningDays: state.settings.dueWarningDays,
          })
        : [],
    [state, activeShift, todayISO]
  );

  const counts = useMemo(() => {
    const c = { available: 0, paid: 0, due: 0, overdue: 0, disabled: 0, active: 0, inside: 0 };
    for (const s of seatInfos) {
      c[s.state]++;
      if (s.state !== "available" && s.state !== "disabled") c.active++;
      if (s.isPresentNow) c.inside++;
    }
    return c;
  }, [seatInfos]);

  const orderRow = (row: RowLetter) => {
    const items = seatInfos.filter((s) => s.seat.row === row);
    return flipHorizontal ? items.slice().reverse() : items;
  };

  // Reversed blueprint order: Row D (55–72) on top, Middle Table (C & B), Row A (1–18) with Main Door on bottom!
  const rowD = orderRow("D");
  const rowC = orderRow("C");
  const rowB = orderRow("B");
  const rowA = orderRow("A");

  const q = searchQuery.trim().toLowerCase();
  const isMatch = (info: ComputedSeatInfo) => {
    const matchesState =
      stateFilter === "all" ||
      (stateFilter === "active"
        ? info.state !== "available" && info.state !== "disabled"
        : stateFilter === "inside"
          ? info.isPresentNow
          : info.state === stateFilter);
    const matchesQuery =
      !q ||
      info.seat.displayLabel.toLowerCase().includes(q) ||
      String(info.seat.number) === q ||
      (info.student?.name.toLowerCase().includes(q) ?? false) ||
      (info.student?.mobile.includes(q) ?? false);
    return {
      highlighted: Boolean(q && matchesQuery),
      dimmed: !matchesState || (Boolean(q) && !matchesQuery),
    };
  };

  const getRowStats = (row: RowLetter) => {
    const items = seatInfos.filter((s) => s.seat.row === row);
    const occupied = items.filter((s) => s.state !== "disabled" && s.allotment !== null).length;
    const total = items.filter((s) => s.state !== "disabled").length;
    return `${occupied}/${total}`;
  };

  const handleSeatClick = (info: ComputedSeatInfo) => {
    setHoveredSeat(null);
    if (info.state === "available") setAssignSeatTarget(info.seat);
    else setDrawerSeatId(info.seat.id);
  };

  const drawerInfo = drawerSeatId ? seatInfos.find((i) => i.seat.id === drawerSeatId) ?? null : null;
  const collectAllotment = collectAllotmentId
    ? state.allotments.find((a) => a.id === collectAllotmentId) ?? null
    : null;
  const receiptAllotment = receiptPayment
    ? state.allotments.find((a) => a.id === receiptPayment.allotmentId) ?? null
    : null;

  const renderBadge = (row: RowLetter, note: string) => {
    const items = seatInfos.filter((s) => s.seat.row === row);
    const occ = items.filter((s) => s.state !== "disabled" && s.allotment !== null).length;
    const tot = items.filter((s) => s.state !== "disabled").length;
    const pct = tot > 0 ? Math.round((occ / tot) * 100) : 0;
    return (
      <div className="neo-surface-sm flex w-14 shrink-0 flex-col items-center justify-center rounded-xl px-1.5 py-1.5 text-center">
        <span className="text-xs font-bold leading-none text-slate-900 dark:text-white">Row {row}</span>
        <span className="mt-1 inline-block min-w-[32px] text-[9px] font-semibold leading-none text-emerald-700 tabular-nums dark:text-emerald-400">
          {occ}/{tot}
        </span>
        <div className="neo-inset mt-1 h-1.5 w-full overflow-hidden rounded-full">
          <div className="h-full rounded-full bg-emerald-600 dark:bg-emerald-400" style={{ width: `${pct}%` }} />
        </div>
        <span className="mt-0.5 text-[7px] leading-none text-slate-500 dark:text-slate-400">{note}</span>
      </div>
    );
  };

  const renderRowSeats = (seats: ComputedSeatInfo[], deskEdge: "top" | "bottom", rowIdx: number) => (
    <div className="grid min-w-0 flex-1 grid-cols-[repeat(18,minmax(0,1fr))] gap-1">
      {seats.map((info, colIdx) => {
        const { highlighted, dimmed } = isMatch(info);
        return (
          <SeatTile
            key={info.seat.id}
            info={info}
            zoom={false}
            deskEdge={deskEdge}
            highlighted={highlighted}
            dimmed={dimmed}
            gridPos={`${rowIdx}-${colIdx}`}
            onClick={() => handleSeatClick(info)}
            onHover={() => setHoveredSeat(info)}
            onLeave={() => setHoveredSeat(null)}
          />
        );
      })}
    </div>
  );

  const handleGridKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    const pos = target?.getAttribute("data-grid-pos");
    if (!pos) return;
    const [rStr, cStr] = pos.split("-");
    let r = Number(rStr);
    let c = Number(cStr);
    if (e.key === "ArrowRight") c = Math.min(17, c + 1);
    else if (e.key === "ArrowLeft") c = Math.max(0, c - 1);
    else if (e.key === "ArrowDown") r = Math.min(3, r + 1);
    else if (e.key === "ArrowUp") r = Math.max(0, r - 1);
    else return;
    e.preventDefault();
    const next = e.currentTarget.querySelector<HTMLButtonElement>(`[data-grid-pos="${r}-${c}"]`);
    next?.focus();
  };

  const renderZoomRow = (row: RowLetter, seats: ComputedSeatInfo[], note: string) => (
    <div className="flex items-center gap-2">
      <div className="sticky left-0 z-20 flex w-16 shrink-0 flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 py-2 text-center shadow-xs dark:border-slate-700 dark:bg-slate-800">
        <span className="text-sm font-bold leading-none text-slate-900 dark:text-white">Row {row}</span>
        <span className="mt-1 text-[9px] font-semibold text-blue-700 dark:text-blue-400">{getRowStats(row)}</span>
        <span className="text-[7px] text-slate-500 dark:text-slate-400">{note}</span>
      </div>
      <div className="flex items-center gap-1.5 py-0.5 pr-2">
        {seats.map((info) => {
          const { highlighted, dimmed } = isMatch(info);
          return (
            <SeatTile
              key={info.seat.id}
              info={info}
              zoom
              deskEdge="none"
              highlighted={highlighted}
              dimmed={dimmed}
              onClick={() => handleSeatClick(info)}
              onHover={() => setHoveredSeat(info)}
              onLeave={() => setHoveredSeat(null)}
            />
          );
        })}
      </div>
    </div>
  );

  const mobileCols: Array<{ row: RowLetter; sub: string; seats: ComputedSeatInfo[] }> = [
    { row: "D", sub: "Wall", seats: rowD },
    { row: "C", sub: "Table", seats: rowC },
    { row: "B", sub: "Table", seats: rowB },
    { row: "A", sub: "Door", seats: rowA },
  ];

  return (
    <div className="space-y-4">
      {/* Clean Minimal Control Strip */}
      <div className="neo-card flex flex-col gap-3 rounded-2xl p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl dark:text-white">
              {en.hall.title}
            </h1>
            {activeShift && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <Clock className="h-3.5 w-3.5" />
                {formatTime12h(activeShift.startTime)} – {formatTime12h(activeShift.endTime)}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-56 sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={en.hall.searchPlaceholder}
                className="neo-inset w-full rounded-xl py-2 pl-9 pr-3 text-sm text-slate-950 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:text-white"
              />
            </div>
            <button
              type="button"
              onClick={() => setFlipHorizontal((f) => !f)}
              title="Reverse seat order left ↔ right (1→18 or 18→1)"
              className={`inline-flex min-w-[92px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold tabular-nums transition ${
                flipHorizontal
                  ? "border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" />
              {flipHorizontal ? "18 → 1" : "1 → 18"}
            </button>
            <button
              type="button"
              onClick={() => setZoom((v) => !v)}
              className="neo-btn inline-flex min-w-[88px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              {zoom ? <LayoutGrid className="h-3.5 w-3.5 shrink-0" /> : <Maximize2 className="h-3.5 w-3.5 shrink-0" />}
              {zoom ? "Fit 72" : "Zoom"}
            </button>
          </div>
        </div>

        {/* Filter Pills (single scrollable row on mobile so seats appear immediately) */}
        <div className="hall-scroll flex flex-nowrap items-center gap-1.5 overflow-x-auto border-t border-slate-100 pb-1 pt-3 sm:flex-wrap sm:overflow-visible sm:pb-0 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setStateFilter("all")}
            className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition ${
              stateFilter === "all"
                ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-950"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            }`}
          >
            All <span className="ml-1 opacity-75 tabular-nums">{seatInfos.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setStateFilter(stateFilter === "active" ? "all" : "active")}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
              stateFilter === "active"
                ? "border-indigo-700 bg-indigo-600 text-white ring-2 ring-indigo-500/40 ring-offset-1 dark:ring-offset-[#1a211e]"
                : "border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/70"
            }`}
          >
            <span>Active</span>
            <span className="opacity-80 tabular-nums">{counts.active}</span>
          </button>
          {(["available", "paid", "due", "overdue", "disabled"] as SeatVisualState[]).map((s) => {
            const meta = SEAT_STATE_META[s];
            const active = stateFilter === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setStateFilter(active ? "all" : s)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${meta.pillBg} ${
                  active ? "ring-2 ring-slate-900/30 ring-offset-1 dark:ring-white/40" : "opacity-90 hover:opacity-100"
                }`}
              >
                <span>{meta.label}</span>
                <span className="opacity-80 tabular-nums">{counts[s]}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setStateFilter(stateFilter === "inside" ? "all" : "inside")}
            className={`ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
              stateFilter === "inside"
                ? "border-emerald-600 bg-emerald-600 text-white ring-2 ring-emerald-500/40 ring-offset-1 dark:ring-offset-[#1a211e]"
                : "border-emerald-300/80 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/50"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                stateFilter === "inside"
                  ? "bg-white"
                  : "bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.8)]"
              }`}
            />
            <span>Inside now</span>
            <span className="opacity-80 tabular-nums">{counts.inside}</span>
          </button>
        </div>
      </div>

      {/* Clean Single-Frame Hall Blueprint (Reversed: D on top → Middle Table C/B → A + Door on bottom) */}
      <div className="neo-card min-h-[470px] rounded-2xl p-4 sm:p-5">
        {!zoom ? (
          <>
            <div className="hidden md:block" onKeyDown={handleGridKeyDown}>
              {/* Row D (Top — Back Wall Side) */}
              <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
                <span>Back Wall · Row D (Seats 55–72)</span>
                <span>{getRowStats("D")} occupied</span>
              </div>
              <div className="flex items-stretch gap-2">
                {renderBadge("D", "Wall")}
                <div className="min-w-0 flex-1 space-y-1">
                  <DeskStrip count={18} />
                  {renderRowSeats(rowD, "top", 0)}
                </div>
              </div>

              {/* Walking Aisle */}
              <div className="my-3.5 flex items-center gap-2">
                <div className="w-14 shrink-0" />
                <div className="flex flex-1 items-center gap-3">
                  <div className="h-px flex-1 border-t border-dashed border-slate-200 dark:border-slate-700" />
                  <span className="text-[9px] font-semibold uppercase tracking-[0.28em] text-slate-400">
                    Walking Aisle
                  </span>
                  <div className="h-px flex-1 border-t border-dashed border-slate-200 dark:border-slate-700" />
                </div>
              </div>

              {/* Middle Double-Sided Office Study Table (Row C + Table + Row B) */}
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {renderBadge("C", "Table")}
                  {renderRowSeats(rowC, "bottom", 1)}
                </div>

                <div className="flex items-center gap-2 py-0.5">
                  <div className="w-14 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <DeskStrip count={18} middle label="Middle Shared Study Table" />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {renderBadge("B", "Table")}
                  {renderRowSeats(rowB, "top", 2)}
                </div>
              </div>

              {/* Walking Aisle */}
              <div className="my-3.5 flex items-center gap-2">
                <div className="w-14 shrink-0" />
                <div className="flex flex-1 items-center gap-3">
                  <div className="h-px flex-1 border-t border-dashed border-slate-200 dark:border-slate-700" />
                  <span className="text-[9px] font-semibold uppercase tracking-[0.28em] text-slate-400">
                    Walking Aisle
                  </span>
                  <div className="h-px flex-1 border-t border-dashed border-slate-200 dark:border-slate-700" />
                </div>
              </div>

              {/* Row A (Bottom — Entry Wall Side, Main Door right next to Seat 1!) */}
              <div className="flex items-stretch gap-2">
                {!flipHorizontal && <EntranceDoor align="left" />}
                <div className="min-w-0 flex-1 space-y-1">
                  {renderRowSeats(rowA, "bottom", 3)}
                  <DeskStrip count={18} />
                </div>
                {flipHorizontal && <EntranceDoor align="right" />}
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
                <span className="text-emerald-700 dark:text-emerald-400">
                  {flipHorizontal ? "Wall Side · Row A (18 → 1) · Door on Right →" : "← Main Door · Seat 1 starts here (Row A)"}
                </span>
                <span>{getRowStats("A")} occupied</span>
              </div>
            </div>

            {/* Phone (< md): Vertical 4-column hall (D on left → Table C/B → A + Door on bottom) */}
            <div className="md:hidden">
              <div className="grid grid-cols-[1fr_12px_1fr_10px_1fr_12px_1fr] items-stretch gap-1">
                {mobileCols.map((col, idx) => {
                  const colEl = (
                    <div key={col.row} className="flex flex-col gap-1.5">
                      <div className="rounded-lg border border-slate-200 bg-slate-50 py-1.5 text-center dark:border-slate-700 dark:bg-slate-800">
                        <p className="text-[11px] font-bold leading-none text-slate-900 dark:text-white">
                          Row {col.row}
                        </p>
                        <p className="mt-0.5 text-[8.5px] font-semibold text-blue-700 dark:text-blue-400">
                          {getRowStats(col.row)}
                        </p>
                        <p className="text-[7px] text-slate-500 dark:text-slate-400">{col.sub}</p>
                      </div>
                      {col.seats.map((info) => {
                        const { highlighted, dimmed } = isMatch(info);
                        return (
                          <SeatTile
                            key={info.seat.id}
                            info={info}
                            zoom={false}
                            deskEdge="none"
                            highlighted={highlighted}
                            dimmed={dimmed}
                            onClick={() => handleSeatClick(info)}
                            onHover={() => {}}
                            onLeave={() => {}}
                          />
                        );
                      })}
                    </div>
                  );
                  if (idx === 0 || idx === 2) {
                    return (
                      <React.Fragment key={col.row}>
                        {colEl}
                        <div className="flex items-center justify-center rounded border border-dashed border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950">
                          <span className="[writing-mode:vertical-rl] rotate-180 text-[7px] font-semibold uppercase tracking-[0.2em] text-slate-400">
                            Aisle
                          </span>
                        </div>
                      </React.Fragment>
                    );
                  }
                  if (idx === 1) {
                    return (
                      <React.Fragment key={col.row}>
                        {colEl}
                        <div className="desk-surface flex items-center justify-center rounded-sm border">
                          <span className="[writing-mode:vertical-rl] rotate-180 text-[7px] font-bold uppercase tracking-[0.15em] text-[#5c3d1e] dark:text-amber-200">
                            Desk
                          </span>
                        </div>
                      </React.Fragment>
                    );
                  }
                  return colEl;
                })}
              </div>
              <EntranceDoor vertical />
            </div>
          </>
        ) : (
          <div className="hall-scroll overflow-x-auto pb-2">
            <div className="min-w-max space-y-3">
              {renderZoomRow("D", rowD, "Back Wall")}
              <div className="ml-16 h-px border-t border-dashed border-slate-200 dark:border-slate-700" />
              {renderZoomRow("C", rowC, "Middle Desk")}
              <div className="desk-surface ml-16 h-3.5 rounded border" />
              {renderZoomRow("B", rowB, "Middle Desk")}
              <div className="ml-16 h-px border-t border-dashed border-slate-200 dark:border-slate-700" />
              {renderZoomRow("A", rowA, "Door · #1")}
            </div>
          </div>
        )}

        {/* Fixed-height Live Seat Inspector Strip (0.000 CLS on hover & keyboard focus) */}
        <SeatInspectorBar
          defaultHint={`Hover or focus any seat with Arrow Keys to preview student & fee status · Click ${
            flipHorizontal ? "18 → 1" : "1 → 18"
          } to flip entrance side.`}
        />

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 md:hidden dark:text-slate-400">
          <span>Tap any seat to assign or manage.</span>
          {state.role === "owner" && counts.disabled > 0 && (
            <button
              type="button"
              onClick={() => setStateFilter("disabled")}
              className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-indigo-600 dark:text-slate-300"
            >
              <Ban className="h-3.5 w-3.5" /> {counts.disabled} disabled
            </button>
          )}
        </div>
      </div>

      <AssignSeatModal
        open={Boolean(assignSeatTarget)}
        onClose={() => setAssignSeatTarget(null)}
        seat={assignSeatTarget}
        shift={activeShift}
        onAssigned={(receipt) => {
          if (receipt) setReceiptPayment(receipt);
        }}
      />

      <SeatActionDrawer
        open={Boolean(drawerInfo)}
        onClose={() => setDrawerSeatId(null)}
        info={drawerInfo}
        selectedShift={activeShift}
        onCollectFee={(allotmentId) => setCollectAllotmentId(allotmentId)}
      />

      <CollectFeeModal
        open={Boolean(collectAllotment)}
        onClose={() => setCollectAllotmentId(null)}
        allotment={collectAllotment}
        onSuccess={(p) => setReceiptPayment(p)}
      />

      <ReceiptModal
        open={Boolean(receiptPayment)}
        onClose={() => setReceiptPayment(null)}
        payment={receiptPayment}
        student={receiptPayment ? state.students.find((s) => s.id === receiptPayment.studentId) ?? null : null}
        seat={receiptAllotment ? state.seats.find((s) => s.id === receiptAllotment.seatId) ?? null : null}
        shift={receiptAllotment ? state.shifts.find((s) => s.id === receiptAllotment.shiftId) ?? null : null}
        libraryName={state.settings.libraryName}
        libraryAddress={state.settings.address}
        libraryPhone={state.settings.phone}
      />
    </div>
  );
}
