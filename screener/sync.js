// Opt-in cross-device sync config. The mechanism is shared (sync-core.js); only
// SYNC_KEYS differs. Here the ticket endpoint roams but the token stays local; theme and transient
// captures/blobs stay local. See shared/README.md.
import { createSync } from "./sync-core.js";

export const SYNC_KEYS = ["endpoint"];
export const { isSyncOn, syncGet, syncSet, syncUpdate, syncRemove, setSyncEnabled } = createSync(SYNC_KEYS);

// Keep an explicit binding even when a roaming endpoint changes. A legacy
// unbound token can only be used with the original device-local endpoint.
export async function ticketSettings() {
  const local = await chrome.storage.local.get({ endpoint: "", token: "", tokenEndpoint: null, syncEnabled: false });
  const { endpoint } = local.syncEnabled ? await chrome.storage.sync.get({endpoint: ""}) : local;
  const matches = local.tokenEndpoint === endpoint || (local.tokenEndpoint === null && !local.syncEnabled);
  return { endpoint, token: matches ? local.token : "" };
}

// Older versions synced the ticket token. Remove that dead account copy once
// sync is on; if this device has no token of its own, ask for it in Options.
export async function dropLegacyToken() {
  if (!(await isSyncOn())) return;
  const { token } = await chrome.storage.sync.get("token");
  if (token === undefined) return;
  await chrome.storage.sync.remove("token");
  if (!(await ticketSettings()).token) await chrome.storage.local.set({ tokenNotice: true });
}
