import { describe, expect, it } from "vitest";
import {
  buildValidatedSplits,
  computeEqualSplits,
  computeMemberBalances,
  computePersonalisedSettlementTable,
  computeTripAnalysis,
  getDefaultEligibleMemberIds,
  getMemberEligibility,
  matchesExpenseSearch,
  simplifyDebts,
  toMinorUnits,
} from "../finance";
import { applyTripAction } from "../mutations";
import { resolveStopBilingual } from "../travelGuide";
import { clearGeocodeCache, queryNominatim } from "../geocoding";
import { buildTripDocument } from "../tripFactory";
import { assertValidCoordinates, escapeHtml } from "../utils";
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

  it("Add-On: Domestic & international bilingual destination names resolve cleanly", () => {
    expect(resolveStopBilingual({ name: "Jaipur" }).combinedLabel).toBe("Jaipur · जयपुर");
    expect(resolveStopBilingual({ name: "Bengaluru" }).combinedLabel).toBe("Bengaluru · ಬೆಂಗಳೂರು");
    expect(resolveStopBilingual({ name: "Goa" }).combinedLabel).toBe("Goa · गोंय");
    expect(resolveStopBilingual({ name: "Tokyo" }).combinedLabel).toBe("Tokyo · 東京");
    expect(resolveStopBilingual({ name: "Dubai" }).combinedLabel).toBe("Dubai · دبي");
  });

  it("Add-On: Edit saved expenses across all split types and recalculate balances", () => {
    const trip = createRajasthanDemoTrip();
    // Edit Day 2 dinner from Equal ₹2,400 -> Exact ₹3,000 (Aman 1200, Riya 1000, Karan 800)
    const updated = applyTripAction(trip, {
      type: "UPDATE_EXPENSE",
      actorId: "mem_riya",
      payload: {
        expenseId: "exp_jaipur_dinner",
        title: "Chokhi Dhani Royal Dinner (Updated)",
        amountMinor: toMinorUnits(3000),
        category: "food",
        date: "2026-12-02",
        paidById: "mem_riya",
        splitType: "exact",
        participantIds: ["mem_aman", "mem_riya", "mem_karan"],
        exactAmountsMinor: {
          mem_aman: toMinorUnits(1200),
          mem_riya: toMinorUnits(1000),
          mem_karan: toMinorUnits(800),
        },
        isFixedCost: false,
        stopId: "stop_jaipur",
      },
    });
    const edited = updated.expenses.find((e) => e.id === "exp_jaipur_dinner")!;
    expect(edited.title).toBe("Chokhi Dhani Royal Dinner (Updated)");
    expect(edited.splitType).toBe("exact");
    expect(edited.amountMinor).toBe(toMinorUnits(3000));
    expect(edited.splits.reduce((s, x) => s + x.amountMinor, 0)).toBe(toMinorUnits(3000));
  });

  it("Add-On: Full-parameter expense search matches amount, split member, category, date, type, and regional stop name", () => {
    const trip = createRajasthanDemoTrip();
    const memberMap = new Map(trip.members.map((m) => [m.id, m]));
    const stopMap = new Map(trip.stops.map((s) => [s.id, s]));
    const hotel = trip.expenses.find((e) => e.id === "exp_jaipur_hotel")!;
    const train = trip.expenses.find((e) => e.id === "exp_train_tickets")!;
    const shopping = trip.expenses.find((e) => e.id === "exp_souvenirs")!;

    expect(matchesExpenseSearch(hotel, "9000 fixed stay", memberMap, stopMap, "INR")).toBe(true);
    expect(matchesExpenseSearch(hotel, "जयपुर", memberMap, stopMap, "INR")).toBe(true);
    expect(matchesExpenseSearch(shopping, "neha 800 exact", memberMap, stopMap, "INR")).toBe(true);
    expect(matchesExpenseSearch(shopping, "2026-12-05 shopping", memberMap, stopMap, "INR")).toBe(true);
    expect(matchesExpenseSearch(train, "neha", memberMap, stopMap, "INR")).toBe(false);
  });

  it("Add-On: Payment approval request -> Admin approval updates remaining balances and personalised user table", () => {
    let trip = createRajasthanDemoTrip();
    // Neha owes Aman ₹600 -> Neha sends approval request
    trip = applyTripAction(trip, {
      type: "REQUEST_PAYMENT_APPROVAL",
      actorId: "mem_neha",
      payload: {
        fromMemberId: "mem_neha",
        toMemberId: "mem_aman",
        amountMinor: toMinorUnits(600),
        referenceNote: "UPI #9921",
      },
    });

    let balances = computeMemberBalances(trip);
    let nehaBal = balances.find((b) => b.memberId === "mem_neha")!;
    expect(nehaBal.pendingOutgoingMinor).toBe(toMinorUnits(600));
    expect(nehaBal.approvedPaidOutMinor).toBe(0);
    expect(nehaBal.remainingNetMinor).toBe(-toMinorUnits(600));

    // Non-admin cannot approve
    const reqId = trip.settlementPayments[0].id;
    expect(() =>
      applyTripAction(trip, {
        type: "REVIEW_PAYMENT_APPROVAL",
        actorId: "mem_riya",
        payload: { paymentId: reqId, decision: "approved" },
      })
    ).toThrow(/Only a Trip Admin/);

    // Admin Aman approves Neha's payment
    trip = applyTripAction(trip, {
      type: "REVIEW_PAYMENT_APPROVAL",
      actorId: "mem_aman",
      payload: { paymentId: reqId, decision: "approved" },
    });

    const analysis = computeTripAnalysis(trip);
    nehaBal = analysis.balances.find((b) => b.memberId === "mem_neha")!;
    expect(nehaBal.pendingOutgoingMinor).toBe(0);
    expect(nehaBal.approvedPaidOutMinor).toBe(toMinorUnits(600));
    expect(nehaBal.remainingNetMinor).toBe(0);

    // Personalised table for Neha reflects Approved & Paid
    const nehaTable = computePersonalisedSettlementTable(trip, analysis, "mem_neha");
    expect(nehaTable).toHaveLength(1);
    expect(nehaTable[0].direction).toBe("you_pay");
    expect(nehaTable[0].counterpartyName).toBe("Aman");
    expect(nehaTable[0].approvalStatus).toBe("approved");

    // Personalised table for Aman shows all 3 incoming transfers
    const amanTable = computePersonalisedSettlementTable(trip, analysis, "mem_aman");
    expect(amanTable).toHaveLength(3);
    expect(amanTable.every((r) => r.direction === "pays_you")).toBe(true);
  });

  it("Add-On: Announcements, group voting polls, and post-trip reviews with upvotes", () => {
    let trip = createRajasthanDemoTrip();

    // Non-admin cannot post announcements
    expect(() =>
      applyTripAction(trip, {
        type: "ADD_ANNOUNCEMENT",
        actorId: "mem_riya",
        payload: { title: "Test", message: "Msg", priority: "info" },
      })
    ).toThrow(/Only a Trip Admin/);

    // Admin posts announcement & Riya votes in open poll
    trip = applyTripAction(trip, {
      type: "ADD_ANNOUNCEMENT",
      actorId: "mem_aman",
      payload: { title: "Bus Gate 3", message: "Meet at 7 AM", priority: "urgent", pinned: true },
    });
    expect(trip.announcements?.[0].title).toBe("Bus Gate 3");

    trip = applyTripAction(trip, {
      type: "VOTE_POLL",
      actorId: "mem_riya",
      payload: { pollId: "poll_1", optionId: "opt_upre" },
    });
    const poll1 = trip.polls!.find((p) => p.id === "poll_1")!;
    expect(poll1.options.find((o) => o.id === "opt_upre")?.voterIds).toContain("mem_riya");
    expect(poll1.options.find((o) => o.id === "opt_ambrai")?.voterIds).not.toContain("mem_riya");

    // Reviews blocked while active
    expect(() =>
      applyTripAction(trip, {
        type: "ADD_TRIP_REVIEW",
        actorId: "mem_neha",
        payload: { rating: 5, comment: "Amazing!" },
      })
    ).toThrow(/once the trip is closed/);

    // Close trip -> post review -> upvote
    trip = applyTripAction(trip, { type: "CLOSE_TRIP", actorId: "mem_aman" });
    trip = applyTripAction(trip, {
      type: "ADD_TRIP_REVIEW",
      actorId: "mem_neha",
      payload: { rating: 5, comment: "Loved Pushkar & Udaipur!", highlightStop: "Pushkar" },
    });
    const revId = trip.reviews![0].id;
    trip = applyTripAction(trip, {
      type: "TOGGLE_REVIEW_UPVOTE",
      actorId: "mem_aman",
      payload: { reviewId: revId },
    });
    expect(trip.reviews![0].upvoterIds).toEqual(["mem_aman"]);
  });

  it("Add-On: Automatic geocoding resolves CITY_DIRECTORY fast-path, Nominatim worldwide cities (Berlin), and custom lat/lng", async () => {
    clearGeocodeCache();

    // 1. Built-in CITY_DIRECTORY fast-path (no network call)
    const jaipur = await queryNominatim("Jaipur");
    expect(jaipur).not.toBeNull();
    expect(jaipur!.source).toBe("directory");
    expect(jaipur!.lat).toBeCloseTo(26.9124, 3);

    // 2. OpenStreetMap Nominatim lookup for a city not in CITY_DIRECTORY (Berlin)
    const mockFetch = (async () =>
      new Response(
        JSON.stringify([
          {
            lat: "52.5170365",
            lon: "13.3888599",
            name: "Berlin",
            display_name: "Berlin, Germany",
            namedetails: { name: "Berlin", "name:en": "Berlin" },
          },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )) as unknown as typeof fetch;

    const berlin = await queryNominatim("Berlin", mockFetch);
    expect(berlin).not.toBeNull();
    expect(berlin!.source).toBe("nominatim");
    expect(berlin!.lat).toBeCloseTo(52.51704, 4);
    expect(berlin!.lng).toBeCloseTo(13.38886, 4);

    // 3. Graceful fallback when Nominatim fails/times out
    const failingFetch = (async () => {
      throw new Error("Network down");
    }) as unknown as typeof fetch;
    const unknown = await queryNominatim("AtlantisNowhereCity", failingFetch);
    expect(unknown).toBeNull();

    // 4. INSERT_STOP & UPDATE_STOP persist custom lat/lng and compute leg distance
    let trip = createRajasthanDemoTrip();
    trip = applyTripAction(trip, {
      type: "INSERT_STOP",
      actorId: "mem_aman",
      payload: {
        insertIndex: trip.stops.length,
        name: "Berlin",
        lat: 52.52,
        lng: 13.405,
        arrivalAt: "2026-12-07T10:00",
        departureAt: "2026-12-08T18:00",
        durationLabel: "2 days",
        notes: "International extension",
      },
    });
    const berlinStop = trip.stops.find((s) => s.name === "Berlin")!;
    expect(berlinStop.lat).toBe(52.52);
    expect(berlinStop.lng).toBe(13.405);
    const lastLeg = trip.legs[trip.legs.length - 1];
    expect(lastLeg.distanceKm).toBeGreaterThan(5000);
  });

  it("Code Quality & Security: HTML escaping, server coordinate bounds, and unified trip factory", async () => {
    // 1. HTML sanitization prevents XSS in Leaflet map markers & popups
    expect(escapeHtml(`<img src=x onerror="alert('xss')"> & test`)).toBe(
      "&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt; &amp; test"
    );

    // 2. Server-side coordinate bounds enforced on mutations
    expect(() => assertValidCoordinates(26.9124, 75.7873)).not.toThrow();
    expect(() => assertValidCoordinates(95, 10)).toThrow(/Invalid coordinates/);
    expect(() => assertValidCoordinates(10, -200)).toThrow(/Invalid coordinates/);

    const trip = createRajasthanDemoTrip();
    expect(() =>
      applyTripAction(trip, {
        type: "INSERT_STOP",
        actorId: "mem_aman",
        payload: {
          insertIndex: 1,
          name: "Invalid Stop",
          lat: 120,
          lng: 75,
          arrivalAt: "2026-12-02T10:00",
          departureAt: "2026-12-02T12:00",
          durationLabel: "2h",
          notes: "",
        },
      })
    ).toThrow(/Invalid coordinates/);

    // 3. Shared tripFactory produces complete, geocoded trips consistently
    const built = await buildTripDocument(
      {
        name: "Euro Rail",
        origin: "Berlin",
        intermediateStops: ["Munich"],
        destination: "Rome",
        startDate: "2026-12-10",
        endDate: "2026-12-16",
        currency: "EUR",
        creatorName: "Aman",
      },
      async (city) =>
        city === "Berlin"
          ? { lat: 52.52, lng: 13.405, source: "nominatim" }
          : null
    );
    expect(built.stops.map((s) => s.name)).toEqual(["Berlin", "Munich", "Rome"]);
    expect(built.stops[0].lat).toBe(52.52);
    expect(built.stops[1].regionalName).toBe("München");
    expect(built.stops[2].regionalName).toBe("Roma");
    expect(built.legs).toHaveLength(2);
    expect(built.joinCode).toHaveLength(6);
  });
});
