"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  BadgeCheck,
  Check,
  Clock3,
  Copy,
  Crown,
  Link2,
  Send,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { formatMoney } from "@/lib/finance";
import type { Trip, TripAnalysis, TripMember } from "@/lib/types";
import type { TripAction } from "@/lib/mutations";

interface GroupBalancesTabProps {
  trip: Trip;
  analysis: TripAnalysis;
  activeMember: TripMember;
  busy: boolean;
  onAction: (action: TripAction) => Promise<void>;
  onOpenPersonalTable?: (memberId: string) => void;
}

export default function GroupBalancesTab({
  trip,
  analysis,
  activeMember,
  busy,
  onAction,
  onOpenPersonalTable,
}: GroupBalancesTabProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newJoinDate, setNewJoinDate] = useState(
    trip.endDate || new Date().toISOString().slice(0, 10)
  );
  const [leaveMemberId, setLeaveMemberId] = useState<string | null>(null);
  const [leaveDate, setLeaveDate] = useState(
    trip.endDate || new Date().toISOString().slice(0, 10)
  );

  const isAdmin = activeMember.role === "admin";
  const memberMap = useMemo(
    () => new Map(trip.members.map((m) => [m.id, m])),
    [trip.members]
  );

  const pendingRequests = useMemo(
    () =>
      (trip.settlementPayments ?? []).filter(
        (sp) => sp.status === "pending_approval"
      ),
    [trip.settlementPayments]
  );

  const approvedPayments = useMemo(
    () =>
      (trip.settlementPayments ?? []).filter(
        (sp) => (sp.status ?? "approved") === "approved"
      ),
    [trip.settlementPayments]
  );

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/join/${trip.joinCode}`
      : `/join/${trip.joinCode}`;

  const copyText = async (text: string, which: "link" | "code") => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === "link") {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
      } else {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2000);
      }
    } catch {
      // ignore clipboard errors
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await onAction({
      type: "JOIN_MEMBER",
      payload: {
        name: newName.trim(),
        email: newEmail.trim() || undefined,
        joinedAt: `${newJoinDate}T09:00`,
      },
    });
    setNewName("");
    setNewEmail("");
  };

  const handleConfirmLeft = async (memberId: string) => {
    await onAction({
      type: "UPDATE_MEMBER",
      actorId: activeMember.id,
      payload: {
        memberId,
        status: "left",
        leftAt: `${leaveDate}T23:59`,
      },
    });
    setLeaveMemberId(null);
  };

  return (
    <div className="space-y-6">
      {/* Admin Payment Approval Queue Banner (Visible whenever requests are pending) */}
      {pendingRequests.length > 0 && (
        <div className="rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 via-yellow-50/70 to-white p-5 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-white shadow-sm">
                <Clock3 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-amber-950">
                  Payment Approval Requests ({pendingRequests.length} pending)
                </h3>
                <p className="text-xs text-amber-800">
                  {isAdmin
                    ? "Review payments submitted by members. Once approved, their balance highlights in blue as paid."
                    : "Waiting for a Trip Admin to review and approve submitted payment confirmations."}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3.5 space-y-2.5">
            {pendingRequests.map((req) => {
              const from = memberMap.get(req.fromMemberId);
              const to = memberMap.get(req.toMemberId);
              const requester = memberMap.get(req.requestedById);
              return (
                <div
                  key={req.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white px-4 py-3"
                >
                  <div className="text-xs">
                    <div className="font-bold text-slate-900">
                      {from?.name ?? req.fromMemberId} → {to?.name ?? req.toMemberId}{" "}
                      <span className="ml-1.5 font-mono text-sm font-extrabold text-amber-700">
                        {formatMoney(req.amountMinor, trip.currency)}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      Submitted by {requester?.name ?? "Member"}
                      {req.referenceNote ? ` · Ref: "${req.referenceNote}"` : ""}
                    </div>
                  </div>

                  {isAdmin ? (
                    <div className="dock-group flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          onAction({
                            type: "REVIEW_PAYMENT_APPROVAL",
                            actorId: activeMember.id,
                            payload: { paymentId: req.id, decision: "approved" },
                          })
                        }
                        className="dock-btn inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve Paid
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          onAction({
                            type: "REVIEW_PAYMENT_APPROVAL",
                            actorId: activeMember.id,
                            payload: { paymentId: req.id, decision: "rejected" },
                          })
                        }
                        className="dock-btn inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                      <Clock3 className="h-3 w-3" /> Pending Admin Approval
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Live Running Balances + Paid/Pending Highlight Colors */}
        <div className="space-y-5 lg:col-span-7">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Live Running Net Balances
                </h2>
                <p className="text-xs text-slate-500">
                  Admin-approved payments highlight in{" "}
                  <span className="font-bold text-blue-600">blue</span>; pending requests highlight in{" "}
                  <span className="font-bold text-amber-700">yellow</span>.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
                <Users className="h-3.5 w-3.5" />
                {analysis.activeMemberCount} active / {analysis.totalMemberCount} total
              </span>
            </div>

            <div className="space-y-3">
              {analysis.balances.map((b) => {
                const isSelf = b.memberId === activeMember.id;
                const memberObj = trip.members.find((m) => m.id === b.memberId)!;

                const hasApprovedPaid =
                  b.approvedPaidOutMinor > 0 || b.approvedReceivedMinor > 0;
                const hasPending =
                  b.pendingOutgoingMinor > 0 || b.pendingIncomingMinor > 0;
                const isFullyPaidSettled =
                  b.netMinor !== 0 && b.remainingNetMinor === 0 && hasApprovedPaid;

                const isOwed = b.remainingNetMinor > 0;
                const owes = b.remainingNetMinor < 0;

                // Card tint reflects Admin-approved Paid (Blue) or Pending Approval (Yellow)
                const cardClass = isFullyPaidSettled
                  ? "border-blue-300 bg-blue-50/60"
                  : hasPending
                    ? "border-amber-300 bg-amber-50/40"
                    : hasApprovedPaid
                      ? "border-blue-200 bg-blue-50/25"
                      : b.status === "left"
                        ? "border-slate-200 bg-slate-50/80"
                        : "border-slate-200/80 bg-white hover:border-slate-300";

                return (
                  <div
                    key={b.memberId}
                    className={`rounded-2xl border p-4 transition ${cardClass}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-white shadow-sm"
                          style={{ backgroundColor: b.avatarColor }}
                        >
                          {b.memberName[0]?.toUpperCase()}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-bold text-slate-900">
                              {b.memberName}
                            </span>
                            {isSelf && (
                              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700">
                                You
                              </span>
                            )}
                            {b.role === "admin" ? (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200">
                                <Crown className="h-2.5 w-2.5" /> Trip Admin
                              </span>
                            ) : (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                Member
                              </span>
                            )}
                            {b.status === "left" && (
                              <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 ring-1 ring-rose-200">
                                Left {b.leftAt?.slice(0, 10)}
                              </span>
                            )}
                            {isFullyPaidSettled && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                <BadgeCheck className="h-3 w-3" /> Paid &amp; Approved
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            Joined {b.joinedAt.slice(0, 10)}
                            {b.joinedAt.slice(0, 10) > trip.startDate && (
                              <span className="ml-1.5 rounded bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                                Late Joiner
                              </span>
                            )}
                            {" · "}Paid{" "}
                            <span className="font-mono font-semibold text-slate-700">
                              {formatMoney(b.paidMinor, trip.currency)}
                            </span>
                            {" · "}Share{" "}
                            <span className="font-mono font-semibold text-slate-700">
                              {formatMoney(b.consumedMinor, trip.currency)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        {isFullyPaidSettled ? (
                          <>
                            <div className="font-mono text-base font-extrabold text-blue-700 tabular-nums">
                              {formatMoney(
                                b.approvedPaidOutMinor || b.approvedReceivedMinor,
                                trip.currency
                              )}{" "}
                              Paid
                            </div>
                            <div className="text-[11px] font-bold text-blue-600">
                              Remaining: {formatMoney(0, trip.currency)} (Approved)
                            </div>
                          </>
                        ) : (
                          <>
                            <div
                              className={`font-mono text-base font-extrabold tabular-nums ${
                                isOwed
                                  ? "text-emerald-600"
                                  : owes
                                    ? "text-rose-600"
                                    : "text-slate-500"
                              }`}
                            >
                              {formatMoney(b.remainingNetMinor, trip.currency, {
                                signed: true,
                              })}
                            </div>
                            <div className="text-[11px] font-semibold text-slate-500">
                              {isOwed
                                ? "Remaining to receive"
                                : owes
                                  ? "Remaining to pay"
                                  : "Settled up"}
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Distinct Blue (Approved Paid) & Yellow (Pending Approval) Payment Pills */}
                    {(hasApprovedPaid || hasPending) && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        {b.approvedPaidOutMinor > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-100/80 px-2.5 py-1 text-[11px] font-bold text-blue-800">
                            <BadgeCheck className="h-3.5 w-3.5 text-blue-600" />
                            Paid {formatMoney(b.approvedPaidOutMinor, trip.currency)} (Admin Approved)
                          </span>
                        )}
                        {b.approvedReceivedMinor > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-100/80 px-2.5 py-1 text-[11px] font-bold text-blue-800">
                            <BadgeCheck className="h-3.5 w-3.5 text-blue-600" />
                            Received {formatMoney(b.approvedReceivedMinor, trip.currency)} (Approved)
                          </span>
                        )}
                        {b.pendingOutgoingMinor > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-900">
                            <Clock3 className="h-3.5 w-3.5 text-amber-700" />
                            {formatMoney(b.pendingOutgoingMinor, trip.currency)} Paid — Pending Admin Approval
                          </span>
                        )}
                        {b.pendingIncomingMinor > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-900">
                            <Clock3 className="h-3.5 w-3.5 text-amber-700" />
                            {formatMoney(b.pendingIncomingMinor, trip.currency)} Incoming — Pending Approval
                          </span>
                        )}
                      </div>
                    )}

                    {/* Action Footer: Personalised Table Shortcut + Admin Member Controls */}
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5 text-xs">
                      {onOpenPersonalTable && (
                        <button
                          type="button"
                          onClick={() => onOpenPersonalTable(b.memberId)}
                          className="dock-btn inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50/70 px-2.5 py-1 text-[11px] font-bold text-brand-700 hover:bg-brand-100"
                        >
                          <Send className="h-3 w-3" />
                          {isSelf ? "My Payment Table" : `${b.memberName}'s Table`}
                        </button>
                      )}

                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              onAction({
                                type: "UPDATE_MEMBER",
                                actorId: activeMember.id,
                                payload: {
                                  memberId: b.memberId,
                                  role: b.role === "admin" ? "member" : "admin",
                                },
                              })
                            }
                            className="dock-btn rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            {b.role === "admin" ? "Demote to Member" : "Make Admin"}
                          </button>

                          {b.status === "active" ? (
                            leaveMemberId === b.memberId ? (
                              <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1">
                                <span className="text-[11px] font-semibold text-rose-800">
                                  Exit date:
                                </span>
                                <input
                                  type="date"
                                  value={leaveDate}
                                  onChange={(e) => setLeaveDate(e.target.value)}
                                  className="rounded border border-rose-200 bg-white px-1.5 py-0.5 text-[11px]"
                                />
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleConfirmLeft(b.memberId)}
                                  className="rounded bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white hover:bg-rose-700"
                                >
                                  Confirm Left
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setLeaveMemberId(null)}
                                  className="text-[11px] text-slate-500 hover:underline"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setLeaveMemberId(b.memberId);
                                  setLeaveDate(
                                    trip.endDate || new Date().toISOString().slice(0, 10)
                                  );
                                }}
                                className="dock-btn inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                              >
                                <UserMinus className="h-3 w-3" />
                                Mark Left / Inactive
                              </button>
                            )
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                onAction({
                                  type: "UPDATE_MEMBER",
                                  actorId: activeMember.id,
                                  payload: {
                                    memberId: b.memberId,
                                    status: "active",
                                    leftAt: null,
                                  },
                                })
                              }
                              className="dock-btn inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                            >
                              <UserCheck className="h-3 w-3" />
                              Reactivate Member
                            </button>
                          )}
                        </>
                      )}

                      {memberObj.email && (
                        <span className="ml-auto text-[11px] text-slate-400">
                          {memberObj.email}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {approvedPayments.length > 0 && (
              <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/60 p-3 text-xs text-blue-900">
                <div className="font-bold">
                  Approved Settlement Transfers ({approvedPayments.length})
                </div>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {approvedPayments.map((p) => (
                    <span
                      key={p.id}
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-800 shadow-sm ring-1 ring-blue-200"
                    >
                      <BadgeCheck className="h-3 w-3 text-blue-600" />
                      {memberMap.get(p.fromMemberId)?.name} →{" "}
                      {memberMap.get(p.toMemberId)?.name}:{" "}
                      <span className="font-mono font-bold">
                        {formatMoney(p.amountMinor, trip.currency)}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Invite Link, Add Mid-Trip Member, and Activity Feed */}
        <div className="space-y-5 lg:col-span-5">
          {/* Share Invite Card */}
          <div className="rounded-2xl border border-brand-200/80 bg-gradient-to-br from-brand-50/80 to-white p-5 shadow-soft">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Link2 className="h-4 w-4 text-brand-600" />
              Invite Friends to Collaborate
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Anyone who joins mid-trip has their join date recorded automatically and will not be charged for earlier expenses.
            </p>

            <div className="mt-3 flex items-center gap-2">
              <div className="flex-1 truncate rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-semibold text-slate-700">
                {shareUrl}
              </div>
              <button
                type="button"
                onClick={() => copyText(shareUrl, "link")}
                className="dock-btn inline-flex items-center gap-1 rounded-xl bg-brand-600 px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-700"
              >
                {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedLink ? "Copied" : "Copy Link"}
              </button>
            </div>

            <div className="mt-2.5 flex items-center justify-between rounded-xl border border-dashed border-brand-300 bg-white/80 px-3 py-2">
              <span className="text-xs font-medium text-slate-600">Join Code:</span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-extrabold tracking-widest text-brand-700">
                  {trip.joinCode}
                </span>
                <button
                  type="button"
                  onClick={() => copyText(trip.joinCode, "code")}
                  className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                >
                  {copiedCode ? "Copied!" : "Copy"}
                </button>
              </div>
            </div>
          </div>

          {/* Add / Join Member Mid-Trip Form */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
              <UserPlus className="h-4 w-4 text-brand-600" />
              Add / Join Trip Member
            </div>
            <form onSubmit={handleJoinSubmit} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Kabir, Sneha, Vikram"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-brand-500"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Join Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={newJoinDate}
                    onChange={(e) => setNewJoinDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Email (Optional)
                  </label>
                  <input
                    type="email"
                    placeholder="friend@email.com"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-brand-500"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="dock-btn w-full rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                Add Member (Records Join Date)
              </button>
            </form>
          </div>

          {/* Live Activity Feed */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
              <Activity className="h-4 w-4 text-brand-600" />
              Trip Activity Feed
            </div>
            <div className="max-h-64 space-y-2.5 overflow-y-auto pr-1">
              {(trip.activity ?? []).map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-start gap-2.5 rounded-xl bg-slate-50 px-3 py-2 text-xs"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                  <div className="min-w-0 flex-1">
                    <p className="text-slate-700">
                      <strong className="font-semibold text-slate-900">
                        {ev.actorName}
                      </strong>{" "}
                      {ev.action}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {new Date(ev.timestamp).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
