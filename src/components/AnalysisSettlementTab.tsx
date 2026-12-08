"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Award,
  BadgeCheck,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Download,
  Lock,
  MessageSquarePlus,
  Printer,
  RotateCcw,
  Send,
  Star,
  ThumbsUp,
  TrendingUp,
  UserCheck,
  X,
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
import {
  CURRENCY_META,
  computePersonalisedSettlementTable,
  findSettlementPaymentRecord,
  formatMoney,
  fromMinorUnits,
} from "@/lib/finance";
import { resolveStopBilingual } from "@/lib/travelGuide";
import type { Trip, TripAnalysis, TripMember } from "@/lib/types";
import type { TripAction } from "@/lib/mutations";

interface AnalysisSettlementTabProps {
  trip: Trip;
  analysis: TripAnalysis;
  activeMember: TripMember;
  /** Optional externally requested member ID to focus in the Personalised Payment Table */
  focusedMemberId?: string | null;
  busy: boolean;
  onAction: (action: TripAction) => Promise<void>;
}

export default function AnalysisSettlementTab({
  trip,
  analysis,
  activeMember,
  focusedMemberId,
  busy,
  onAction,
}: AnalysisSettlementTabProps) {
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string>(
    focusedMemberId || activeMember.id
  );
  const [requestingKey, setRequestingKey] = useState<string | null>(null);
  const [referenceNote, setReferenceNote] = useState("");

  // Post-trip review composer state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewHighlightStop, setReviewHighlightStop] = useState("");

  useEffect(() => {
    if (focusedMemberId) {
      setSelectedUserId(focusedMemberId);
    }
  }, [focusedMemberId]);

  useEffect(() => {
    if (!trip.members.some((m) => m.id === selectedUserId)) {
      setSelectedUserId(activeMember.id);
    }
  }, [trip.members, selectedUserId, activeMember.id]);

  const isAdmin = activeMember.role === "admin";
  const currencySymbol = CURRENCY_META[trip.currency]?.symbol ?? "₹";

  const memberMap = useMemo(
    () => new Map(trip.members.map((m) => [m.id, m])),
    [trip.members]
  );

  const selectedMember = memberMap.get(selectedUserId) ?? activeMember;

  const personalisedRows = useMemo(
    () => computePersonalisedSettlementTable(trip, analysis, selectedMember.id),
    [trip, analysis, selectedMember.id]
  );

  const approvedTransferCount = analysis.settlements.filter((t) => {
    const rec = findSettlementPaymentRecord(
      trip.settlementPayments,
      t.fromMemberId,
      t.toMemberId,
      t.amountMinor
    );
    return rec && (rec.status ?? "approved") === "approved";
  }).length;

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

  const sortedReviews = useMemo(
    () =>
      [...(trip.reviews ?? [])].sort(
        (a, b) =>
          b.upvoterIds.length - a.upvoterIds.length ||
          b.createdAt.localeCompare(a.createdAt)
      ),
    [trip.reviews]
  );

  const handleRequestApproval = async (
    fromMemberId: string,
    toMemberId: string,
    amountMinor: number
  ) => {
    await onAction({
      type: "REQUEST_PAYMENT_APPROVAL",
      actorId: activeMember.id,
      payload: {
        fromMemberId,
        toMemberId,
        amountMinor,
        referenceNote: referenceNote.trim() || undefined,
      },
    });
    setRequestingKey(null);
    setReferenceNote("");
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewComment.trim()) return;
    await onAction({
      type: "ADD_TRIP_REVIEW",
      actorId: activeMember.id,
      payload: {
        rating: reviewRating,
        comment: reviewComment.trim(),
        highlightStop: reviewHighlightStop || undefined,
      },
    });
    setReviewComment("");
    setReviewHighlightStop("");
    setReviewRating(5);
  };

  const handleCopySummary = async () => {
    const lines = [
      `TripSplit — ${trip.name} Final Settlement Summary`,
      `Route: ${trip.stops.map((s) => resolveStopBilingual(s).combinedLabel).join(" → ")}`,
      `Total Cost: ${formatMoney(analysis.totalCostMinor, trip.currency)} | Avg/Person: ${formatMoney(analysis.averagePerPersonMinor, trip.currency)}`,
      ``,
      `Minimised Settlement Plan (${analysis.settlements.length} transfers):`,
      ...(analysis.settlements.length === 0
        ? ["• Everyone is already settled up!"]
        : analysis.settlements.map((t) => {
            const from = memberMap.get(t.fromMemberId)?.name ?? t.fromMemberId;
            const to = memberMap.get(t.toMemberId)?.name ?? t.toMemberId;
            const rec = findSettlementPaymentRecord(
              trip.settlementPayments,
              t.fromMemberId,
              t.toMemberId,
              t.amountMinor
            );
            const tag =
              rec?.status === "approved"
                ? " [APPROVED & PAID]"
                : rec?.status === "pending_approval"
                  ? " [PENDING APPROVAL]"
                  : "";
            return `• ${from} pays ${to} ${formatMoney(t.amountMinor, trip.currency)}${tag}`;
          })),
      ``,
      `Paid vs. Consumed:`,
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
      ["Section", "Title / Member", "Date", "Category / Status", "Paid By / From", "To / Split", `Amount (${trip.currency})`],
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
      ...analysis.settlements.map((t) => {
        const rec = findSettlementPaymentRecord(
          trip.settlementPayments,
          t.fromMemberId,
          t.toMemberId,
          t.amountMinor
        );
        return [
          "Settlement",
          "Minimised Transfer",
          trip.closedAt?.slice(0, 10) || trip.endDate,
          rec?.status ?? "unpaid",
          memberMap.get(t.fromMemberId)?.name ?? t.fromMemberId,
          memberMap.get(t.toMemberId)?.name ?? t.toMemberId,
          fromMinorUnits(t.amountMinor).toFixed(2),
        ];
      }),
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
                ? "Trip Closed — Final Analysis, Settlement & Reviews"
                : "Live Settlement Preview"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {trip.status === "closed"
                ? `Finalized on ${trip.closedAt ? new Date(trip.closedAt).toLocaleDateString() : trip.endDate}. Members can now request payment approvals and share post-trip reviews.`
                : "Preview real-time analytics and minimized transfers anytime. When the trip ends, the Trip Admin can close it to lock expenses and unlock Trip Reviews."}
            </p>
          </div>
        </div>

        <div className="no-print dock-group flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopySummary}
            className="dock-btn inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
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
            className="dock-btn inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="dock-btn inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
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
                className="dock-btn inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
              >
                <Lock className="h-3.5 w-3.5" />
                Close Trip &amp; Finalize
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  onAction({ type: "REOPEN_TRIP", actorId: activeMember.id })
                }
                className="dock-btn inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-slate-800 disabled:opacity-50"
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
          <div className="text-xs font-semibold text-slate-500">Approved Payments</div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-blue-700 tabular-nums">
            {approvedTransferCount} / {analysis.settlements.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {analysis.settlements.length === 0 ||
            approvedTransferCount === analysis.settlements.length
              ? "All transfers verified & paid!"
              : `${analysis.settlements.length - approvedTransferCount} transfer(s) remaining`}
          </div>
        </div>
      </div>

      {/* Minimised Settlement Plan with Member Approval Request & Admin Approval Flow */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <Award className="h-4 w-4 text-brand-600" />
              Minimised Settlement Plan (Who Pays Whom)
            </h3>
            <p className="text-xs text-slate-500">
              Members can send an approval request after paying; Trip Admins approve to highlight the balance in blue as paid.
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
              const key = `${t.fromMemberId}->${t.toMemberId}`;
              const from = memberMap.get(t.fromMemberId);
              const to = memberMap.get(t.toMemberId);
              const rec = findSettlementPaymentRecord(
                trip.settlementPayments,
                t.fromMemberId,
                t.toMemberId,
                t.amountMinor
              );
              const status = rec ? rec.status ?? "approved" : "unpaid";

              return (
                <div
                  key={key}
                  className={`rounded-2xl border p-4 transition ${
                    status === "approved"
                      ? "border-blue-300 bg-blue-50/60"
                      : status === "pending_approval"
                        ? "border-amber-300 bg-amber-50/60"
                        : "border-slate-200 bg-slate-50/70"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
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
                          {status === "approved"
                            ? "Paid & verified by Trip Admin"
                            : status === "pending_approval"
                              ? `Awaiting Admin approval${rec?.referenceNote ? ` · Ref: ${rec.referenceNote}` : ""}`
                              : status === "rejected"
                                ? "Previous request rejected — resubmit after verifying"
                                : `${from?.name} pays ${to?.name}`}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-base font-extrabold tabular-nums ${
                          status === "approved"
                            ? "text-blue-700"
                            : status === "pending_approval"
                              ? "text-amber-800"
                              : "text-slate-900"
                        }`}
                      >
                        {formatMoney(t.amountMinor, trip.currency)}
                      </span>

                      {status === "approved" ? (
                        <button
                          type="button"
                          disabled={busy || !isAdmin}
                          title={isAdmin ? "Click to mark unpaid" : "Approved by Admin"}
                          onClick={() =>
                            isAdmin &&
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
                          className="no-print inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white"
                        >
                          <BadgeCheck className="h-3.5 w-3.5" />
                          Paid ✓
                        </button>
                      ) : status === "pending_approval" ? (
                        isAdmin && rec ? (
                          <div className="no-print dock-group flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                onAction({
                                  type: "REVIEW_PAYMENT_APPROVAL",
                                  actorId: activeMember.id,
                                  payload: { paymentId: rec.id, decision: "approved" },
                                })
                              }
                              className="dock-btn inline-flex items-center gap-1 rounded-xl bg-blue-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700"
                            >
                              <Check className="h-3 w-3" /> Approve
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                onAction({
                                  type: "REVIEW_PAYMENT_APPROVAL",
                                  actorId: activeMember.id,
                                  payload: { paymentId: rec.id, decision: "rejected" },
                                })
                              }
                              className="dock-btn rounded-xl border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                              title="Reject request"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-xl bg-amber-200/80 px-2.5 py-1.5 text-[11px] font-bold text-amber-900">
                            <Clock3 className="h-3 w-3" /> Pending
                          </span>
                        )
                      ) : (
                        <div className="no-print flex items-center gap-1.5">
                          {isAdmin ? (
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
                              className="dock-btn rounded-xl border border-blue-200 bg-white px-3 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-50"
                            >
                              Mark Paid
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setRequestingKey(requestingKey === key ? null : key);
                                setReferenceNote("");
                              }}
                              className="dock-btn inline-flex items-center gap-1 rounded-xl bg-amber-500 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm hover:bg-amber-600"
                            >
                              <Send className="h-3 w-3" />
                              Request Approval
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Inline Reference Note Input for Member Payment Approval Request */}
                  {requestingKey === key && (
                    <div className="no-print mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
                      <input
                        type="text"
                        placeholder="Optional UPI / transaction reference (e.g. GPay #4821)"
                        value={referenceNote}
                        onChange={(e) => setReferenceNote(e.target.value)}
                        className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-amber-500"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleRequestApproval(
                            t.fromMemberId,
                            t.toMemberId,
                            t.amountMinor
                          )
                        }
                        className="dock-btn rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                      >
                        Send to Admin
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Personalised Per-User "Who Pays How Much to Whom" Data Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <UserCheck className="h-4 w-4 text-brand-600" />
              Personalised Payment Table — {selectedMember.name}
            </h3>
            <p className="text-xs text-slate-500">
              Dedicated breakdown for any trip member showing who pays how much to whom (minimised transfers + raw pairwise expense context).
            </p>
          </div>

          {/* Select any user to inspect their personalised data table */}
          <div className="no-print dock-group flex flex-wrap items-center gap-1.5">
            {trip.members.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedUserId(m.id)}
                className={`dock-btn inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${
                  selectedMember.id === m.id
                    ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-white"
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{
                    backgroundColor:
                      selectedMember.id === m.id ? "#ffffff" : m.avatarColor,
                  }}
                />
                {m.name}
                {m.id === activeMember.id ? " (You)" : ""}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          {personalisedRows.length === 0 ? (
            <div className="rounded-xl bg-emerald-50/60 p-5 text-center text-xs font-semibold text-emerald-800">
              {selectedMember.name} has zero pending transfers — all expenses are already balanced!
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="pb-2.5 pr-3">From → To</th>
                  <th className="pb-2.5 pr-3">Direction for {selectedMember.name}</th>
                  <th className="pb-2.5 pr-3 text-right">Raw Pairwise Net</th>
                  <th className="pb-2.5 pr-3 text-right">Final Settlement</th>
                  <th className="pb-2.5 text-right">Payment Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {personalisedRows.map((row) => (
                  <tr key={row.counterpartyId} className="hover:bg-slate-50/80">
                    <td className="py-3 pr-3 font-bold text-slate-900">
                      {row.direction === "you_pay"
                        ? `${selectedMember.name} → ${row.counterpartyName}`
                        : `${row.counterpartyName} → ${selectedMember.name}`}
                    </td>
                    <td className="py-3 pr-3">
                      {row.direction === "you_pay" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                          Pays {row.counterpartyName}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                          Receives from {row.counterpartyName}
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono text-slate-500">
                      {formatMoney(row.rawPairwiseMinor, trip.currency, { signed: true })}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono text-sm font-extrabold text-slate-900">
                      {formatMoney(row.amountMinor, trip.currency)}
                    </td>
                    <td className="py-3 text-right">
                      {row.approvalStatus === "approved" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-1 text-[11px] font-bold text-blue-800">
                          <BadgeCheck className="h-3 w-3 text-blue-600" />
                          Paid &amp; Approved
                        </span>
                      ) : row.approvalStatus === "pending_approval" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-900">
                          <Clock3 className="h-3 w-3 text-amber-700" />
                          Pending Admin Approval
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                          Unpaid
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Charts Grid: Category Breakdown + Day-Wise Spending Trend */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Category-wise Breakdown */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
          <h3 className="text-sm font-bold text-slate-900">Category-Wise Breakdown</h3>
          <p className="text-xs text-slate-500">
            Share of total trip spend across stay, food, transport, activities &amp; shopping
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
            Per-Person Cost &amp; Fairness Ledger
          </h3>
          <p className="text-xs text-slate-500">
            Reflects late joiners, early leavers, fixed upfront costs &amp; partial participation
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

      {/* Post-Trip Reviews & Member Upvotes Section */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-white shadow-sm">
              <MessageSquarePlus className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Post-Trip Reviews &amp; Highlights
              </h3>
              <p className="text-xs text-slate-500">
                Share favorite memories &amp; comments after the trip — members can upvote reviews they love.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
            {sortedReviews.length} review{sortedReviews.length === 1 ? "" : "s"}
          </span>
        </div>

        {trip.status !== "closed" ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5">
            <div>
              <p className="text-xs font-bold text-slate-800">
                Trip Reviews unlock once the trip is closed.
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                When your group wraps up the trip, the Trip Admin can close it to finalize settlement and open the review wall.
              </p>
            </div>
            {isAdmin && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  onAction({ type: "CLOSE_TRIP", actorId: activeMember.id })
                }
                className="dock-btn inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
              >
                <Lock className="h-3.5 w-3.5" />
                Close Trip &amp; Unlock Reviews
              </button>
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-5">
            {/* Write a Review Form */}
            <form
              onSubmit={handleSubmitReview}
              className="no-print space-y-3 rounded-2xl border border-amber-200 bg-amber-50/40 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">
                  Leave a Trip Review as {activeMember.name}
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      className="p-0.5 transition hover:scale-110"
                      aria-label={`Rate ${star} stars`}
                    >
                      <Star
                        className={`h-4 w-4 ${
                          star <= reviewRating
                            ? "fill-amber-400 text-amber-500"
                            : "text-slate-300"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                rows={2}
                required
                placeholder="Share what made this trip memorable, favorite stops, or tips for next time..."
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs outline-none focus:border-amber-500"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <select
                  value={reviewHighlightStop}
                  onChange={(e) => setReviewHighlightStop(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium outline-none"
                >
                  <option value="">Favorite Stop (Optional)</option>
                  {trip.stops.map((s) => (
                    <option key={s.id} value={s.name}>
                      {resolveStopBilingual(s).combinedLabel}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={busy}
                  className="dock-btn inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  Post Review
                </button>
              </div>
            </form>

            {/* Reviews List with Upvotes */}
            {sortedReviews.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                Be the first member to share your thoughts about {trip.name}!
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {sortedReviews.map((rev) => {
                  const author = memberMap.get(rev.authorId);
                  const upvoted = rev.upvoterIds.includes(activeMember.id);
                  return (
                    <div
                      key={rev.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/60 p-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white"
                              style={{
                                backgroundColor: author?.avatarColor ?? "#64748b",
                              }}
                            >
                              {author?.name?.[0]?.toUpperCase() ?? "?"}
                            </span>
                            <div>
                              <div className="text-xs font-bold text-slate-900">
                                {author?.name ?? "Member"}
                              </div>
                              <div className="flex items-center gap-0.5">
                                {Array.from({ length: 5 }).map((_, idx) => (
                                  <Star
                                    key={idx}
                                    className={`h-3 w-3 ${
                                      idx < rev.rating
                                        ? "fill-amber-400 text-amber-500"
                                        : "text-slate-300"
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>
                          </div>

                          {rev.highlightStop && (
                            <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700">
                              Fav: {rev.highlightStop}
                            </span>
                          )}
                        </div>

                        <p className="mt-2.5 text-xs leading-relaxed text-slate-700">
                          {rev.comment}
                        </p>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-2.5">
                        <span className="text-[10px] text-slate-400">
                          {new Date(rev.createdAt).toLocaleDateString()}
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            onAction({
                              type: "TOGGLE_REVIEW_UPVOTE",
                              actorId: activeMember.id,
                              payload: { reviewId: rev.id },
                            })
                          }
                          className={`dock-btn inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-bold ${
                            upvoted
                              ? "border-brand-300 bg-brand-600 text-white shadow-sm"
                              : "border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:text-brand-700"
                          }`}
                        >
                          <ThumbsUp className="h-3.5 w-3.5" />
                          Upvote ({rev.upvoterIds.length})
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
