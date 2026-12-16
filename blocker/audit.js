import { storageLock } from "./sync-core.js";
import { hostFromUrl } from "./lib.js";

// Session-lifecycle audit trail for the proctor — separate from the
// blocked-attempt log. Records when blocking started, stopped (and whether the
// session or the master PIN unlocked it), and when a timed session expired.
// Newest-first, capped, local only (never synced). Shared by popup + background.

const CAP = 500; // most recent events kept

// Append an event. `type` is "start" | "stop" | "expire"; `detail` is a small
// machine-readable hint the Options page maps to a label (e.g. minutes for a
// timed start, "master" when the master PIN was used).
export async function logEvent(type, detail = "") {
  const event = { type, detail: String(detail), ts: Date.now() };
  return storageLock(async () => {
    const { auditLog } = await chrome.storage.local.get({ auditLog: [] });
    await chrome.storage.local.set({ auditLog: [event, ...auditLog].slice(0, CAP) });
  }).catch(() => {});
}

export function logBlocked(url) {
  const host = hostFromUrl(url);
  if (!host) return;
  const ts = Date.now();
  return storageLock(async () => {
    const { blockedLog } = await chrome.storage.local.get({ blockedLog: [] });
    const last = blockedLog[0];
    if (last?.host === host && ts - last.ts < 2000) return;
    await chrome.storage.local.set({ blockedLog: [{ host, ts }, ...blockedLog].slice(0, 200) });
  }).catch(() => {});
}

export function clearLogs() {
  return storageLock(() => chrome.storage.local.set({ blockedLog: [], auditLog: [] }));
}

export const stopped = { sessionRule: null, blocking: false, blockUntil: 0, pinHash: null, pinDigits: 4, sessionId: null };
