"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Bed,
  Car,
  Check,
  Compass,
  Edit3,
  Lock,
  Receipt,
  ShieldAlert,
  ShoppingBag,
  Tag,
  Utensils,
  X,
} from "lucide-react";
import {
  CATEGORY_META,
  CURRENCY_META,
  computeEqualSplits,
  computeWeightedSplits,
  formatMoney,
  fromMinorUnits,
  getDefaultEligibleMemberIds,
  getMemberEligibility,
  toMinorUnits,
} from "@/lib/finance";
import type {
  Expense,
  ExpenseCategory,
  SplitType,
  Trip,
  TripMember,
} from "@/lib/types";
import type { TripAction } from "@/lib/mutations";

interface ExpenseModalProps {
  trip: Trip;
  activeMember: TripMember;
  busy: boolean;
  /** When provided, the modal opens in Edit mode pre-populated with all saved expense parameters */
  editingExpense?: Expense | null;
  onClose: () => void;
  onSubmit: (action: TripAction) => Promise<void>;
}

const CATEGORIES: ExpenseCategory[] = [
  "stay",
  "food",
  "transport",
  "activities",
  "shopping",
  "other",
];

function CategoryIcon({ cat }: { cat: ExpenseCategory }) {
  switch (cat) {
    case "stay":
      return <Bed className="h-4 w-4" />;
    case "food":
      return <Utensils className="h-4 w-4" />;
    case "transport":
      return <Car className="h-4 w-4" />;
    case "activities":
      return <Compass className="h-4 w-4" />;
    case "shopping":
      return <ShoppingBag className="h-4 w-4" />;
    default:
      return <Tag className="h-4 w-4" />;
  }
}

