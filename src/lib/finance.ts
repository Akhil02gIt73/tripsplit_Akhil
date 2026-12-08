import type {
  CategoryBreakdownItem,
  CurrencyCode,
  DailySpendItem,
  Expense,
  ExpenseCategory,
  ExpenseSplit,
  MemberBalance,
  PersonalisedPaymentRow,
  RouteStop,
  SettlementPayment,
  SettlementTransfer,
  SplitType,
  Trip,
  TripAnalysis,
  TripMember,
} from "./types";
import { resolveStopBilingual } from "./travelGuide";

export const CURRENCY_META: Record<
  CurrencyCode,
  { symbol: string; locale: string; name: string; minorFactor: number }
> = {
  INR: { symbol: "₹", locale: "en-IN", name: "Indian Rupee (₹)", minorFactor: 100 },
  USD: { symbol: "$", locale: "en-US", name: "US Dollar ($)", minorFactor: 100 },
  EUR: { symbol: "€", locale: "de-DE", name: "Euro (€)", minorFactor: 100 },
  GBP: { symbol: "£", locale: "en-GB", name: "British Pound (£)", minorFactor: 100 },
  JPY: { symbol: "¥", locale: "ja-JP", name: "Japanese Yen (¥)", minorFactor: 100 },
  AED: { symbol: "AED ", locale: "en-AE", name: "UAE Dirham (AED)", minorFactor: 100 },
  SGD: { symbol: "S$", locale: "en-SG", name: "Singapore Dollar (S$)", minorFactor: 100 },
  AUD: { symbol: "A$", locale: "en-AU", name: "Australian Dollar (A$)", minorFactor: 100 },
};

export const CATEGORY_META: Record<
  ExpenseCategory,
  { label: string; color: string; bgClass: string; textClass: string }
> = {
  stay: {
    label: "Stay",
    color: "#2563eb",
    bgClass: "bg-blue-50 border-blue-200",
    textClass: "text-blue-700",
  },
  food: {
    label: "Food & Drinks",
    color: "#f97316",
    bgClass: "bg-orange-50 border-orange-200",
    textClass: "text-orange-700",
  },
  transport: {
    label: "Transport",
    color: "#0d9488",
    bgClass: "bg-teal-50 border-teal-200",
    textClass: "text-teal-700",
  },
  activities: {
    label: "Activities",
    color: "#7c3aed",
    bgClass: "bg-violet-50 border-violet-200",
    textClass: "text-violet-700",
  },
  shopping: {
    label: "Shopping",
    color: "#db2777",
    bgClass: "bg-pink-50 border-pink-200",
    textClass: "text-pink-700",
  },
  other: {
    label: "Other",
    color: "#64748b",
    bgClass: "bg-slate-100 border-slate-200",
    textClass: "text-slate-700",
  },
};

/**
 * Convert major currency unit (e.g. 1234.56) into integer minor units (123456).
 * Uses Math.round(Number(value) * 100) to avoid IEEE-754 drift.
 */
export function toMinorUnits(amountMajor: number): number {
  if (!Number.isFinite(amountMajor)) return 0;
  return Math.round(amountMajor * 100);
}

/**
 * Convert integer minor units back to major decimal units for inputs/charts.
 */
export function fromMinorUnits(amountMinor: number): number {
  return Math.round(amountMinor) / 100;
}

/**
 * Format integer minor units into a crisp currency string (e.g. "₹9,000" or "₹1,166.67").
 */
export function formatMoney(
  amountMinor: number,
  currency: CurrencyCode = "INR",
  options?: { signed?: boolean; forceDecimals?: boolean }
): string {
  const meta = CURRENCY_META[currency] ?? CURRENCY_META.INR;
  const negative = amountMinor < 0;
  const absMinor = Math.abs(Math.round(amountMinor));
  const major = absMinor / 100;
  const hasFractional = absMinor % 100 !== 0;

  const formattedNumber = major.toLocaleString(meta.locale, {
    minimumFractionDigits: options?.forceDecimals || hasFractional ? 2 : 0,
    maximumFractionDigits: 2,
  });

  const sign = negative ? "-" : options?.signed && absMinor > 0 ? "+" : "";
  return `${sign}${meta.symbol}${formattedNumber}`;
}

