// Owns the countdown's end event. The end can be triggered two ways: the alarm
// here (the only thing that survives every surface closing) or a "timer:ended"
// message from an open page that ticked to zero first (precise even under Chrome's
// ~30s alarm-minimum clamp). Either way endNow() runs once — it flips the stored
// state to "ended", plays the chime via an offscreen document (so sound works with
// nothing on screen), and fires the system notification. The on-page flash is the
// page's job; the chime/notification are ours alone, which keeps them from doubling.
import { ALERT_DEFAULTS, SECOND, TIMER_MAX_MS, formatTimer, formatBadge } from "./lib.js";
import { syncGet } from "./sync.js";
import { CHIME_DEFAULT, VOLUME_DEFAULT } from "./chimes.js";

const ALARM = "timerEnd";
const NOTIFY_ID = "timerDone";
// Separate namespace so multi-timer alarms and notifications never collide
// with the single-timer (tm) ones; the id of the timer is appended.
const MULTI_ALARM_PREFIX = "multiEnd:";
const MULTI_NOTIFY_PREFIX = "multiDone:";

const TM_DEFAULT = { status: "idle", endTime: 0, remaining: 0, duration: 0 };

async function getTimer() {
  const { tm } = await chrome.storage.local.get({ tm: TM_DEFAULT });
  return tm;
}

async function getAlerts() {
  // alerts is a synced preference — read it from whichever area is active.
  const { alerts } = await syncGet({ alerts: { ...ALERT_DEFAULTS } });
  return { ...ALERT_DEFAULTS, ...alerts };
}

let queue = Promise.resolve();
function serial(task) {
  const next = queue.then(task);
  queue = next.catch(() => {});
  return next;
}

function deadlines({ tm, timers }) {
  const result = new Map();
  if (tm?.status === "running") result.set(ALARM, tm.endTime);
  for (const row of timers || []) {
    if (row.status === "running") result.set(MULTI_ALARM_PREFIX + row.id, row.endTime);
  }
  return result;
}

async function schedule(name, when) {
  if (!Number.isFinite(when)) throw Error("Invalid deadline");
  await chrome.alarms.create(name, { when: Math.max(Date.now(), when) });
  if (!await chrome.alarms.get(name)) throw Error("Missing alarm");
}

// Storage may reorder object keys. Compare values including order of timer rows.
function equal(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  return Object.keys(a).length === Object.keys(b).length &&
    Object.keys(a).every(k => Object.hasOwn(b, k) && equal(a[k], b[k]));
}

// Arm changed deadlines before committing. Stale wakes are harmless because
// completions must match the persisted running row and be due.
async function commit(patch, expected) {
  const before = {};
  if (patch.tm) before.tm = await getTimer();
  if (patch.timers) before.timers = await getTimers();
  if (expected && !equal(before, expected)) throw Error("Superseded timer edit");
  const old = deadlines(before), next = deadlines(patch);
  const changed = [];
  try {
    for (const [name, when] of next) {
      if (old.get(name) === when) continue;
      changed.push(name);
      await schedule(name, when);
    }
    await chrome.storage.local.set(patch);
  } catch (err) {
    await Promise.allSettled(changed.map(name => old.has(name)
      ? schedule(name, old.get(name)) : chrome.alarms.clear(name)));
    throw err;
  }
  await Promise.allSettled([...old.keys()].filter(name => !next.has(name)).map(name => chrome.alarms.clear(name)));
}

// ---- toolbar badge: show the remaining time on the icon (opt-in) ----------
// Mirrors Refresher: a 1s ticker repaints the badge while a countdown runs, plus a
// keepalive ping so the MV3 worker doesn't sleep mid-countdown. Off → no timers.
let badgeTimer = null;
let keepAlive = null;

function stopBadgeTimers() {
  if (badgeTimer) {
    clearInterval(badgeTimer);
    badgeTimer = null;
  }
  if (keepAlive) {
    clearInterval(keepAlive);
    keepAlive = null;
  }
}

async function setBadge(text) {
  await chrome.action?.setBadgeText?.({ text });
  if (text) {
    // Colour setters are absent on some engines (Safari styles badges itself).
    await chrome.action?.setBadgeBackgroundColor?.({ color: "#2563eb" });
    await chrome.action?.setBadgeTextColor?.({ color: "#ffffff" });
  }
}

