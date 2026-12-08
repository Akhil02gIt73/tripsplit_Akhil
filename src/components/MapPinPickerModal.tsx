"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Crosshair, Layers, Minus, Plus, X } from "lucide-react";
import type { RouteStop } from "@/lib/types";
import { lookupCityGuide } from "@/lib/travelGuide";
import "leaflet/dist/leaflet.css";

interface MapPinPickerModalProps {
  stopName: string;
  initialLat?: number;
  initialLng?: number;
  existingStops: RouteStop[];
  onConfirm: (lat: number, lng: number) => void;
  onClose: () => void;
}

type PickerMapStyle = "osm" | "topo";

const PICKER_STYLES: Record<
  PickerMapStyle,
  { label: string; url: string; attribution: string }
> = {
  osm: {
    label: "Street",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenStreetMap contributors",
  },
  topo: {
    label: "Terrain",
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenStreetMap contributors, SRTM | &copy; OpenTopoMap",
  },
};

export default function MapPinPickerModal({
  stopName,
  initialLat,
  initialLng,
  existingStops,
  onConfirm,
  onClose,
}: MapPinPickerModalProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const tileLayerRef = useRef<import("leaflet").TileLayer | null>(null);
  const markerRef = useRef<import("leaflet").Marker | null>(null);

  const [picked, setPicked] = useState<[number, number] | null>(
    typeof initialLat === "number" && typeof initialLng === "number"
      ? [initialLat, initialLng]
      : null
  );
  const [mapStyle, setMapStyle] = useState<PickerMapStyle>("osm");
  const [zoomLevel, setZoomLevel] = useState(5);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let active = true;

    async function initMap() {
      if (!containerRef.current || mapRef.current) return;
      const L = (await import("leaflet")).default;
      if (!active || !containerRef.current) return;

      // Center on existing initial coords, or first mapped trip stop, or world/India center
      let startCenter: [number, number] = [26.4, 75.1];
      let startZoom = 5;
      const existingPoints: [number, number][] = [];

      for (const s of existingStops) {
        const g = lookupCityGuide(s.name);
        const lat = s.lat ?? g?.lat;
        const lng = s.lng ?? g?.lng;
        if (typeof lat === "number" && typeof lng === "number") {
          existingPoints.push([lat, lng]);
        }
      }

      if (typeof initialLat === "number" && typeof initialLng === "number") {
        startCenter = [initialLat, initialLng];
        startZoom = 10;
      } else if (existingPoints.length > 0) {
        startCenter = existingPoints[existingPoints.length - 1];
        startZoom = 5;
      }

      const map = L.map(containerRef.current, {
        zoomControl: false,
        scrollWheelZoom: true,
        minZoom: 2,
        maxZoom: 17,
      }).setView(startCenter, startZoom);

      mapRef.current = map;
      setZoomLevel(startZoom);

      const style = PICKER_STYLES[mapStyle];
      tileLayerRef.current = L.tileLayer(style.url, {
        attribution: style.attribution,
        maxZoom: 18,
        crossOrigin: true,
      }).addTo(map);

      L.control
        .scale({ metric: true, imperial: true, position: "bottomleft", maxWidth: 140 })
        .addTo(map);

      // Subtle reference pins for existing trip stops so the user has geographic context
      existingStops.forEach((s, idx) => {
        const g = lookupCityGuide(s.name);
        const lat = s.lat ?? g?.lat;
        const lng = s.lng ?? g?.lng;
        if (typeof lat !== "number" || typeof lng !== "number") return;
        const refIcon = L.divIcon({
          className: "tripsplit-pin",
          html: `<div style="display:flex;align-items:center;gap:4px;transform:translate(-10px,-10px);opacity:0.78;">
            <div style="width:20px;height:20px;border-radius:999px;background:#334155;color:#fff;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;border:2px solid #fff;">${idx + 1}</div>
            <div style="background:rgba(255,255,255,0.92);color:#334155;font-size:10px;font-weight:600;padding:1px 5px;border-radius:5px;border:1px solid #cbd5e1;white-space:nowrap;">${s.name}</div>
          </div>`,
          iconSize: [20, 20],
        });
        L.marker([lat, lng], { icon: refIcon, interactive: false }).addTo(map);
      });

      const makePinIcon = () =>
        L.divIcon({
          className: "tripsplit-pin",
          html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-16px,-34px);">
            <div style="background:#1a5fec;color:#fff;font-size:11px;font-weight:800;padding:3px 9px;border-radius:999px;white-space:nowrap;border:2px solid #fff;box-shadow:0 4px 12px rgba(26,95,236,0.45);">${stopName.trim() || "Selected Stop"}</div>
            <div style="width:14px;height:14px;border-radius:999px;background:#ef4444;border:2.5px solid #fff;box-shadow:0 2px 8px rgba(15,23,42,0.4);margin-top:2px;"></div>
          </div>`,
          iconSize: [32, 36],
        });

      const placeMarker = (lat: number, lng: number) => {
        const roundedLat = Number(lat.toFixed(5));
        const roundedLng = Number(lng.toFixed(5));
        setPicked([roundedLat, roundedLng]);

        if (markerRef.current) {
          markerRef.current.setLatLng([roundedLat, roundedLng]);
        } else {
          const m = L.marker([roundedLat, roundedLng], {
            icon: makePinIcon(),
            draggable: true,
          }).addTo(map);
          m.on("dragend", () => {
            const pos = m.getLatLng();
            setPicked([Number(pos.lat.toFixed(5)), Number(pos.lng.toFixed(5))]);
          });
          markerRef.current = m;
        }
      };

      if (typeof initialLat === "number" && typeof initialLng === "number") {
        placeMarker(initialLat, initialLng);
      } else if (existingPoints.length >= 2) {
        map.fitBounds(L.latLngBounds(existingPoints), { padding: [50, 50], maxZoom: 9 });
        setZoomLevel(map.getZoom());
      }

      map.on("click", (ev: import("leaflet").LeafletMouseEvent) => {
        placeMarker(ev.latlng.lat, ev.latlng.lng);
      });

      map.on("zoomend", () => {
        setZoomLevel(map.getZoom());
      });

      requestAnimationFrame(() => map.invalidateSize({ animate: false }));
      setTimeout(() => map.invalidateSize({ animate: false }), 120);
    }

    initMap();

    return () => {
      active = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
        tileLayerRef.current = null;
      }
    };
    // Initialize once on mount; style changes handled in separate effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    let active = true;
    import("leaflet").then(({ default: L }) => {
      if (!active || !mapRef.current) return;
      if (tileLayerRef.current) tileLayerRef.current.remove();
      const style = PICKER_STYLES[mapStyle];
      tileLayerRef.current = L.tileLayer(style.url, {
        attribution: style.attribution,
        maxZoom: 18,
        crossOrigin: true,
      }).addTo(mapRef.current);
      tileLayerRef.current.bringToBack();
    });
    return () => {
      active = false;
    };
  }, [mapStyle]);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/65 p-3 backdrop-blur-sm sm:p-6">
      <div className="flex h-[84vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
              <Crosshair className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 sm:text-base">
                Pinpoint Location on Map
                {stopName.trim() ? ` — ${stopName.trim()}` : ""}
              </h3>
              <p className="text-xs text-slate-500">
                Click anywhere on the map (or drag the pin) to set exact coordinates without typing.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5">
              <Layers className="h-3.5 w-3.5 text-slate-500" />
              <select
                aria-label="Pin picker map style"
                value={mapStyle}
                onChange={(e) => setMapStyle(e.target.value as PickerMapStyle)}
                className="bg-transparent text-xs font-bold text-slate-700 outline-none"
              >
                {(Object.keys(PICKER_STYLES) as PickerMapStyle[]).map((id) => (
                  <option key={id} value={id}>
                    {PICKER_STYLES[id].label}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Interactive Crosshair Map */}
        <div className="relative min-h-0 flex-1">
          <div
            ref={containerRef}
            className="absolute inset-0 h-full w-full cursor-crosshair bg-slate-200"
          />

          {/* Compact Zoom Controls */}
          <div className="absolute right-3 top-3 z-[400] flex flex-col items-center gap-1 rounded-2xl border border-slate-200 bg-white/95 p-1.5 shadow-md backdrop-blur">
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => mapRef.current?.zoomIn()}
              className="dock-btn flex h-7 w-7 items-center justify-center rounded-lg bg-slate-50 text-slate-700 hover:bg-brand-50 hover:text-brand-700"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono text-[10px] font-bold text-slate-500">
              {zoomLevel}x
            </span>
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => mapRef.current?.zoomOut()}
              className="dock-btn flex h-7 w-7 items-center justify-center rounded-lg bg-slate-50 text-slate-700 hover:bg-brand-50 hover:text-brand-700"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Footer with Live Coordinates & Confirm Button */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
          <div className="text-xs">
            {picked ? (
              <span className="inline-flex items-center gap-2 font-mono font-bold text-slate-900">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                Lat: {picked[0].toFixed(5)} · Lng: {picked[1].toFixed(5)}
              </span>
            ) : (
              <span className="font-medium text-slate-500">
                Move your cursor over the map and click to drop a pin…
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!picked}
              onClick={() => picked && onConfirm(picked[0], picked[1])}
              className="dock-btn inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-700 disabled:opacity-45"
            >
              <Check className="h-3.5 w-3.5" />
              Use Pinpointed Location
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
