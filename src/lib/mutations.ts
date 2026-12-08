import { buildValidatedSplits, formatMoney } from "./finance";
import {
  insertStopAtIndex,
  removeStopById,
  reorderStops,
  updateLegMode,
} from "./route";
import { lookupCityGuide } from "./travelGuide";
import { AVATAR_COLORS } from "./demoData";
import type {
  ActivityEvent,
  CurrencyCode,
  ExpenseCategory,
  MemberRole,
  RouteStop,
  SplitType,
  TravelMode,
  Trip,
  TripMember,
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
      type: "TOGGLE_SETTLEMENT_PAYMENT";
      actorId: string;
      payload: {
        fromMemberId: string;
        toMemberId: string;
        amountMinor: number;
      };
    };

function uid(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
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
  return [event, ...(trip.activity ?? [])].slice(0, 40);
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
 * Because mutations are applied as domain actions against the latest persisted trip,
 * simultaneous edits by two users (e.g., User A adds an expense while User B edits a stop)
 * compose cleanly with zero data loss or corruption (Spec Section 5, Edge Case 7).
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

      // Ensure at least one Admin always remains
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
      const guide = lookupCityGuide(name);
      const stopData: Omit<RouteStop, "order"> = {
        id: uid("stop"),
        name,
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
          `added stop "${name}" at position #${Math.min(action.payload.insertIndex + 1, stops.length)}`,
          "route"
        ),
      };
    }

    case "UPDATE_STOP": {
      const actor = getActor(current, action.actorId);
      const name = action.payload.name.trim();
      if (!name) throw new Error("Stop name is required.");
      const guide = lookupCityGuide(name);
      const stops = current.stops.map((s) =>
        s.id === action.payload.stopId
          ? {
              ...s,
              name,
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
      return {
        ...base,
        origin: sorted[0]?.name || base.origin,
        destination: sorted[sorted.length - 1]?.name || base.destination,
        stops: sorted,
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

    case "TOGGLE_SETTLEMENT_PAYMENT": {
      const actor = getActor(current, action.actorId);
      const { fromMemberId, toMemberId, amountMinor } = action.payload;
      const existing = (current.settlementPayments ?? []).find(
        (sp) =>
          sp.fromMemberId === fromMemberId &&
          sp.toMemberId === toMemberId &&
          sp.amountMinor === amountMinor
      );
      const fromName =
        current.members.find((m) => m.id === fromMemberId)?.name ?? "Member";
      const toName =
        current.members.find((m) => m.id === toMemberId)?.name ?? "Member";

      if (existing) {
        return {
          ...base,
          settlementPayments: current.settlementPayments.filter(
            (sp) => sp.id !== existing.id
          ),
          activity: addActivity(
            base,
            actor.name,
            `marked settlement ${fromName} → ${toName} as pending`,
            "settlement"
          ),
        };
      }

      return {
        ...base,
        settlementPayments: [
          ...(current.settlementPayments ?? []),
          {
            id: uid("settle"),
            fromMemberId,
            toMemberId,
            amountMinor,
            markedPaidAt: now,
            markedById: actor.id,
          },
        ],
        activity: addActivity(
          base,
          actor.name,
          `confirmed settlement payment: ${fromName} paid ${toName} ${formatMoney(amountMinor, current.currency)}`,
          "settlement"
        ),
      };
    }

    default:
      return base;
  }
}
