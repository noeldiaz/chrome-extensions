import {
  MIN_TOTAL_SECONDS, PROTECTED_URL, readInterval,
  SCROLL_ORIGINS,
  alarmName,
  tabIdFromAlarm,
  secondsUntil,
  formatMMSS,
} from "./lib.js";


const area = chrome.storage.session || chrome.storage.local;
const key = chrome.storage.session ? "targets" : "sessionTargets";
let queue = Promise.resolve();
function serial(task) {
  const next = queue.then(task);
  queue = next.catch(() => {});
  return next;
}
const pending = new Map();
function cancel(id) {
  pending.get(id)?.();
}

async function getTargets() {
  const { [key]: targets } = await area.get({ [key]: {} });
  return targets;
}

async function setTargets(targets) {
  await area.set({ [key]: targets });
}

let badgeTimer = null;
let keepAliveTimer = null;

function stopBadgeTimers() {
  if (badgeTimer) {
    clearInterval(badgeTimer);
    badgeTimer = null;
  }
  if (keepAliveTimer) {
    clearInterval(keepAliveTimer);
    keepAliveTimer = null;
  }
}

async function setBadgeText(text) {
  await chrome.action.setBadgeText?.({ text });
  if (text) {
    // Badge color setters aren't in every engine (Safari styles badges itself);
    // call only when present so the countdown text still shows.
    await chrome.action.setBadgeBackgroundColor?.({ color: "#1e88e5" });
    await chrome.action.setBadgeTextColor?.({ color: "#ffffff" });
  }
}

async function tickSingleBadge(tabId) {
  const alarm = await chrome.alarms.get(alarmName(tabId));
  await setBadgeText(alarm ? formatMMSS(secondsUntil(alarm.scheduledTime)) : "");
}

// Badge state:
//  - 0 targets → empty.
//  - exactly 1 → live countdown (1s ticker + keepalive to survive MV3 idle).
//  - 2+        → static tab count, no timers, so the SW sleeps between alarms.
async function updateBadge() {
  const ids = Object.keys(await getTargets());
  stopBadgeTimers();

  if (ids.length === 1) {
    const tabId = Number(ids[0]);
    await tickSingleBadge(tabId);
    let ticking = false;
    const timer = setInterval(() => {
      if (ticking) return;
      ticking = true;
      serial(async () => {
        if (timer === badgeTimer) await tickSingleBadge(tabId);
      }).finally(() => { ticking = false; }).catch(() => {});
    }, 1000);
    badgeTimer = timer;
    // keepalive — a runtime API call counts as activity, keeps the SW alive for the
    // live countdown. Only runs in single-tab mode.
    keepAliveTimer = setInterval(() => {
      chrome.runtime.getPlatformInfo(() => void chrome.runtime.lastError);
    }, 20000);
    return;
  }

  await setBadgeText(ids.length ? String(ids.length) : "");
}

async function arm({ tabId, reconnect, totalSeconds, tabTitle, windowId, minutes, seconds }) {
  if (!Number.isInteger(tabId) || totalSeconds < MIN_TOTAL_SECONDS ||
      readInterval(minutes, seconds).total !== totalSeconds) throw Error("interval");
  const tab = await chrome.tabs.get(tabId);
  if (PROTECTED_URL.test(tab.url || "")) throw Error("protected");
  const targets = await getTargets();
  const prev = targets[tabId];
  const target = {
    minutes, seconds, tabTitle: tabTitle || "", windowId: windowId ?? null,
    count: prev?.count || 0, lastRefresh: prev?.lastRefresh || null,
    generation: crypto.randomUUID(), since: Date.now(),
  };
  await schedule(tabId, target);
  try {
    await setTargets({ ...targets, [tabId]: target });
  } catch (err) {
    if (prev) await schedule(tabId, prev);
    else await chrome.alarms.clear(alarmName(tabId));
    throw err;
  }
  await remember(target.generation, target, prev?.generation);
  if (reconnect) await remember(null, null, reconnect);
  cancel(tabId);
  // Preserve immediate first activation, never reload just for an interval change.
  if (!prev) await cycle(tabId, target.generation);
  await updateBadge();
}

// Only interval suggestions survive a restart. Never persist a live tab ID,
// browsing URL or page title. A new binding requires an explicit popup action.
async function remember(id, target, replace) {
  try {
    const { savedSchedules } = await chrome.storage.local.get({ savedSchedules: {} });
    delete savedSchedules[replace];
    if (target) savedSchedules[id] = { minutes: target.minutes, seconds: target.seconds };
    await chrome.storage.local.set({ savedSchedules });
  } catch { /* A failed suggestion write must not undo an armed schedule. */ }
}

async function schedule(id, target) {
  const period = (target.minutes * 60 + target.seconds) / 60;
  await chrome.alarms.create(alarmName(id), { delayInMinutes: period, periodInMinutes: period });
  if (!await chrome.alarms.get(alarmName(id))) throw Error("missing alarm");
}

async function bumpStats(tabId) {
  const targets = await getTargets();
  if (!(tabId in targets)) return;
  targets[tabId].count = (targets[tabId].count || 0) + 1;
  targets[tabId].lastRefresh = Date.now();
  await setTargets(targets);
}