/**
 * Extract YYYY-MM-DD calendar date portion from an ISO date or datetime string.
 */
export function dateKey(iso: string): string {
  return iso.slice(0, 10);
}

/**
 * Determine whether a member is eligible BY DEFAULT for an expense dated at `expenseDate`.
 *
 * Rules (Spec Section 4.3.3 & Section 5):
 * - Late joiner: A member who joins AFTER the expense date/time is NOT eligible by default.
 * - Early leaver: A member who left BEFORE the expense date/time is NOT eligible by default.
 * - When `expenseDate` is date-only ("YYYY-MM-DD"), comparisons are evaluated at calendar-day
 *   granularity so someone joining on Day 4 IS included in Day 4 expenses (and excluded from Day 1-3).
 * - When `expenseDate` includes an explicit timestamp ("YYYY-MM-DDTHH:mm..."), full timestamp
 *   comparison is used against `joinedAt` / `leftAt` (normalizing date-only member dates to start/end of day).
 */
export function getMemberEligibility(
  member: TripMember,
  expenseDate: string
): {
  eligible: boolean;
  reason?: "joined_after" | "left_before";
  explanation?: string;
} {
  if (!expenseDate) return { eligible: true };

  const expenseHasTime = expenseDate.length > 10 && expenseDate.includes("T");

  if (!expenseHasTime) {
    const expDay = dateKey(expenseDate);
    const joinDay = dateKey(member.joinedAt);
    if (expDay < joinDay) {
      return {
        eligible: false,
        reason: "joined_after",
        explanation: `Joined on ${joinDay} (after expense date ${expDay})`,
      };
    }
    if (member.leftAt) {
      const leftDay = dateKey(member.leftAt);
      if (expDay > leftDay) {
        return {
          eligible: false,
          reason: "left_before",
          explanation: `Left on ${leftDay} (before expense date ${expDay})`,
        };
      }
    }
    return { eligible: true };
  }

  const expTime = new Date(expenseDate).getTime();
  const joinIso =
    member.joinedAt.length > 10
      ? member.joinedAt
      : `${member.joinedAt}T00:00:00`;
  const joinTime = new Date(joinIso).getTime();

  if (Number.isFinite(expTime) && Number.isFinite(joinTime) && expTime < joinTime) {
    return {
      eligible: false,
      reason: "joined_after",
      explanation: `Joined at ${member.joinedAt.replace("T", " ")} (after expense)`,
    };
  }

  if (member.leftAt) {
    const leftIso =
      member.leftAt.length > 10 ? member.leftAt : `${member.leftAt}T23:59:59`;
    const leftTime = new Date(leftIso).getTime();
    if (Number.isFinite(expTime) && Number.isFinite(leftTime) && expTime > leftTime) {
      return {
        eligible: false,
        reason: "left_before",
        explanation: `Left at ${member.leftAt.replace("T", " ")} (before expense)`,
      };
    }
  }

  return { eligible: true };
}

/**
 * Return IDs of members eligible by default for an expense on `expenseDate`.
 */
export function getDefaultEligibleMemberIds(
  members: TripMember[],
  expenseDate: string
): string[] {
  return members
    .filter((m) => getMemberEligibility(m, expenseDate).eligible)
    .map((m) => m.id);
}

/**
 * Deterministic Equal Split in integer minor units.
 *
 * Guarantees:
 *   sum(splits.amountMinor) === amountMinor ALWAYS (zero penny loss or gain).
 * Remainder pennies (0 .. n-1) are distributed 1 minor unit each in deterministic order.
 */
export function computeEqualSplits(
  amountMinor: number,
  participantIds: string[],
  overrideIds: Set<string> = new Set()
): ExpenseSplit[] {
  const uniqueIds = Array.from(new Set(participantIds));
  if (uniqueIds.length === 0) {
    throw new Error("At least one participant is required to split an expense.");
  }
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) {
    throw new Error("Expense amount must be greater than zero.");
  }

  const n = uniqueIds.length;
  const base = Math.floor(amountMinor / n);
  const remainder = amountMinor % n;

  return uniqueIds.map((memberId, index) => ({
    memberId,
    amountMinor: base + (index < remainder ? 1 : 0),
    adminOverride: overrideIds.has(memberId) || undefined,
  }));
}

