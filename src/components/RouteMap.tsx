"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Expand, Layers, Maximize2, Minimize2, Minus, Plus, X } from "lucide-react";
import type { RouteLeg, RouteStop } from "@/lib/types";
import { TRAVEL_MODE_META } from "@/lib/route";
import { lookupCityGuide, resolveStopBilingual } from "@/lib/travelGuide";
import { geocodeStopClient } from "@/lib/geocoding";
import "leaflet/dist/leaflet.css";

interface RouteMapProps {
  stops: RouteStop[];
  legs: RouteLeg[];
  selectedStopId?: string | null;
  onSelectStop?: (stopId: string) => void;
  onBackToRoute?: () => void;
  onFullscreenChange?: (isFullscreen: boolean) => void;
}

type MapStyleId = "osm" | "topo";

const MAP_STYLES: Record<
  MapStyleId,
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

const MIN_ZOOM = 2;
const MAX_ZOOM = 16;

export default function RouteMap({
  stops,
  legs,
  selectedStopId,
  onSelectStop,
  onBackToRoute,
  onFullscreenChange,
}: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const tileLayerRef = useRef<import("leaflet").TileLayer | null>(null);
  const layerGroupRef = useRef<import("leaflet").LayerGroup | null>(null);
  const boundsRef = useRef<[number, number][]>([]);
  const [zoomLevel, setZoomLevel] = useState(6);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mapStyle, setMapStyle] = useState<MapStyleId>("osm");
  const [resolvedCoords, setResolvedCoords] = useState<
    Record<string, [number, number]>
  >({});

  // Handle Escape key, body scroll lock, parent z-index sync, and Leaflet tile resize on fullscreen toggle
  useEffect(() => {
    onFullscreenChange?.(isFullscreen);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFullscreen) {
        setIsFullscreen(false);
      }
    };

    if (isFullscreen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    } else {
      document.body.style.overflow = "";
    }

    // Force Leaflet to recalculate container dimensions after CSS layout transition
    const raf = requestAnimationFrame(() => {
      mapRef.current?.invalidateSize({ animate: false });
    });
    const timer = setTimeout(() => {
      const map = mapRef.current;
      if (!map) return;
      map.invalidateSize({ animate: false });
      if (boundsRef.current.length >= 2) {
        import("leaflet").then(({ default: L }) => {
          if (mapRef.current && boundsRef.current.length >= 2) {
            mapRef.current.fitBounds(L.latLngBounds(boundsRef.current), {
              paddingTopLeft: [48, 48],
              paddingBottomRight: [96, 48],
              maxZoom: isFullscreen ? 12 : 11,
            });
          }
        });
      }
    }, 120);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [isFullscreen, onFullscreenChange]);

  // Auto-geocode any stop lacking explicit lat/lng and not in CITY_DIRECTORY
  useEffect(() => {
    let cancelled = false;
    const missing = stops.filter(
      (s) =>
        (typeof s.lat !== "number" || typeof s.lng !== "number") &&
        !lookupCityGuide(s.name) &&
        !resolvedCoords[s.id]
    );
    if (missing.length === 0) return;

    Promise.all(
      missing.map(async (s): Promise<[string, [number, number]] | null> => {
        const res = await geocodeStopClient(s.name);
        return res ? [s.id, [res.lat, res.lng]] : null;
      })
    ).then((results) => {
      if (cancelled) return;
      const additions: Record<string, [number, number]> = {};
      for (const item of results) {
        if (item) additions[item[0]] = item[1];
      }
      if (Object.keys(additions).length > 0) {
        setResolvedCoords((prev) => ({ ...prev, ...additions }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [stops, resolvedCoords]);

  useEffect(() => {
    let active = true;

    async function renderMap() {
      if (!containerRef.current) return;
      const L = (await import("leaflet")).default;
      if (!active || !containerRef.current) return;

      if (!mapRef.current) {
        mapRef.current = L.map(containerRef.current, {
          zoomControl: false, // Replaced by our crisp custom zoom scale slider + buttons
          scrollWheelZoom: true,
          minZoom: MIN_ZOOM,
          maxZoom: MAX_ZOOM,
        }).setView([26.4, 75.1], 6);

        const style = MAP_STYLES[mapStyle];
        tileLayerRef.current = L.tileLayer(style.url, {
          attribution: style.attribution,
          maxZoom: 18,
          crossOrigin: true,
        }).addTo(mapRef.current);

        // Real metric + imperial distance scale bar on the map
        L.control
          .scale({ metric: true, imperial: true, position: "bottomleft", maxWidth: 140 })
          .addTo(mapRef.current);

        mapRef.current.on("zoomend", () => {
          if (mapRef.current) {
            setZoomLevel(mapRef.current.getZoom());
          }
        });

        layerGroupRef.current = L.layerGroup().addTo(mapRef.current);
      }

      const map = mapRef.current;
      const group = layerGroupRef.current!;
      group.clearLayers();

      const sortedStops = [...stops].sort((a, b) => a.order - b.order);
      const stopCoords = new Map<string, [number, number]>();

      for (const s of sortedStops) {
        const guide = lookupCityGuide(s.name);
        const fallback = resolvedCoords[s.id];
        const lat = s.lat ?? guide?.lat ?? fallback?.[0];
        const lng = s.lng ?? guide?.lng ?? fallback?.[1];
        if (typeof lat === "number" && typeof lng === "number") {
          stopCoords.set(s.id, [lat, lng]);
        }
      }

      // Draw travel legs first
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

      // Draw numbered bilingual stop pins with anti-overlap staggering
      const allPoints: [number, number][] = [];
      let prevCoords: [number, number] | null = null;
      sortedStops.forEach((stop, idx) => {
        const coords = stopCoords.get(stop.id);
        if (!coords) return;
        allPoints.push(coords);

        const bilingual = resolveStopBilingual(stop);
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

        const labelText = bilingual.regionalName
          ? `${bilingual.englishName} <span style="color:#64748b;font-weight:600;">· ${bilingual.regionalName}</span>`
          : bilingual.englishName;

        const labelHtml = isVeryCloseToPrev
          ? `<div style="display:flex;flex-direction:row-reverse;align-items:center;gap:4px;transform:translate(calc(-100% + 14px),-14px);">
              <div style="width:28px;height:28px;border-radius:999px;background:${bg};color:#fff;font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center;border:2.5px solid #fff;box-shadow:0 3px 10px rgba(15,23,42,0.3);flex-shrink:0;">${idx + 1}</div>
              <div style="background:#fff;color:#0f172a;font-size:11px;font-weight:700;padding:2px 7px;border-radius:6px;border:1px solid #e2e8f0;box-shadow:0 2px 6px rgba(15,23,42,0.12);white-space:nowrap;">${labelText}</div>
            </div>`
          : `<div style="display:flex;align-items:center;gap:4px;transform:translate(-14px,-14px);">
              <div style="width:28px;height:28px;border-radius:999px;background:${bg};color:#fff;font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center;border:2.5px solid #fff;box-shadow:0 3px 10px rgba(15,23,42,0.3);flex-shrink:0;">${idx + 1}</div>
              <div style="background:#fff;color:#0f172a;font-size:11px;font-weight:700;padding:2px 7px;border-radius:6px;border:1px solid #e2e8f0;box-shadow:0 2px 6px rgba(15,23,42,0.12);white-space:nowrap;">${labelText}</div>
            </div>`;

        const icon = L.divIcon({
          className: "tripsplit-pin",
          html: labelHtml,
          iconSize: [28, 28],
        });

        const marker = L.marker(coords, { icon }).addTo(group);
        marker.bindPopup(
          `<div style="min-width:165px;">
            <strong style="font-size:13px;">#${idx + 1} ${bilingual.englishName}</strong>
            ${bilingual.regionalName ? `<div style="font-size:11px;color:#1a5fec;font-weight:600;">${bilingual.regionalName}${bilingual.languageLabel ? ` (${bilingual.languageLabel})` : ""}</div>` : ""}
            <div style="font-size:11px;color:#475569;margin-top:2px;">${stop.durationLabel || "Stop"}</div>
            ${stop.notes ? `<div style="font-size:11px;color:#334155;margin-top:4px;">${stop.notes}</div>` : ""}
          </div>`
        );
        marker.on("click", () => onSelectStop?.(stop.id));
      });

      boundsRef.current = allPoints;
      if (allPoints.length >= 2) {
        const bounds = L.latLngBounds(allPoints);
        map.fitBounds(bounds, {
          paddingTopLeft: [36, 44],
          paddingBottomRight: [96, 44],
          maxZoom: 11,
        });
        setZoomLevel(map.getZoom());
      } else if (allPoints.length === 1) {
        map.setView(allPoints[0], 9);
        setZoomLevel(9);
      }
    }

    renderMap();

    return () => {
      active = false;
    };
  }, [stops, legs, selectedStopId, onSelectStop, resolvedCoords]);

  // Swap tile layer cleanly whenever the user switches map background style
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    let active = true;
    import("leaflet").then(({ default: L }) => {
      if (!active || !mapRef.current) return;
      if (tileLayerRef.current) {
        tileLayerRef.current.remove();
      }
      const style = MAP_STYLES[mapStyle];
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

  // Keep Leaflet tiles synced with any container resize (fullscreen, sidebar, mobile rotation)
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      mapRef.current?.invalidateSize({ animate: false });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  const handleSetZoom = (next: number) => {
    const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, next));
    setZoomLevel(clamped);
    mapRef.current?.setZoom(clamped);
  };

  const handleFitRoute = async () => {
    const map = mapRef.current;
    if (!map || boundsRef.current.length === 0) return;
    const L = (await import("leaflet")).default;
    if (boundsRef.current.length >= 2) {
      map.fitBounds(L.latLngBounds(boundsRef.current), { padding: [46, 46], maxZoom: 11 });
    } else {
      map.setView(boundsRef.current[0], 9);
    }
  };

  const mappedCount = stops.filter(
    (s) =>
      (typeof s.lat === "number" && typeof s.lng === "number") ||
      Boolean(lookupCityGuide(s.name)) ||
      Boolean(resolvedCoords[s.id])
  ).length;

  const sortedStopsForBar = [...stops].sort((a, b) => a.order - b.order);

  const handleFocusStop = (stop: RouteStop) => {
    const guide = lookupCityGuide(stop.name);
    const fallback = resolvedCoords[stop.id];
    const lat = stop.lat ?? guide?.lat ?? fallback?.[0];
    const lng = stop.lng ?? guide?.lng ?? fallback?.[1];
    if (typeof lat === "number" && typeof lng === "number" && mapRef.current) {
      mapRef.current.flyTo([lat, lng], Math.max(mapRef.current.getZoom(), 9), {
        duration: 0.6,
      });
    }
    onSelectStop?.(stop.id);
  };

  return (
    <div
      className={
        isFullscreen
          ? "fixed inset-0 z-50 flex flex-col bg-white"
          : "relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
        <div className="flex items-center gap-2.5">
          {isFullscreen && (
            <button
              type="button"
              onClick={() => {
                setIsFullscreen(false);
                onBackToRoute?.();
              }}
              className="dock-btn inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Route &amp; Map
            </button>
          )}
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Interactive Route Map{isFullscreen ? " — Fullscreen Planner" : ""}
            </h3>
            <p className="text-xs text-slate-500">
              {mappedCount} of {stops.length} stops · Bilingual labels &amp; live distance scale
            </p>
          </div>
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
          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1">
            <Layers className="h-3 w-3 text-slate-500" />
            <select
              aria-label="Map background style"
              value={mapStyle}
              onChange={(e) => setMapStyle(e.target.value as MapStyleId)}
              className="bg-transparent text-[11px] font-bold text-slate-700 outline-none"
            >
              {(Object.keys(MAP_STYLES) as MapStyleId[]).map((id) => (
                <option key={id} value={id}>
                  {MAP_STYLES[id].label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setIsFullscreen((prev) => !prev)}
            title={isFullscreen ? "Exit fullscreen (Esc)" : "Expand map to fullscreen"}
            className="dock-btn inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                Exit Fullscreen
              </>
            ) : (
              <>
                <Expand className="h-3.5 w-3.5" />
                Fullscreen
              </>
            )}
          </button>
        </div>
      </div>

      <div className={isFullscreen ? "relative min-h-0 flex-1" : "relative h-[360px] lg:h-[460px]"}>
        <div
          ref={containerRef}
          className="absolute inset-0 h-full w-full bg-slate-200"
        />

        {/* Interactive Zoom Scale Control (Zoom Out, Continuous Scale Slider, Zoom In, Fit Route, Fullscreen) */}
        <div className="absolute right-3 top-3 z-[400] flex flex-col items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-white/95 p-1.5 shadow-md backdrop-blur">
          <button
            type="button"
            aria-label="Zoom in"
            title="Zoom in"
            onClick={() => handleSetZoom(zoomLevel + 1)}
            disabled={zoomLevel >= MAX_ZOOM}
            className="dock-btn flex h-7 w-7 items-center justify-center rounded-lg bg-slate-50 text-slate-700 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-35"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>

          <div className="flex h-24 items-center justify-center py-1">
            <input
              type="range"
              aria-label="Map zoom scale"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={1}
              value={zoomLevel}
              onChange={(e) => handleSetZoom(Number(e.target.value))}
              className="h-1.5 w-20 -rotate-90 cursor-pointer accent-brand-600"
            />
          </div>

          <button
            type="button"
            aria-label="Zoom out"
            title="Zoom out"
            onClick={() => handleSetZoom(zoomLevel - 1)}
            disabled={zoomLevel <= MIN_ZOOM}
            className="dock-btn flex h-7 w-7 items-center justify-center rounded-lg bg-slate-50 text-slate-700 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-35"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>

          <div className="w-full border-t border-slate-100 pt-1 text-center font-mono text-[10px] font-bold text-slate-600">
            {zoomLevel}x
          </div>

          <button
            type="button"
            aria-label="Fit entire route"
            title="Reset zoom to fit route"
            onClick={handleFitRoute}
            className="dock-btn flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-700 hover:bg-brand-600 hover:text-white"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            aria-label={isFullscreen ? "Exit fullscreen" : "Expand fullscreen"}
            title={isFullscreen ? "Exit fullscreen (Esc)" : "Expand to fullscreen"}
            onClick={() => setIsFullscreen((prev) => !prev)}
            className="dock-btn flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-700 hover:bg-brand-600 hover:text-white"
          >
            {isFullscreen ? (
              <X className="h-3.5 w-3.5" />
            ) : (
              <Expand className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {/* Lower-left Back to Route & Map Button in Fullscreen Mode */}
        {isFullscreen && (
          <button
            type="button"
            onClick={() => {
              setIsFullscreen(false);
              onBackToRoute?.();
            }}
            className="dock-btn absolute bottom-14 left-4 z-[500] inline-flex items-center gap-2 rounded-2xl border border-slate-700/80 bg-slate-900/95 px-4 py-2.5 text-xs font-bold text-white shadow-xl backdrop-blur hover:border-brand-500 hover:bg-brand-600"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Route &amp; Map
          </button>
        )}

        {/* Fullscreen Quick-Jump Stop Bar along bottom center */}
        {isFullscreen && sortedStopsForBar.length > 0 && (
          <div className="absolute bottom-4 left-1/2 z-[400] flex max-w-[90vw] -translate-x-1/2 items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200/90 bg-white/95 px-3 py-2 shadow-lg backdrop-blur">
            <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Jump to stop:
            </span>
            {sortedStopsForBar.map((s, idx) => {
              const bi = resolveStopBilingual(s);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleFocusStop(s)}
                  className={`dock-btn inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold ${
                    selectedStopId === s.id
                      ? "border-brand-500 bg-brand-600 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-white"
                  }`}
                >
                  <span className="font-mono text-[10px] opacity-80">#{idx + 1}</span>
                  <span>{bi.combinedLabel}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {mappedCount === 0 && (
        <div className="absolute inset-x-4 bottom-4 rounded-xl bg-white/95 p-3 text-xs text-slate-600 shadow-md backdrop-blur">
          Add recognized domestic or international cities (e.g. Delhi, Jaipur, Bengaluru, Goa, Berlin, Tokyo, Dubai) to plot them on the map.
        </div>
      )}
    </div>
  );
}
