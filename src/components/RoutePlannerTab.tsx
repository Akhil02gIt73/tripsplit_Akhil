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
  Compass,
  Crosshair,
  Edit3,
  Footprints,
  Globe2,
  Lightbulb,
  Loader2,
  LocateFixed,
  MapPin,
  Plane,
  Plus,
  Train,
  Trash2,
  Utensils,
  X,
} from "lucide-react";
import type { RouteStop, TravelMode, Trip, TripMember } from "@/lib/types";
import type { TripAction } from "@/lib/mutations";
import { ALL_TRAVEL_MODES, TRAVEL_MODE_META } from "@/lib/route";
import { getStopSuggestions, lookupCityGuide, resolveStopBilingual } from "@/lib/travelGuide";
import { geocodeStopClient } from "@/lib/geocoding";

const RouteMap = dynamic(() => import("./RouteMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[360px] items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 text-sm text-slate-500 lg:h-[460px]">
      Loading interactive route map…
    </div>
  ),
});

const MapPinPickerModal = dynamic(() => import("./MapPinPickerModal"), {
  ssr: false,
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
  regionalName: string;
  latStr: string;
  lngStr: string;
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
  const [isMapFullscreen, setIsMapFullscreen] = useState(false);
  const [showPinPicker, setShowPinPicker] = useState(false);
  const [expandedGuideId, setExpandedGuideId] = useState<string | null>(
    sortedStops[1]?.id ?? null
  );
  const [stopForm, setStopForm] = useState<StopFormState | null>(null);
  const [geocoding, setGeocoding] = useState(false);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);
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
    setGeoStatus(null);
    setGeoError(null);
    setStopForm({
      mode: "insert",
      insertIndex: index,
      name: "",
      regionalName: "",
      latStr: "",
      lngStr: "",
      arrivalAt: `${trip.startDate}T10:00`,
      departureAt: `${trip.startDate}T16:00`,
      durationLabel: "Half day",
      notes: "",
    });
  };

  const openEditModal = (stop: RouteStop) => {
    setGeoStatus(null);
    setGeoError(null);
    const bilingual = resolveStopBilingual(stop);
    const guide = lookupCityGuide(stop.name);
    const resolvedLat = stop.lat ?? guide?.lat;
    const resolvedLng = stop.lng ?? guide?.lng;
    setStopForm({
      mode: "edit",
      insertIndex: stop.order,
      stopId: stop.id,
      name: stop.name,
      regionalName: stop.regionalName || bilingual.regionalName || "",
      latStr: resolvedLat !== undefined ? String(resolvedLat) : "",
      lngStr: resolvedLng !== undefined ? String(resolvedLng) : "",
      arrivalAt: stop.arrivalAt || "",
      departureAt: stop.departureAt || "",
      durationLabel: stop.durationLabel || "",
      notes: stop.notes || "",
    });
  };

  const handleAutoLocate = async () => {
    if (!stopForm?.name.trim()) {
      setGeoError("Enter a city or stop name first.");
      return;
    }
    setGeoError(null);
    setGeoStatus(null);
    setGeocoding(true);
    try {
      const result = await geocodeStopClient(stopForm.name);
      if (!result) {
        setGeoError(
          `Could not auto-locate "${stopForm.name}". You can still enter latitude & longitude manually below.`
        );
        return;
      }
      setStopForm((prev) =>
        prev
          ? {
              ...prev,
              latStr: String(result.lat),
              lngStr: String(result.lng),
              regionalName: prev.regionalName.trim() || result.regionalName || "",
            }
          : null
      );
      setGeoStatus(
        `Located (${result.lat.toFixed(4)}, ${result.lng.toFixed(4)}) via ${
          result.source === "directory"
            ? "Built-in City Directory"
            : "OpenStreetMap Nominatim"
        }`
      );
    } finally {
      setGeocoding(false);
    }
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
        // Curated offline guide already shown
      }
    }
  };

  const handleSubmitStop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stopForm || !stopForm.name.trim()) return;
    setGeoError(null);

    let lat: number | undefined;
    let lng: number | undefined;
    let regionalName = stopForm.regionalName.trim() || undefined;

    const hasLatInput = stopForm.latStr.trim().length > 0;
    const hasLngInput = stopForm.lngStr.trim().length > 0;

    if (hasLatInput || hasLngInput) {
      const parsedLat = Number.parseFloat(stopForm.latStr);
      const parsedLng = Number.parseFloat(stopForm.lngStr);
      if (
        !Number.isFinite(parsedLat) ||
        !Number.isFinite(parsedLng) ||
        parsedLat < -90 ||
        parsedLat > 90 ||
        parsedLng < -180 ||
        parsedLng > 180
      ) {
        setGeoError(
          "Please enter valid coordinates: Latitude (-90 to 90) and Longitude (-180 to 180)."
        );
        return;
      }
      lat = parsedLat;
      lng = parsedLng;
    } else {
      // Automatically geocode any city worldwide (CITY_DIRECTORY -> OpenStreetMap Nominatim)
      setGeocoding(true);
      try {
        const result = await geocodeStopClient(stopForm.name);
        if (result) {
          lat = result.lat;
          lng = result.lng;
          if (!regionalName && result.regionalName) {
            regionalName = result.regionalName;
          }
        }
      } finally {
        setGeocoding(false);
      }
    }

    if (stopForm.mode === "insert") {
      await onAction({
        type: "INSERT_STOP",
        actorId: activeMember.id,
        payload: {
          insertIndex: stopForm.insertIndex,
          name: stopForm.name,
          regionalName,
          lat,
          lng,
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
          regionalName: regionalName ?? "",
          lat,
          lng,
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
              {" "}· English &amp; regional names shown automatically
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => openInsertModal(sortedStops.length)}
            className="dock-btn inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-50"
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
            const bilingual = resolveStopBilingual(stop);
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
                            {bilingual.englishName}
                            {bilingual.regionalName && (
                              <span className="ml-1.5 font-semibold text-brand-700">
                                · {bilingual.regionalName}
                              </span>
                            )}
                          </h3>
                          {bilingual.languageLabel && (
                            <span
                              title={
                                bilingual.scope === "international"
                                  ? "International destination with English & regional name"
                                  : "Domestic destination with regional state language"
                              }
                              className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600"
                            >
                              <Globe2 className="h-2.5 w-2.5 text-slate-400" />
                              {bilingual.languageLabel}
                            </span>
                          )}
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

                    {/* Stop Controls */}
                    <div
                      className="dock-group flex shrink-0 items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        title="Local food & places to visit"
                        onClick={() => handleToggleGuide(stop)}
                        className={`dock-btn rounded-lg p-1.5 text-xs ${
                          isGuideOpen
                            ? "bg-amber-100 text-amber-800"
                            : "text-slate-400 hover:bg-amber-50 hover:text-amber-700"
                        }`}
                      >
                        <Lightbulb className="h-4 w-4" />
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
                        className="dock-btn rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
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
                        className="dock-btn rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Edit stop details"
                        disabled={busy}
                        onClick={() => openEditModal(stop)}
                        className="dock-btn rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-brand-600"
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
                          className="dock-btn rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Neutral Curated Local Stop Guide */}
                  {isGuideOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-3 rounded-xl border border-amber-200/80 bg-gradient-to-br from-amber-50/80 to-orange-50/40 p-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900">
                          <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
                          Local Stop Guide · {guide.tagline}
                        </span>
                        <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                          {guide.source === "smart" ? "Smart Suggestions" : "Curated Guide"}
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

                {/* Journey Leg Connector + Dock-Styled Travel Mode Selector + Insert Stop */}
                {legToNext && (
                  <div className="relative ml-7 border-l-2 border-dashed border-slate-300 py-2.5 pl-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/90 px-3 py-2">
                      <div className="dock-group flex flex-wrap items-center gap-1.5">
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
                              className={`dock-btn inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold ${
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
                          className="dock-btn inline-flex items-center gap-1 rounded-lg border border-dashed border-brand-300 bg-white px-2 py-1 text-[11px] font-semibold text-brand-700 hover:bg-brand-50"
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
        <div className={isMapFullscreen ? "relative z-50" : "lg:sticky lg:top-24"}>
          <RouteMap
            stops={sortedStops}
            legs={trip.legs}
            selectedStopId={selectedStopId}
            onSelectStop={setSelectedStopId}
            onFullscreenChange={setIsMapFullscreen}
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
                const fromBi = resolveStopBilingual(from);
                const toBi = resolveStopBilingual(to);
                return (
                  <div
                    key={leg.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-1.5 font-semibold text-slate-800">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">{fromBi.englishName}</span>
                      <span className="text-slate-400">→</span>
                      <span className="truncate">{toBi.englishName}</span>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.bgClass} ${meta.textClass}`}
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
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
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
                  Any city worldwide (e.g. Berlin, Tokyo, Jaipur) is auto-geocoded on save, or enter custom coordinates.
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
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    English Stop Name *
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="e.g. Berlin, Bengaluru, Tokyo"
                    value={stopForm.name}
                    onChange={(e) => {
                      setGeoStatus(null);
                      setStopForm({ ...stopForm, name: e.target.value });
                    }}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Regional Name (Auto/Custom)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. ಬೆಂಗಳೂರು, 東京"
                    value={stopForm.regionalName}
                    onChange={(e) =>
                      setStopForm({ ...stopForm, regionalName: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500"
                  />
                </div>
              </div>

              {/* Optional Map Coordinates + Auto-Locate via Nominatim / Directory */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-700">
                    Map Coordinates (Optional — Auto-Geocoded)
                  </span>
                  <button
                    type="button"
                    disabled={geocoding || !stopForm.name.trim()}
                    onClick={handleAutoLocate}
                    className="dock-btn inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-white px-2.5 py-1 text-[11px] font-bold text-brand-700 hover:bg-brand-50 disabled:opacity-45"
                  >
                    {geocoding ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <LocateFixed className="h-3 w-3" />
                    )}
                    {geocoding ? "Locating…" : "Auto-Locate"}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-12 sm:items-end">
                  <div className="sm:col-span-4">
                    <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      Latitude (-90 to 90)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="-90"
                      max="90"
                      placeholder="e.g. 52.5200"
                      value={stopForm.latStr}
                      onChange={(e) =>
                        setStopForm({ ...stopForm, latStr: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs outline-none focus:border-brand-500"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      Longitude (-180 to 180)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="-180"
                      max="180"
                      placeholder="e.g. 13.4050"
                      value={stopForm.lngStr}
                      onChange={(e) =>
                        setStopForm({ ...stopForm, lngStr: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs outline-none focus:border-brand-500"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-4">
                    <button
                      type="button"
                      onClick={() => setShowPinPicker(true)}
                      title="Drop a cursor pin directly on the map for any custom or unknown location"
                      className="dock-btn flex w-full items-center justify-center gap-1.5 rounded-lg border border-brand-300 bg-brand-50 px-2.5 py-1.5 text-xs font-bold text-brand-700 hover:bg-brand-600 hover:text-white"
                    >
                      <Crosshair className="h-3.5 w-3.5" />
                      Pin on Map
                    </button>
                  </div>
                </div>
                {geoStatus && (
                  <p className="mt-1.5 text-[11px] font-semibold text-emerald-700">
                    {geoStatus}
                  </p>
                )}
                {geoError && (
                  <p className="mt-1.5 text-[11px] font-semibold text-rose-600">
                    {geoError}
                  </p>
                )}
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
                  Notes &amp; Plans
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
                  disabled={busy || geocoding}
                  className="dock-btn rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-50"
                >
                  {geocoding
                    ? "Geocoding…"
                    : stopForm.mode === "edit"
                      ? "Save Changes"
                      : "Add Stop to Route"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Interactive Map Pinpoint Picker Modal */}
      {stopForm && showPinPicker && (
        <MapPinPickerModal
          stopName={stopForm.name}
          initialLat={
            stopForm.latStr.trim() && Number.isFinite(Number(stopForm.latStr))
              ? Number(stopForm.latStr)
              : undefined
          }
          initialLng={
            stopForm.lngStr.trim() && Number.isFinite(Number(stopForm.lngStr))
              ? Number(stopForm.lngStr)
              : undefined
          }
          existingStops={sortedStops}
          onClose={() => setShowPinPicker(false)}
          onConfirm={(lat, lng) => {
            setStopForm({
              ...stopForm,
              latStr: lat.toFixed(5),
              lngStr: lng.toFixed(5),
            });
            setGeoError(null);
            setGeoStatus(`Pinpointed on map (${lat.toFixed(5)}, ${lng.toFixed(5)})`);
            setShowPinPicker(false);
          }}
        />
      )}
    </div>
  );
}