async function tickBadge() {
  const tm = await getTimer();
  if (tm.status !== "running") {
    stopBadgeTimers();
    await setBadge("");
    return;
  }
  await setBadge(formatBadge(tm.endTime - Date.now()));
}

async function refreshBadge() {
  stopBadgeTimers();
  const { timerBadge } = await syncGet({ timerBadge: false }); // synced preference
  const tm = await getTimer();
  if (timerBadge && tm.status === "running") {
    await tickBadge();
    badgeTimer = setInterval(tickBadge, 1000);
    keepAlive = setInterval(() => chrome.runtime.getPlatformInfo(() => void chrome.runtime.lastError), 20000);
  } else {
    await setBadge("");
  }
}

// Acknowledge playback only after the audio context starts. Chrome closes an
// idle AUDIO_PLAYBACK document itself. Never play twice on an ambiguous reply.
async function playChime(chime, volume) {
  if (!chrome.offscreen || !volume) return;
  try {
    if (!await chrome.offscreen.hasDocument?.()) {
      await chrome.offscreen.createDocument({
        url: "offscreen.html", reasons: ["AUDIO_PLAYBACK"],
        justification: "Play the end-of-countdown chime.",
      });
    }
    const result = await chrome.runtime.sendMessage({ target: "offscreen", type: "beep", chime, volume });
    return !!result?.ok;
  } catch {
    return false;
  }
}

async function audible(chime, volume) {
  if (!volume) return;
  const played = await playChime(chime, volume);
  await chrome.storage.local.set({ timerWarning: played ? "" :
    "Background sound unavailable. Enable system notifications in Timer settings for another alert." }).catch(() => {});
}

async function endNow(expected) {
  const tm = await getTimer();
  if (tm.status !== "running" || tm.endTime > Date.now() || (expected && expected !== tm.endTime)) return;
  await commit({ tm: { ...tm, status: "ended", remaining: 0 } });

  const alerts = await getAlerts();
  if (alerts.sound) {
    const { chime, chimeVolume } = await syncGet({ chime: CHIME_DEFAULT, chimeVolume: VOLUME_DEFAULT });
    await audible(chime, chimeVolume);
  }
  if (alerts.notify && chrome.notifications) {
    await chrome.notifications.create(NOTIFY_ID + ":" + tm.endTime, {
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: chrome.i18n.getMessage("notifyTitle") || "Timer finished",
      message: chrome.i18n.getMessage("notifyBody", [formatTimer(tm.duration || 0)]) || "Your countdown is up.",
      priority: 2,
      requireInteraction: true,
      // Snooze: +1/+5 min restart from the notification. Engines that ignore
      // the buttons key (Safari) just show a button-less notification.
      buttons: [
        { title: chrome.i18n.getMessage("snooze1Min") || "+1 min" },
        { title: chrome.i18n.getMessage("snooze5Min") || "+5 min" },
      ],
    });
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.target === "offscreen" || sender.id !== chrome.runtime.id) return false;
  serial(async () => {
    if (msg.type === "timer:commit") {
      if (!msg.expected || Object.keys(msg.patch).some(k =>
        !["tm", "timers", "timerLast", "timerCollectionLoaded"].includes(k))) throw Error("Invalid patch");
      await commit(msg.patch, msg.expected);
    } else if (msg.type === "timer:ended") await endNow(msg.endTime);
    else if (msg.type === "multi:ended") await endMultiNow(String(msg.id), msg.endTime);
    else await rehydrate(); // legacy start/clear messages reconcile from storage
  }).then(() => sendResponse({ ok: true }), () => sendResponse({ ok: false }));
  return true;
});

chrome.alarms.onAlarm.addListener(alarm => serial(async () => {
  if (alarm.name === ALARM) await endNow();
  else if (alarm.name.startsWith(MULTI_ALARM_PREFIX)) await endMultiNow(alarm.name.slice(MULTI_ALARM_PREFIX.length));
  else return;
  const when = deadlines({ tm: await getTimer(), timers: await getTimers() }).get(alarm.name);
  if (when && !await chrome.alarms.get(alarm.name)) await schedule(alarm.name, when);
}).catch(() => {
  // A transient storage or chain scheduling failure must not lose the only wake.
  return schedule(alarm.name, Date.now() + 30000).catch(() => {});
}));

