import { shouldBlock, isHttpUrl, effectiveAllowed, buildDnrRules } from "./lib.js";
import { syncGet } from "./sync.js";
import { storageLock } from "./sync-core.js";
import { logBlocked, logEvent, stopped } from "./audit.js";

const BLOCKED_PAGE = "blocked.html";
const BADGE_COLOR = "#dc2626"; // red-600 — blocking is active
const EXPIRY_ALARM = "blockExpiry"; // fires when a timed session ends

// Admin policy pushed via chrome.storage.managed (Windows registry / GPO). Empty
// when the machine is unmanaged. See schema.json + KIOSK.md.
async function managedPolicy() {
  try {
    return await chrome.storage.managed.get({ allowedSites: [], forceBlocking: false, lockAllowlist: false });
  } catch {
    return { allowedSites: [], forceBlocking: false, lockAllowlist: false };
  }
}

// Current effective settings. `blocking` is per-device (local) unless the admin
// forces it on; `allowed` merges the admin's locked list with the user's (the
// user's is dropped when the admin locks the allowlist).
async function state() {
  const policy = await managedPolicy();
  const { blocking = false, sessionRule } = await chrome.storage.local.get({ blocking: false, sessionRule: null });
  const { allowed: userAllowed = [] } = await syncGet({ allowed: [] });
  const temporary = blocking && sessionRule && !policy.forceBlocking ? [sessionRule] : [];
  const allowed = effectiveAllowed(policy.allowedSites, [...userAllowed, ...temporary], policy.lockAllowlist);
  return { blocking: blocking || !!policy.forceBlocking, allowed };
}

function blockedUrl() {
  return chrome.runtime.getURL(BLOCKED_PAGE);
}

// Badge "ON" in red while blocking, cleared otherwise. The color setters aren't
// in every engine (Safari styles badges itself), so call them only when present.
async function setBadge(blocking, healthy) {
  await chrome.storage.local.set({ enforcementFailed: !healthy }).catch(() => {});
  await chrome.action.setBadgeText?.({ text: !healthy ? "!" : blocking ? "ON" : "" });
  if (blocking) {
    await chrome.action.setBadgeBackgroundColor?.({ color: BADGE_COLOR });
    await chrome.action.setBadgeTextColor?.({ color: "#ffffff" });
  }
}

function redirect(tabId) {
  chrome.tabs.update(tabId, { url: blockedUrl() }).catch(() => {});
}

// Primary enforcement: push (or clear) the declarativeNetRequest dynamic rules
// that block disallowed navigations at the network layer, *before* a page loads
// — no service-worker race, and iframes are covered too. The webNavigation
// listener below stays on as a backstop (and is the only thing that catches
// data: URLs and already-open tabs, which DNR doesn't). Dynamic rules persist
// across restarts, so the lockdown holds even before the worker wakes. No-op on
// engines without DNR (older Safari/Firefox), where the backstop carries it.
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.keys(value).sort().map(k => [k, canonical(value[k])]));
}

async function applyDnr({ blocking, allowed }) {
  const api = chrome.declarativeNetRequest;
  if (!api?.updateDynamicRules) return !blocking;
  const addRules = blocking ? buildDnrRules(allowed) : [];
  const current = await api.getDynamicRules();
  current.sort((a, b) => a.id - b.id);
  addRules.sort((a, b) => a.id - b.id);
  if (JSON.stringify(canonical(current)) !== JSON.stringify(canonical(addRules))) {
    // Atomic replacement. A failed update must preserve the prior rules.
    await api.updateDynamicRules({ removeRuleIds: current.map(r => r.id), addRules });
  }
  return !blocking || chrome.permissions.contains({ origins: ["http://*/*", "https://*/*"] });
}

