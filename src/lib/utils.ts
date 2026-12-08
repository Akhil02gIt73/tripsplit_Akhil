/**
 * Shared pure utilities for HTML sanitization, coordinate validation, IDs,
 * clipboard operations, and CSV export.
 */

const HTML_ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/**
 * Escape untrusted user text before interpolating into Leaflet HTML strings
 * (`divIcon` labels or `bindPopup` templates) to prevent HTML/XSS injection.
 */
export function escapeHtml(input: string): string {
  return String(input ?? "").replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

/**
 * Validate optional latitude/longitude coordinates.
 * Throws a descriptive error if either coordinate is NaN or out of bounds.
 */
export function assertValidCoordinates(lat?: number, lng?: number): void {
  if (lat === undefined && lng === undefined) return;
  if (
    typeof lat !== "number" ||
    typeof lng !== "number" ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    throw new Error(
      "Invalid coordinates: latitude must be between -90 and 90, and longitude between -180 and 180."
    );
  }
}

/**
 * Generate a collision-resistant entity ID with a readable prefix.
 */
export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

/**
 * Generate a human-readable 6-character trip join code (omitting ambiguous 0/O/1/I).
 */
export function generateJoinCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

/**
 * Copy text to the user's clipboard safely, returning true on success and never throwing.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.clipboard) {
    return false;
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Escape a single cell value according to RFC 4180 CSV rules.
 */
export function escapeCsvCell(value: unknown): string {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

/**
 * Trigger a browser download of a UTF-8 CSV file from tabular rows.
 */
export function downloadCsvFile(filename: string, rows: unknown[][]): void {
  if (typeof document === "undefined" || typeof URL === "undefined") return;
  const csv = rows.map((row) => row.map(escapeCsvCell).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
