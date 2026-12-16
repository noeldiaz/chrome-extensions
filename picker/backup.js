import { storageLock } from "./sync-core.js";
import { SYNC_KEYS } from "./sync.js";

const SCHEMA = 1;
const MAX_BACKUP_BYTES = 32 * 1024 * 1024;
const JOURNAL = "_restorePending";
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const isPlainObject = v => !!v && typeof v === "object" && !Array.isArray(v);
const color = v => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const list = (v, valid) => Array.isArray(v) && v.every(valid);
const text = v => typeof v === "string";
const flag = v => typeof v === "boolean";
const positive = v => Number.isSafeInteger(v) && v > 0;
const named = v => isPlainObject(v) && text(v.name);
const checks = {
  allowed: v => list(v, text),
  recent: v => list(v, color),
  favorites: v => list(v, x => named(x) && color(x.hex)),
  hexUpper: flag,
  formats: v => isPlainObject(v) && Object.values(v).every(flag),
  copyOnPick: text,
  endpoint: v => {
    if (!text(v)) return false;
    if (!v) return true;
    try {
      const u = new URL(v);
      return u.protocol === "https:" && !u.username && !u.password;
    } catch { return false; }
  },
  minutes: v => Number.isInteger(v) && v >= 0 && v <= 1440,
  seconds: v => Number.isInteger(v) && v >= 0 && v <= 59,
  presets: v => list(v, x => named(x) && positive(x.id) && isPlainObject(x.config)),
  defaultPresetId: v => v === null || positive(v),
  theme: v => v === "light" || v === "dark",
  pinLength: v => Number.isInteger(v) && v >= 4 && v <= 8,
  blockMessage: text,
  masterPinHash: v => text(v) && /^[a-f0-9]{64}$/i.test(v),
  masterPinDigits: v => Number.isInteger(v) && v >= 4 && v <= 8,
  blockedLog: v => list(v, x => isPlainObject(x) && text(x.host) && positive(x.ts)),
  auditLog: v => list(v, x => isPlainObject(x) && text(x.type) && positive(x.ts)),
};

const privateKeys = ["masterPinHash", "masterPinDigits", "blockedLog", "auditLog"];

function localKeys(app, include = false) {
  const extra = app === "blocker"
    ? ["pinLength", "blockMessage", ...(include ? privateKeys : [])]
    : [];
  return ["theme", ...extra];
}

// Browser storage can reorder object keys while serializing nested records.
function stable(value) {
  return JSON.stringify(value, (_, v) => isPlainObject(v)
    ? Object.fromEntries(Object.keys(v).sort().map(key => [key, v[key]])) : v);
}

function requireValid(condition) {
  if (!condition) throw new Error("backupErrApp");
}

function select(values, keys) {
  return Object.fromEntries(keys.filter(k => Object.prototype.hasOwnProperty.call(values, k)).map(k => {
    requireValid(checks[k](values[k]));
    return [k, values[k]];
  }));
}

// Export only the active settings. Tab bindings, active locks, migration
// markers and the other profile's inactive copy are never portable.
export async function buildBackup(app, idb = null, include = false) {
  return storageLock(async () => {
    const { local, sync } = chrome.storage;
    const current = await local.get(["syncEnabled", ...localKeys(app, include), ...SYNC_KEYS, JOURNAL]);
    requireValid(!current[JOURNAL]);
    const on = current.syncEnabled === true;
    const out = {
      app, schema: SCHEMA, version: chrome.runtime.getManifest().version,
      exportedAt: new Date().toISOString(),
      local: { ...select(current, on ? localKeys(app, include) : [...localKeys(app, include), ...SYNC_KEYS]), syncEnabled: on },
      sync: on ? select(await sync.get(SYNC_KEYS), SYNC_KEYS) : {},
    };
    if (idb) {
      out.idb = { ...await idb.exportAll() };
      if (!include) delete out.idb.history;
    }
    return out;
  });
}

