export type CurrencyCode = "INR" | "USD" | "EUR" | "GBP" | "JPY" | "AED" | "SGD" | "AUD";

export type MemberRole = "admin" | "member";
export type MemberStatus = "active" | "left";

export type TravelMode =
  | "car"
  | "bus"
  | "train"
  | "flight"
  | "bike"
  | "walking";

export type ExpenseCategory =
  | "stay"
  | "food"
  | "transport"
  | "activities"
  | "shopping"
  | "other";

export type SplitType = "equal" | "exact" | "percentage" | "shares";

export type TripStatus = "active" | "closed";

export type StorageMode =
  | "supabase"
  | "firebase"
  | "postgres"
  | "server-file"
  | "local-demo";

export type PaymentApprovalStatus = "pending_approval" | "approved" | "rejected";

export interface TripMember {
  id: string;
  name: string;
  email?: string;
  avatarColor: string;
  role: MemberRole;
  status: MemberStatus;
  /** ISO date or datetime string (e.g. "2026-12-01" or "2026-12-04T10:30:00") */
  joinedAt: string;
  /** ISO date or datetime string when marked left/inactive, or null if active */
  leftAt: string | null;
}

export interface RouteStop {
  id: string;
  name: string;
  /** Optional regional / local-language name (auto-resolved from directory when omitted) */
  regionalName?: string;
  order: number;
  arrivalAt: string;
  departureAt: string;
  durationLabel: string;
  notes: string;
  lat?: number;
  lng?: number;
}

export interface RouteLeg {
  id: string;
  fromStopId: string;
  toStopId: string;
  mode: TravelMode;
  estimatedDuration?: string;
  distanceKm?: number;
  notes?: string;
}

export interface ExpenseSplit {
  memberId: string;
  /** Always stored in integer minor units (e.g. paise / cents) for exact deterministic math */
  amountMinor: number;
  /** Optional raw input for percentage or share-based splits */
  rawValue?: number;
  /** True when an Admin explicitly overrode late-joiner / early-leaver default exclusion */
  adminOverride?: boolean;
}

export interface Expense {
  id: string;
  title: string;
  /** Always stored in integer minor units (e.g., ₹2,400.00 => 240000) */
  amountMinor: number;
  category: ExpenseCategory;
  /** ISO date (YYYY-MM-DD) or datetime (YYYY-MM-DDTHH:mm) */
  date: string;
  paidById: string;
  splitType: SplitType;
  splits: ExpenseSplit[];
  /** True for inherent/fixed costs known in advance (hotel booking, cab, rental, tickets) */
  isFixedCost: boolean;
  stopId?: string | null;
  notes?: string;
  createdById: string;
  createdAt: string;
  updatedAt?: string;
}

export interface SettlementPayment {
  id: string;
  fromMemberId: string;
  toMemberId: string;
  amountMinor: number;
  /** Approval workflow: member requests approval after paying -> admin approves or rejects */
  status: PaymentApprovalStatus;
  requestedById: string;
  requestedAt: string;
  referenceNote?: string;
  reviewedById?: string;
  reviewedAt?: string;
  /** Legacy fallback timestamps kept compatible with existing records */
  markedPaidAt?: string;
  markedById?: string;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  priority: "info" | "important" | "urgent";
  pinned: boolean;
  createdById: string;
  createdAt: string;
}

export interface PollOption {
  id: string;
  label: string;
  voterIds: string[];
}

export interface TripPoll {
  id: string;
  question: string;
  description?: string;
  options: PollOption[];
  status: "open" | "closed";
  createdById: string;
  createdAt: string;
}

export interface TripReview {
  id: string;
  authorId: string;
  rating: number; // 1..5
  comment: string;
  highlightStop?: string;
  upvoterIds: string[];
  createdAt: string;
}

export interface ActivityEvent {
  id: string;
  actorName: string;
  action: string;
  timestamp: string;
  kind: "trip" | "route" | "expense" | "member" | "settlement" | "community" | "review";
}

export interface Trip {
  id: string;
  name: string;
  description?: string;
  origin: string;
  destination: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  currency: CurrencyCode;
  joinCode: string;
  status: TripStatus;
  closedAt: string | null;
  /** Monotonic version incremented on every mutation for optimistic concurrency control */
  version: number;
  updatedAt: string;
  createdAt: string;
  isDemo?: boolean;
  members: TripMember[];
  stops: RouteStop[];
  legs: RouteLeg[];
  expenses: Expense[];
  settlementPayments: SettlementPayment[];
  announcements?: Announcement[];
  polls?: TripPoll[];
  reviews?: TripReview[];
  activity: ActivityEvent[];
}

export interface MemberBalance {
  memberId: string;
  memberName: string;
  role: MemberRole;
  status: MemberStatus;
  avatarColor: string;
  joinedAt: string;
  leftAt: string | null;
  /** Total paid out of pocket (minor units) */
  paidMinor: number;
  /** Total actual share consumed across all expenses (minor units) */
  consumedMinor: number;
  /** Net balance = paidMinor - consumedMinor (> 0 is owed money, < 0 owes money) */
  netMinor: number;
  /** Effective remaining balance after ADMIN-APPROVED settlement payments */
  remainingNetMinor: number;
  /** Total approved settlement amount already paid out by this member */
  approvedPaidOutMinor: number;
  /** Total approved settlement amount already received by this member */
  approvedReceivedMinor: number;
  /** Total settlement amount currently awaiting Admin approval (sent by or to this member) */
  pendingOutgoingMinor: number;
  pendingIncomingMinor: number;
  expenseCount: number;
}

export interface SettlementTransfer {
  fromMemberId: string;
  toMemberId: string;
  amountMinor: number;
}

export interface PersonalisedPaymentRow {
  counterpartyId: string;
  counterpartyName: string;
  counterpartyColor: string;
  direction: "you_pay" | "pays_you";
  amountMinor: number;
  /** Raw pairwise expense net between these two members before global debt simplification */
  rawPairwiseMinor: number;
  approvalStatus: "unpaid" | PaymentApprovalStatus;
  paymentRecord?: SettlementPayment;
}

export interface CategoryBreakdownItem {
  category: ExpenseCategory;
  label: string;
  amountMinor: number;
  percentage: number;
  count: number;
  color: string;
}

export interface DailySpendItem {
  date: string;
  dayLabel: string;
  amountMinor: number;
  cumulativeMinor: number;
  expenseCount: number;
}

export interface TripAnalysis {
  totalCostMinor: number;
  fixedCostMinor: number;
  variableCostMinor: number;
  averagePerPersonMinor: number;
  activeMemberCount: number;
  totalMemberCount: number;
  balances: MemberBalance[];
  categoryBreakdown: CategoryBreakdownItem[];
  dailyTrend: DailySpendItem[];
  settlements: SettlementTransfer[];
  /** Number of naive pairwise debts before simplification */
  rawPairwiseDebtCount: number;
}
