"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowDown,
  ArrowUp,
  Bike,
  Bus,
  Car,
  Clock,
  Edit3,
  Footprints,
  MapPin,
  Plane,
  Plus,
  Sparkles,
  Train,
  Trash2,
  Utensils,
  Compass,
  X,
} from "lucide-react";
import type { RouteStop, TravelMode, Trip, TripMember } from "@/lib/types";
import type { TripAction } from "@/lib/mutations";
import { ALL_TRAVEL_MODES, TRAVEL_MODE_META } from "@/lib/route";
import { getStopSuggestions } from "@/lib/travelGuide";

const RouteMap = dynamic(() => import("./RouteMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[360px] items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 text-sm text-slate-500 lg:h-[460px]">
      Loading interactive route map…
    </div>
  ),
});

interface RoutePlannerTabProps {
  trip: Trip;
  activeMember: TripMember;
  busy: boolean;
  onAction: (action: TripAction) => Promise<void>;
}

function ModeIcon({ mode, className = "h-4 w-4" }: { mode: TravelMode; className?: string }) {
  switch (mode) {
    case "car":
      return <Car className={className} />;
    case "bus":
      return <Bus className={className} />;
    case "train":
      return <Train className={className} />;
    case "flight":
      return <Plane className={className} />;
    case "bike":
      return <Bike className={className} />;
    case "walking":
      return <Footprints className={className} />;
  }
}

interface StopFormState {
  mode: "insert" | "edit";
  insertIndex: number;
  stopId?: string;
  name: string;
  arrivalAt: string;
  departureAt: string;
  durationLabel: string;
  notes: string;
}