/**
 * Deterministic Weighted Split (for percentage or shares) using the Largest Remainder
 * (Hamilton) method in integer minor units so totals always match `amountMinor` exactly.
 */
export function computeWeightedSplits(
  amountMinor: number,
  weights: Array<{ memberId: string; weight: number }>,
  overrideIds: Set<string> = new Set()
): ExpenseSplit[] {
  const valid = weights.filter((w) => w.weight > 0);
  if (valid.length === 0) {
    throw new Error("At least one participant must have a positive share or percentage.");
  }
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) {
    throw new Error("Expense amount must be greater than zero.");
  }

  const totalWeight = valid.reduce((sum, item) => sum + item.weight, 0);
  const provisional = valid.map((item, idx) => {
    const exact = (amountMinor * item.weight) / totalWeight;
    const floored = Math.floor(exact);
    return {
      memberId: item.memberId,
      rawValue: item.weight,
      floored,
      fraction: exact - floored,
      idx,
    };
  });

  let remaining =
    amountMinor - provisional.reduce((sum, item) => sum + item.floored, 0);

  // Distribute leftover minor units to largest fractional remainders deterministically
  const byRemainder = [...provisional].sort((a, b) => {
    if (b.fraction !== a.fraction) return b.fraction - a.fraction;
    return a.idx - b.idx;
  });

  const extraMap = new Map<string, number>();
  for (let i = 0; i < remaining; i++) {
    const target = byRemainder[i % byRemainder.length];
    extraMap.set(target.memberId, (extraMap.get(target.memberId) ?? 0) + 1);
  }

  return provisional.map((item) => ({
    memberId: item.memberId,
    amountMinor: item.floored + (extraMap.get(item.memberId) ?? 0),
    rawValue: item.rawValue,
    adminOverride: overrideIds.has(item.memberId) || undefined,
  }));
}

/**
 * Validate and build splits for any SplitType, enforcing exact-sum invariants.
 */
export function buildValidatedSplits(params: {
  amountMinor: number;
  splitType: SplitType;
  participantIds: string[];
  exactAmountsMinor?: Record<string, number>;
  weights?: Record<string, number>;
  members: TripMember[];
  expenseDate: string;
  actorRole: "admin" | "member";
}): ExpenseSplit[] {
  const {
    amountMinor,
    splitType,
    participantIds,
    exactAmountsMinor,
    weights,
    members,
    expenseDate,
    actorRole,
  } = params;

  if (!Number.isInteger(amountMinor) || amountMinor <= 0) {
    throw new Error("Expense amount must be greater than zero.");
  }

  const memberMap = new Map(members.map((m) => [m.id, m]));
  const overrideIds = new Set<string>();

  for (const id of participantIds) {
    const member = memberMap.get(id);
    if (!member) {
      throw new Error(`Unknown trip member in split: ${id}`);
    }
    const eligibility = getMemberEligibility(member, expenseDate);
    if (!eligibility.eligible) {
      if (actorRole !== "admin") {
        throw new Error(
          `${member.name} is ineligible for this date (${eligibility.explanation}). Only a Trip Admin can explicitly override this.`
        );
      }
      overrideIds.add(id);
    }
  }

  let splits: ExpenseSplit[];

  if (splitType === "equal") {
    splits = computeEqualSplits(amountMinor, participantIds, overrideIds);
  } else if (splitType === "exact") {
    splits = participantIds.map((memberId) => {
      const value = Math.round(exactAmountsMinor?.[memberId] ?? 0);
      if (value < 0) {
        throw new Error("Split amounts cannot be negative.");
      }
      return {
        memberId,
        amountMinor: value,
        adminOverride: overrideIds.has(memberId) || undefined,
      };
    });
    const sum = splits.reduce((acc, s) => acc + s.amountMinor, 0);
    if (sum !== amountMinor) {
      throw new Error(
        `Exact split amounts (${fromMinorUnits(sum).toFixed(2)}) must add up exactly to the expense total (${fromMinorUnits(amountMinor).toFixed(2)}).`
      );
    }
    splits = splits.filter((s) => s.amountMinor > 0);
    if (splits.length === 0) {
      throw new Error("At least one member must have a non-zero exact split.");
    }
  } else if (splitType === "percentage") {
    const entries = participantIds.map((memberId) => ({
      memberId,
      weight: Number(weights?.[memberId] ?? 0),
    }));
    const pctSum = entries.reduce((acc, e) => acc + e.weight, 0);
    if (Math.abs(pctSum - 100) > 0.01) {
      throw new Error(
        `Percentages must add up to 100% (currently ${pctSum.toFixed(1)}%).`
      );
    }
    splits = computeWeightedSplits(amountMinor, entries, overrideIds);
  } else {
    // shares
    const entries = participantIds.map((memberId) => ({
      memberId,
      weight: Number(weights?.[memberId] ?? 1),
    }));
    splits = computeWeightedSplits(amountMinor, entries, overrideIds);
  }

  // Final invariant check
  const totalCheck = splits.reduce((acc, s) => acc + s.amountMinor, 0);
  if (totalCheck !== amountMinor) {
    throw new Error(
      `Internal rounding invariant violated: split sum ${totalCheck} !== total ${amountMinor}`
    );
  }

  return splits;
}