export default function ExpenseModal({
  trip,
  activeMember,
  busy,
  editingExpense,
  onClose,
  onSubmit,
}: ExpenseModalProps) {
  const isEditing = Boolean(editingExpense);
  const defaultDate =
    editingExpense?.date ||
    (trip.endDate && trip.startDate
      ? trip.endDate
      : new Date().toISOString().slice(0, 10));

  const [title, setTitle] = useState(editingExpense?.title ?? "");
  const [amountStr, setAmountStr] = useState(
    editingExpense ? String(fromMinorUnits(editingExpense.amountMinor)) : ""
  );
  const [category, setCategory] = useState<ExpenseCategory>(
    editingExpense?.category ?? "food"
  );
  const [date, setDate] = useState(defaultDate);
  const [paidById, setPaidById] = useState(
    editingExpense?.paidById ?? activeMember.id
  );
  const [splitType, setSplitType] = useState<SplitType>(
    editingExpense?.splitType ?? "equal"
  );
  const [isFixedCost, setIsFixedCost] = useState(
    editingExpense?.isFixedCost ?? false
  );
  const [stopId, setStopId] = useState<string>(editingExpense?.stopId ?? "");
  const [notes, setNotes] = useState(editingExpense?.notes ?? "");

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    editingExpense
      ? editingExpense.splits.map((s) => s.memberId)
      : getDefaultEligibleMemberIds(trip.members, defaultDate)
  );

  const [exactInputs, setExactInputs] = useState<Record<string, string>>(() => {
    if (!editingExpense) return {};
    const out: Record<string, string> = {};
    for (const s of editingExpense.splits) {
      out[s.memberId] = String(fromMinorUnits(s.amountMinor));
    }
    return out;
  });

  const [weightInputs, setWeightInputs] = useState<Record<string, string>>(() => {
    if (!editingExpense) return {};
    const out: Record<string, string> = {};
    for (const s of editingExpense.splits) {
      if (s.rawValue !== undefined) {
        out[s.memberId] = String(s.rawValue);
      } else if (editingExpense.splitType === "percentage" && editingExpense.amountMinor > 0) {
        out[s.memberId] = (
          (s.amountMinor / editingExpense.amountMinor) *
          100
        ).toFixed(1);
      } else {
        out[s.memberId] = "1";
      }
    }
    return out;
  });

  const [error, setError] = useState<string | null>(null);
  const initialDateRef = useRef(defaultDate);

  const isAdmin = activeMember.role === "admin";
  const currencySymbol = CURRENCY_META[trip.currency]?.symbol ?? "₹";

  // Automatically refresh default eligible participants when the user changes the date
  // (preserves existing saved splits on initial mount when editing an expense!)
  useEffect(() => {
    if (isEditing && date === initialDateRef.current) return;
    const eligible = getDefaultEligibleMemberIds(trip.members, date);
    setSelectedIds(eligible);
  }, [date, trip.members, isEditing]);

  const amountMinor = useMemo(() => {
    const num = Number.parseFloat(amountStr);
    return Number.isFinite(num) && num > 0 ? toMinorUnits(num) : 0;
  }, [amountStr]);

  // Live deterministic split preview
  const preview = useMemo(() => {
    if (amountMinor <= 0 || selectedIds.length === 0) {
      return { valid: false, splits: [] as Array<{ memberId: string; amountMinor: number }>, hint: "" };
    }
    try {
      if (splitType === "equal") {
        const splits = computeEqualSplits(amountMinor, selectedIds);
        return { valid: true, splits, hint: "Exact minor-unit rounding verified" };
      }
      if (splitType === "exact") {
        const splits = selectedIds.map((id) => ({
          memberId: id,
          amountMinor: toMinorUnits(Number.parseFloat(exactInputs[id] || "0") || 0),
        }));
        const sum = splits.reduce((acc, s) => acc + s.amountMinor, 0);
        const diff = amountMinor - sum;
        return {
          valid: diff === 0 && sum > 0,
          splits,
          hint:
            diff === 0
              ? "Exact amounts match total"
              : diff > 0
                ? `${formatMoney(diff, trip.currency)} remaining to allocate`
                : `Over-allocated by ${formatMoney(-diff, trip.currency)}`,
        };
      }
      if (splitType === "percentage") {
        const entries = selectedIds.map((id) => ({
          memberId: id,
          weight: Number.parseFloat(weightInputs[id] || "0") || 0,
        }));
        const pctSum = entries.reduce((a, b) => a + b.weight, 0);
        if (Math.abs(pctSum - 100) > 0.01) {
          return {
            valid: false,
            splits: [],
            hint: `Percentages sum to ${pctSum.toFixed(1)}% (must equal 100%)`,
          };
        }
        return {
          valid: true,
          splits: computeWeightedSplits(amountMinor, entries),
          hint: "100% allocated with exact rounding",
        };
      }
      const entries = selectedIds.map((id) => ({
        memberId: id,
        weight: Number.parseFloat(weightInputs[id] || "1") || 0,
      }));
      if (entries.every((e) => e.weight <= 0)) {
        return { valid: false, splits: [], hint: "Assign positive shares" };
      }
      return {
        valid: true,
        splits: computeWeightedSplits(amountMinor, entries),
        hint: "Proportional shares calculated with exact rounding",
      };
    } catch {
      return { valid: false, splits: [], hint: "Check split values" };
    }
  }, [amountMinor, selectedIds, splitType, exactInputs, weightInputs, trip.currency]);

  const toggleMember = (member: TripMember) => {
    const elig = getMemberEligibility(member, date);
    if (!elig.eligible && !isAdmin) return;
    setSelectedIds((prev) =>
      prev.includes(member.id)
        ? prev.filter((id) => id !== member.id)
        : [...prev, member.id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim()) {
      setError("Please enter an expense title.");
      return;
    }
    if (amountMinor <= 0) {
      setError("Please enter a valid positive amount.");
      return;
    }
    if (selectedIds.length === 0) {
      setError("Select at least one person to split this expense among.");
      return;
    }
    if (!preview.valid) {
      setError(preview.hint || "Please check the split breakdown.");
      return;
    }

    const exactAmountsMinor: Record<string, number> = {};
    const weights: Record<string, number> = {};
    for (const id of selectedIds) {
      if (splitType === "exact") {
        exactAmountsMinor[id] = toMinorUnits(
          Number.parseFloat(exactInputs[id] || "0") || 0
        );
      } else if (splitType === "percentage") {
        weights[id] = Number.parseFloat(weightInputs[id] || "0") || 0;
      } else if (splitType === "shares") {
        weights[id] = Number.parseFloat(weightInputs[id] || "1") || 1;
      }
    }

    const basePayload = {
      title: title.trim(),
      amountMinor,
      category,
      date,
      paidById,
      splitType,
      participantIds: selectedIds,
      exactAmountsMinor: splitType === "exact" ? exactAmountsMinor : undefined,
      weights:
        splitType === "percentage" || splitType === "shares"
          ? weights
          : undefined,
      isFixedCost,
      stopId: stopId || null,
      notes: notes.trim() || undefined,
    };

    try {
      if (editingExpense) {
        await onSubmit({
          type: "UPDATE_EXPENSE",
          actorId: activeMember.id,
          payload: {
            expenseId: editingExpense.id,
            ...basePayload,
          },
        });
      } else {
        await onSubmit({
          type: "ADD_EXPENSE",
          actorId: activeMember.id,
          payload: basePayload,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save expense.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
              {isEditing ? <Edit3 className="h-5 w-5" /> : <Receipt className="h-5 w-5" />}
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                {isEditing ? "Edit Saved Expense" : "Quick Add Expense"}
              </h3>
              <p className="text-xs text-slate-500">
                {isEditing
                  ? "Modify any detail, category, payer, fixed-cost flag, or split type — balances recalculate automatically"
                  : "Any member can pay for the group · Late-joiner & early-leaver eligibility updates by date"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Row 1: Title & Amount */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-7">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                What was this expense for? *
              </label>
              <input
                type="text"
                required
                autoFocus
                placeholder="e.g. Jaipur Hotel, Dinner, Scooter Rental"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
              />
            </div>
            <div className="sm:col-span-5">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Amount ({trip.currency}) *
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-slate-400">
                  {currencySymbol}
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="0.00"
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3.5 font-mono text-sm font-bold outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                />
              </div>
            </div>
          </div>

          {/* Row 2: Category Icon Grid with restrained dock hover */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Category
            </label>
            <div className="dock-group grid grid-cols-3 gap-2 sm:grid-cols-6">
              {CATEGORIES.map((cat) => {
                const meta = CATEGORY_META[cat];
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`dock-btn flex flex-col items-center gap-1 rounded-xl border px-2 py-2 text-[11px] font-semibold ${
                      active
                        ? `${meta.bgClass} ${meta.textClass} ring-2 ring-brand-200`
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <CategoryIcon cat={cat} />
                    <span>{meta.label.split(" ")[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 3: Date, Paid By, Stop */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Expense Date *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium outline-none focus:border-brand-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Paid By *
              </label>
              <select
                value={paidById}
                onChange={(e) => setPaidById(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-brand-500"
              >
                {trip.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} {m.role === "admin" ? "(Admin)" : ""}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Route Stop (Optional)
              </label>
              <select
                value={stopId}
                onChange={(e) => setStopId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-brand-500"
              >
                <option value="">General / All Stops</option>
                {trip.stops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Fixed Upfront Cost Toggle */}
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div>
              <div className="text-xs font-bold text-slate-800">
                Inherent / Fixed Upfront Cost
              </div>
              <div className="text-[11px] text-slate-500">
                Pre-booked hotel, train/flight tickets, rental car, or permits known in advance
              </div>
            </div>
            <input
              type="checkbox"
              checked={isFixedCost}
              onChange={(e) => setIsFixedCost(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
          </label>

          {/* Split Type Selector */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Split Among ({selectedIds.length} selected)
              </label>
              <div className="dock-group inline-flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-semibold">
                {(["equal", "exact", "percentage", "shares"] as SplitType[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setSplitType(st)}
                    className={`dock-btn rounded-lg px-2.5 py-1 capitalize ${
                      splitType === st
                        ? "bg-white text-brand-700 shadow-sm"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {st === "percentage" ? "%" : st}
                  </button>
                ))}
              </div>
            </div>

            {/* Participant Rows */}
            <div className="space-y-1.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-2.5">
              {trip.members.map((m) => {
                const elig = getMemberEligibility(m, date);
                const checked = selectedIds.includes(m.id);
                const previewSplit = preview.splits.find((s) => s.memberId === m.id);
                const lockedOut = !elig.eligible && !isAdmin;

                return (
                  <div
                    key={m.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 transition ${
                      checked
                        ? "border-brand-200 bg-white shadow-sm"
                        : "border-transparent bg-slate-100/70 opacity-75"
                    }`}
                  >
                    <button
                      type="button"
                      disabled={lockedOut}
                      onClick={() => toggleMember(m)}
                      className="flex items-center gap-2.5 text-left disabled:cursor-not-allowed"
                    >
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-md border text-white transition ${
                          checked
                            ? "border-brand-600 bg-brand-600"
                            : "border-slate-300 bg-white"
                        }`}
                      >
                        {checked && <Check className="h-3.5 w-3.5" />}
                      </span>
                      <span
                        className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-white"
                        style={{ backgroundColor: m.avatarColor }}
                      >
                        {m.name[0]?.toUpperCase()}
                      </span>
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                          {m.name}
                          {!elig.eligible && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              {isAdmin ? (
                                <ShieldAlert className="h-2.5 w-2.5" />
                              ) : (
                                <Lock className="h-2.5 w-2.5" />
                              )}
                              {elig.reason === "joined_after"
                                ? `Joined ${m.joinedAt.slice(0, 10)}`
                                : `Left ${m.leftAt?.slice(0, 10)}`}
                            </span>
                          )}
                          {!elig.eligible && checked && isAdmin && (
                            <span className="rounded-full bg-brand-100 px-1.5 py-0.5 text-[10px] font-bold text-brand-700">
                              Admin Override
                            </span>
                          )}
                        </div>
                        {!elig.eligible && (
                          <div className="text-[10px] text-slate-500">
                            {isAdmin
                              ? "Excluded by default — click to include as Admin override"
                              : "Auto-excluded for this date (only Admin can override)"}
                          </div>
                        )}
                      </div>
                    </button>

                    {/* Split Inputs / Preview */}
                    <div className="flex items-center gap-2">
                      {checked && splitType === "exact" && (
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="0.00"
                          value={exactInputs[m.id] ?? ""}
                          onChange={(e) =>
                            setExactInputs((prev) => ({
                              ...prev,
                              [m.id]: e.target.value,
                            }))
                          }
                          className="w-24 rounded-lg border border-slate-300 px-2 py-1 text-right font-mono text-xs font-semibold outline-none focus:border-brand-500"
                        />
                      )}
                      {checked && splitType === "percentage" && (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            max="100"
                            placeholder="25"
                            value={weightInputs[m.id] ?? ""}
                            onChange={(e) =>
                              setWeightInputs((prev) => ({
                                ...prev,
                                [m.id]: e.target.value,
                              }))
                            }
                            className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-right font-mono text-xs font-semibold outline-none focus:border-brand-500"
                          />
                          <span className="text-xs text-slate-500">%</span>
                        </div>
                      )}
                      {checked && splitType === "shares" && (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            step="1"
                            min="1"
                            placeholder="1"
                            value={weightInputs[m.id] ?? "1"}
                            onChange={(e) =>
                              setWeightInputs((prev) => ({
                                ...prev,
                                [m.id]: e.target.value,
                              }))
                            }
                            className="w-14 rounded-lg border border-slate-300 px-2 py-1 text-right font-mono text-xs font-semibold outline-none focus:border-brand-500"
                          />
                          <span className="text-[11px] text-slate-500">x</span>
                        </div>
                      )}
                      {checked && previewSplit && (
                        <span className="min-w-[72px] text-right font-mono text-xs font-bold text-slate-800">
                          {formatMoney(previewSplit.amountMinor, trip.currency)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Exact Sum Verification Status */}
              {amountMinor > 0 && (
                <div
                  className={`mt-2 flex items-center justify-between rounded-xl px-3 py-1.5 text-[11px] font-semibold ${
                    preview.valid
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-800"
                  }`}
                >
                  <span>{preview.hint}</span>
                  <span className="font-mono">
                    Total: {formatMoney(amountMinor, trip.currency)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Notes (Optional)
            </label>
            <input
              type="text"
              placeholder="Receipt number, bill details, or context..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs outline-none focus:border-brand-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || !preview.valid}
              className="dock-btn rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-brand-700 disabled:opacity-50"
            >
              {busy
                ? "Saving…"
                : isEditing
                  ? "Update Expense"
                  : "Save Expense"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
