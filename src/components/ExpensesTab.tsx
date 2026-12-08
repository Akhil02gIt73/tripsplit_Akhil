"use client";

import { useMemo, useState } from "react";
import {
  Bed,
  BookmarkCheck,
  Calendar,
  Car,
  Compass,
  Edit3,
  MapPin,
  Plus,
  Receipt,
  Search,
  ShieldAlert,
  ShoppingBag,
  Tag,
  Trash2,
  Utensils,
  X,
} from "lucide-react";
import {
  CATEGORY_META,
  formatMoney,
  getMemberEligibility,
  matchesExpenseSearch,
} from "@/lib/finance";
import { resolveStopBilingual } from "@/lib/travelGuide";
import type {
  Expense,
  ExpenseCategory,
  Trip,
  TripAnalysis,
  TripMember,
} from "@/lib/types";
import type { TripAction } from "@/lib/mutations";

interface ExpensesTabProps {
  trip: Trip;
  analysis: TripAnalysis;
  activeMember: TripMember;
  busy: boolean;
  onOpenAdd: () => void;
  onEditExpense: (expense: Expense) => void;
  onAction: (action: TripAction) => Promise<void>;
}

function CategoryBadgeIcon({ cat }: { cat: ExpenseCategory }) {
  switch (cat) {
    case "stay":
      return <Bed className="h-3.5 w-3.5" />;
    case "food":
      return <Utensils className="h-3.5 w-3.5" />;
    case "transport":
      return <Car className="h-3.5 w-3.5" />;
    case "activities":
      return <Compass className="h-3.5 w-3.5" />;
    case "shopping":
      return <ShoppingBag className="h-3.5 w-3.5" />;
    default:
      return <Tag className="h-3.5 w-3.5" />;
  }
}