/**
 * Compute running net balances for every member.
 *
 * Key invariant (Spec Section 5 - "Same person pays and is part of the split"):
 *   net(m) = totalPaid(m) - totalConsumed(m)
 * So a payer's own share cancels out naturally and is NEVER counted as owed to themselves.
 * And sum(net(m)) === 0 across all members.
 */
export function computeMemberBalances(trip: Trip): MemberBalance[] {
  const paidMap = new Map<string, number>();
  const consumedMap = new Map<string, number>();
  const countMap = new Map<string, number>();
  const approvedPaidOutMap = new Map<string, number>();
  const approvedReceivedMap = new Map<string, number>();
  const pendingOutgoingMap = new Map<string, number>();
  const pendingIncomingMap = new Map<string, number>();

  for (const m of trip.members) {
    paidMap.set(m.id, 0);
    consumedMap.set(m.id, 0);
    countMap.set(m.id, 0);
    approvedPaidOutMap.set(m.id, 0);
    approvedReceivedMap.set(m.id, 0);
    pendingOutgoingMap.set(m.id, 0);
    pendingIncomingMap.set(m.id, 0);
  }

  for (const exp of trip.expenses) {
    paidMap.set(exp.paidById, (paidMap.get(exp.paidById) ?? 0) + exp.amountMinor);
    const involved = new Set<string>([exp.paidById]);
    for (const split of exp.splits) {
      consumedMap.set(
        split.memberId,
        (consumedMap.get(split.memberId) ?? 0) + split.amountMinor
      );
      involved.add(split.memberId);
    }
    for (const id of involved) {
      countMap.set(id, (countMap.get(id) ?? 0) + 1);
    }
  }

  // Track Admin-approved settlement payments separately from Pending Approval requests
  for (const p of trip.settlementPayments ?? []) {
    const status = p.status ?? "approved";
    if (status === "approved") {
      approvedPaidOutMap.set(
        p.fromMemberId,
        (approvedPaidOutMap.get(p.fromMemberId) ?? 0) + p.amountMinor
      );
      approvedReceivedMap.set(
        p.toMemberId,
        (approvedReceivedMap.get(p.toMemberId) ?? 0) + p.amountMinor
      );
    } else if (status === "pending_approval") {
      pendingOutgoingMap.set(
        p.fromMemberId,
        (pendingOutgoingMap.get(p.fromMemberId) ?? 0) + p.amountMinor
      );
      pendingIncomingMap.set(
        p.toMemberId,
        (pendingIncomingMap.get(p.toMemberId) ?? 0) + p.amountMinor
      );
    }
  }

  return trip.members.map((m) => {
    const paidMinor = paidMap.get(m.id) ?? 0;
    const consumedMinor = consumedMap.get(m.id) ?? 0;
    const netMinor = paidMinor - consumedMinor;
    const approvedPaidOutMinor = approvedPaidOutMap.get(m.id) ?? 0;
    const approvedReceivedMinor = approvedReceivedMap.get(m.id) ?? 0;
    const remainingNetMinor = netMinor + approvedPaidOutMinor - approvedReceivedMinor;
    return {
      memberId: m.id,
      memberName: m.name,
      role: m.role,
      status: m.status,
      avatarColor: m.avatarColor,
      joinedAt: m.joinedAt,
      leftAt: m.leftAt,
      paidMinor,
      consumedMinor,
      netMinor,
      remainingNetMinor,
      approvedPaidOutMinor,
      approvedReceivedMinor,
      pendingOutgoingMinor: pendingOutgoingMap.get(m.id) ?? 0,
      pendingIncomingMinor: pendingIncomingMap.get(m.id) ?? 0,
      expenseCount: countMap.get(m.id) ?? 0,
    };
  });
}

