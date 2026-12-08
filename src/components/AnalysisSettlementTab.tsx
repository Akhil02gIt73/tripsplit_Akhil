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
  Printer,
  RotateCcw,
  Send,
  TrendingUp,
  X,
} from "lucide-react";
import {
  computePersonalisedSettlementTable,
  findSettlementPaymentRecord,
  formatMoney,
  fromMinorUnits,
} from "@/lib/finance";
import { resolveStopBilingual } from "@/lib/travelGuide";
import { copyToClipboard, downloadCsvFile } from "@/lib/utils";
import type { Trip, TripAnalysis, TripMember } from "@/lib/types";
import type { TripAction } from "@/lib/mutations";
import PersonalisedPaymentTable from "./PersonalisedPaymentTable";
import TripAnalyticsCharts from "./TripAnalyticsCharts";
import PostTripReviewsSection from "./PostTripReviewsSection";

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

  const savedTransactions = Math.max(
    0,
    analysis.rawPairwiseDebtCount - analysis.settlements.length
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

    if (await copyToClipboard(lines.join("\n"))) {
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2500);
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

    downloadCsvFile(
      `${trip.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-settlement.csv`,
      rows
    );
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

      {/* Personalised Per-User Payment Table */}
      <PersonalisedPaymentTable
        trip={trip}
        activeMember={activeMember}
        selectedMember={selectedMember}
        rows={personalisedRows}
        onSelectMember={setSelectedUserId}
      />

      {/* Interactive Recharts Analytics & Per-Person Fairness Ledger */}
      <TripAnalyticsCharts trip={trip} analysis={analysis} />

      {/* Post-Trip Reviews & Upvotes */}
      <PostTripReviewsSection
        trip={trip}
        activeMember={activeMember}
        memberMap={memberMap}
        busy={busy}
        onAction={onAction}
      />
    </div>
  );
}