export default function ExpensesTab({
  trip,
  analysis,
  activeMember,
  busy,
  onOpenAdd,
  onEditExpense,
  onAction,
}: ExpensesTabProps) {
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState<ExpenseCategory | "all">("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "fixed" | "regular">("all");

  const memberMap = useMemo(
    () => new Map(trip.members.map((m) => [m.id, m])),
    [trip.members]
  );
  const stopMap = useMemo(
    () => new Map(trip.stops.map((s) => [s.id, s])),
    [trip.stops]
  );

  const filtered = useMemo(() => {
    return [...trip.expenses]
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
      .filter((exp) => {
        if (catFilter !== "all" && exp.category !== catFilter) return false;
        if (typeFilter === "fixed" && !exp.isFixedCost) return false;
        if (typeFilter === "regular" && exp.isFixedCost) return false;
        return matchesExpenseSearch(exp, search, memberMap, stopMap, trip.currency);
      });
  }, [trip.expenses, catFilter, typeFilter, search, memberMap, stopMap, trip.currency]);

  return (
    <div className="space-y-5">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft">
          <div className="text-xs font-semibold text-slate-500">Total Trip Spend</div>
          <div className="mt-1 font-mono text-xl font-extrabold text-slate-900 tabular-nums sm:text-2xl">
            {formatMoney(analysis.totalCostMinor, trip.currency)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {trip.expenses.length} recorded expenses
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft">
          <div className="text-xs font-semibold text-slate-500">Fixed / Upfront Costs</div>
          <div className="mt-1 font-mono text-xl font-extrabold text-brand-700 tabular-nums sm:text-2xl">
            {formatMoney(analysis.fixedCostMinor, trip.currency)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Hotels, tickets &amp; pre-bookings
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft">
          <div className="text-xs font-semibold text-slate-500">On-Trip Variable Spend</div>
          <div className="mt-1 font-mono text-xl font-extrabold text-sunset-600 tabular-nums sm:text-2xl">
            {formatMoney(analysis.variableCostMinor, trip.currency)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Meals, cabs, scooters &amp; sights
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft">
          <div className="text-xs font-semibold text-slate-500">Avg. Per Person</div>
          <div className="mt-1 font-mono text-xl font-extrabold text-emerald-700 tabular-nums sm:text-2xl">
            {formatMoney(analysis.averagePerPersonMinor, trip.currency)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Across {analysis.totalMemberCount} members
          </div>
        </div>
      </div>

      {/* Universal Full-Parameter Search & Filter Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[240px] flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search any field: title, member, amount, date, category, exact, fixed, stop..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-8 text-xs outline-none focus:border-brand-500 focus:bg-white"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as ExpenseCategory | "all")}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-brand-500"
          >
            <option value="all">All Categories</option>
            {(Object.keys(CATEGORY_META) as ExpenseCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_META[cat].label}
              </option>
            ))}
          </select>

          <div className="dock-group inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
            {(["all", "fixed", "regular"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`dock-btn rounded-lg px-2.5 py-1.5 capitalize ${
                  typeFilter === t
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {t === "fixed" ? "Fixed Upfront" : t}
              </button>
            ))}
          </div>
        </div>

        {trip.status === "active" && (
          <button
            type="button"
            onClick={onOpenAdd}
            className="dock-btn inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" />
            Add Expense
          </button>
        )}
      </div>

      {/* Expense List */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <Receipt className="h-6 w-6" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-slate-800">
            {trip.expenses.length === 0
              ? "No expenses logged yet"
              : "No expenses match your search"}
          </h3>
          <p className="mt-1 max-w-sm text-xs text-slate-500">
            {trip.expenses.length === 0
              ? "Any member (admin or non-admin) can log upfront fixed costs or on-trip expenses for the group."
              : "You can search across any field (e.g. 'Neha', '9000', 'exact', '2026-12-04', 'fixed', 'Jaipur', or 'transport')."}
          </p>
          {trip.status === "active" && trip.expenses.length === 0 && (
            <button
              type="button"
              onClick={onOpenAdd}
              className="dock-btn mt-4 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-700"
            >
              <Plus className="h-4 w-4" /> Log First Expense
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((exp) => {
            const catMeta = CATEGORY_META[exp.category] ?? CATEGORY_META.other;
            const payer = memberMap.get(exp.paidById);
            const stop = exp.stopId ? stopMap.get(exp.stopId) : null;
            const stopBilingual = stop ? resolveStopBilingual(stop) : null;
            const hasOverride = exp.splits.some((s) => s.adminOverride);

            const excludedByDate = trip.members.filter(
              (m) =>
                !exp.splits.some((s) => s.memberId === m.id) &&
                !getMemberEligibility(m, exp.date).eligible
            );

            const canEdit =
              trip.status === "active" &&
              (activeMember.role === "admin" ||
                exp.createdById === activeMember.id ||
                exp.paidById === activeMember.id);

            const canDelete =
              trip.status === "active" &&
              (activeMember.role === "admin" || exp.createdById === activeMember.id);

            return (
              <div
                key={exp.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft transition hover:border-slate-300"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${catMeta.bgClass} ${catMeta.textClass}`}
                    >
                      <CategoryBadgeIcon cat={exp.category} />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900 sm:text-base">
                          {exp.title}
                        </h3>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${catMeta.bgClass} ${catMeta.textClass}`}
                        >
                          {catMeta.label}
                        </span>
                        {exp.isFixedCost && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 ring-1 ring-indigo-200/80">
                            <BookmarkCheck className="h-3 w-3" />
                            Fixed Upfront
                          </span>
                        )}
                        {hasOverride && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200">
                            <ShieldAlert className="h-3 w-3" />
                            Admin Override
                          </span>
                        )}
                        {exp.updatedAt && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                            Edited
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          {exp.date}
                        </span>
                        <span>
                          Paid by{" "}
                          <strong className="font-semibold text-slate-800">
                            {payer?.name ?? "Unknown"}
                          </strong>
                        </span>
                        <span className="capitalize">
                          {exp.splitType} split ({exp.splits.length})
                        </span>
                        {stopBilingual && (
                          <span className="inline-flex items-center gap-0.5 text-slate-600">
                            <MapPin className="h-3 w-3 text-slate-400" />
                            {stopBilingual.combinedLabel}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="text-right">
                      <div className="font-mono text-base font-extrabold text-slate-900 tabular-nums sm:text-lg">
                        {formatMoney(exp.amountMinor, trip.currency)}
                      </div>
                      <div className="text-[10px] font-medium text-slate-400">
                        Sum verified exact
                      </div>
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        disabled={busy}
                        title="Edit expense"
                        onClick={() => onEditExpense(exp)}
                        className="dock-btn rounded-lg p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        disabled={busy}
                        title="Delete expense"
                        onClick={() =>
                          onAction({
                            type: "DELETE_EXPENSE",
                            actorId: activeMember.id,
                            payload: { expenseId: exp.id },
                          })
                        }
                        className="dock-btn rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Split Breakdown Chips */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
                  {exp.splits.map((s) => {
                    const member = memberMap.get(s.memberId);
                    const isPayer = s.memberId === exp.paidById;
                    return (
                      <span
                        key={s.memberId}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                          isPayer
                            ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                            : "border-slate-200 bg-slate-50 text-slate-700"
                        }`}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: member?.avatarColor ?? "#64748b" }}
                        />
                        <span>{member?.name ?? s.memberId}</span>
                        <span className="font-mono font-bold">
                          {formatMoney(s.amountMinor, trip.currency)}
                        </span>
                        {s.adminOverride && (
                          <span className="text-[9px] font-bold uppercase text-amber-700">
                            (override)
                          </span>
                        )}
                      </span>
                    );
                  })}

                  {excludedByDate.length > 0 && (
                    <span className="ml-auto rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-800">
                      Auto-excluded:{" "}
                      {excludedByDate
                        .map((m) => {
                          const el = getMemberEligibility(m, exp.date);
                          return `${m.name} (${el.reason === "joined_after" ? "joined later" : "left earlier"})`;
                        })
                        .join(", ")}
                    </span>
                  )}
                </div>

                {exp.notes && (
                  <p className="mt-2 text-xs text-slate-500">{exp.notes}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
