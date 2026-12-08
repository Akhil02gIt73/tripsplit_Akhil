"use client";

import { BadgeCheck, Clock3, UserCheck } from "lucide-react";
import { formatMoney } from "@/lib/finance";
import type {
  PersonalisedPaymentRow,
  Trip,
  TripMember,
} from "@/lib/types";

interface PersonalisedPaymentTableProps {
  trip: Trip;
  activeMember: TripMember;
  selectedMember: TripMember;
  rows: PersonalisedPaymentRow[];
  onSelectMember: (memberId: string) => void;
}

export default function PersonalisedPaymentTable({
  trip,
  activeMember,
  selectedMember,
  rows,
  onSelectMember,
}: PersonalisedPaymentTableProps) {
  return (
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

        <div className="no-print dock-group flex flex-wrap items-center gap-1.5">
          {trip.members.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectMember(m.id)}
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
        {rows.length === 0 ? (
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
              {rows.map((row) => (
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
  );
}
