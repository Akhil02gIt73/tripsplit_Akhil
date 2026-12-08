"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Check,
  Compass,
  Copy,
  Crown,
  Home,
  Map as MapIcon,
  Megaphone,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Share2,
  Users,
  X,
} from "lucide-react";
import {
  dispatchTripAction,
  getTrip,
  resetDemoTrip,
  subscribeToTrip,
} from "@/lib/clientStore";
import { computeTripAnalysis, formatMoney } from "@/lib/finance";
import { DEMO_TRIP_ID } from "@/lib/demoData";
import type { TripAction } from "@/lib/mutations";
import type { Expense, StorageMode, Trip } from "@/lib/types";
import RoutePlannerTab from "@/components/RoutePlannerTab";
import ExpensesTab from "@/components/ExpensesTab";
import GroupBalancesTab from "@/components/GroupBalancesTab";
import CommunityTab from "@/components/CommunityTab";
import AnalysisSettlementTab from "@/components/AnalysisSettlementTab";
import ExpenseModal from "@/components/ExpenseModal";

type WorkspaceTab = "route" | "expenses" | "group" | "community" | "analysis";

const TAB_LABELS: Record<WorkspaceTab, string> = {
  route: "Route & Map",
  expenses: "Expenses",
  group: "Balances & Group",
  community: "Notices & Polls",
  analysis: "Analysis & Settlement",
};

