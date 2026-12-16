// Opt-in cross-device sync config. The mechanism is shared (sync-core.js); only
// SYNC_KEYS differs. Here the presets + default-preset choice roam; theme, the
// pageScan session handoff, and the saved logos (large image dataURLs in
// IndexedDB) stay local. See shared/README.md.
import { createSync, storageLock } from "./sync-core.js";

export const SYNC_KEYS = ["presets", "defaultPresetId"];
export const { isSyncOn, syncGet, syncSet, syncUpdate, syncRemove, setSyncEnabled } = createSync(SYNC_KEYS);


const PREFIX = "handoff:";
const session = () => chrome.storage.session || chrome.storage.local;

export async function purgeTransfers() {
  const store = session();
  const data = await store.get(null);
  const expired = Object.keys(data).filter(k => k.startsWith(PREFIX) && !(data[k]?.expires > Date.now()));
  if (expired.length) await store.remove(expired);
}

// Keep raw scans and editor payloads out of browser history. Older clients
// without session storage use short-lived, non-roaming local records.
export async function transfer(kind, payload, open) {
  const key = PREFIX + crypto.randomUUID();
  const store = session();
  await purgeTransfers();
  await store.set({ [key]: { kind, payload, expires: Date.now() + 120000 } });
  try {
    await open(encodeURIComponent(key));
  } catch (err) {
    await store.remove(key);
    throw err;
  }
}

export function consume(key, kind) {
  return storageLock(async () => {
    if (!key?.startsWith(PREFIX)) return;
    const store = session();
    const record = (await store.get(key))[key];
    if (!record || record.kind !== kind) return;
    await store.remove(key);
    if (record.expires > Date.now()) return record.payload;
  });
}

export function editCode(payload) {
  return transfer("editor", payload, key =>
    chrome.tabs.create({ url: chrome.runtime.getURL("editor.html") + "?ref=" + key }));
}
