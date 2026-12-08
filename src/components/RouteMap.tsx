"use client";

import { useEffect, useRef } from "react";
import type { RouteLeg, RouteStop } from "@/lib/types";
import { TRAVEL_MODE_META } from "@/lib/route";
import { lookupCityGuide } from "@/lib/travelGuide";
import "leaflet/dist/leaflet.css";

interface RouteMapProps {
  stops: RouteStop[];
  legs: RouteLeg[];
  selectedStopId?: string | null;
  onSelectStop?: (stopId: string) => void;
}

export default function RouteMap({
  stops,
  legs,
  selectedStopId,
  onSelectStop,
}: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const layerGroupRef = useRef<import("leaflet").LayerGroup | null>(null);

  useEffect(() => {
    let active = true;

    async function renderMap() {
      if (!containerRef.current) return;
      const L = (await import("leaflet")).default;
      if (!active || !containerRef.current) return;

      if (!mapRef.current) {
        mapRef.current = L.map(containerRef.current, {
          zoomControl: true,
          scrollWheelZoom: false,
        }).setView([26.4, 75.1], 6);

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap contributors",
          maxZoom: 18,
        }).addTo(mapRef.current);

        layerGroupRef.current = L.layerGroup().addTo(mapRef.current);
      }

      const map = mapRef.current;
      const group = layerGroupRef.current!;
      group.clearLayers();

      const sortedStops = [...stops].sort((a, b) => a.order - b.order);
      const stopCoords = new Map<string, [number, number]>();

      for (const s of sortedStops) {
        const guide = lookupCityGuide(s.name);
        const lat = s.lat ?? guide?.lat;
        const lng = s.lng ?? guide?.lng;
        if (typeof lat === "number" && typeof lng === "number") {
          stopCoords.set(s.id, [lat, lng]);
        }
      }

      // Draw legs first so stop pins sit on top
      for (const leg of legs) {
        const p1 = stopCoords.get(leg.fromStopId);
        const p2 = stopCoords.get(leg.toStopId);
        if (!p1 || !p2) continue;
        const meta = TRAVEL_MODE_META[leg.mode];

        const line = L.polyline([p1, p2], {
          color: meta.color,
          weight: 4,
          opacity: 0.9,
          dashArray: meta.dashArray,
        }).addTo(group);

        const midLat = (p1[0] + p2[0]) / 2;
        const midLng = (p1[1] + p2[1]) / 2;

        // Only place an inline mid-leg badge if stops are far enough apart to avoid label crowding
        const showMidBadge = !leg.distanceKm || leg.distanceKm >= 40;
        if (showMidBadge) {
          const badge = L.divIcon({
            className: "tripsplit-pin",
            html: `<div style="background:${meta.color};color:#fff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;white-space:nowrap;box-shadow:0 2px 6px rgba(15,23,42,0.25);border:1.5px solid #fff;transform:translate(-50%,-50%);">${meta.shortLabel}${leg.estimatedDuration ? ` · ${leg.estimatedDuration}` : ""}</div>`,
            iconSize: [0, 0],
          });
          L.marker([midLat, midLng], { icon: badge, interactive: false }).addTo(group);
        }

        line.bindTooltip(
          `${meta.label}${leg.distanceKm ? ` (~${leg.distanceKm} km)` : ""}${leg.estimatedDuration ? ` · ${leg.estimatedDuration}` : ""}`,
          { sticky: true }
        );
      }

      // Draw numbered stop pins (stagger label side if very close to the previous stop)
      const allPoints: [number, number][] = [];
      let prevCoords: [number, number] | null = null;
      sortedStops.forEach((stop, idx) => {
        const coords = stopCoords.get(stop.id);
        if (!coords) return;
        allPoints.push(coords);

        const isVeryCloseToPrev =
          prevCoords !== null &&
          Math.hypot(coords[0] - prevCoords[0], coords[1] - prevCoords[1]) < 0.25;
        prevCoords = coords;

        const isOrigin = idx === 0;
        const isDest = idx === sortedStops.length - 1;
        const isSelected = stop.id === selectedStopId;
        const bg = isOrigin
          ? "#16a34a"
          : isDest
            ? "#ea580c"
            : isSelected
              ? "#1a5fec"
              : "#0f172a";

        const labelHtml = isVeryCloseToPrev
          ? `<div style="display:flex;flex-direction:row-reverse;align-items:center;gap:4px;transform:translate(calc(-100% + 14px),-14px);">
              <div style="width:28px;height:28px;border-radius:999px;background:${bg};color:#fff;font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center;border:2.5px solid #fff;box-shadow:0 3px 10px rgba(15,23,42,0.3);flex-shrink:0;">${idx + 1}</div>
              <div style="background:#fff;color:#0f172a;font-size:11px;font-weight:700;padding:2px 7px;border-radius:6px;border:1px solid #e2e8f0;box-shadow:0 2px 6px rgba(15,23,42,0.12);white-space:nowrap;">${stop.name}</div>
            </div>`
          : `<div style="display:flex;align-items:center;gap:4px;transform:translate(-14px,-14px);">
              <div style="width:28px;height:28px;border-radius:999px;background:${bg};color:#fff;font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center;border:2.5px solid #fff;box-shadow:0 3px 10px rgba(15,23,42,0.3);flex-shrink:0;">${idx + 1}</div>
              <div style="background:#fff;color:#0f172a;font-size:11px;font-weight:700;padding:2px 7px;border-radius:6px;border:1px solid #e2e8f0;box-shadow:0 2px 6px rgba(15,23,42,0.12);white-space:nowrap;">${stop.name}</div>
            </div>`;

        const icon = L.divIcon({
          className: "tripsplit-pin",
          html: labelHtml,
          iconSize: [28, 28],
        });

        const marker = L.marker(coords, { icon }).addTo(group);
        marker.bindPopup(
          `<div style="min-width:150px;">
            <strong style="font-size:13px;">#${idx + 1} ${stop.name}</strong>
            <div style="font-size:11px;color:#475569;margin-top:2px;">${stop.durationLabel || "Stop"}</div>
            ${stop.notes ? `<div style="font-size:11px;color:#334155;margin-top:4px;">${stop.notes}</div>` : ""}
          </div>`
        );
        marker.on("click", () => onSelectStop?.(stop.id));
      });

      if (allPoints.length >= 2) {
        const bounds = L.latLngBounds(allPoints);
        map.fitBounds(bounds, { padding: [44, 44], maxZoom: 11 });
      } else if (allPoints.length === 1) {
        map.setView(allPoints[0], 9);
      }
    }

    renderMap();

    return () => {
      active = false;
    };
  }, [stops, legs, selectedStopId, onSelectStop]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  const mappedCount = stops.filter(
    (s) =>
      (typeof s.lat === "number" && typeof s.lng === "number") ||
      Boolean(lookupCityGuide(s.name))
  ).length;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Interactive Route Map</h3>
          <p className="text-xs text-slate-500">
            {mappedCount} of {stops.length} stops geocoded · Color-coded by travel mode
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
          <span className="inline-flex items-center gap-1 text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-600" /> Origin
          </span>
          <span className="inline-flex items-center gap-1 text-slate-700">
            <span className="h-2 w-2 rounded-full bg-slate-900" /> Stop
          </span>
          <span className="inline-flex items-center gap-1 text-orange-700">
            <span className="h-2 w-2 rounded-full bg-orange-600" /> Destination
          </span>
        </div>
      </div>

      <div ref={containerRef} className="h-[360px] w-full bg-slate-100 lg:h-[460px]" />

      {mappedCount === 0 && (
        <div className="absolute inset-x-4 bottom-4 rounded-xl bg-white/95 p-3 text-xs text-slate-600 shadow-md backdrop-blur">
          Add recognized cities (e.g. Delhi, Jaipur, Udaipur, Goa, Manali, Mumbai, Paris, Tokyo) or custom coordinates when editing a stop to plot them on the map.
        </div>
      )}
    </div>
  );
}
