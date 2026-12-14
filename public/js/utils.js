/**
 * Shared formatting, validation, and friendly error utilities.
 * All user-supplied text must be rendered via element.textContent, never innerHTML.
 */

/**
 * Validate and normalize a #RGB or #RRGGBB hex string to uppercase #RRGGBB.
 * Returns null if invalid.
 */
export function normalizeHex(input) {
  if (typeof input !== "string") return null;
  let hex = input.trim();
  if (!hex.startsWith("#")) {
    hex = `#${hex}`;
  }
  if (/^#[0-9a-fA-F]{3}$/.test(hex)) {
    const r = hex[1];
    const g = hex[2];
    const b = hex[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  if (/^#[0-9a-fA-F]{6}$/.test(hex)) {
    return hex.toUpperCase();
  }
  return null;
}

/**
 * Convert Firebase / network errors into friendly user-facing messages.
 */
export function formatFirebaseError(err) {
  const code = err?.code || "";
  const msg = String(err?.message || "");

  if (
    code === "resource-exhausted" ||
    code === "auth/too-many-requests" ||
    code === "appCheck/throttled" ||
    msg.toLowerCase().includes("too many requests") ||
    msg.toLowerCase().includes("quota")
  ) {
    return "Too many requests, please try again later.";
  }

  if (code === "permission-denied" || code === "firestore/permission-denied") {
    return "This action isn't allowed right now. Submissions may be closed, or your tree was already submitted.";
  }

  if (code === "unavailable" || code === "auth/network-request-failed") {
    return "Unable to reach the server right now. Please check your internet connection and try again.";
  }

  if (code === "auth/popup-closed-by-user") {
    return "Sign-in window was closed before completing sign-in.";
  }

  if (code === "auth/unauthorized-domain") {
    return "This domain is not authorized for sign-in yet in Firebase Authentication settings.";
  }

  if (code === "failed-precondition" && msg.toLowerCase().includes("index")) {
    return "Database index is still building or missing. Please deploy firestore.indexes.json.";
  }

  return "Something went wrong while talking to the server. Please try again in a moment.";
}

/**
 * Format a Firestore Timestamp or Date for readable display.
 */
export function formatTimestamp(ts) {
  if (!ts) return "Just now";
  const date = typeof ts.toDate === "function" ? ts.toDate() : new Date(ts);
  if (Number.isNaN(date.getTime())) return "Just now";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

/**
 * Escape a single CSV cell safely (RFC 4180 + formula-injection neutralization).
 */
export function escapeCsvCell(value) {
  let str = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replaceAll('"', '""');
  return `"${escaped}"`;
}

/**
 * Convert a data URL to a Uint8Array for ZIP packaging.
 */
export function dataUrlToUint8Array(dataUrl) {
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) {
    throw new Error("Invalid data URL");
  }
  const base64 = dataUrl.slice(commaIdx + 1);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Trigger a browser file download for a Blob or Data URL.
 */
export function downloadBlobOrUrl(blobOrUrl, filename) {
  const url =
    blobOrUrl instanceof Blob ? URL.createObjectURL(blobOrUrl) : blobOrUrl;
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  if (blobOrUrl instanceof Blob) {
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
}