export default function TripWorkspacePage() {
  const params = useParams<{ id: string }>();
  const tripId = params?.id ?? DEMO_TRIP_ID;

  const [trip, setTrip] = useState<Trip | null>(null);
  const [storageMode, setStorageMode] = useState<StorageMode>("server-file");
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("route");
  const [tabHistory, setTabHistory] = useState<WorkspaceTab[]>([]);
  const [activeMemberId, setActiveMemberId] = useState<string>("");

  const navigateTab = useCallback((nextTab: WorkspaceTab) => {
    setActiveTab((current) => {
      if (current === nextTab) return current;
      setTabHistory((prev) => [...prev.slice(-19), current]);
      return nextTab;
    });
  }, []);

  const handleBackToPreviousTab = useCallback(() => {
    setTabHistory((prev) => {
      if (prev.length === 0) return prev;
      const target = prev[prev.length - 1];
      setActiveTab(target);
      return prev.slice(0, -1);
    });
  }, []);
  const [focusedTableMemberId, setFocusedTableMemberId] = useState<string | null>(
    null
  );
  const [busy, setBusy] = useState(false);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; message: string } | null>(
    null
  );

  const notify = useCallback((type: "ok" | "err", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const loadTrip = useCallback(async () => {
    try {
      const res = await getTrip(tripId);
      if (!res.trip) {
        setNotFound(true);
        return;
      }
      setTrip(res.trip);
      setStorageMode(res.mode);
      setNotFound(false);

      const storedPersona =
        typeof window !== "undefined"
          ? sessionStorage.getItem(`tripsplit_persona_${tripId}`)
          : null;
      const validStored = res.trip.members.find((m) => m.id === storedPersona);
      setActiveMemberId((prev) => {
        if (prev && res.trip!.members.some((m) => m.id === prev)) return prev;
        if (validStored) return validStored.id;
        return (
          res.trip!.members.find((m) => m.role === "admin")?.id ??
          res.trip!.members[0]?.id ??
          ""
        );
      });
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "Failed to load trip");
    } finally {
      setLoading(false);
    }
  }, [tripId, notify]);

  useEffect(() => {
    loadTrip();
    const unsub = subscribeToTrip(tripId, (nextTrip) => {
      setTrip((curr) =>
        !curr || nextTrip.version >= curr.version ? nextTrip : curr
      );
    });
    return unsub;
  }, [tripId, loadTrip]);

  const handleSelectPersona = (memberId: string) => {
    setActiveMemberId(memberId);
    if (typeof window !== "undefined") {
      sessionStorage.setItem(`tripsplit_persona_${tripId}`, memberId);
    }
  };

  const handleAction = useCallback(
    async (action: TripAction) => {
      setBusy(true);
      try {
        const updated = await dispatchTripAction(tripId, action);
        setTrip(updated);
        if (action.type === "CLOSE_TRIP") {
          navigateTab("analysis");
          notify("ok", "Trip closed! Settlement finalized & post-trip reviews unlocked.");
        } else if (action.type === "ADD_EXPENSE") {
          notify("ok", "Expense logged and synced to all group members.");
        } else if (action.type === "UPDATE_EXPENSE") {
          notify("ok", "Expense updated and balances recalculated.");
        } else if (action.type === "INSERT_STOP") {
          notify("ok", "Route updated and travel legs recalculated for everyone.");
        } else if (action.type === "JOIN_MEMBER") {
          notify("ok", `${action.payload.name} added with join date recorded.`);
        } else if (action.type === "REQUEST_PAYMENT_APPROVAL") {
          notify("ok", "Payment approval request sent to Trip Admin.");
        } else if (action.type === "REVIEW_PAYMENT_APPROVAL") {
          notify(
            "ok",
            action.payload.decision === "approved"
              ? "Payment approved! Updated balances now show paid in blue."
              : "Payment request marked rejected."
          );
        } else if (action.type === "ADD_ANNOUNCEMENT") {
          notify("ok", "Announcement posted to all trip members.");
        } else if (action.type === "ADD_TRIP_REVIEW") {
          notify("ok", "Post-trip review published!");
        }
      } catch (err) {
        notify("err", err instanceof Error ? err.message : "Action failed");
        throw err;
      } finally {
        setBusy(false);
      }
    },
    [tripId, notify]
  );

  const handleResetDemo = async () => {
    setBusy(true);
    try {
      const fresh = await resetDemoTrip();
      setTrip(fresh);
      setActiveMemberId(fresh.members[0]?.id ?? "");
      notify("ok", "Rajasthan Demo Trip reset to its original scenario.");
    } finally {
      setBusy(false);
    }
  };

  const analysis = useMemo(
    () => (trip ? computeTripAnalysis(trip) : null),
    [trip]
  );

  const activeMember = useMemo(() => {
    if (!trip) return null;
    return (
      trip.members.find((m) => m.id === activeMemberId) ??
      trip.members.find((m) => m.role === "admin") ??
      trip.members[0] ??
      null
    );
  }, [trip, activeMemberId]);

  const pendingApprovalsCount = useMemo(
    () =>
      (trip?.settlementPayments ?? []).filter(
        (sp) => sp.status === "pending_approval"
      ).length,
    [trip]
  );

  const openPollsCount = useMemo(
    () => (trip?.polls ?? []).filter((p) => p.status === "open").length,
    [trip]
  );

  const shareUrl =
    typeof window !== "undefined" && trip
      ? `${window.location.origin}/join/${trip.joinCode}`
      : trip
        ? `/join/${trip.joinCode}`
        : "";

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600" />
        <p className="mt-3 text-sm font-semibold text-slate-600">
          Loading collaborative trip workspace…
        </p>
      </div>
    );
  }

  if (notFound || !trip || !analysis || !activeMember) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <AlertTriangle className="h-10 w-10 text-amber-500" />
        <h1 className="mt-3 text-xl font-extrabold text-slate-900">
          Trip Not Found
        </h1>
        <p className="mt-1 max-w-sm text-xs text-slate-500">
          This trip link may be invalid or no longer exists.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-bold text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Trips
        </Link>
      </div>
    );
  }

  const orderedStops = [...trip.stops].sort((a, b) => a.order - b.order);

  return (
    <div className="min-h-screen bg-slate-50 pb-20 sm:pb-12">
      {/* Sticky Workspace Header */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Brand + Trip Identity + Back to Previous Tab */}
            <div className="flex min-w-0 items-center gap-2.5">
              {tabHistory.length > 0 ? (
                <button
                  type="button"
                  onClick={handleBackToPreviousTab}
                  title={`Return to ${TAB_LABELS[tabHistory[tabHistory.length - 1]]}`}
                  className="dock-btn inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-2.5 text-xs font-bold text-brand-700 hover:bg-brand-100"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span className="hidden sm:inline">
                    {TAB_LABELS[tabHistory[tabHistory.length - 1]]}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled
                  title="Switch tabs to enable Back to previous tab"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-300"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}
              <Link
                href="/"
                title="All trips home"
                className="dock-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                <Home className="h-4 w-4" />
              </Link>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-base font-extrabold text-slate-900 sm:text-lg">
                    {trip.name}
                  </h1>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      trip.status === "closed"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-brand-50 text-brand-700"
                    }`}
                  >
                    {trip.status === "closed" ? "Closed" : "Active"}
                  </span>
                  <span className="hidden items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 md:inline-flex">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                    Live Sync · v{trip.version} ({storageMode})
                  </span>
                </div>
                <p className="truncate text-xs text-slate-500">
                  {orderedStops.map((s) => s.name).join(" → ")} ·{" "}
                  <span className="font-mono font-bold text-slate-700">
                    {formatMoney(analysis.totalCostMinor, trip.currency)}
                  </span>
                </p>
              </div>
            </div>

            {/* Right Controls */}
            <div className="dock-group flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                <span className="hidden text-[10px] font-bold uppercase tracking-wide text-slate-400 sm:inline">
                  Acting as:
                </span>
                <select
                  aria-label="Active member persona"
                  value={activeMember.id}
                  onChange={(e) => handleSelectPersona(e.target.value)}
                  className="bg-transparent text-xs font-bold text-slate-800 outline-none"
                >
                  {trip.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.role === "admin" ? "Admin" : "Member"}
                      {m.status === "left" ? " · Left" : ""})
                    </option>
                  ))}
                </select>
                {activeMember.role === "admin" && (
                  <Crown className="h-3.5 w-3.5 text-amber-500" />
                )}
              </div>

              <button
                type="button"
                title="Refresh trip data"
                onClick={loadTrip}
                className="dock-btn rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
              >
                <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
              </button>

              <button
                type="button"
                onClick={() => setShowShareModal(true)}
                className="dock-btn inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Share2 className="h-3.5 w-3.5 text-brand-600" />
                <span className="hidden sm:inline">Invite</span>
              </button>

              {trip.id === DEMO_TRIP_ID && (
                <button
                  type="button"
                  disabled={busy}
                  title="Reset Rajasthan Demo Trip to default state"
                  onClick={handleResetDemo}
                  className="dock-btn inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Reset Demo</span>
                </button>
              )}

              {trip.status === "active" && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingExpense(null);
                    setShowExpenseModal(true);
                  }}
                  className="dock-btn hidden items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-700 sm:inline-flex"
                >
                  <Plus className="h-4 w-4" />
                  Add Expense
                </button>
              )}
            </div>
          </div>

          {/* Navigation Tabs with restrained dock hover */}
          <nav className="dock-group mt-3 flex gap-1.5 overflow-x-auto pb-1 pt-0.5">
            {(
              [
                {
                  id: "route",
                  label: "Route & Map",
                  icon: MapIcon,
                  badge: `${trip.stops.length} stops`,
                  highlight: false,
                },
                {
                  id: "expenses",
                  label: "Expenses",
                  icon: Receipt,
                  badge: `${trip.expenses.length}`,
                  highlight: false,
                },
                {
                  id: "group",
                  label: "Balances & Group",
                  icon: Users,
                  badge:
                    pendingApprovalsCount > 0
                      ? `${pendingApprovalsCount} pending`
                      : `${trip.members.length}`,
                  highlight: pendingApprovalsCount > 0,
                },
                {
                  id: "community",
                  label: "Notices & Polls",
                  icon: Megaphone,
                  badge:
                    openPollsCount > 0
                      ? `${openPollsCount} open`
                      : `${(trip.announcements ?? []).length}`,
                  highlight: false,
                },
                {
                  id: "analysis",
                  label: "Analysis & Settlement",
                  icon: BarChart3,
                  badge: `${analysis.settlements.length} transfers`,
                  highlight: false,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => navigateTab(tab.id)}
                  className={`dock-btn inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold ${
                    active
                      ? "bg-slate-900 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      tab.highlight
                        ? "bg-amber-400 text-amber-950"
                        : active
                          ? "bg-white/20 text-white"
                          : "bg-slate-200/70 text-slate-600"
                    }`}
                  >
                    {tab.badge}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Tab Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {activeTab === "route" && (
          <RoutePlannerTab
            trip={trip}
            activeMember={activeMember}
            busy={busy}
            onAction={handleAction}
          />
        )}
        {activeTab === "expenses" && (
          <ExpensesTab
            trip={trip}
            analysis={analysis}
            activeMember={activeMember}
            busy={busy}
            onOpenAdd={() => {
              setEditingExpense(null);
              setShowExpenseModal(true);
            }}
            onEditExpense={(exp) => {
              setEditingExpense(exp);
              setShowExpenseModal(true);
            }}
            onAction={handleAction}
          />
        )}
        {activeTab === "group" && (
          <GroupBalancesTab
            trip={trip}
            analysis={analysis}
            activeMember={activeMember}
            busy={busy}
            onAction={handleAction}
            onOpenPersonalTable={(memberId) => {
              setFocusedTableMemberId(memberId);
              navigateTab("analysis");
            }}
          />
        )}
        {activeTab === "community" && (
          <CommunityTab
            trip={trip}
            activeMember={activeMember}
            busy={busy}
            onAction={handleAction}
          />
        )}
        {activeTab === "analysis" && (
          <AnalysisSettlementTab
            trip={trip}
            analysis={analysis}
            activeMember={activeMember}
            focusedMemberId={focusedTableMemberId}
            busy={busy}
            onAction={handleAction}
          />
        )}
      </main>

      {/* Mobile Floating Quick-Add Expense Button */}
      {trip.status === "active" && (
        <button
          type="button"
          onClick={() => {
            setEditingExpense(null);
            setShowExpenseModal(true);
          }}
          className="no-print dock-btn fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 rounded-full bg-brand-600 px-5 py-3.5 text-xs font-bold text-white shadow-xl shadow-brand-600/30 hover:bg-brand-700 sm:hidden"
        >
          <Plus className="h-4 w-4" />
          Add Expense
        </button>
      )}

      {/* Quick Add / Edit Expense Modal */}
      {showExpenseModal && (
        <ExpenseModal
          trip={trip}
          activeMember={activeMember}
          busy={busy}
          editingExpense={editingExpense}
          onClose={() => {
            setShowExpenseModal(false);
            setEditingExpense(null);
          }}
          onSubmit={handleAction}
        />
      )}

      {/* Invite Share Modal */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Compass className="h-5 w-5 text-brand-600" />
                <h3 className="text-base font-extrabold text-slate-900">
                  Share &amp; Invite Members
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-600">
              Send this link or join code to friends. Late joiners will automatically have their join date recorded and will not be billed for earlier expenses.
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <div className="mb-1 text-[11px] font-bold uppercase text-slate-500">
                  Shareable Join Link
                </div>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={shareUrl}
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(shareUrl);
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 2000);
                    }}
                    className="dock-btn inline-flex items-center gap-1 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-700"
                  >
                    {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedLink ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-dashed border-brand-300 bg-brand-50/50 px-4 py-3">
                <span className="text-xs font-semibold text-slate-700">
                  Trip Join Code
                </span>
                <span className="font-mono text-lg font-extrabold tracking-widest text-brand-700">
                  {trip.joinCode}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`no-print fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-2xl px-4 py-2.5 text-xs font-bold text-white shadow-xl ${
            toast.type === "ok" ? "bg-slate-900" : "bg-rose-600"
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
