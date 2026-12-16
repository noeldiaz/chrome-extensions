import { chooseSettings } from "./sync-core.js";
import { loadTheme, wireTheme } from "./theme.js";
import { localize, t } from "./i18n.js";
import { secureEndpoint } from "./lib.js";
import { ticketSettings, syncSet, isSyncOn, setSyncEnabled, dropLegacyToken } from "./sync.js";
import { downloadBackup, reviewRestore, readBackup, restoreBackup, recoverBackup } from "./backup.js";
import { confirmDialog } from "./dialog.js";

// Keep settings reachable if recovery fails. A pending journal still blocks export.
await recoverBackup().catch(() => {});

const APP = "screener";

const endpointEl = document.getElementById("endpoint");
const tokenEl = document.getElementById("token");
const saveEl = document.getElementById("save");
const statusEl = document.getElementById("status");
const syncToggleEl = document.getElementById("syncToggle");

let statusTimer = null;
function flash(message, ok = true) {
  statusEl.textContent = message;
  statusEl.classList.toggle("text-green-600", ok);
  statusEl.classList.toggle("dark:text-green-400", ok);
  statusEl.classList.toggle("text-red-500", !ok);
  statusEl.classList.toggle("dark:text-red-400", !ok);
  clearTimeout(statusTimer);
  if (ok) statusTimer = setTimeout(() => (statusEl.textContent = ""), 2500);
}

async function save() {
  const endpoint = endpointEl.value.trim();
  const token = tokenEl.value.trim();
  if (endpoint && !secureEndpoint(endpoint)) return flash("Enter an HTTPS address without embedded credentials.", false);
  try {
    if (await isSyncOn()) {
      await syncSet({ endpoint });
      await chrome.storage.local.set({ token, tokenEndpoint: endpoint });
    } else {
      await chrome.storage.local.set({ endpoint, token, tokenEndpoint: endpoint });
    }
    if (token) await chrome.storage.local.remove("tokenNotice");
    flash(t("saved"));
  } catch {
    flash("Could not save ticket settings. Check sync and retry.", false);
  }
}

async function load() {
  await dropLegacyToken().catch(() => {});
  const { endpoint, token } = await ticketSettings();
  endpointEl.value = endpoint;
  tokenEl.value = token;
  const { tokenNotice } = await chrome.storage.local.get({ tokenNotice: false });
  if (tokenNotice && !token) flash(t("tokenReenter"), false);
}

// Sync across devices (opt-in). Toggling migrates the synced data, then we
// reload so every field reflects the now-active storage area.
async function initSync() {
  syncToggleEl.checked = await isSyncOn();
  syncToggleEl.addEventListener("change", async (e) => {
    const on = e.target.checked;
    try {
      const legacy = await chrome.storage.local.get(["token", "tokenEndpoint", "endpoint"]);
      if (legacy.token && !legacy.tokenEndpoint) await chrome.storage.local.set({tokenEndpoint: legacy.endpoint || ""});
      if (await setSyncEnabled(on, chooseSettings) === false) { e.target.checked = !on; return; }
      location.reload();
    } catch (err) {
      e.target.checked = !on; // revert (e.g. over the sync quota)
      flash(t("optSyncErr", String(err?.message || err)), false);
    }
  });
}

saveEl.addEventListener("click", save);
for (const el of [endpointEl, tokenEl]) {
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      save();
    }
  });
}

document.getElementById("winClose").addEventListener("click", async () => {
  try {
    const tab = await chrome.tabs.getCurrent();
    if (tab?.id != null) {
      await chrome.tabs.remove(tab.id);
      return;
    }
  } catch {
    /* fall back to window.close() */
  }
  window.close();
});

// Tabs: Settings / Tickets / About
document.getElementById("aboutVersion").textContent = `${t("version")} ${chrome.runtime.getManifest().version}`;
const opanels = {
  settings: document.getElementById("opanel-settings"),
  tickets: document.getElementById("opanel-tickets"),
  about: document.getElementById("opanel-about"),
};
const tabBtns = document.querySelectorAll(".tab-btn");
for (const b of tabBtns)
  b.addEventListener("click", () => {
    for (const x of tabBtns) {
      const on = x === b;
      x.classList.toggle("is-active", on);
      x.setAttribute("aria-selected", on ? "true" : "false");
    }
    for (const [k, p] of Object.entries(opanels)) p.classList.toggle("hidden", k !== b.dataset.tab);
  });

// Backup & restore: export everything to a JSON file, or import one to restore
// it (replacing what's here now) — confirmed first, since it's destructive.
// Transient captures live in IndexedDB and aren't part of the backup.
const backupStatusEl = document.getElementById("backupStatus");
function backupFlash(msg, ok = true) {
  backupStatusEl.textContent = msg;
  backupStatusEl.classList.toggle("text-red-500", !ok);
  backupStatusEl.classList.toggle("dark:text-red-400", !ok);
}

document.getElementById("exportBtn").addEventListener("click", async () => {
  try {
    await downloadBackup(APP);
    backupFlash(t("backupExported"));
  } catch (err) {
    backupFlash(t("backupErr", String(err?.message || err)), false);
  }
});

const importFileEl = document.getElementById("importFile");
document.getElementById("importBtn").addEventListener("click", () => importFileEl.click());
importFileEl.addEventListener("change", async () => {
  const file = importFileEl.files?.[0];
  importFileEl.value = ""; // let the same file be re-picked later
  if (!file) return;
  let data, preview;
  try {
    data = await readBackup(file, APP); // err.message is an i18n key
    preview = await reviewRestore(data);
  } catch (err) {
    backupFlash(t(err.message) || "Could not review this backup. Check storage and retry.", false);
    return;
  }
  const ok = await confirmDialog({
    title: t("importTitle"),
    body: preview,
    confirmLabel: t("importConfirm"),
    cancelLabel: t("cancel"),
  });
  if (!ok) return;
  try {
    await restoreBackup(data);
    location.reload();
  } catch (err) {
    backupFlash(t("backupErr", String(err?.message || err)), false);
  }
});

localize();
wireTheme(document.getElementById("theme-toggle"));
loadTheme();
initSync();
load();