/**
 * Find the latest payment approval record matching a settlement transfer.
 */
export function findSettlementPaymentRecord(
  payments: SettlementPayment[] | undefined,
  fromMemberId: string,
  toMemberId: string,
  amountMinor: number
): SettlementPayment | undefined {
  if (!payments) return undefined;
  return [...payments]
    .reverse()
    .find(
      (sp) =>
        sp.fromMemberId === fromMemberId &&
        sp.toMemberId === toMemberId &&
        sp.amountMinor === amountMinor
    );
}

/**
 * Compute a personalised "Who Pays How Much to Whom" data table for a specific member,
 * combining the minimised settlement plan with raw pairwise expense context and approval status.
 */
export function computePersonalisedSettlementTable(
  trip: Trip,
  analysis: TripAnalysis,
  memberId: string
): PersonalisedPaymentRow[] {
  const memberMap = new Map(trip.members.map((m) => [m.id, m]));

  // Compute raw pairwise net between `memberId` and every other member across expenses:
  // positive => counterparty owes memberId; negative => memberId owes counterparty
  const pairwiseMap = new Map<string, number>();
  for (const exp of trip.expenses) {
    if (exp.paidById === memberId) {
      for (const s of exp.splits) {
        if (s.memberId === memberId) continue;
        pairwiseMap.set(
          s.memberId,
          (pairwiseMap.get(s.memberId) ?? 0) + s.amountMinor
        );
      }
    } else {
      const mySplit = exp.splits.find((s) => s.memberId === memberId);
      if (mySplit && mySplit.amountMinor > 0) {
        pairwiseMap.set(
          exp.paidById,
          (pairwiseMap.get(exp.paidById) ?? 0) - mySplit.amountMinor
        );
      }
    }
  }

  const rows: PersonalisedPaymentRow[] = [];
  for (const t of analysis.settlements) {
    if (t.fromMemberId !== memberId && t.toMemberId !== memberId) continue;
    const isPayer = t.fromMemberId === memberId;
    const counterpartyId = isPayer ? t.toMemberId : t.fromMemberId;
    const counterparty = memberMap.get(counterpartyId);
    const paymentRecord = findSettlementPaymentRecord(
      trip.settlementPayments,
      t.fromMemberId,
      t.toMemberId,
      t.amountMinor
    );
    rows.push({
      counterpartyId,
      counterpartyName: counterparty?.name ?? counterpartyId,
      counterpartyColor: counterparty?.avatarColor ?? "#64748b",
      direction: isPayer ? "you_pay" : "pays_you",
      amountMinor: t.amountMinor,
      rawPairwiseMinor: pairwiseMap.get(counterpartyId) ?? 0,
      approvalStatus: paymentRecord ? paymentRecord.status ?? "approved" : "unpaid",
      paymentRecord,
    });
  }

  return rows.sort((a, b) => b.amountMinor - a.amountMinor);
}

/**
 * Full-parameter expense search helper:
 * Splits search query into whitespace tokens (AND logic) and matches each token
 * against ANY parameter inside an expense (title, notes, amount, split amounts,
 * category, date, payer, participants, split type, fixed/regular flag, stop
 * English + regional names, creator, and admin override status).
 */