// The badge follows the timer's stored state and the opt-in toggle, from whichever
// surface changed them (start/pause/reset in a page, the switch in options).
chrome.storage.onChanged.addListener((changes, area) => {
  // tm is always local; timerBadge is a synced preference (sync area when on,
  // local when off), so watch both areas for it.
  if (
    (area === "local" && ("tm" in changes || "timerBadge" in changes || "syncEnabled" in changes)) ||
    (area === "sync" && "timerBadge" in changes)
  ) {
    serial(refreshBadge);
  }
});

// Start (or restart) a countdown from the background — used by the keyboard
// shortcut and the notification snooze buttons. Mirrors the page-side patch shape
// so the popup/full page pick the new state up via storage.onChanged.
async function startCountdown(durationMs) {
  const ms = Math.max(SECOND, Math.min(TIMER_MAX_MS, Math.floor(Number(durationMs) || 0)));
  const endTime = Date.now() + ms;
  await commit({
    tm: { status: "running", endTime, remaining: ms, duration: ms },
    timerLast: Math.round(ms / 1000),
  });
}

// Keyboard shortcut: toggle the active countdown from any tab. Running → pause,
// paused → resume, ended → restart same duration, idle → start the last-used
// duration (if there is one). No-op when idle and nothing has ever been run.
async function toggleTimer() {
  const tm = await getTimer();
  const now = Date.now();
  if (tm.status === "running") {
    await commit({
      tm: { ...tm, status: "paused", remaining: Math.max(0, tm.endTime - now) },
    });
  } else if (tm.status === "paused") {
    const endTime = now + tm.remaining;
    await commit({ tm: { ...tm, status: "running", endTime } });
  } else if (tm.status === "ended" && tm.duration > 0) {
    await startCountdown(tm.duration);
  } else {
    const { timerLast } = await chrome.storage.local.get({ timerLast: 0 });
    if (timerLast > 0) await startCountdown(timerLast * 1000);
  }
}

chrome.commands?.onCommand?.addListener((cmd) => {
  if (cmd === "toggle-timer") return serial(toggleTimer);
});

// Snooze from the system notification: +1 min on button 0, +5 min on button 1.
// Clear the notification once we've armed the next countdown. Multi-timer
// notifications carry their own prefix + id so the snooze restarts that timer.
chrome.notifications?.onButtonClicked?.addListener((id, idx) => serial(async () => {
  const minutes = idx === 0 ? 1 : idx === 1 ? 5 : 0;
  if (!minutes) return;
  const split = id.lastIndexOf(":");
  const deadline = Number(id.slice(split + 1));
  const key = id.slice(0, split);
  if (key === NOTIFY_ID) {
    const tm = await getTimer();
    if (tm.status !== "ended" || tm.endTime !== deadline) return;
    await startCountdown(minutes * 60 * SECOND);
  } else if (key.startsWith(MULTI_NOTIFY_PREFIX)) {
    if (!await snoozeMulti(key.slice(MULTI_NOTIFY_PREFIX.length), minutes, deadline)) return;
  } else return;
  await chrome.notifications.clear(id);
}));

// ---- multi-timer (the full-page "Timers" tab) -----------------------------
// Same alarm + offscreen-chime + notification pattern as the single timer (tm),
// just keyed by each timer's id and stored on a separate `timers` list.
async function getTimers() {
  const { timers } = await chrome.storage.local.get({ timers: [] });
  return Array.isArray(timers) ? timers : [];
}