export async function downloadBackup(app, idb = null, include = false) {
  const data = await buildBackup(app, idb, include);
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  if (blob.size > MAX_BACKUP_BYTES) throw new Error("backupErrSize");
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = app + "-backup-" + data.exportedAt.slice(0, 10) + ".json";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function reviewRestore(data) {
  const active = (await chrome.storage.local.get("syncEnabled")).syncEnabled;
  const source = data.fromSync ? data.sync : data.local;
  const sensitive = privateKeys.filter(k => k in data.local);
  if (data.idb?.history) sensitive.push("QR history");
  let note = "Restore this file on this device only? Cloud data will stay unchanged.";
  if (sensitive.length) note += " This replaces sensitive records including " + sensitive.join(", ") + ".";
  if (active) {
    const cloud = await chrome.storage.sync.get(SYNC_KEYS);
    const conflicts = SYNC_KEYS.filter(k => stable(source[k]) !== stable(cloud[k]));
    if (conflicts.length) note += " Cloud differences — " + conflicts.join(", ") + ".";
    note += " Restore turns sync off. Cancel to keep using cloud settings.";
    data.reviewedCloud = cloud;
  }
  data.reviewedSync = !!active;
  return note;
}

export async function readBackup(file, app) {
  if (file.size > MAX_BACKUP_BYTES) throw new Error("backupErrSize");
  return parseBackup(await file.text(), app);
}

export function parseBackup(raw, app) {
  if (!text(raw) || new TextEncoder().encode(raw).length > MAX_BACKUP_BYTES) throw new Error("backupErrSize");
  let data;
  try {
    data = JSON.parse(raw, (key, value) => DANGEROUS_KEYS.has(key) ? undefined : value);
  } catch {
    throw new Error("backupErrJson");
  }
  requireValid(isPlainObject(data) && data.app === app);
  if (data.schema !== SCHEMA) throw new Error("backupErrVersion");
  const { local, sync = {}, idb } = data;
  requireValid(isPlainObject(local) && isPlainObject(sync));
  requireValid(local.syncEnabled === undefined || flag(local.syncEnabled));
  const clean = select(local, [...localKeys(app, true), ...SYNC_KEYS]);
  const roaming = select(sync, SYNC_KEYS);
  if (idb !== undefined) {
    requireValid(app === "qrmaker" && isPlainObject(idb));
    requireValid(Object.keys(idb).every(key => ["history", "logos"].includes(key)));
    for (const store of ["history", "logos"]) {
      if (!(store in idb)) continue;
      const ids = new Set();
      requireValid(list(idb[store], row => {
        if (!isPlainObject(row) || !positive(row.id) || ids.has(row.id)) return false;
        ids.add(row.id);
        if (store === "logos") return text(row.dataUrl) && row.dataUrl.startsWith("data:image/png");
        return text(row.content) && Number.isFinite(row.date) &&
          (row.config == null || isPlainObject(row.config)) && (row.fields == null || isPlainObject(row.fields));
      }));
    }
    requireValid(!idb.history || idb.history.length <= 200);
  }
  requireValid(Object.keys(clean).length || Object.keys(roaming).length || "syncEnabled" in local ||
    idb?.logos || idb?.history);
  return { app, local: clean, sync: roaming, fromSync: local.syncEnabled === true, idb };
}

// The journal and replacement are written together before removing obsolete
// fields. On failure, roll back only values still owned by this import.
async function fingerprint(data) {
  const sorted = Object.keys(data).sort().map(key =>
    [key, data[key].slice().sort((a, b) => a.id - b.id)]);
  const bytes = new TextEncoder().encode(stable(sorted));
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))).join(".");
}

async function rollback(idb) {
  const store = chrome.storage.local;
  const pending = (await store.get(JOURNAL))[JOURNAL];
  if (!pending) return;
  // The process may have exited after a successful IDB transaction but
  // before removing the journal. In that case keep both new snapshots.
  if (pending.digest && idb) {
    const records = await idb.exportAll();
    const sections = Object.fromEntries(pending.sections.map(k => [k, records[k]]));
    if (await fingerprint(sections) === pending.digest) return store.remove(JOURNAL);
  }
  const { before, after, keys } = pending;
  const current = await store.get(keys);
  const patch = {};
  const remove = [];
  for (const key of keys) {
    if (stable(current[key]) !== stable(after[key])) continue;
    if (key in before) patch[key] = before[key];
    else remove.push(key);
  }
  if (Object.keys(patch).length) await store.set(patch);
  await store.remove([...remove, JOURNAL]);
}

export function recoverBackup(idb) {
  return storageLock(() => rollback(idb));
}

// A device restore must not grant sync consent or publish a file to other
// devices. Snapshot the source's active values locally and leave sync off.
// Direct legacy callers without a preview retain cloud authority when both use sync.
export async function restoreBackup(data, idb = null) {
  return storageLock(async () => {
    await rollback(idb);
    const store = chrome.storage.local;
    if (data.app === "blocker") {
      const policy = await chrome.storage.managed?.get({ forceBlocking: false, lockAllowlist: false });
      const { blocking } = await store.get({ blocking: false });
      requireValid(!blocking && !policy?.forceBlocking && !policy?.lockAllowlist);
    }
    const portable = [...localKeys(data.app), ...privateKeys.filter(k => k in data.local)];
    const keys = [...portable, ...SYNC_KEYS, "syncEnabled"];
    const before = await store.get(keys);
    const settings = select(data.fromSync ? data.sync : data.local, SYNC_KEYS);
    if (data.reviewedSync !== undefined) {
      if (data.reviewedSync !== !!before.syncEnabled ||
          (data.reviewedSync && stable(await chrome.storage.sync.get(SYNC_KEYS)) !== stable(data.reviewedCloud))) {
        throw new Error("Sync changed during review. Reopen the backup.");
      }
    }
    const after = { ...select(data.local, portable), ...settings,
      syncEnabled: data.reviewedSync === undefined && !!before.syncEnabled && data.fromSync };
    // Never attach an old bearer token to a different restored endpoint.
    if (data.app === "screener" && before.endpoint !== settings.endpoint) {
      const credentials = await store.get(["token", "tokenEndpoint"]);
      Object.assign(before, credentials);
      keys.push("token", "tokenEndpoint");
    }
    if (data.idb) requireValid(idb);
    const journal = { before, after, keys };
    if (data.idb) {
      journal.sections = Object.keys(data.idb);
      journal.digest = await fingerprint(data.idb);
    }
    await store.set({ ...after, [JOURNAL]: journal });
    try {
      const missing = keys.filter(k => !(k in after));
      if (missing.length) await store.remove(missing);
      const saved = await store.get(keys);
      requireValid(keys.every(k => stable(saved[k]) === stable(after[k])));
      if (data.idb) await idb.importAll(data.idb);
    } catch (error) {
      await rollback(idb);
      throw error;
    }
    await store.remove(JOURNAL);
  });
}