async function removeTarget(tabId, forget = false) {
  const targets = await getTargets();
  if (tabId in targets) {
    const previous = targets[tabId].generation;
    delete targets[tabId];
    await setTargets(targets);
    if (forget) await remember(null, null, previous);
  }
  cancel(tabId);
  await chrome.alarms.clear(alarmName(tabId));
  await updateBadge();
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) return false; // only our own popup/options may arm/disarm
  serial(async () => {
    try {
      if (msg?.type === "arm") await arm(msg);
      else if (msg?.type === "disarm") await removeTarget(msg.tabId, true);
      else if (msg?.type === "forget") await remember(null, null, msg.id);
      sendResponse({ ok: true });
    } catch {
      sendResponse({ ok: false }); // always respond so the popup never hangs
    }
  });
  return true; // keep the channel open for the async sendResponse
});

// Scroll preservation is opt-in: enabled in the popup AND backed by a granted
// optional host permission. Both must hold or we plain-reload.
async function scrollPreserveOn() {
  const { preserveScroll } = await chrome.storage.local.get({ preserveScroll: false });
  if (!preserveScroll) return false;
  return await chrome.permissions.contains({ origins: SCROLL_ORIGINS });
}

async function captureScroll(tabId) {
  try {
    const [res] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => ({ x: window.scrollX, y: window.scrollY }),
    });
    return res?.result ?? null;
  } catch {
    return null; // page blocks injection (e.g. PDF viewer, store) — skip
  }
}

function watchLoad(id, url, pos) {
  const clear = () => {
    clearTimeout(timeout);
    chrome.tabs.onUpdated.removeListener(onUpdate);
    pending.delete(id);
  };
  const onUpdate = (changed, info, tab) => {
    if (changed !== id) return;
    if (info.url && info.url !== url) return clear();
    if (info.status !== "complete") return;
    serial(async () => {
      if (pending.get(id) !== clear) return;
      clear();
      if (tab.url !== url || !await scrollPreserveOn()) return;
      await chrome.scripting.executeScript({
        target: { tabId: id },
        func: (expected, x, y) => { if (location.href === expected) window.scrollTo(x, y); },
        args: [url, pos.x, pos.y],
      });
    });
  };
  const timeout = setTimeout(clear, 30000);
  pending.set(id, clear);
  chrome.tabs.onUpdated.addListener(onUpdate);
}

async function cycle(id, generation, retry = true) {
  if ((await getTargets())[id]?.generation !== generation) return;
  cancel(id);
  const tab = await chrome.tabs.get(id).catch(() => null);
  if (!tab) return removeTarget(id);
  if (tab.audible || PROTECTED_URL.test(tab.url || "")) return;
  const pos = await scrollPreserveOn() ? await captureScroll(id) : null;
  const live = await chrome.tabs.get(id).catch(() => null);
  if (!live) return removeTarget(id);
  if (live.audible || live.url !== tab.url || live.pendingUrl) return;
  if (pos && (pos.x || pos.y)) watchLoad(id, live.url, pos);
  try {
    await chrome.tabs.reload(id, { bypassCache: true });
  } catch {
    cancel(id);
    if (retry) setTimeout(() => serial(() => cycle(id, generation, false)), 5000);
    return;
  }
  await bumpStats(id);
}

chrome.alarms.onAlarm.addListener(alarm => serial(async () => {
  const id = tabIdFromAlarm(alarm.name);
  if (id == null) return;
  const target = (await getTargets())[id];
  if (!target) return chrome.alarms.clear(alarm.name);
  if (alarm.scheduledTime < target.since) return;
  await cycle(id, target.generation);
}));

chrome.tabs.onRemoved.addListener(id => serial(async () => {
  if (id in await getTargets()) await removeTarget(id);
}));

chrome.tabs.onUpdated.addListener((id, info) => {
  if (info.title == null) return;
  return serial(async () => {
    const targets = await getTargets();
    if (!targets[id]) return;
    targets[id].tabTitle = info.title;
    await setTargets(targets);
  });
});

// Never adopt IDs from durable legacy settings or from another profile.
async function rehydrate() {
  const targets = await getTargets();
  const alarms = await chrome.alarms.getAll();
  for (const alarm of alarms) {
    const id = tabIdFromAlarm(alarm.name);
    if (id != null && !targets[id]) await chrome.alarms.clear(alarm.name);
  }
  for (const [id, target] of Object.entries(targets)) {
    if (!await chrome.tabs.get(Number(id)).catch(() => null)) {
      await removeTarget(Number(id));
      continue;
    }
    const alarm = alarms.find(a => a.name === alarmName(id));
    if (alarm?.periodInMinutes !== (target.minutes * 60 + target.seconds) / 60) {
      try { await schedule(id, target); } catch { await removeTarget(Number(id)); }
    }
  }
  await updateBadge();
}

chrome.runtime.onStartup.addListener(() => serial(async () => {
  if (!chrome.storage.session) await setTargets({});
  await rehydrate();
}));
chrome.runtime.onInstalled.addListener(() => serial(rehydrate));
serial(rehydrate);