export function matchesExpenseSearch(
  exp: Expense,
  rawQuery: string,
  memberMap: Map<string, TripMember>,
  stopMap: Map<string, RouteStop>,
  currency: CurrencyCode
): boolean {
  const trimmed = rawQuery.trim().toLowerCase();
  if (!trimmed) return true;

  const payer = memberMap.get(exp.paidById);
  const creator = memberMap.get(exp.createdById);
  const stop = exp.stopId ? stopMap.get(exp.stopId) : undefined;
  const stopBilingual = stop ? resolveStopBilingual(stop) : null;
  const catMeta = CATEGORY_META[exp.category] ?? CATEGORY_META.other;

  const majorStr = fromMinorUnits(exp.amountMinor).toFixed(2);
  const majorInt = String(Math.round(fromMinorUnits(exp.amountMinor)));
  const formattedAmt = formatMoney(exp.amountMinor, currency);

  const splitParts = exp.splits.flatMap((s) => {
    const m = memberMap.get(s.memberId);
    return [
      m?.name ?? "",
      m?.email ?? "",
      fromMinorUnits(s.amountMinor).toFixed(2),
      String(Math.round(fromMinorUnits(s.amountMinor))),
      formatMoney(s.amountMinor, currency),
      s.adminOverride ? "admin override" : "",
    ];
  });

  const searchable = [
    exp.title,
    exp.notes ?? "",
    exp.category,
    catMeta.label,
    exp.date,
    exp.splitType,
    exp.isFixedCost ? "fixed upfront inherent prebooked" : "regular variable on-trip",
    majorStr,
    majorInt,
    formattedAmt,
    payer?.name ?? "",
    payer?.email ?? "",
    creator?.name ?? "",
    stop?.name ?? "",
    stop?.regionalName ?? "",
    stopBilingual?.englishName ?? "",
    stopBilingual?.regionalName ?? "",
    stopBilingual?.languageLabel ?? "",
    ...splitParts,
  ]
    .join(" ")
    .toLowerCase();

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  return tokens.every((tok) => searchable.includes(tok));
}

/**
 * Count naive pairwise directed debts before simplification (for UI "saved X transactions" insight).
 */
export function countNaivePairwiseDebts(expenses: Expense[]): number {
  const pairNet = new Map<string, number>();

  for (const exp of expenses) {
    for (const split of exp.splits) {
      if (split.memberId === exp.paidById || split.amountMinor <= 0) continue;
      // Directed: split.memberId owes exp.paidById
      const [a, b] =
        split.memberId < exp.paidById
          ? [split.memberId, exp.paidById]
          : [exp.paidById, split.memberId];
      const key = `${a}|${b}`;
      const delta = split.memberId === a ? split.amountMinor : -split.amountMinor;
      pairNet.set(key, (pairNet.get(key) ?? 0) + delta);
    }
  }

  let count = 0;
  for (const val of pairNet.values()) {
    if (val !== 0) count++;
  }
  return count;
}

/**
 * Deterministic Debt Simplification (Minimised Settlement Plan).
 *
 * Works strictly on integer minor-unit net balances:
 * 1. Filters out zero balances (eliminating circular debts like A->B->C->A automatically).
 * 2. Phase 1 (Exact Match): Pairs any debtor and creditor with identical magnitudes first
 *    (1 transaction settles 2 people instead of 2 transactions!).
 * 3. Phase 2 (Zero-sum Subset Partition for groups <= 12): If a small non-empty subset of
 *    debtors/creditors sums to 0, settling it independently reduces the transaction count
 *    strictly below N-1.
 * 4. Phase 3 (Largest-Debtor to Largest-Creditor Greedy): Settles remaining balances in
 *    at most (K - 1) transfers with 100% deterministic ordering and zero rounding drift.
 */
