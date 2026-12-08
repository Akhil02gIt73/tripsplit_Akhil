import { buildValidatedSplits, formatMoney } from "./finance";
import {
  insertStopAtIndex,
  reconcileLegs,
  removeStopById,
  reorderStops,
  updateLegMode,
} from "./route";
import { lookupCityGuide } from "./travelGuide";
import { AVATAR_COLORS } from "./demoData";
import { assertValidCoordinates, generateId } from "./utils";
import type {
  ActivityEvent,
  Announcement,
  CurrencyCode,
  ExpenseCategory,
  MemberRole,
  RouteStop,
  SettlementPayment,
  SplitType,
  TravelMode,
  Trip,
  TripMember,
  TripPoll,
  TripReview,
} from "./types";

export type TripAction =
  | {
      type: "UPDATE_TRIP_META";
      actorId: string;
      payload: {
        name?: string;
        description?: string;
        startDate?: string;
        endDate?: string;
        currency?: CurrencyCode;
      };
    }
  | {
      type: "JOIN_MEMBER";
      payload: {
        name: string;
        email?: string;
        joinedAt: string;
        role?: MemberRole;
      };
    }
  | {
      type: "UPDATE_MEMBER";
      actorId: string;
      payload: {
        memberId: string;
        role?: MemberRole;
        status?: "active" | "left";
        joinedAt?: string;
        leftAt?: string | null;
      };
    }
  | {
      type: "REMOVE_MEMBER";
      actorId: string;
      payload: { memberId: string };
    }
  | {
      type: "INSERT_STOP";
      actorId: string;
      payload: {
        insertIndex: number;
        name: string;
        regionalName?: string;
        arrivalAt: string;
        departureAt: string;
        durationLabel: string;
        notes: string;
        lat?: number;
        lng?: number;
      };
    }
  | {
      type: "UPDATE_STOP";
      actorId: string;
      payload: {
        stopId: string;
        name: string;
        regionalName?: string;
        arrivalAt: string;
        departureAt: string;
        durationLabel: string;
        notes: string;
        lat?: number;
        lng?: number;
      };
    }
  | {
      type: "REMOVE_STOP";
      actorId: string;
      payload: { stopId: string };
    }
  | {
      type: "REORDER_STOPS";
      actorId: string;
      payload: { fromIndex: number; toIndex: number };
    }
  | {
      type: "UPDATE_LEG_MODE";
      actorId: string;
      payload: { legId: string; mode: TravelMode; notes?: string };
    }
  | {
      type: "ADD_EXPENSE";
      actorId: string;
      payload: {
        title: string;
        amountMinor: number;
        category: ExpenseCategory;
        date: string;
        paidById: string;
        splitType: SplitType;
        participantIds: string[];
        exactAmountsMinor?: Record<string, number>;
        weights?: Record<string, number>;
        isFixedCost: boolean;
        stopId?: string | null;
        notes?: string;
      };
    }
  | {
      type: "UPDATE_EXPENSE";
      actorId: string;
      payload: {
        expenseId: string;
        title: string;
        amountMinor: number;
        category: ExpenseCategory;
        date: string;
        paidById: string;
        splitType: SplitType;
        participantIds: string[];
        exactAmountsMinor?: Record<string, number>;
        weights?: Record<string, number>;
        isFixedCost: boolean;
        stopId?: string | null;
        notes?: string;
      };
    }
  | {
      type: "DELETE_EXPENSE";
      actorId: string;
      payload: { expenseId: string };
    }
  | {
      type: "CLOSE_TRIP";
      actorId: string;
    }
  | {
      type: "REOPEN_TRIP";
      actorId: string;
    }
  | {
      type: "REQUEST_PAYMENT_APPROVAL";
      actorId: string;
      payload: {
        fromMemberId: string;
        toMemberId: string;
        amountMinor: number;
        referenceNote?: string;
      };
    }
  | {
      type: "REVIEW_PAYMENT_APPROVAL";
      actorId: string;
      payload: {
        paymentId: string;
        decision: "approved" | "rejected";
      };
    }
  | {
      type: "TOGGLE_SETTLEMENT_PAYMENT";
      actorId: string;
      payload: {
        fromMemberId: string;
        toMemberId: string;
        amountMinor: number;
      };
    }
  | {
      type: "ADD_ANNOUNCEMENT";
      actorId: string;
      payload: {
        title: string;
        message: string;
        priority: "info" | "important" | "urgent";
        pinned?: boolean;
      };
    }
  | {
      type: "DELETE_ANNOUNCEMENT";
      actorId: string;
      payload: { announcementId: string };
    }
  | {
      type: "CREATE_POLL";
      actorId: string;
      payload: {
        question: string;
        description?: string;
        options: string[];
      };
    }
  | {
      type: "VOTE_POLL";
      actorId: string;
      payload: {
        pollId: string;
        optionId: string;
      };
    }
  | {
      type: "CLOSE_POLL";
      actorId: string;
      payload: { pollId: string };
    }
  | {
      type: "ADD_TRIP_REVIEW";
      actorId: string;
      payload: {
        rating: number;
        comment: string;
        highlightStop?: string;
      };
    }
  | {
      type: "TOGGLE_REVIEW_UPVOTE";
      actorId: string;
      payload: { reviewId: string };
    };

