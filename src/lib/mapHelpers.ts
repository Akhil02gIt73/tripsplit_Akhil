import type { RouteStop } from "./types";

/**
 * Escape HTML special characters before interpolating user-entered strings
 * into Leaflet marker/popup HTML.
 */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Build HTML for a travel-mode badge placed at the midpoint of a route leg.
 */
export function buildLegBadgeHtml(
  color: string,
  shortLabel: string,
  estimatedDuration?: string
): string {
  const label = escapeHtml(shortLabel);
  const duration = estimatedDuration ? ` · ${escapeHtml(estimatedDuration)}` : "";
  return `<div style="background:${color};color:#fff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;white-space:nowrap;box-shadow:0 2px 6px rgba(15,23,42,0.25);border:1.5px solid #fff;transform:translate(-50%,-50%);">${label}${duration}</div>`;
}

/**
 * Build HTML for a numbered stop marker, staggering the label left when
 * two consecutive stops are geographically close.
 */
export function buildStopMarkerHtml(
  index: number,
  stopName: string,
  bgColor: string,
  reverseLabel: boolean
): string {
  const safeName = escapeHtml(stopName);
  const direction = reverseLabel ? "flex-direction:row-reverse;" : "";
  const transform = reverseLabel
    ? "transform:translate(calc(-100% + 14px),-14px);"
    : "transform:translate(-14px,-14px);";

  return `<div style="display:flex;${direction}align-items:center;gap:4px;${transform}">
    <div style="width:28px;height:28px;border-radius:999px;background:${bgColor};color:#fff;font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center;border:2.5px solid #fff;box-shadow:0 3px 10px rgba(15,23,42,0.3);flex-shrink:0;">${index + 1}</div>
    <div style="background:#fff;color:#0f172a;font-size:11px;font-weight:700;padding:2px 7px;border-radius:6px;border:1px solid #e2e8f0;box-shadow:0 2px 6px rgba(15,23,42,0.12);white-space:nowrap;">${safeName}</div>
  </div>`;
}

/**
 * Build HTML for a stop's Leaflet popup.
 */
export function buildStopPopupHtml(index: number, stop: RouteStop): string {
  const safeName = escapeHtml(stop.name);
  const safeDuration = escapeHtml(stop.durationLabel || "Stop");
  const safeNotes = stop.notes
    ? `<div style="font-size:11px;color:#334155;margin-top:4px;">${escapeHtml(stop.notes)}</div>`
    : "";

  return `<div style="min-width:150px;">
    <strong style="font-size:13px;">#${index + 1} ${safeName}</strong>
    <div style="font-size:11px;color:#475569;margin-top:2px;">${safeDuration}</div>
    ${safeNotes}
  </div>`;
}