export default function RoutePlannerTab({
  trip,
  activeMember,
  busy,
  onAction,
}: RoutePlannerTabProps) {
  const sortedStops = [...trip.stops].sort((a, b) => a.order - b.order);
  const [selectedStopId, setSelectedStopId] = useState<string | null>(
    sortedStops[1]?.id ?? sortedStops[0]?.id ?? null
  );
  const [expandedGuideId, setExpandedGuideId] = useState<string | null>(
    sortedStops[1]?.id ?? null
  );
  const [stopForm, setStopForm] = useState<StopFormState | null>(null);
  const [guideCache, setGuideCache] = useState<
    Record<
      string,
      {
        tagline: string;
        mustVisit: string[];
        localFood: string[];
        bestTip: string;
        source: string;
      }
    >
  >({});

  const openInsertModal = (index: number) => {
    setStopForm({
      mode: "insert",
      insertIndex: index,
      name: "",
      arrivalAt: `${trip.startDate}T10:00`,
      departureAt: `${trip.startDate}T16:00`,
      durationLabel: "Half day",
      notes: "",
    });
  };

  const openEditModal = (stop: RouteStop) => {
    setStopForm({
      mode: "edit",
      insertIndex: stop.order,
      stopId: stop.id,
      name: stop.name,
      arrivalAt: stop.arrivalAt || "",
      departureAt: stop.departureAt || "",
      durationLabel: stop.durationLabel || "",
      notes: stop.notes || "",
    });
  };

  const handleToggleGuide = async (stop: RouteStop) => {
    if (expandedGuideId === stop.id) {
      setExpandedGuideId(null);
      return;
    }
    setExpandedGuideId(stop.id);
    if (!guideCache[stop.name]) {
      const local = getStopSuggestions(stop.name);
      setGuideCache((prev) => ({ ...prev, [stop.name]: local }));
      try {
        const res = await fetch(
          `/api/suggestions?stop=${encodeURIComponent(stop.name)}`
        );
        if (res.ok) {
          const data = await res.json();
          setGuideCache((prev) => ({ ...prev, [stop.name]: data }));
        }
      } catch {
        // Local curated guide already displayed
      }
    }
  };

  const handleSubmitStop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stopForm || !stopForm.name.trim()) return;
    if (stopForm.mode === "insert") {
      await onAction({
        type: "INSERT_STOP",
        actorId: activeMember.id,
        payload: {
          insertIndex: stopForm.insertIndex,
          name: stopForm.name,
          arrivalAt: stopForm.arrivalAt,
          departureAt: stopForm.departureAt,
          durationLabel: stopForm.durationLabel,
          notes: stopForm.notes,
        },
      });
    } else if (stopForm.stopId) {
      await onAction({
        type: "UPDATE_STOP",
        actorId: activeMember.id,
        payload: {
          stopId: stopForm.stopId,
          name: stopForm.name,
          arrivalAt: stopForm.arrivalAt,
          departureAt: stopForm.departureAt,
          durationLabel: stopForm.durationLabel,
          notes: stopForm.notes,
        },
      });
    }
    setStopForm(null);
  };

  const totalDistanceKm = trip.legs.reduce((s, l) => s + (l.distanceKm ?? 0), 0);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Multi-Stop Route Timeline */}
      <div className="space-y-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Multi-Stop Group Itinerary
            </h2>
            <p className="text-xs text-slate-500">
              {sortedStops.length} stops · {trip.legs.length} travel legs
              {totalDistanceKm > 0 ? ` · ~${totalDistanceKm.toLocaleString()} km total` : ""}
              {" "}· Changes sync live to all members
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => openInsertModal(sortedStops.length)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Stop
          </button>
        </div>

        {/* Stop + Leg Vertical Timeline */}
        <div className="space-y-1">
          {sortedStops.map((stop, idx) => {
            const isOrigin = idx === 0;
            const isDestination = idx === sortedStops.length - 1;
            const legToNext =
              idx < sortedStops.length - 1
                ? trip.legs.find(
                    (l) =>
                      l.fromStopId === stop.id &&
                      l.toStopId === sortedStops[idx + 1].id
                  )
                : null;
            const isGuideOpen = expandedGuideId === stop.id;
            const guide = guideCache[stop.name] ?? getStopSuggestions(stop.name);

            return (
              <div key={stop.id}>
                {/* Stop Card */}
                <div
                  onClick={() => setSelectedStopId(stop.id)}
                  className={`group rounded-2xl border bg-white p-4 shadow-soft transition ${
                    selectedStopId === stop.id
                      ? "border-brand-400 ring-2 ring-brand-100"
                      : "border-slate-200/80 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white shadow-sm ${
                          isOrigin
                            ? "bg-emerald-600"
                            : isDestination
                              ? "bg-sunset-600"
                              : "bg-slate-900"
                        }`}
                      >
                        {idx + 1}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900">
                            {stop.name}
                          </h3>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                              isOrigin
                                ? "bg-emerald-50 text-emerald-700"
                                : isDestination
                                  ? "bg-sunset-50 text-sunset-600"
                                  : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {isOrigin
                              ? "Origin"
                              : isDestination
                                ? "Destination"
                                : `Stop #${idx}`}
                          </span>
                          {stop.durationLabel && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700">
                              <Clock className="h-3 w-3" />
                              {stop.durationLabel}
                            </span>
                          )}
                        </div>

                        {(stop.arrivalAt || stop.departureAt) && (
                          <p className="mt-1 text-xs text-slate-500">
                            {stop.arrivalAt
                              ? `Arrive: ${stop.arrivalAt.replace("T", " ")}`
                              : ""}
                            {stop.arrivalAt && stop.departureAt ? "  ·  " : ""}
                            {stop.departureAt
                              ? `Depart: ${stop.departureAt.replace("T", " ")}`
                              : ""}
                          </p>
                        )}

                        {stop.notes && (
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                            {stop.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Stop Controls: Reorder, Guide, Edit, Delete */}
                    <div
                      className="flex shrink-0 items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        title="Local food & places to visit"
                        onClick={() => handleToggleGuide(stop)}
                        className={`rounded-lg p-1.5 text-xs transition ${
                          isGuideOpen
                            ? "bg-amber-100 text-amber-800"
                            : "text-slate-400 hover:bg-amber-50 hover:text-amber-700"
                        }`}
                      >
                        <Sparkles className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title="Move stop up"
                        disabled={busy || idx === 0}
                        onClick={() =>
                          onAction({
                            type: "REORDER_STOPS",
                            actorId: activeMember.id,
                            payload: { fromIndex: idx, toIndex: idx - 1 },
                          })
                        }
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Move stop down"
                        disabled={busy || idx === sortedStops.length - 1}
                        onClick={() =>
                          onAction({
                            type: "REORDER_STOPS",
                            actorId: activeMember.id,
                            payload: { fromIndex: idx, toIndex: idx + 1 },
                          })
                        }
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Edit stop details"
                        disabled={busy}
                        onClick={() => openEditModal(stop)}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-brand-600"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      {sortedStops.length > 2 && (
                        <button
                          type="button"
                          title="Remove stop"
                          disabled={busy}
                          onClick={() =>
                            onAction({
                              type: "REMOVE_STOP",
                              actorId: activeMember.id,
                              payload: { stopId: stop.id },
                            })
                          }
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Extra Feature: Smart Stop Guide (Must-Visit + Local Food + Group Tip) */}
                  {isGuideOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-3 rounded-xl border border-amber-200/80 bg-gradient-to-br from-amber-50/80 to-orange-50/40 p-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900">
                          <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                          Smart Stop Insights · {guide.tagline}
                        </span>
                        <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                          {guide.source === "gemini" ? "AI Suggested" : "Curated Guide"}
                        </span>
                      </div>
                      <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <div className="mb-1 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                            <Compass className="h-3 w-3 text-brand-600" /> Places to Visit
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {guide.mustVisit.map((place) => (
                              <span
                                key={place}
                                className="rounded-lg bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 shadow-sm ring-1 ring-slate-200/70"
                              >
                                {place}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div>
                          <div className="mb-1 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                            <Utensils className="h-3 w-3 text-sunset-600" /> Local Food to Try
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {guide.localFood.map((food) => (
                              <span
                                key={food}
                                className="rounded-lg bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 shadow-sm ring-1 ring-slate-200/70"
                              >
                                {food}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <p className="mt-2.5 text-[11px] text-amber-950/80">
                        <strong>Tip:</strong> {guide.bestTip}
                      </p>
                    </div>
                  )}
                </div>

                {/* Journey Leg Connector + Travel Mode Selector + Insert Stop Between Button */}
                {legToNext && (
                  <div className="relative ml-7 border-l-2 border-dashed border-slate-300 py-2.5 pl-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/90 px-3 py-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="mr-1 text-[11px] font-semibold text-slate-500">
                          Travel mode:
                        </span>
                        {ALL_TRAVEL_MODES.map((m) => {
                          const meta = TRAVEL_MODE_META[m];
                          const selected = legToNext.mode === m;
                          return (
                            <button
                              key={m}
                              type="button"
                              disabled={busy}
                              title={`Switch leg to ${meta.label}`}
                              onClick={() =>
                                onAction({
                                  type: "UPDATE_LEG_MODE",
                                  actorId: activeMember.id,
                                  payload: { legId: legToNext.id, mode: m },
                                })
                              }
                              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                                selected
                                  ? `${meta.bgClass} ${meta.textClass} shadow-sm`
                                  : "border-transparent bg-white text-slate-500 hover:border-slate-200 hover:text-slate-800"
                              }`}
                            >
                              <ModeIcon mode={m} className="h-3 w-3" />
                              <span className="hidden sm:inline">{meta.shortLabel}</span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-2">
                        {(legToNext.distanceKm || legToNext.estimatedDuration) && (
                          <span className="font-mono text-[11px] font-semibold text-slate-500">
                            {legToNext.distanceKm ? `~${legToNext.distanceKm} km` : ""}
                            {legToNext.distanceKm && legToNext.estimatedDuration
                              ? " · "
                              : ""}
                            {legToNext.estimatedDuration || ""}
                          </span>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => openInsertModal(idx + 1)}
                          className="inline-flex items-center gap-1 rounded-lg border border-dashed border-brand-300 bg-white px-2 py-1 text-[11px] font-semibold text-brand-700 transition hover:bg-brand-50"
                        >
                          <Plus className="h-3 w-3" />
                          Insert Stop
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: Live Interactive Map & Route Summary */}
      <div className="space-y-4 lg:col-span-5">
        <div className="lg:sticky lg:top-24">
          <RouteMap
            stops={sortedStops}
            legs={trip.legs}
            selectedStopId={selectedStopId}
            onSelectStop={setSelectedStopId}
          />

          {/* Mode Breakdown Legend */}
          <div className="mt-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft">
            <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              Route Leg Summary
            </h4>
            <div className="space-y-2">
              {trip.legs.map((leg) => {
                const from = sortedStops.find((s) => s.id === leg.fromStopId);
                const to = sortedStops.find((s) => s.id === leg.toStopId);
                const meta = TRAVEL_MODE_META[leg.mode];
                if (!from || !to) return null;
                return (
                  <div
                    key={leg.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2 font-semibold text-slate-800">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      <span>{from.name}</span>
                      <span className="text-slate-400">→</span>
                      <span>{to.name}</span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.bgClass} ${meta.textClass}`}
                    >
                      <ModeIcon mode={leg.mode} className="h-3 w-3" />
                      {meta.shortLabel}
                      {leg.estimatedDuration ? ` · ${leg.estimatedDuration}` : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Add / Insert / Edit Stop Modal */}
      {stopForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {stopForm.mode === "edit"
                    ? "Edit Route Stop"
                    : stopForm.insertIndex < sortedStops.length
                      ? `Insert Stop Between #${stopForm.insertIndex} & #${stopForm.insertIndex + 1}`
                      : "Add New Route Stop"}
                </h3>
                <p className="text-xs text-slate-500">
                  Route order & travel legs will automatically recalculate for everyone.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStopForm(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitStop} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  City / Stop Name *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. Ajmer, Jodhpur, Rishikesh..."
                  value={stopForm.name}
                  onChange={(e) =>
                    setStopForm({ ...stopForm, name: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Planned Arrival
                  </label>
                  <input
                    type="datetime-local"
                    value={stopForm.arrivalAt}
                    onChange={(e) =>
                      setStopForm({ ...stopForm, arrivalAt: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Planned Departure
                  </label>
                  <input
                    type="datetime-local"
                    value={stopForm.departureAt}
                    onChange={(e) =>
                      setStopForm({ ...stopForm, departureAt: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-brand-500"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Duration of Stay
                </label>
                <input
                  type="text"
                  placeholder="e.g. 2 nights, 5 hours, Day stop"
                  value={stopForm.durationLabel}
                  onChange={(e) =>
                    setStopForm({ ...stopForm, durationLabel: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Notes & Plans
                </label>
                <textarea
                  rows={3}
                  placeholder="Hotel check-in time, sightseeing plans, meeting point..."
                  value={stopForm.notes}
                  onChange={(e) =>
                    setStopForm({ ...stopForm, notes: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStopForm(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-50"
                >
                  {stopForm.mode === "edit" ? "Save Changes" : "Add Stop to Route"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