function uid(prefix: string): string {
  return generateId(prefix);
}

function addActivity(
  trip: Trip,
  actorName: string,
  action: string,
  kind: ActivityEvent["kind"]
): ActivityEvent[] {
  const event: ActivityEvent = {
    id: uid("act"),
    actorName,
    action,
    timestamp: new Date().toISOString(),
    kind,
  };
  return [event, ...(trip.activity ?? [])].slice(0, 50);
}

function getActor(trip: Trip, actorId?: string): TripMember {
  const found = trip.members.find((m) => m.id === actorId);
  if (found) return found;
  return trip.members.find((m) => m.role === "admin") ?? trip.members[0];
}

function requireAdmin(trip: Trip, actorId: string, actionLabel: string): TripMember {
  const actor = getActor(trip, actorId);
  if (!actor || actor.role !== "admin") {
    throw new Error(`Only a Trip Admin can ${actionLabel}.`);
  }
  return actor;
}

/**
 * Pure, deterministic atomic state transition for any Trip mutation.
 */
export function applyTripAction(current: Trip, action: TripAction): Trip {
  const now = new Date().toISOString();
  const base: Trip = {
    ...current,
    version: (current.version ?? 0) + 1,
    updatedAt: now,
  };

  switch (action.type) {
    case "UPDATE_TRIP_META": {
      const actor = requireAdmin(current, action.actorId, "edit trip settings");
      const p = action.payload;
      return {
        ...base,
        name: p.name?.trim() || base.name,
        description: p.description !== undefined ? p.description : base.description,
        startDate: p.startDate || base.startDate,
        endDate: p.endDate || base.endDate,
        currency: p.currency || base.currency,
        activity: addActivity(base, actor.name, "updated trip settings", "trip"),
      };
    }

    case "JOIN_MEMBER": {
      const name = action.payload.name.trim();
      if (!name) throw new Error("Member name is required.");
      const existing = current.members.find(
        (m) => m.name.toLowerCase() === name.toLowerCase()
      );
      if (existing) {
        throw new Error(`${name} is already a member of this trip.`);
      }
      const newMember: TripMember = {
        id: uid("mem"),
        name,
        email: action.payload.email?.trim() || undefined,
        avatarColor: AVATAR_COLORS[current.members.length % AVATAR_COLORS.length],
        role: action.payload.role ?? "member",
        status: "active",
        joinedAt: action.payload.joinedAt || now.slice(0, 16),
        leftAt: null,
      };
      return {
        ...base,
        members: [...current.members, newMember],
        activity: addActivity(
          base,
          newMember.name,
          `joined the trip (effective ${newMember.joinedAt.slice(0, 10)})`,
          "member"
        ),
      };
    }

    case "UPDATE_MEMBER": {
      const actor = requireAdmin(current, action.actorId, "manage trip members");
      const target = current.members.find((m) => m.id === action.payload.memberId);
      if (!target) throw new Error("Member not found.");

      const nextMembers = current.members.map((m) => {
        if (m.id !== target.id) return m;
        const nextStatus = action.payload.status ?? m.status;
        const nextLeftAt =
          action.payload.leftAt !== undefined
            ? action.payload.leftAt
            : nextStatus === "left"
              ? m.leftAt || current.endDate || now.slice(0, 10)
              : null;
        return {
          ...m,
          role: action.payload.role ?? m.role,
          status: nextStatus,
          joinedAt: action.payload.joinedAt ?? m.joinedAt,
          leftAt: nextStatus === "active" ? null : nextLeftAt,
        };
      });

      if (!nextMembers.some((m) => m.role === "admin")) {
        throw new Error("A trip must always have at least one Trip Admin.");
      }

      const updatedTarget = nextMembers.find((m) => m.id === target.id)!;
      const summary =
        action.payload.status === "left"
          ? `marked ${target.name} as left (effective ${updatedTarget.leftAt?.slice(0, 10)})`
          : action.payload.status === "active"
            ? `reactivated ${target.name}`
            : action.payload.role && action.payload.role !== target.role
              ? `changed ${target.name}'s role to ${action.payload.role}`
              : `updated ${target.name}'s participation dates`;

      return {
        ...base,
        members: nextMembers,
        activity: addActivity(base, actor.name, summary, "member"),
      };
    }

    case "REMOVE_MEMBER": {
      const actor = requireAdmin(current, action.actorId, "remove members");
      const target = current.members.find((m) => m.id === action.payload.memberId);
      if (!target) throw new Error("Member not found.");
      const hasExpenses = current.expenses.some(
        (e) =>
          e.paidById === target.id ||
          e.splits.some((s) => s.memberId === target.id)
      );
      if (hasExpenses) {
        throw new Error(
          `${target.name} has recorded expenses. Mark them as Left/Inactive instead so historical balances remain accurate.`
        );
      }
      const remaining = current.members.filter((m) => m.id !== target.id);
      if (!remaining.some((m) => m.role === "admin")) {
        throw new Error("Cannot remove the last Trip Admin.");
      }
      return {
        ...base,
        members: remaining,
        activity: addActivity(base, actor.name, `removed ${target.name} from the trip`, "member"),
      };
    }

    case "INSERT_STOP": {
      const actor = getActor(current, action.actorId);
      const name = action.payload.name.trim();
      if (!name) throw new Error("Stop name is required.");
      assertValidCoordinates(action.payload.lat, action.payload.lng);
      const guide = lookupCityGuide(name);
      const stopData: Omit<RouteStop, "order"> = {
        id: uid("stop"),
        name: guide ? guide.name : name,
        regionalName: action.payload.regionalName?.trim() || guide?.regionalName,
        arrivalAt: action.payload.arrivalAt,
        departureAt: action.payload.departureAt,
        durationLabel: action.payload.durationLabel.trim() || "Stopover",
        notes: action.payload.notes.trim(),
        lat: action.payload.lat ?? guide?.lat,
        lng: action.payload.lng ?? guide?.lng,
      };
      const { stops, legs } = insertStopAtIndex(
        current.stops,
        current.legs,
        stopData,
        action.payload.insertIndex
      );
      return {
        ...base,
        origin: stops[0]?.name || base.origin,
        destination: stops[stops.length - 1]?.name || base.destination,
        stops,
        legs,
        activity: addActivity(
          base,
          actor.name,
          `added stop "${stopData.name}" at position #${Math.min(action.payload.insertIndex + 1, stops.length)}`,
          "route"
        ),
      };
    }

    case "UPDATE_STOP": {
      const actor = getActor(current, action.actorId);
      const name = action.payload.name.trim();
      if (!name) throw new Error("Stop name is required.");
      assertValidCoordinates(action.payload.lat, action.payload.lng);
      const guide = lookupCityGuide(name);
      const stops = current.stops.map((s) =>
        s.id === action.payload.stopId
          ? {
              ...s,
              name: guide ? guide.name : name,
              regionalName:
                action.payload.regionalName !== undefined
                  ? action.payload.regionalName.trim() || guide?.regionalName
                  : s.name !== name
                    ? guide?.regionalName
                    : s.regionalName,
              arrivalAt: action.payload.arrivalAt,
              departureAt: action.payload.departureAt,
              durationLabel: action.payload.durationLabel.trim(),
              notes: action.payload.notes.trim(),
              lat: action.payload.lat ?? (s.name !== name ? guide?.lat : s.lat),
              lng: action.payload.lng ?? (s.name !== name ? guide?.lng : s.lng),
            }
          : s
      );
      const sorted = [...stops].sort((a, b) => a.order - b.order);
      // Recompute leg distances & ETAs whenever a stop's coordinates or city name changed
      const legs = reconcileLegs(
        sorted,
        current.legs.map((l) => ({
          ...l,
          distanceKm: undefined,
          estimatedDuration: undefined,
        }))
      );
      return {
        ...base,
        origin: sorted[0]?.name || base.origin,
        destination: sorted[sorted.length - 1]?.name || base.destination,
        stops: sorted,
        legs,
        activity: addActivity(base, actor.name, `updated stop "${name}"`, "route"),
      };
    }

    case "REMOVE_STOP": {
      const actor = getActor(current, action.actorId);
      if (current.stops.length <= 2) {
        throw new Error("A route must keep at least an origin and a destination.");
      }
      const target = current.stops.find((s) => s.id === action.payload.stopId);
      const { stops, legs } = removeStopById(
        current.stops,
        current.legs,
        action.payload.stopId
      );
      return {
        ...base,
        origin: stops[0]?.name || base.origin,
        destination: stops[stops.length - 1]?.name || base.destination,
        stops,
        legs,
        activity: addActivity(
          base,
          actor.name,
          `removed stop "${target?.name ?? "Unknown"}" from route`,
          "route"
        ),
      };
    }

    case "REORDER_STOPS": {
      const actor = getActor(current, action.actorId);
      const { stops, legs } = reorderStops(
        current.stops,
        current.legs,
        action.payload.fromIndex,
        action.payload.toIndex
      );
      return {
        ...base,
        origin: stops[0]?.name || base.origin,
        destination: stops[stops.length - 1]?.name || base.destination,
        stops,
        legs,
        activity: addActivity(base, actor.name, "reordered route stops", "route"),
      };
    }

    case "UPDATE_LEG_MODE": {
      const actor = getActor(current, action.actorId);
      const leg = current.legs.find((l) => l.id === action.payload.legId);
      if (!leg) throw new Error("Journey leg not found.");
      const legs = updateLegMode(
        current.stops,
        current.legs,
        action.payload.legId,
        action.payload.mode
      ).map((l) =>
        l.id === action.payload.legId && action.payload.notes !== undefined
          ? { ...l, notes: action.payload.notes }
          : l
      );
      const fromName =
        current.stops.find((s) => s.id === leg.fromStopId)?.name ?? "Stop";
      const toName =
        current.stops.find((s) => s.id === leg.toStopId)?.name ?? "Stop";
      return {
        ...base,
        legs,
        activity: addActivity(
          base,
          actor.name,
          `changed ${fromName} → ${toName} travel mode to ${action.payload.mode}`,
          "route"
        ),
      };
    }

    case "ADD_EXPENSE": {
      if (current.status === "closed") {
        throw new Error("This trip is closed. Reopen the trip to add new expenses.");
      }
      const actor = getActor(current, action.actorId);
      const p = action.payload;
      if (!p.title.trim()) throw new Error("Expense title is required.");

      const splits = buildValidatedSplits({
        amountMinor: p.amountMinor,
        splitType: p.splitType,
        participantIds: p.participantIds,
        exactAmountsMinor: p.exactAmountsMinor,
        weights: p.weights,
        members: current.members,
        expenseDate: p.date,
        actorRole: actor.role,
      });

      const newExpense = {
        id: uid("exp"),
        title: p.title.trim(),
        amountMinor: p.amountMinor,
        category: p.category,
        date: p.date,
        paidById: p.paidById,
        splitType: p.splitType,
        splits,
        isFixedCost: p.isFixedCost,
        stopId: p.stopId ?? null,
        notes: p.notes?.trim() || undefined,
        createdById: actor.id,
        createdAt: now,
      };

      const payerName =
        current.members.find((m) => m.id === p.paidById)?.name ?? actor.name;

      return {
        ...base,
        expenses: [newExpense, ...current.expenses],
        activity: addActivity(
          base,
          actor.name,
          `logged "${newExpense.title}" (${formatMoney(newExpense.amountMinor, current.currency)}, paid by ${payerName}, split ${splits.length} ways)`,
          "expense"
        ),
      };
    }

    case "UPDATE_EXPENSE": {
      if (current.status === "closed") {
        throw new Error("Reopen the trip before editing expenses.");
      }
      const actor = getActor(current, action.actorId);
      const p = action.payload;
      const existing = current.expenses.find((e) => e.id === p.expenseId);
      if (!existing) throw new Error("Expense not found.");
      if (actor.role !== "admin" && existing.createdById !== actor.id && existing.paidById !== actor.id) {
        throw new Error("Only the Trip Admin, payer, or creator can edit this expense.");
      }
      if (!p.title.trim()) throw new Error("Expense title is required.");

      const splits = buildValidatedSplits({
        amountMinor: p.amountMinor,
        splitType: p.splitType,
        participantIds: p.participantIds,
        exactAmountsMinor: p.exactAmountsMinor,
        weights: p.weights,
        members: current.members,
        expenseDate: p.date,
        actorRole: actor.role,
      });

      const updatedExpense = {
        ...existing,
        title: p.title.trim(),
        amountMinor: p.amountMinor,
        category: p.category,
        date: p.date,
        paidById: p.paidById,
        splitType: p.splitType,
        splits,
        isFixedCost: p.isFixedCost,
        stopId: p.stopId ?? null,
        notes: p.notes?.trim() || undefined,
        updatedAt: now,
      };

      return {
        ...base,
        expenses: current.expenses.map((e) =>
          e.id === existing.id ? updatedExpense : e
        ),
        activity: addActivity(
          base,
          actor.name,
          `edited expense "${updatedExpense.title}" (${formatMoney(updatedExpense.amountMinor, current.currency)}, ${updatedExpense.splitType} split)`,
          "expense"
        ),
      };
    }

    case "DELETE_EXPENSE": {
      if (current.status === "closed") {
        throw new Error("Reopen the trip before deleting expenses.");
      }
      const actor = getActor(current, action.actorId);
      const target = current.expenses.find((e) => e.id === action.payload.expenseId);
      if (!target) throw new Error("Expense not found.");
      if (actor.role !== "admin" && target.createdById !== actor.id) {
        throw new Error("Only the Trip Admin or the person who created this expense can delete it.");
      }
      return {
        ...base,
        expenses: current.expenses.filter((e) => e.id !== target.id),
        activity: addActivity(
          base,
          actor.name,
          `deleted expense "${target.title}"`,
          "expense"
        ),
      };
    }

    case "CLOSE_TRIP": {
      const actor = requireAdmin(current, action.actorId, "close the trip");
      return {
        ...base,
        status: "closed",
        closedAt: now,
        activity: addActivity(
          base,
          actor.name,
          "closed the trip and generated the final settlement plan",
          "settlement"
        ),
      };
    }

    case "REOPEN_TRIP": {
      const actor = requireAdmin(current, action.actorId, "reopen the trip");
      return {
        ...base,
        status: "active",
        closedAt: null,
        activity: addActivity(base, actor.name, "reopened the trip for new entries", "trip"),
      };
    }

    case "REQUEST_PAYMENT_APPROVAL": {
      const actor = getActor(current, action.actorId);
      const { fromMemberId, toMemberId, amountMinor, referenceNote } = action.payload;
      const fromName =
        current.members.find((m) => m.id === fromMemberId)?.name ?? "Member";
      const toName =
        current.members.find((m) => m.id === toMemberId)?.name ?? "Member";

      // Remove any previous rejected or pending entry for the exact same transfer
      const filtered = (current.settlementPayments ?? []).filter(
        (sp) =>
          !(
            sp.fromMemberId === fromMemberId &&
            sp.toMemberId === toMemberId &&
            sp.amountMinor === amountMinor &&
            sp.status !== "approved"
          )
      );

      // Prevent duplicate request if already approved
      const alreadyApproved = filtered.some(
        (sp) =>
          sp.fromMemberId === fromMemberId &&
          sp.toMemberId === toMemberId &&
          sp.amountMinor === amountMinor &&
          (sp.status ?? "approved") === "approved"
      );
      if (alreadyApproved) {
        return base;
      }

      const newReq: SettlementPayment = {
        id: uid("payreq"),
        fromMemberId,
        toMemberId,
        amountMinor,
        status: "pending_approval",
        requestedById: actor.id,
        requestedAt: now,
        referenceNote: referenceNote?.trim() || undefined,
      };

      return {
        ...base,
        settlementPayments: [...filtered, newReq],
        activity: addActivity(
          base,
          actor.name,
          `sent payment approval request: ${fromName} → ${toName} (${formatMoney(amountMinor, current.currency)})`,
          "settlement"
        ),
      };
    }

    case "REVIEW_PAYMENT_APPROVAL": {
      const actor = requireAdmin(current, action.actorId, "approve or reject payment requests");
      const target = (current.settlementPayments ?? []).find(
        (sp) => sp.id === action.payload.paymentId
      );
      if (!target) throw new Error("Payment approval request not found.");

      const fromName =
        current.members.find((m) => m.id === target.fromMemberId)?.name ?? "Member";
      const toName =
        current.members.find((m) => m.id === target.toMemberId)?.name ?? "Member";

      const nextPayments: SettlementPayment[] = (current.settlementPayments ?? []).map((sp) =>
        sp.id === target.id
          ? {
              ...sp,
              status: action.payload.decision,
              reviewedById: actor.id,
              reviewedAt: now,
              markedPaidAt: action.payload.decision === "approved" ? now : undefined,
              markedById: action.payload.decision === "approved" ? actor.id : undefined,
            }
          : sp
      );

      return {
        ...base,
        settlementPayments: nextPayments,
        activity: addActivity(
          base,
          actor.name,
          `${action.payload.decision} payment ${fromName} → ${toName} (${formatMoney(target.amountMinor, current.currency)})`,
          "settlement"
        ),
      };
    }

    case "TOGGLE_SETTLEMENT_PAYMENT": {
      const actor = requireAdmin(current, action.actorId, "directly mark settlements as paid");
      const { fromMemberId, toMemberId, amountMinor } = action.payload;
      const existingApproved = (current.settlementPayments ?? []).find(
        (sp) =>
          sp.fromMemberId === fromMemberId &&
          sp.toMemberId === toMemberId &&
          sp.amountMinor === amountMinor &&
          (sp.status ?? "approved") === "approved"
      );
      const fromName =
        current.members.find((m) => m.id === fromMemberId)?.name ?? "Member";
      const toName =
        current.members.find((m) => m.id === toMemberId)?.name ?? "Member";

      if (existingApproved) {
        return {
          ...base,
          settlementPayments: current.settlementPayments.filter(
            (sp) => sp.id !== existingApproved.id
          ),
          activity: addActivity(
            base,
            actor.name,
            `marked settlement ${fromName} → ${toName} as unpaid`,
            "settlement"
          ),
        };
      }

      const cleaned = (current.settlementPayments ?? []).filter(
        (sp) =>
          !(
            sp.fromMemberId === fromMemberId &&
            sp.toMemberId === toMemberId &&
            sp.amountMinor === amountMinor
          )
      );

      return {
        ...base,
        settlementPayments: [
          ...cleaned,
          {
            id: uid("settle"),
            fromMemberId,
            toMemberId,
            amountMinor,
            status: "approved",
            requestedById: actor.id,
            requestedAt: now,
            reviewedById: actor.id,
            reviewedAt: now,
            markedPaidAt: now,
            markedById: actor.id,
          },
        ],
        activity: addActivity(
          base,
          actor.name,
          `approved & marked paid: ${fromName} → ${toName} (${formatMoney(amountMinor, current.currency)})`,
          "settlement"
        ),
      };
    }

    case "ADD_ANNOUNCEMENT": {
      const actor = requireAdmin(current, action.actorId, "post trip announcements");
      const title = action.payload.title.trim();
      const message = action.payload.message.trim();
      if (!title || !message) {
        throw new Error("Announcement title and message are required.");
      }
      const ann: Announcement = {
        id: uid("ann"),
        title,
        message,
        priority: action.payload.priority,
        pinned: Boolean(action.payload.pinned),
        createdById: actor.id,
        createdAt: now,
      };
      return {
        ...base,
        announcements: [ann, ...(current.announcements ?? [])],
        activity: addActivity(base, actor.name, `posted announcement: "${title}"`, "community"),
      };
    }

    case "DELETE_ANNOUNCEMENT": {
      const actor = requireAdmin(current, action.actorId, "delete announcements");
      return {
        ...base,
        announcements: (current.announcements ?? []).filter(
          (a) => a.id !== action.payload.announcementId
        ),
        activity: addActivity(base, actor.name, "removed an announcement", "community"),
      };
    }

    case "CREATE_POLL": {
      const actor = getActor(current, action.actorId);
      const question = action.payload.question.trim();
      const cleanOptions = action.payload.options
        .map((o) => o.trim())
        .filter(Boolean);
      if (!question) throw new Error("Poll question is required.");
      if (cleanOptions.length < 2) {
        throw new Error("A poll must have at least 2 options.");
      }
      const poll: TripPoll = {
        id: uid("poll"),
        question,
        description: action.payload.description?.trim() || undefined,
        options: cleanOptions.map((label) => ({
          id: uid("opt"),
          label,
          voterIds: [],
        })),
        status: "open",
        createdById: actor.id,
        createdAt: now,
      };
      return {
        ...base,
        polls: [poll, ...(current.polls ?? [])],
        activity: addActivity(base, actor.name, `created poll: "${question}"`, "community"),
      };
    }

    case "VOTE_POLL": {
      const actor = getActor(current, action.actorId);
      const target = (current.polls ?? []).find((p) => p.id === action.payload.pollId);
      if (!target) throw new Error("Poll not found.");
      if (target.status === "closed") {
        throw new Error("This poll is closed for voting.");
      }
      const nextPolls = (current.polls ?? []).map((p) => {
        if (p.id !== target.id) return p;
        return {
          ...p,
          options: p.options.map((opt) => {
            const withoutActor = opt.voterIds.filter((id) => id !== actor.id);
            if (opt.id === action.payload.optionId) {
              return { ...opt, voterIds: [...withoutActor, actor.id] };
            }
            return { ...opt, voterIds: withoutActor };
          }),
        };
      });
      return {
        ...base,
        polls: nextPolls,
        activity: addActivity(base, actor.name, `voted in "${target.question}"`, "community"),
      };
    }

    case "CLOSE_POLL": {
      const actor = requireAdmin(current, action.actorId, "close voting polls");
      const target = (current.polls ?? []).find((p) => p.id === action.payload.pollId);
      if (!target) throw new Error("Poll not found.");
      return {
        ...base,
        polls: (current.polls ?? []).map((p) =>
          p.id === target.id ? { ...p, status: "closed" } : p
        ),
        activity: addActivity(base, actor.name, `closed poll "${target.question}"`, "community"),
      };
    }

    case "ADD_TRIP_REVIEW": {
      if (current.status !== "closed") {
        throw new Error("Trip reviews can be posted once the trip is closed.");
      }
      const actor = getActor(current, action.actorId);
      const comment = action.payload.comment.trim();
      if (!comment) throw new Error("Please write a short comment for your trip review.");
      const rating = Math.max(1, Math.min(5, Math.round(action.payload.rating || 5)));

      const review: TripReview = {
        id: uid("rev"),
        authorId: actor.id,
        rating,
        comment,
        highlightStop: action.payload.highlightStop?.trim() || undefined,
        upvoterIds: [],
        createdAt: now,
      };

      return {
        ...base,
        reviews: [review, ...(current.reviews ?? [])],
        activity: addActivity(
          base,
          actor.name,
          `posted a ${rating}★ post-trip review`,
          "review"
        ),
      };
    }

    case "TOGGLE_REVIEW_UPVOTE": {
      const actor = getActor(current, action.actorId);
      const target = (current.reviews ?? []).find(
        (r) => r.id === action.payload.reviewId
      );
      if (!target) throw new Error("Review not found.");
      const hasUpvoted = target.upvoterIds.includes(actor.id);
      return {
        ...base,
        reviews: (current.reviews ?? []).map((r) =>
          r.id === target.id
            ? {
                ...r,
                upvoterIds: hasUpvoted
                  ? r.upvoterIds.filter((id) => id !== actor.id)
                  : [...r.upvoterIds, actor.id],
              }
            : r
        ),
      };
    }

    default:
      return base;
  }
}
