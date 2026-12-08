"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Calendar, Compass, MapPin, ShieldCheck, UserPlus, Users } from "lucide-react";
import { dispatchTripAction, findTripByJoinCode } from "@/lib/clientStore";
import type { Trip } from "@/lib/types";

export default function JoinTripPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const code = (params?.code ?? "").toUpperCase();

  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [joinDate, setJoinDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      const found = await findTripByJoinCode(code);
      if (active) {
        setTrip(found);
        setJoinDate(found?.endDate || new Date().toISOString().slice(0, 10));
        setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [code]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trip || !name.trim()) return;
    setError(null);
    setSubmitting(true);
    try {
      const updated = await dispatchTripAction(trip.id, {
        type: "JOIN_MEMBER",
        payload: {
          name: name.trim(),
          email: email.trim() || undefined,
          joinedAt: `${joinDate}T09:00`,
        },
      });
      const joined = updated.members[updated.members.length - 1];
      if (joined && typeof window !== "undefined") {
        sessionStorage.setItem(`tripsplit_persona_${trip.id}`, joined.id);
      }
      router.push(`/trip/${trip.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join trip.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600" />
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <Compass className="h-10 w-10 text-slate-400" />
        <h1 className="mt-3 text-xl font-extrabold text-slate-900">
          Invalid Invite Code ({code})
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Double-check the join code from your Trip Admin, or try demo code RAJ2026.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-bold text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Home
        </Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-brand-50/50 to-slate-50 p-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-card">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> TripSplit Home
        </Link>

        <div className="mt-4 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-sm">
            <UserPlus className="h-5 w-5" />
          </div>
          <div>
            <span className="rounded-full bg-brand-50 px-2 py-0.5 font-mono text-[10px] font-bold text-brand-700">
              INVITE CODE: {trip.joinCode}
            </span>
            <h1 className="text-lg font-extrabold text-slate-900">{trip.name}</h1>
          </div>
        </div>

        <div className="mt-4 space-y-2 rounded-2xl bg-slate-50 p-3.5 text-xs text-slate-600">
          <div className="flex items-center gap-1.5 font-semibold text-slate-800">
            <MapPin className="h-3.5 w-3.5 text-brand-600" />
            {trip.stops.map((s) => s.name).join(" → ")}
          </div>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              {trip.startDate} → {trip.endDate}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5" />
              {trip.members.length} members
            </span>
          </div>
        </div>

        <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-[11px] text-emerald-900">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>
            <strong>Late-Joiner Protection:</strong> Expenses dated before your join date will NOT charge you unless the Trip Admin explicitly includes you.
          </span>
        </div>

        {error && (
          <div className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleJoin} className="mt-4 space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Your Name *
            </label>
            <input
              type="text"
              required
              autoFocus
              placeholder="e.g. Meera"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Join Date *
              </label>
              <input
                type="date"
                required
                value={joinDate}
                onChange={(e) => setJoinDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-brand-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Email (Optional)
              </label>
              <input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-brand-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-brand-600 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-50"
          >
            {submitting ? "Joining Trip…" : `Join ${trip.name}`}
          </button>
        </form>

        <div className="mt-4 border-t border-slate-100 pt-3 text-center text-xs text-slate-500">
          Already a member?{" "}
          <Link
            href={`/trip/${trip.id}`}
            className="font-bold text-brand-600 hover:underline"
          >
            Open trip directly →
          </Link>
        </div>
      </div>
    </div>
  );
}