const newMultiId = () => `mt${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

let multiChimeAt = 0; // last time we played the chime, for the 1.5s debounce window

async function endMultiNow(id, expected) {
  const timers = await getTimers();
  const idx = timers.findIndex((x) => x.id === id);
  if (idx === -1) return;
  const tim = timers[idx];
  if (tim.status !== "running" || tim.endTime > Date.now() || (expected && expected !== tim.endTime)) return;
  const updated = timers.slice();
  updated[idx] = { ...tim, status: "ended", remaining: 0 };

  // Chain auto-advance: if this timer's linkedNext is on and the next row
  // is still idle (untouched by the user), start the next one immediately
  // with its full duration. Skipping non-idle next rows preserves whatever
  // manual state the user set.
  const next = timers[idx + 1];
  let chainedEndTime = 0;
  if (tim.linkedNext && next && next.status === "idle") {
    chainedEndTime = Date.now() + (next.duration || 0);
    updated[idx + 1] = { ...next, status: "running", endTime: chainedEndTime, remaining: next.duration || 0 };
  }
  await commit({ timers: updated });
  // Per-row mute: when this timer's bell is off, skip chime + notification.
  // Common with chains so only the last bell-on row in a sequence rings.
  if (tim.silent) return;

  const alerts = await getAlerts();
  // Debounce the chime so two timers ending within 1.5s don't overlap. Each
  // still gets its own notification (idx-distinct) and its row flips in the UI.
  if (alerts.sound && Date.now() - multiChimeAt > 1500) {
    multiChimeAt = Date.now();
    const { chime, chimeVolume } = await syncGet({ chime: CHIME_DEFAULT, chimeVolume: VOLUME_DEFAULT });
    await audible(chime, chimeVolume);
  }
  if (alerts.notify && chrome.notifications) {
    const labeled = tim.label && tim.label.trim().length > 0;
    await chrome.notifications.create(MULTI_NOTIFY_PREFIX + id + ":" + tim.endTime, {
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: chrome.i18n.getMessage("notifyTitle") || "Timer finished",
      message: labeled
        ? chrome.i18n.getMessage("multiNotifyBodyLabeled", [tim.label]) || `${tim.label} is up.`
        : chrome.i18n.getMessage("notifyBody", [formatTimer(tim.duration || 0)]) || "Your countdown is up.",
      priority: 2,
      requireInteraction: true,
      buttons: [
        { title: chrome.i18n.getMessage("snooze1Min") || "+1 min" },
        { title: chrome.i18n.getMessage("snooze5Min") || "+5 min" },
      ],
    });
  }
}

// Snooze: append a new running timer of the chosen length, carrying over the
// original label so it's clear which one rang. Fresh id; the original "ended"
// row stays in the list for context (the user can remove it from the page).
async function snoozeMulti(originalId, minutes, deadline) {
  const ms = Math.max(SECOND, minutes * 60 * SECOND);
  const timers = await getTimers();
  const original = timers.find((x) => x.id === originalId);
  if (!original || original.status !== "ended" || original.endTime !== deadline || original.snoozedAt === deadline) return;
  if (timers.length >= 8) {
    await chrome.notifications.create("timerFull", {
      type: "basic", iconUrl: "icons/icon128.png", title: "Snooze not started",
      message: "All eight timer slots are in use. Remove a timer before adding another."
    });
    return;
  }
  const id = newMultiId();
  const endTime = Date.now() + ms;
  const newT = {
    id,
    label: original?.label || "",
    status: "running",
    endTime,
    remaining: ms,
    duration: ms,
    // Snooze inherits the original row's bell state — if you muted that timer,
    // its +1/+5 snooze stays muted too. Falls back to silent (off by default).
    silent: original?.silent !== undefined ? original.silent : true,
  };
  original.snoozedAt = deadline;
  await commit({ timers: [...timers, newT] });
  return true;
}

// A running countdown must re-arm its alarm after the SW restarts or the browser
// relaunches; if it already lapsed while we were gone, end it now.
async function rehydrate() {
  let scheduleFailed = false;
  const wanted = deadlines({ tm: await getTimer(), timers: await getTimers() });
  const alarms = await chrome.alarms.getAll();
  for (const alarm of alarms) {
    if ((alarm.name === ALARM || alarm.name.startsWith(MULTI_ALARM_PREFIX)) && !wanted.has(alarm.name)) {
      await chrome.alarms.clear(alarm.name).catch(() => {});
    }
  }
  for (const [name, when] of wanted) {
    try {
      if (when <= Date.now()) {
        if (name === ALARM) await endNow(when);
        else await endMultiNow(name.slice(MULTI_ALARM_PREFIX.length), when);
      } else if (alarms.find(a => a.name === name)?.scheduledTime !== when) {
        await schedule(name, when);
      }
    } catch {
      await schedule(name, Math.max(when, Date.now() + 30000)).catch(() => { scheduleFailed = true; });
    }
  }
  // A full store should not prevent the toolbar from recovering at startup.
  await chrome.storage.local.set({ scheduleFailed }).catch(() => {});
  await refreshBadge();
}

chrome.runtime.onStartup.addListener(() => serial(rehydrate));
chrome.runtime.onInstalled.addListener(() => serial(rehydrate));
serial(rehydrate);
