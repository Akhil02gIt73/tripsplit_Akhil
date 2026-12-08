import { describe, expect, it } from "vitest";
import {
  buildValidatedSplits,
  computeEqualSplits,
  computeMemberBalances,
  computeTripAnalysis,
  getDefaultEligibleMemberIds,
  getMemberEligibility,
  simplifyDebts,
  toMinorUnits,
} from "../finance";
import {
  insertStopAtIndex,
  removeStopById,
  reorderStops,
  updateLegMode,
} from "../route";
import { createRajasthanDemoTrip } from "../demoData";
import type { Trip, TripMember } from "../types";

describe("TripSplit Deterministic Finance & Edge Cases (Spec Section 5)", () => {
  const members: TripMember[] = [
    {
      id: "aman",
      name: "Aman",
      avatarColor: "#2563eb",
      role: "admin",
      status: "active",
      joinedAt: "2026-12-01",
      leftAt: null,
    },
    {
      id: "riya",
      name: "Riya",
      avatarColor: "#db2777",
      role: "member",
      status: "active",
      joinedAt: "2026-12-01",
      leftAt: null,
    },
    {
      id: "karan",
      name: "Karan",
      avatarColor: "#0d9488",
      role: "member",
      status: "left",
      joinedAt: "2026-12-01",
      leftAt: "2026-12-03",
    },
    {
      id: "neha",
      name: "Neha",
      avatarColor: "#7c3aed",
      role: "member",
      status: "active",
      joinedAt: "2026-12-04",
      leftAt: null,
    },
  ];

  it("Edge Case 1: Person joins mid-trip is excluded by default from earlier expenses, unless Admin overrides", () => {
    const day2Eligible = getDefaultEligibleMemberIds(members, "2026-12-02");
    expect(day2Eligible).toEqual(["aman", "riya", "karan"]);
    expect(day2Eligible).not.toContain("neha");

    // Member cannot include late joiner in earlier expense
    expect(() =>
      buildValidatedSplits({
        amountMinor: toMinorUnits(2400),
        splitType: "equal",
        participantIds: ["aman", "riya", "neha"],
        members,
        expenseDate: "2026-12-02",
        actorRole: "member",
      })
    ).toThrow(/Only a Trip Admin/);

    // Admin can explicitly override and include late joiner
    const adminSplits = buildValidatedSplits({
      amountMinor: toMinorUnits(2400),
      splitType: "equal",
      participantIds: ["aman", "riya", "neha"],
      members,
      expenseDate: "2026-12-02",
      actorRole: "admin",
    });
    expect(adminSplits).toHaveLength(3);
    expect(adminSplits.find((s) => s.memberId === "neha")?.adminOverride).toBe(true);
  });

  it("Edge Case 2: Person leaves early is NOT charged for expenses after their exit", () => {
    const day4Eligible = getDefaultEligibleMemberIds(members, "2026-12-04");
    expect(day4Eligible).toEqual(["aman", "riya", "neha"]);
    expect(day4Eligible).not.toContain("karan");

    // Still eligible on the exact day they left (Day 3)
    expect(getMemberEligibility(members[2], "2026-12-03").eligible).toBe(true);
    // Excluded on Day 4
    expect(getMemberEligibility(members[2], "2026-12-04").eligible).toBe(false);
  });

  it("Edge Case 3: Expense split among only some people affects only those people", () => {
    const trip = createRajasthanDemoTrip();
    trip.expenses = [
      {
        id: "e1",
        title: "Shopping",
        amountMinor: toMinorUnits(1500),
        category: "shopping",
        date: "2026-12-05",
        paidById: "mem_riya",
        splitType: "exact",
        splits: [
          { memberId: "mem_riya", amountMinor: toMinorUnits(700) },
          { memberId: "mem_neha", amountMinor: toMinorUnits(800) },
        ],
        isFixedCost: false,
        createdById: "mem_riya",
        createdAt: "2026-12-05T18:00:00Z",
      },
    ];
    const balances = computeMemberBalances(trip);
    expect(balances.find((b) => b.memberId === "mem_aman")?.netMinor).toBe(0);
    expect(balances.find((b) => b.memberId === "mem_karan")?.netMinor).toBe(0);
    expect(balances.find((b) => b.memberId === "mem_riya")?.netMinor).toBe(toMinorUnits(800));
    expect(balances.find((b) => b.memberId === "mem_neha")?.netMinor).toBe(-toMinorUnits(800));
  });

  it("Edge Case 4: Same person pays and is part of the split — own share not owed to themselves", () => {
    const trip = createRajasthanDemoTrip();
    trip.expenses = [
      {
        id: "e1",
        title: "Hotel",
        amountMinor: toMinorUnits(9000),
        category: "stay",
        date: "2026-12-01",
        paidById: "mem_aman",
        splitType: "equal",
        splits: computeEqualSplits(toMinorUnits(9000), [
          "mem_aman",
          "mem_riya",
          "mem_karan",
        ]),
        isFixedCost: true,
        createdById: "mem_aman",
        createdAt: "2026-12-01T08:00:00Z",
      },
    ];
    const balances = computeMemberBalances(trip);
    const aman = balances.find((b) => b.memberId === "mem_aman")!;
    expect(aman.paidMinor).toBe(900000);
    expect(aman.consumedMinor).toBe(300000);
    expect(aman.netMinor).toBe(600000); // Owed ₹6,000, NOT ₹9,000!

    const settlements = simplifyDebts(balances);
    expect(settlements.every((t) => t.fromMemberId !== t.toMemberId)).toBe(true);
    expect(settlements.reduce((s, t) => s + t.amountMinor, 0)).toBe(600000);
  });

  it("Edge Case 5: Uneven division rounding ALWAYS sums to the exact expense total", () => {
    // ₹100 / 3 = ₹33.34 + ₹33.33 + ₹33.33 = ₹100.00
    const splits100 = computeEqualSplits(10000, ["a", "b", "c"]);
    expect(splits100.map((s) => s.amountMinor)).toEqual([3334, 3333, 3333]);
    expect(splits100.reduce((sum, s) => sum + s.amountMinor, 0)).toBe(10000);

    // ₹3,500 / 3 = ₹1,166.67 + ₹1,166.67 + ₹1,166.66 = ₹3,500.00
    const splits3500 = computeEqualSplits(350000, ["a", "b", "c"]);
    expect(splits3500.map((s) => s.amountMinor)).toEqual([116667, 116667, 116666]);
    expect(splits3500.reduce((sum, s) => sum + s.amountMinor, 0)).toBe(350000);

    // ₹1,000 / 7
    const splits7 = computeEqualSplits(100000, ["1", "2", "3", "4", "5", "6", "7"]);
    expect(splits7.reduce((sum, s) => sum + s.amountMinor, 0)).toBe(100000);
  });

  it("Edge Case 6: Circular debts (A -> B -> C -> A) simplify completely", () => {
    // Pure cycle: A owes B ₹500, B owes C ₹500, C owes A ₹500 => net all 0 => 0 transfers!
    const pureCycle = simplifyDebts([
      { memberId: "A", netMinor: 0 },
      { memberId: "B", netMinor: 0 },
      { memberId: "C", netMinor: 0 },
    ]);
    expect(pureCycle).toHaveLength(0);

    // Asymmetric cycle: A paid ₹1000 for B, B paid ₹700 for C, C paid ₹400 for A
    // Net: A = +1000 - 400 = +600; B = -1000 + 700 = -300; C = -700 + 400 = -300
    // Simplifies to just 2 transfers (B -> A ₹300, C -> A ₹300) instead of 3!
    const asym = simplifyDebts([
      { memberId: "A", netMinor: 60000 },
      { memberId: "B", netMinor: -30000 },
      { memberId: "C", netMinor: -30000 },
    ]);
    expect(asym).toHaveLength(2);
    expect(asym.reduce((s, t) => s + t.amountMinor, 0)).toBe(60000);
  });

  it("Edge Case 8 & 9: Insert stop between two existing stops and change travel mode", () => {
    const trip = createRajasthanDemoTrip();
    // Start with Delhi -> Jaipur -> Pushkar -> Udaipur
    const withoutAjmer = removeStopById(trip.stops, trip.legs, "stop_ajmer");
    expect(withoutAjmer.stops.map((s) => s.name)).toEqual([
      "Delhi",
      "Jaipur",
      "Pushkar",
      "Udaipur",
    ]);

    // Insert Ajmer between Jaipur (index 1) and Pushkar (index 2)
    const inserted = insertStopAtIndex(
      withoutAjmer.stops,
      withoutAjmer.legs,
      {
        id: "stop_ajmer_new",
        name: "Ajmer",
        arrivalAt: "2026-12-03T11:30",
        departureAt: "2026-12-03T16:30",
        durationLabel: "5h",
        notes: "Midpoint stop",
        lat: 26.4499,
        lng: 74.6399,
      },
      2
    );
    expect(inserted.stops.map((s) => s.name)).toEqual([
      "Delhi",
      "Jaipur",
      "Ajmer",
      "Pushkar",
      "Udaipur",
    ]);
    expect(inserted.legs).toHaveLength(4);

    // Change travel mode between Ajmer and Pushkar to bike
    const ajmerToPushkar = inserted.legs.find(
      (l) => l.fromStopId === "stop_ajmer_new" && l.toStopId === "stop_pushkar"
    )!;
    const updatedLegs = updateLegMode(
      inserted.stops,
      inserted.legs,
      ajmerToPushkar.id,
      "bike"
    );
    expect(updatedLegs.find((l) => l.id === ajmerToPushkar.id)?.mode).toBe("bike");

    // Reorder stops
    const reordered = reorderStops(inserted.stops, updatedLegs, 2, 3);
    expect(reordered.stops.map((s) => s.name)).toEqual([
      "Delhi",
      "Jaipur",
      "Pushkar",
      "Ajmer",
      "Udaipur",
    ]);
  });

  it("Rajasthan Demo Trip end-to-end settlement math balances to zero exactly", () => {
    const trip: Trip = createRajasthanDemoTrip();
    const analysis = computeTripAnalysis(trip);

    // Total cost = 9000 + 3600 + 2400 + 3500 + 1200 + 1600 + 2800 + 1500 = 25,600 INR
    expect(analysis.totalCostMinor).toBe(toMinorUnits(25600));
    expect(analysis.dailyTrend[0].date).toBe("2026-12-01");
    expect(analysis.dailyTrend[0].dayLabel).toBe("Day 1 (Dec 1)");
    expect(analysis.dailyTrend[0].amountMinor).toBe(toMinorUnits(12600));

    // Sum of all member net balances MUST equal exactly 0
    const netSum = analysis.balances.reduce((acc, b) => acc + b.netMinor, 0);
    expect(netSum).toBe(0);

    // Neha joined Day 4 => NOT charged for Day 1 hotel (9000), Day 1 train (3600),
    // Day 2 dinner (2400), or Day 3 cab (3500)!
    // Neha's consumed share = 300 (scooter) + 400 (cafe) + 700 (boat) + 800 (shopping) = ₹2,200
    const neha = analysis.balances.find((b) => b.memberId === "mem_neha")!;
    expect(neha.consumedMinor).toBe(toMinorUnits(2200));
    expect(neha.paidMinor).toBe(toMinorUnits(1600));
    expect(neha.netMinor).toBe(-toMinorUnits(600));

    // Verify applying all settlement transfers zeros out EVERY member's net balance
    const postNet = new Map(analysis.balances.map((b) => [b.memberId, b.netMinor]));
    for (const t of analysis.settlements) {
      postNet.set(t.fromMemberId, (postNet.get(t.fromMemberId) ?? 0) + t.amountMinor);
      postNet.set(t.toMemberId, (postNet.get(t.toMemberId) ?? 0) - t.amountMinor);
    }
    for (const remaining of postNet.values()) {
      expect(remaining).toBe(0);
    }
    // At most N-1 = 3 transfers (and strictly fewer than naive pairwise count)
    expect(analysis.settlements.length).toBeLessThanOrEqual(3);
  });

  it("Edge Case 7: Two people editing simultaneously compose cleanly with zero data loss", async () => {
    const { createTripServer, mutateTripServer, getTripByIdServer } = await import("../serverStore");
    const created = await createTripServer({
      name: "Concurrency Test Trip",
      origin: "Delhi",
      destination: "Goa",
      startDate: "2026-12-01",
      endDate: "2026-12-05",
      currency: "INR",
      creatorName: "Aman",
    });

    // Fire two simultaneous mutations at the exact same instant:
    // User A inserts a stop while User B adds a member!
    const adminId = created.members[0].id;
    await Promise.all([
      mutateTripServer(created.id, {
        type: "INSERT_STOP",
        actorId: adminId,
        payload: {
          insertIndex: 1,
          name: "Mumbai",
          arrivalAt: "2026-12-02T10:00",
          departureAt: "2026-12-03T09:00",
          durationLabel: "1 night",
          notes: "Midpoint",
        },
      }),
      mutateTripServer(created.id, {
        type: "JOIN_MEMBER",
        payload: {
          name: "Riya",
          joinedAt: "2026-12-01T10:00",
        },
      }),
    ]);

    const finalTrip = await getTripByIdServer(created.id);
    expect(finalTrip).not.toBeNull();
    expect(finalTrip!.stops.map((s) => s.name)).toEqual(["Delhi", "Mumbai", "Goa"]);
    expect(finalTrip!.members.map((m) => m.name)).toEqual(["Aman", "Riya"]);
    expect(finalTrip!.version).toBe(3);
  });
});
