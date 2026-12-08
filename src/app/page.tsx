"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  Compass,
  GitBranch,
  MapPin,
  Plus,
  Receipt,
  Scale,
  ShieldCheck,
  Sparkles,
  Users,
  Wifi,
} from "lucide-react";
import { findTripByJoinCode, listTrips } from "@/lib/clientStore";
import { DEMO_TRIP_ID } from "@/lib/demoData";
import { computeTripAnalysis, formatMoney } from "@/lib/finance";
import CreateTripModal from "@/components/CreateTripModal";
import type { StorageMode, Trip } from "@/lib/types";

const STORAGE_LABELS: Record<StorageMode, string> = {
  supabase: "Supabase Realtime",
  firebase: "Firebase Firestore Live",
  postgres: "PostgreSQL + Live SSE",
  "server-file": "Live Server DB + SSE",
  "local-demo": "Local Multi-Tab Sync",
};

export default function HomePage() {
  const router = useRouter();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [storageMode, setStorageMode] = useState<StorageMode>("server-file");
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await listTrips();
        if (active) {
          setTrips(res.trips);
          setStorageMode(res.mode);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const handleJoinCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    const code = joinCode.trim().toUpperCase();
    if (!code) return;
    setJoining(true);
    try {
      const found = await findTripByJoinCode(code);
      if (!found) {
        setJoinError(`No trip found for code "${code}". Try demo code RAJ2026.`);
      } else {
        router.push(`/join/${found.joinCode}`);
      }
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-indigo-600 text-white shadow-sm">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-extrabold tracking-tight text-slate-900">
                TripSplit
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Multi-Stop Planner & Smart Settlement
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700 sm:inline-flex">
              <Wifi className="h-3 w-3" />
              {STORAGE_LABELS[storageMode]}
            </span>
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-brand-700"
            >
              <Plus className="h-4 w-4" />
              New Trip
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-white via-brand-50/35 to-slate-50">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white px-3 py-1 text-xs font-bold text-brand-700 shadow-sm">
                <Sparkles className="h-3.5 w-3.5 text-sunset-500" />
                Real-Time Group Trip Planning + Deterministic Debt Simplification
              </div>

              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.1]">
                Plan multi-stop trips.{" "}
                <span className="bg-gradient-to-r from-brand-600 to-indigo-600 bg-clip-text text-transparent">
                  Split fairly.
                </span>{" "}
                Settle in seconds.
              </h1>

              <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
                Collaborate on complex routes with trains, cabs, flights, and intermediate stops. Track shared and upfront fixed costs with automatic late-joiner &amp; early-leaver fairness, exact penny rounding, and minimized final transfers.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href={`/trip/${DEMO_TRIP_ID}`}
                  className="inline-flex items-center gap-2 rounded-2xl bg-brand-600 px-5 py-3 text-sm font-bold text-white shadow-md shadow-brand-600/20 transition hover:bg-brand-700"
                >
                  Open Live Demo: Rajasthan Trip
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => setShowCreate(true)}
                  className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-800 shadow-sm transition hover:bg-slate-50"
                >
                  <Plus className="h-4 w-4" />
                  Create Your Own Trip
                </button>
              </div>
            </div>

            {/* Join via Code Card */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-card">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Join an Ongoing Trip
                  </h2>
                  <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                    Late-Joiner Safe
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Enter an invite code from your Trip Admin. Your join timestamp is recorded automatically so earlier expenses won&apos;t charge you.
                </p>

                <form onSubmit={handleJoinCode} className="mt-4 flex gap-2">
                  <input
                    type="text"
                    placeholder="Enter code (e.g. RAJ2026)"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm font-bold uppercase tracking-wider outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                  />
                  <button
                    type="submit"
                    disabled={joining}
                    className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
                  >
                    {joining ? "Finding…" : "Join Trip"}
                  </button>
                </form>

                {joinError && (
                  <p className="mt-2 text-xs font-semibold text-rose-600">
                    {joinError}
                  </p>
                )}

                <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-4 text-[11px] text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <GitBranch className="h-3.5 w-3.5 text-brand-600" />
                    Insert stops mid-route
                  </div>
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    Admin &amp; Member roles
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Scale className="h-3.5 w-3.5 text-sunset-600" />
                    Exact minor-unit math
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Receipt className="h-3.5 w-3.5 text-violet-600" />
                    Min-transfer settlement
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Active & Demo Trips Directory */}
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Your Collaborative Trips
            </h2>
            <p className="text-xs text-slate-500">
              Jump into the pre-filled Rajasthan Royal Circuit demo or open any trip below.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="text-xs font-bold text-brand-600 hover:text-brand-700"
          >
            + Create Trip
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {trips.map((trip) => {
              const analysis = computeTripAnalysis(trip);
              const ordered = [...trip.stops].sort((a, b) => a.order - b.order);

              return (
                <Link
                  key={trip.id}
                  href={`/trip/${trip.id}`}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-card"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-extrabold text-slate-900 group-hover:text-brand-700">
                            {trip.name}
                          </h3>
                          {trip.isDemo && (
                            <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[10px] font-bold text-brand-700 ring-1 ring-brand-200">
                              Pre-Filled Demo
                            </span>
                          )}
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              trip.status === "closed"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-800"
                            }`}
                          >
                            {trip.status === "closed" ? "Closed & Settled" : "Active"}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                          {trip.description || `${trip.origin} to ${trip.destination}`}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-xl bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-slate-700">
                        {trip.joinCode}
                      </span>
                    </div>

                    {/* Multi-stop Route Pills */}
                    <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs">
                      {ordered.map((s, idx) => (
                        <span key={s.id} className="inline-flex items-center gap-1">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                            <MapPin className="h-3 w-3 text-brand-600" />
                            {s.name}
                          </span>
                          {idx < ordered.length - 1 && (
                            <ArrowRight className="h-3 w-3 text-slate-400" />
                          )}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 text-xs">
                    <div className="flex items-center gap-3 text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {trip.startDate} → {trip.endDate}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {trip.members.length} members
                      </span>
                    </div>
                    <div className="font-mono text-sm font-extrabold text-slate-900">
                      {formatMoney(analysis.totalCostMinor, trip.currency)}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>

      {showCreate && (
        <CreateTripModal
          onClose={() => setShowCreate(false)}
          onCreated={(trip) => {
            setShowCreate(false);
            router.push(`/trip/${trip.id}`);
          }}
        />
      )}
    </div>
  );
}