export function simplifyDebts(
  balances: Array<{ memberId: string; netMinor: number }>
): SettlementTransfer[] {
  // Clone and filter non-zero balances
  const nonZero = balances
    .filter((b) => Math.round(b.netMinor) !== 0)
    .map((b) => ({ memberId: b.memberId, netMinor: Math.round(b.netMinor) }));

  if (nonZero.length <= 1) return [];

  const transfers: SettlementTransfer[] = [];

  const settleGroup = (group: Array<{ memberId: string; netMinor: number }>) => {
    const debtors = group
      .filter((b) => b.netMinor < 0)
      .map((b) => ({ memberId: b.memberId, owe: -b.netMinor }))
      .sort((a, b) => b.owe - a.owe || a.memberId.localeCompare(b.memberId));

    const creditors = group
      .filter((b) => b.netMinor > 0)
      .map((b) => ({ memberId: b.memberId, owed: b.netMinor }))
      .sort((a, b) => b.owed - a.owed || a.memberId.localeCompare(b.memberId));

    // Phase 1: Exact 1-to-1 magnitude matches first
    for (let i = debtors.length - 1; i >= 0; i--) {
      const matchIdx = creditors.findIndex((c) => c.owed === debtors[i].owe);
      if (matchIdx !== -1) {
        transfers.push({
          fromMemberId: debtors[i].memberId,
          toMemberId: creditors[matchIdx].memberId,
          amountMinor: debtors[i].owe,
        });
        debtors.splice(i, 1);
        creditors.splice(matchIdx, 1);
      }
    }

    // Phase 2: Largest debtor <-> largest creditor greedy settlement
    while (true) {
      debtors.sort((a, b) => b.owe - a.owe || a.memberId.localeCompare(b.memberId));
      creditors.sort((a, b) => b.owed - a.owed || a.memberId.localeCompare(b.memberId));

      const debtor = debtors[0];
      const creditor = creditors[0];
      if (!debtor || !creditor || debtor.owe <= 0 || creditor.owed <= 0) {
        break;
      }

      const amount = Math.min(debtor.owe, creditor.owed);
      transfers.push({
        fromMemberId: debtor.memberId,
        toMemberId: creditor.memberId,
        amountMinor: amount,
      });
      debtor.owe -= amount;
      creditor.owed -= amount;

      if (debtor.owe === 0) debtors.shift();
      if (creditor.owed === 0) creditors.shift();
    }
  };

  // Optional Phase: For small groups (<= 12 active non-zero), extract minimal zero-sum subsets
  // to guarantee the true mathematical minimum number of transactions.
  let pool = [...nonZero];
  if (pool.length >= 4 && pool.length <= 12) {
    let foundSubset = true;
    while (foundSubset && pool.length >= 4) {
      foundSubset = false;
      const n = pool.length;
      // Search subsets of size 2..floor(n/2)
      const maxSize = Math.floor(n / 2);
      outer: for (let size = 2; size <= maxSize; size++) {
        const subsetIndices = findZeroSumSubset(pool, size);
        if (subsetIndices) {
          const subsetSet = new Set(subsetIndices);
          const subGroup = pool.filter((_, idx) => subsetSet.has(idx));
          pool = pool.filter((_, idx) => !subsetSet.has(idx));
          settleGroup(subGroup);
          foundSubset = true;
          break outer;
        }
      }
    }
  }

  settleGroup(pool);

  return transfers.sort(
    (a, b) =>
      b.amountMinor - a.amountMinor ||
      a.fromMemberId.localeCompare(b.fromMemberId) ||
      a.toMemberId.localeCompare(b.toMemberId)
  );
}

function findZeroSumSubset(
  items: Array<{ memberId: string; netMinor: number }>,
  targetSize: number
): number[] | null {
  const chosen: number[] = [];
  function backtrack(start: number, sum: number): boolean {
    if (chosen.length === targetSize) {
      return sum === 0;
    }
    const needed = targetSize - chosen.length;
    if (items.length - start < needed) return false;
    for (let i = start; i < items.length; i++) {
      chosen.push(i);
      if (backtrack(i + 1, sum + items[i].netMinor)) return true;
      chosen.pop();
    }
    return false;
  }
  return backtrack(0, 0) ? chosen : null;
}

/**
 * Full End-of-Trip Analysis & Settlement Report (Spec Section 4.5).
 */