// Backstop to the DNR layer: gate top-frame navigations from the service worker
// too. We read fresh state each time (cheap storage get) so a just-woken worker
// never lets a navigation slip through with a stale cache. This is also the only
// gate for schemes DNR's http(s) rules can't match: data:/filesystem: render
// arbitrary HTML/JS with no prior page load, so both are always blocked here; and
// view-source: is judged by the URL it wraps, so a blocked page's source can't be
// read via view-source:https://blocked/. (blob: is left alone: a blob can only be
// created by a page that already loaded, i.e. an allowed one.)
const BYPASS_SCHEME = /^(data|filesystem):/i;
const VIEW_SOURCE = /^view-source:/i;

chrome.webNavigation.onBeforeNavigate.addListener(async (details) => {
  if (details.frameId !== 0) return;
  const orig = details.url || "";
  const url = orig.replace(VIEW_SOURCE, ""); // unwrap view-source: to its underlying target
  const http = isHttpUrl(url);
  if (!http && !BYPASS_SCHEME.test(url)) return; // leave chrome://, file:, extension pages, about:
  const { blocking, allowed } = await state();
  if (!blocking) return;
  if (http ? shouldBlock(url, allowed, true) : true) {
    redirect(details.tabId);
    await logBlocked(orig);
  }
});

// When blocking turns on, send already-open disallowed tabs to the block page,
// so enabling it actually restricts the current session (not just future nav).
async function sweepOpenTabs(owner) {
  const { blocking, allowed } = await state();
  if (!blocking) return;
  let tabs = [];
  try {
    tabs = await chrome.tabs.query({});
  } catch {
    return;
  }
  for (const tab of tabs) {
    if (owner !== generation) return;
    if (tab.id != null && shouldBlock(tab.url || "", allowed, true)) {
      redirect(tab.id);
      await logBlocked(tab.url || "");
    }
  }
}

async function syncExpiryAlarm() {
  const expired = await storageLock(async () => {
    const { blocking, blockUntil } = await chrome.storage.local.get({ blocking: false, blockUntil: 0 });
    if (blocking && blockUntil > Date.now()) {
      const alarm = await chrome.alarms.get(EXPIRY_ALARM);
      if (alarm?.scheduledTime !== blockUntil) await chrome.alarms.create(EXPIRY_ALARM, { when: blockUntil });
      return false;
    }
    const due = !!(blocking && blockUntil);
    if (due) await chrome.storage.local.set(stopped);
    await chrome.alarms.clear(EXPIRY_ALARM);
    return due;
  });
  if (expired) await logEvent("expire");
}

let queue = Promise.resolve();
let generation = 0;
let retry;
function reconcile(attempt = 0) {
  const owner = ++generation;
  clearTimeout(retry);
  queue = queue.then(async () => {
    if (owner !== generation) return;
    let healthy = true;
    try { await syncExpiryAlarm(); } catch { healthy = false; }
    const desired = await state();
    try { healthy = await applyDnr(desired) && healthy; } catch { healthy = false; }
    if (owner !== generation) return;
    await setBadge(desired.blocking, healthy);
    if (!healthy && attempt < 2) retry = setTimeout(() => reconcile(attempt + 1), 1500);
    if (desired.blocking) await sweepOpenTabs(owner);
  }).catch(() => setBadge(false, false).catch(() => {}));
  return queue;
}

chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === EXPIRY_ALARM) return reconcile();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if ((area === "local" && (changes.blocking || changes.blockUntil || changes.syncEnabled || changes.retryRules || changes.allowed)) ||
      (area === "sync" && changes.allowed) || area === "managed") return reconcile();
});
chrome.permissions.onAdded?.addListener(() => reconcile());
chrome.permissions.onRemoved?.addListener(() => reconcile());

// Defense in depth for kiosk use: while blocking, immediately close any
// incognito window. The extension can't run in incognito unless allowed there,
// so this only fires when it has been — the recommended deployment also turns
// incognito off entirely by policy (IncognitoModeAvailability=1). See KIOSK.md.
chrome.windows.onCreated.addListener(async (win) => {
  if (!win.incognito) return;
  const { blocking } = await state();
  if (blocking && win.id != null) chrome.windows.remove(win.id).catch(() => {});
});

chrome.runtime.onStartup.addListener(() => reconcile());
chrome.runtime.onInstalled.addListener(() => reconcile());
reconcile();
