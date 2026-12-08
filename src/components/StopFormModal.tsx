"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Crosshair, Loader2, LocateFixed, X } from "lucide-react";
import { geocodeStopClient } from "@/lib/geocoding";
import type { TripAction } from "@/lib/mutations";
import type { RouteStop, TripMember } from "@/lib/types";

const MapPinPickerModal = dynamic(() => import("./MapPinPickerModal"), {
  ssr: false,
});

export interface StopFormState {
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

interface StopFormModalProps {
  initialForm: StopFormState;
  sortedStops: RouteStop[];
  activeMember: TripMember;
  busy: boolean;
  onClose: () => void;
  onAction: (action: TripAction) => Promise<void>;
}

export default function StopFormModal({
  initialForm,
  sortedStops,
  activeMember,
  busy,
  onClose,
  onAction,
}: StopFormModalProps) {
  const [form, setForm] = useState<StopFormState>(initialForm);
  const [geocoding, setGeocoding] = useState(false);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [showPinPicker, setShowPinPicker] = useState(false);

  const handleAutoLocate = async () => {
    if (!form.name.trim()) {
      setGeoError("Enter a city or stop name first.");
      return;
    }
    setGeoError(null);
    setGeoStatus(null);
    setGeocoding(true);
    try {
      const result = await geocodeStopClient(form.name);
      if (!result) {
        setGeoError(
          `Could not auto-locate "${form.name}". You can enter latitude & longitude manually or click "Pin on Map".`
        );
        return;
      }
      setForm((prev) => ({
        ...prev,
        latStr: String(result.lat),
        lngStr: String(result.lng),
        regionalName: prev.regionalName.trim() || result.regionalName || "",
      }));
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setGeoError(null);

    let lat: number | undefined;
    let lng: number | undefined;
    let regionalName = form.regionalName.trim() || undefined;

    const hasLatInput = form.latStr.trim().length > 0;
    const hasLngInput = form.lngStr.trim().length > 0;

    if (hasLatInput || hasLngInput) {
      const parsedLat = Number.parseFloat(form.latStr);
      const parsedLng = Number.parseFloat(form.lngStr);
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
      setGeocoding(true);
      try {
        const result = await geocodeStopClient(form.name);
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

    if (form.mode === "insert") {
      await onAction({
        type: "INSERT_STOP",
        actorId: activeMember.id,
        payload: {
          insertIndex: form.insertIndex,
          name: form.name,
          regionalName,
          lat,
          lng,
          arrivalAt: form.arrivalAt,
          departureAt: form.departureAt,
          durationLabel: form.durationLabel,
          notes: form.notes,
        },
      });
    } else if (form.stopId) {
      await onAction({
        type: "UPDATE_STOP",
        actorId: activeMember.id,
        payload: {
          stopId: form.stopId,
          name: form.name,
          regionalName: regionalName ?? "",
          lat,
          lng,
          arrivalAt: form.arrivalAt,
          departureAt: form.departureAt,
          durationLabel: form.durationLabel,
          notes: form.notes,
        },
      });
    }
    onClose();
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
        <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                {form.mode === "edit"
                  ? "Edit Route Stop"
                  : form.insertIndex < sortedStops.length
                    ? `Insert Stop Between #${form.insertIndex} & #${form.insertIndex + 1}`
                    : "Add New Route Stop"}
              </h3>
              <p className="text-xs text-slate-500">
                Any city worldwide (e.g. Berlin, Tokyo, Jaipur) is auto-geocoded on save, or pin it directly on the map.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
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
                  value={form.name}
                  onChange={(e) => {
                    setGeoStatus(null);
                    setForm({ ...form, name: e.target.value });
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
                  value={form.regionalName}
                  onChange={(e) =>
                    setForm({ ...form, regionalName: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500"
                />
              </div>
            </div>

            {/* Optional Map Coordinates + Auto-Locate + Pin on Map */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-700">
                  Map Coordinates (Optional — Auto-Geocoded)
                </span>
                <button
                  type="button"
                  disabled={geocoding || !form.name.trim()}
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
                    value={form.latStr}
                    onChange={(e) => setForm({ ...form, latStr: e.target.value })}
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
                    value={form.lngStr}
                    onChange={(e) => setForm({ ...form, lngStr: e.target.value })}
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
                  value={form.arrivalAt}
                  onChange={(e) => setForm({ ...form, arrivalAt: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-brand-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Planned Departure
                </label>
                <input
                  type="datetime-local"
                  value={form.departureAt}
                  onChange={(e) =>
                    setForm({ ...form, departureAt: e.target.value })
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
                value={form.durationLabel}
                onChange={(e) =>
                  setForm({ ...form, durationLabel: e.target.value })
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
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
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
                  : form.mode === "edit"
                    ? "Save Changes"
                    : "Add Stop to Route"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {showPinPicker && (
        <MapPinPickerModal
          stopName={form.name}
          initialLat={
            form.latStr.trim() && Number.isFinite(Number(form.latStr))
              ? Number(form.latStr)
              : undefined
          }
          initialLng={
            form.lngStr.trim() && Number.isFinite(Number(form.lngStr))
              ? Number(form.lngStr)
              : undefined
          }
          existingStops={sortedStops}
          onClose={() => setShowPinPicker(false)}
          onConfirm={(lat, lng) => {
            setForm((prev) => ({
              ...prev,
              latStr: lat.toFixed(5),
              lngStr: lng.toFixed(5),
            }));
            setGeoError(null);
            setGeoStatus(`Pinpointed on map (${lat.toFixed(5)}, ${lng.toFixed(5)})`);
            setShowPinPicker(false);
          }}
        />
      )}
    </>
  );
}
