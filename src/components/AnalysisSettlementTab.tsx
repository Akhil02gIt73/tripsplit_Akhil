"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Lock,
  Printer,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CURRENCY_META, formatMoney, fromMinorUnits } from "@/lib/finance";
import type { Trip, TripAnalysis, TripMember } from "@/lib/types";
import type { TripAction } from "@/lib/mutations";

interface AnalysisSettlementTabProps {
  trip: Trip;
  analysis: TripAnalysis;
  activeMember: TripMember;
  busy: boolean;
  onAction: (action: TripAction) => Promise<void>;
}

export default function AnalysisSettlementTab({
  trip,
  analysis,
  activeMember,
  busy,
  onAction,
}: AnalysisSettlementTabProps) {
  const [copiedSummary, setCopiedSummary] = useState(false);
  const isAdmin = activeMember.role === "admin";
  const currencySymbol = CURRENCY_META[trip.currency]?.symbol ?? "₹";

  const memberMap = useMemo(
    () => new Map(trip.members.map((m) => [m.id, m])),
    [trip.members]
  );

  const isTransferPaid = (fromId: string, toId: string, amountMinor: number) =>
    (trip.settlementPayments ?? []).some(
      (sp) =>
        sp.fromMemberId === fromId &&
        sp.toMemberId === toId &&
        sp.amountMinor === amountMinor
    );

  const paidTransferCount = analysis.settlements.filter((t) =>
    isTransferPaid(t.fromMemberId, t.toMemberId, t.amountMinor)
  ).length;

  const categoryChartData = analysis.categoryBreakdown.map((item) => ({
    name: item.label,
    value: fromMinorUnits(item.amountMinor),
    amountMinor: item.amountMinor,
    percentage: item.percentage,
    color: item.color,
    count: item.count,
  }));

  const dailyChartData = analysis.dailyTrend.map((d) => ({
    day: d.dayLabel,
    Daily: fromMinorUnits(d.amountMinor),
    Cumulative: fromMinorUnits(d.cumulativeMinor),
  }));

  const paidVsConsumedData = analysis.balances.map((b) => ({
    name: b.memberName,
    Paid: fromMinorUnits(b.paidMinor),
    Consumed: fromMinorUnits(b.consumedMinor),
  }));

  const savedTransactions = Math.max(
    0,
    analysis.rawPairwiseDebtCount - analysis.settlements.length
  );

  const handleCopySummary = async () => {
    const lines = [
      `✈️ ${trip.name} — Final Settlement Summary`,
      `Route: ${trip.stops.map((s) => s.name).join(" → ")}`,
      `Total Cost: ${formatMoney(analysis.totalCostMinor, trip.currency)} | Avg/Person: ${formatMoney(analysis.averagePerPersonMinor, trip.currency)}`,
      ``,
      `💸 Minimised Settlement Plan (${analysis.settlements.length} transfers):`,
      ...(analysis.settlements.length === 0
        ? ["• Everyone is already settled up!"]
        : analysis.settlements.map((t) => {
            const from = memberMap.get(t.fromMemberId)?.name ?? t.fromMemberId;
            const to = memberMap.get(t.toMemberId)?.name ?? t.toMemberId;
            const paid = isTransferPaid(t.fromMemberId, t.toMemberId, t.amountMinor);
            return `• ${from} pays ${to} ${formatMoney(t.amountMinor, trip.currency)}${paid ? " ✅ PAID" : ""}`;
          })),
      ``,
      `📊 Paid vs. Consumed:`,
      ...analysis.balances.map(
        (b) =>
          `• ${b.memberName}: Paid ${formatMoney(b.paidMinor, trip.currency)} | Share ${formatMoney(b.consumedMinor, trip.currency)} | Net ${formatMoney(b.netMinor, trip.currency, { signed: true })}`
      ),
    ];

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleExportCsv = () => {
    const rows = [
      ["Section", "Title / Member", "Date", "Category / Role", "Paid By / From", "To / Split", `Amount (${trip.currency})`],
      ...trip.expenses.map((e) => [
        "Expense",
        e.title,
        e.date,
        e.category,
        memberMap.get(e.paidById)?.name ?? e.paidById,
        e.splits
          .map(
            (s) =>
              `${memberMap.get(s.memberId)?.name ?? s.memberId}: ${fromMinorUnits(s.amountMinor).toFixed(2)}`
          )
          .join("; "),
        fromMinorUnits(e.amountMinor).toFixed(2),
      ]),
      [],
      ...analysis.settlements.map((t) => [
        "Settlement",
        "Minimised Transfer",
        trip.closedAt?.slice(0, 10) || trip.endDate,
        isTransferPaid(t.fromMemberId, t.toMemberId, t.amountMinor) ? "Paid" : "Pending",
        memberMap.get(t.fromMemberId)?.name ?? t.fromMemberId,
        memberMap.get(t.toMemberId)?.name ?? t.toMemberId,
        fromMinorUnits(t.amountMinor).toFixed(2),
      ]),
    ];

    const csv = rows
      .map((r) =>
        r.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${trip.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-settlement.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Status Banner (Close / Reopen Trip) */}
      <div
        className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 shadow-soft ${
          trip.status === "closed"
            ? "border-emerald-200 bg-gradient-to-r from-emerald-50 via-teal-50/70 to-white"
            : "border-brand-200 bg-gradient-to-r from-brand-50 via-indigo-50/60 to-white"
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm ${
              trip.status === "closed" ? "bg-emerald-600" : "bg-brand-600"
            }`}
          >
            {trip.status === "closed" ? (
              <CheckCircle2 className="h-6 w-6" />
            ) : (
              <TrendingUp className="h-6 w-6" />
            )}
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
              {trip.status === "closed"
                ? "Trip Closed — Final Analysis & Settlement Plan"
                : "Live Settlement Preview"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {trip.status === "closed"
                ? `Finalized on ${trip.closedAt ? new Date(trip.closedAt).toLocaleDateString() : trip.endDate}. Every calculation uses exact deterministic minor-unit arithmetic.`
                : "Preview real-time analytics and minimized transfers anytime. When the trip ends, the Trip Admin can close it to lock expenses."}
            </p>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            {copiedSummary ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copiedSummary ? "Copied Summary!" : "Copy Summary"}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / PDF
          </button>
          {isAdmin &&
            (trip.status === "active" ? (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  onAction({ type: "CLOSE_TRIP", actorId: activeMember.id })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
              >
                <Lock className="h-3.5 w-3.5" />
                Close Trip & Finalize
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  onAction({ type: "REOPEN_TRIP", actorId: activeMember.id })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-slate-800 disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reopen Trip
              </button>
            ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft">
          <div className="text-xs font-semibold text-slate-500">Total Trip Cost</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-slate-900 tabular-nums">
            {formatMoney(analysis.totalCostMinor, trip.currency)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Fixed {formatMoney(analysis.fixedCostMinor, trip.currency)} · Variable{" "}
            {formatMoney(analysis.variableCostMinor, trip.currency)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft">
          <div className="text-xs font-semibold text-slate-500">Avg. Spend / Person</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-brand-700 tabular-nums">
            {formatMoney(analysis.averagePerPersonMinor, trip.currency)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Varies fairly by late join / partial splits
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft">
          <div className="text-xs font-semibold text-slate-500">Minimised Transfers</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-emerald-700 tabular-nums">
            {analysis.settlements.length}
          </div>
          <div className="mt-1 text-[11px] text-emerald-700">
            {savedTransactions > 0
              ? `Simplified from ${analysis.rawPairwiseDebtCount} pairwise debts!`
              : "Optimal debt simplification applied"}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft">
          <div className="text-xs font-semibold text-slate-500">Settlement Progress</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-slate-900 tabular-nums">
            {paidTransferCount} / {analysis.settlements.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {analysis.settlements.length === 0 ||
            paidTransferCount === analysis.settlements.length
              ? "All transfers settled!"
              : `${analysis.settlements.length - paidTransferCount} pending payment(s)`}
          </div>
        </div>
      </div>

      {/* Minimised Settlement Plan (Hero Card) */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <Sparkles className="h-4 w-4 text-brand-600" />
              Minimised Settlement Plan (Who Pays Whom)
            </h3>
            <p className="text-xs text-slate-500">
              Circular debts (A → B → C → A) eliminated automatically via deterministic net-balance debt simplification.
            </p>
          </div>
          {savedTransactions > 0 && (
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
              Saved {savedTransactions} extra payment{savedTransactions > 1 ? "s" : ""}
            </span>
          )}
        </div>

        {analysis.settlements.length === 0 ? (
          <div className="rounded-2xl bg-emerald-50/70 p-6 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
            <p className="mt-2 text-sm font-bold text-emerald-900">
              All balances are completely even — zero transfers needed!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {analysis.settlements.map((t) => {
              const from = memberMap.get(t.fromMemberId);
              const to = memberMap.get(t.toMemberId);
              const paid = isTransferPaid(t.fromMemberId, t.toMemberId, t.amountMinor);

              return (
                <div
                  key={`${t.fromMemberId}->${t.toMemberId}`}
                  className={`flex items-center justify-between gap-3 rounded-2xl border p-4 transition ${
                    paid
                      ? "border-emerald-200 bg-emerald-50/50"
                      : "border-slate-200 bg-slate-50/70"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white"
                      style={{ backgroundColor: from?.avatarColor ?? "#64748b" }}
                    >
                      {from?.name?.[0]?.toUpperCase() ?? "?"}
                    </span>
                    <div className="text-xs sm:text-sm">
                      <div className="flex flex-wrap items-center gap-1.5 font-bold text-slate-900">
                        <span>{from?.name ?? t.fromMemberId}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                        <span>{to?.name ?? t.toMemberId}</span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {from?.name} pays {to?.name}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span
                      className={`font-mono text-base font-extrabold tabular-nums ${
                        paid ? "text-emerald-700 line-through" : "text-slate-900"
                      }`}
                    >
                      {formatMoney(t.amountMinor, trip.currency)}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        onAction({
                          type: "TOGGLE_SETTLEMENT_PAYMENT",
                          actorId: activeMember.id,
                          payload: {
                            fromMemberId: t.fromMemberId,
                            toMemberId: t.toMemberId,
                            amountMinor: t.amountMinor,
                          },
                        })
                      }
                      className={`no-print rounded-xl px-3 py-1.5 text-[11px] font-bold transition ${
                        paid
                          ? "bg-emerald-600 text-white hover:bg-emerald-700"
                          : "border border-slate-300 bg-white text-slate-700 hover:border-emerald-400 hover:text-emerald-700"
                      }`}
                    >
                      {paid ? "Paid ✓" : "Mark Paid"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Charts Grid: Category Breakdown + Day-Wise Spending Trend */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Category-wise Breakdown */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
          <h3 className="text-sm font-bold text-slate-900">Category-Wise Breakdown</h3>
          <p className="text-xs text-slate-500">
            Share of total trip spend across stay, food, transport, activities & shopping
          </p>

          {categoryChartData.length === 0 ? (
            <div className="flex h-60 items-center justify-center text-xs text-slate-400">
              Add expenses to see category distribution.
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={3}
                    >
                      {categoryChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: number) =>
                        `${currencySymbol}${Number(val).toLocaleString()}`
                      }
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2.5">
                {categoryChartData.map((cat) => (
                  <div key={cat.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-semibold text-slate-700">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: cat.color }}
                        />
                        {cat.name}
                      </span>
                      <span className="font-mono font-bold text-slate-900">
                        {formatMoney(cat.amountMinor, trip.currency)}{" "}
                        <span className="font-normal text-slate-400">
                          ({cat.percentage}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, cat.percentage)}%`,
                          backgroundColor: cat.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Day-wise Spending Trend */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
          <h3 className="text-sm font-bold text-slate-900">Day-Wise Spending Trend</h3>
          <p className="text-xs text-slate-500">
            Daily spend bars vs. cumulative trip expenditure curve
          </p>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={dailyChartData}
                margin={{ top: 8, right: 8, bottom: 4, left: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#64748b" }} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} width={58} />
                <Tooltip
                  formatter={(val: number) =>
                    `${currencySymbol}${Number(val).toLocaleString()}`
                  }
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar
                  dataKey="Daily"
                  fill="#2e7ef7"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                />
                <Line
                  type="monotone"
                  dataKey="Cumulative"
                  stroke="#f97316"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Paid vs Consumed Chart + Full Per-Person Ledger */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft lg:col-span-5">
          <h3 className="text-sm font-bold text-slate-900">
            Who Paid vs. Actually Consumed
          </h3>
          <p className="text-xs text-slate-500">
            Visual comparison of out-of-pocket spend vs. fair trip consumption
          </p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={paidVsConsumedData}
                margin={{ top: 8, right: 8, bottom: 4, left: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} width={58} />
                <Tooltip
                  formatter={(val: number) =>
                    `${currencySymbol}${Number(val).toLocaleString()}`
                  }
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar dataKey="Paid" fill="#1a5fec" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Consumed" fill="#0d9488" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft lg:col-span-7">
          <h3 className="text-sm font-bold text-slate-900">
            Per-Person Cost & Fairness Ledger
          </h3>
          <p className="text-xs text-slate-500">
            Reflects late joiners, early leavers, fixed upfront costs & partial participation
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="pb-2.5 pr-3">Member</th>
                  <th className="pb-2.5 pr-3">Window</th>
                  <th className="pb-2.5 pr-3 text-right">Paid</th>
                  <th className="pb-2.5 pr-3 text-right">Consumed</th>
                  <th className="pb-2.5 text-right">Net Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {analysis.balances.map((b) => (
                  <tr key={b.memberId} className="hover:bg-slate-50/80">
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2 font-bold text-slate-900">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: b.avatarColor }}
                        />
                        {b.memberName}
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-[11px] text-slate-500">
                      {b.joinedAt.slice(5, 10)} →{" "}
                      {b.leftAt ? b.leftAt.slice(5, 10) : trip.endDate.slice(5, 10)}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono font-semibold text-slate-800">
                      {formatMoney(b.paidMinor, trip.currency)}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono font-semibold text-slate-800">
                      {formatMoney(b.consumedMinor, trip.currency)}
                    </td>
                    <td
                      className={`py-3 text-right font-mono font-extrabold ${
                        b.netMinor > 0
                          ? "text-emerald-600"
                          : b.netMinor < 0
                            ? "text-rose-600"
                            : "text-slate-500"
                      }`}
                    >
                      {formatMoney(b.netMinor, trip.currency, { signed: true })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