export function computeTripAnalysis(trip: Trip): TripAnalysis {
  const totalCostMinor = trip.expenses.reduce((sum, e) => sum + e.amountMinor, 0);
  const fixedCostMinor = trip.expenses
    .filter((e) => e.isFixedCost)
    .reduce((sum, e) => sum + e.amountMinor, 0);
  const variableCostMinor = totalCostMinor - fixedCostMinor;

  const balances = computeMemberBalances(trip);
  const totalMemberCount = trip.members.length;
  const activeMemberCount = trip.members.filter((m) => m.status === "active").length;
  const averagePerPersonMinor =
    totalMemberCount > 0 ? Math.round(totalCostMinor / totalMemberCount) : 0;

  // Category breakdown
  const catTotals = new Map<ExpenseCategory, { amountMinor: number; count: number }>();
  for (const exp of trip.expenses) {
    const prev = catTotals.get(exp.category) ?? { amountMinor: 0, count: 0 };
    catTotals.set(exp.category, {
      amountMinor: prev.amountMinor + exp.amountMinor,
      count: prev.count + 1,
    });
  }

  const categoryBreakdown: CategoryBreakdownItem[] = (
    Object.keys(CATEGORY_META) as ExpenseCategory[]
  )
    .map((cat) => {
      const entry = catTotals.get(cat) ?? { amountMinor: 0, count: 0 };
      return {
        category: cat,
        label: CATEGORY_META[cat].label,
        amountMinor: entry.amountMinor,
        percentage:
          totalCostMinor > 0
            ? Math.round((entry.amountMinor / totalCostMinor) * 1000) / 10
            : 0,
        count: entry.count,
        color: CATEGORY_META[cat].color,
      };
    })
    .filter((item) => item.amountMinor > 0)
    .sort((a, b) => b.amountMinor - a.amountMinor);

  // Day-wise spending trend
  const dayMap = new Map<string, { amountMinor: number; count: number }>();
  for (const exp of trip.expenses) {
    const dk = dateKey(exp.date);
    const prev = dayMap.get(dk) ?? { amountMinor: 0, count: 0 };
    dayMap.set(dk, {
      amountMinor: prev.amountMinor + exp.amountMinor,
      count: prev.count + 1,
    });
  }

  // Include all trip days between startDate and endDate using pure UTC dates (prevents timezone off-by-one!)
  const allDays = new Set<string>(dayMap.keys());
  if (trip.startDate && trip.endDate) {
    const start = new Date(`${trip.startDate}T00:00:00Z`);
    const end = new Date(`${trip.endDate}T00:00:00Z`);
    if (Number.isFinite(start.getTime()) && Number.isFinite(end.getTime())) {
      const cursor = new Date(start);
      let guard = 0;
      while (cursor <= end && guard < 60) {
        allDays.add(cursor.toISOString().slice(0, 10));
        cursor.setUTCDate(cursor.getUTCDate() + 1);
        guard++;
      }
    }
  }

  const sortedDays = Array.from(allDays).sort();
  let runningTotal = 0;
  const dailyTrend: DailySpendItem[] = sortedDays.map((date, idx) => {
    const entry = dayMap.get(date) ?? { amountMinor: 0, count: 0 };
    runningTotal += entry.amountMinor;
    const d = new Date(`${date}T00:00:00Z`);
    const shortDate = Number.isFinite(d.getTime())
      ? d.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          timeZone: "UTC",
        })
      : date;
    return {
      date,
      dayLabel: `Day ${idx + 1} (${shortDate})`,
      amountMinor: entry.amountMinor,
      cumulativeMinor: runningTotal,
      expenseCount: entry.count,
    };
  });

  // Minimised settlement plan based on trip net balances
  const settlements = simplifyDebts(
    balances.map((b) => ({ memberId: b.memberId, netMinor: b.netMinor }))
  );

  const rawPairwiseDebtCount = countNaivePairwiseDebts(trip.expenses);

  return {
    totalCostMinor,
    fixedCostMinor,
    variableCostMinor,
    averagePerPersonMinor,
    activeMemberCount,
    totalMemberCount,
    balances,
    categoryBreakdown,
    dailyTrend,
    settlements,
    rawPairwiseDebtCount,
  };
}
