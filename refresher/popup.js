import {
  MIN_TOTAL_SECONDS,
  PROTECTED_URL,
  SCROLL_ORIGINS,
  alarmName,
  secondsUntil,
  formatMMSS,
  intervalLabel,
  statsLabel,
  readInterval as parseInterval,
} from "./lib.js";
import { localize, t } from "./i18n.js";
import { syncGet, syncSet, isSyncOn } from "./sync.js";

const minutesEl = document.getElementById("minutes");
const secondsEl = document.getElementById("seconds");
const statusEl = document.getElementById("status");
const presetsEl = document.getElementById("presets");
const addEl = document.getElementById("add");
const listEl = document.getElementById("list");
const emptyEl = document.getElementById("empty");
const countEl = document.getElementById("count");
const preserveScrollEl = document.getElementById("preserveScroll");
const themeToggleEl = document.getElementById("theme-toggle");
const moonIconEl = document.getElementById("moon-icon");
const sunIconEl = document.getElementById("sun-icon");

let countdownTimer = null;

const osThemeMedia = window.matchMedia("(prefers-color-scheme: dark)");

async function loadTheme() {
  const { theme } = await chrome.storage.local.get({ theme: null });
  applyTheme(theme === "dark" || (theme == null && osThemeMedia.matches));
}

osThemeMedia.addEventListener("change", async (e) => {
  const { theme } = await chrome.storage.local.get({ theme: null });
  if (theme == null) applyTheme(e.matches);
});

function applyTheme(isDark) {
  document.documentElement.classList.toggle("dark", isDark);
  moonIconEl.classList.toggle("hidden", isDark);
  sunIconEl.classList.toggle("hidden", !isDark);
  document.body.classList.remove("invisible");
}

async function toggleTheme() {
  const isDark = !document.documentElement.classList.contains("dark");
  applyTheme(isDark);
  await chrome.storage.local.set({ theme: isDark ? "dark" : "light" });
}

function readInterval() {
  return parseInterval(minutesEl.value, secondsEl.value);
}

function highlightActivePreset(totalSeconds) {
  for (const btn of presetsEl.querySelectorAll(".preset-btn")) {
    btn.classList.toggle("is-active", Number(btn.dataset.seconds) === totalSeconds);
  }
}

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

// --- live countdown (popup only; SW runs no timers) ---

let ticking = false;
async function tickCountdown() {
  if (ticking) return;
  ticking = true;
  try { await paintCountdown(); } finally { ticking = false; }
}

async function paintCountdown() {
  const alarms = new Map((await chrome.alarms.getAll()).map(a => [a.name, a]));
  for (const span of listEl.querySelectorAll("[data-countdown]")) {
    const alarm = alarms.get(alarmName(span.dataset.countdown));
    const remaining = alarm ? secondsUntil(alarm.scheduledTime) : NaN;
    span.textContent = Number.isFinite(remaining) ? formatMMSS(remaining) : "--:--";
  }
  for (const el of listEl.querySelectorAll("[data-stats]")) {
    const count = Number(el.dataset.count) || 0;
    const last = el.dataset.last ? Number(el.dataset.last) : null;
    el.textContent = statsLabel(count, last); // recompute "ago" each tick
  }
}

function startCountdown() {
  stopCountdown();
  tickCountdown();
  countdownTimer = setInterval(tickCountdown, 1000);
}

function stopCountdown() {
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
}

// --- target list ---

function buildRow(tabId, target) {
  const row = document.createElement("div");
  row.className =
    "rounded-md border border-slate-200 bg-white px-3 py-2 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:shadow-none";

  const head = document.createElement("div");
  head.className = "flex items-baseline justify-between gap-3";

  const label = target.tabTitle || t("rowTabFallback", [String(tabId)]);

  const title = document.createElement("div");
  title.className = "truncate text-sm text-slate-900 dark:text-slate-100";
  title.textContent = label;
  title.title = label;

  const countdown = document.createElement("div");
  countdown.className = "shrink-0 text-sm font-medium tabular-nums text-blue-700 dark:text-blue-400";
  countdown.dataset.countdown = String(tabId);

  head.append(title, countdown);

  const foot = document.createElement("div");
  foot.className = "mt-1 flex items-center justify-between";

  const interval = document.createElement("span");
  interval.className = "text-xs text-slate-500 dark:text-slate-400";
  interval.textContent = t("rowEvery", [intervalLabel(target.minutes, target.seconds)]);

  const actions = document.createElement("div");
  actions.className = "flex items-center gap-5";

  const go = document.createElement("button");
  go.type = "button";
  go.className = "text-xs text-blue-600 hover:underline dark:text-blue-400";
  go.textContent = t("rowGo");
  go.title = t("rowSwitchTo", [label]);
  go.setAttribute("aria-label", t("rowSwitchTo", [label]));
  go.addEventListener("click", () => jumpToTab(tabId));

  const stop = document.createElement("button");
  stop.type = "button";
  stop.className = "text-xs text-red-600 hover:underline dark:text-red-400";
  stop.textContent = t("rowStop");
  stop.title = t("rowStopRefreshing", [label]);
  stop.setAttribute("aria-label", t("rowStopRefreshing", [label]));
  stop.addEventListener("click", () => stopTarget(tabId));

  actions.append(go, stop);
  foot.append(interval, actions);

  const stats = document.createElement("div");
  stats.className = "mt-0.5 text-[11px] tabular-nums text-slate-400 dark:text-slate-500";
  stats.dataset.stats = String(tabId);
  stats.dataset.count = String(target.count || 0);
  stats.dataset.last = target.lastRefresh ? String(target.lastRefresh) : "";
  stats.textContent = statsLabel(target.count || 0, target.lastRefresh || null);

  row.append(head, foot, stats);
  return row;
}

const targetKey = chrome.storage.session ? "targets" : "sessionTargets";
async function getTargets() {
  return (await (chrome.storage.session || chrome.storage.local).get({ [targetKey]: {} }))[targetKey];
}
let draw = 0;
async function renderList() {
  const current = ++draw;
  const targets = await getTargets();
  if (current !== draw) return;
  const ids = Object.keys(targets);

  listEl.replaceChildren();
  countEl.textContent = ids.length ? String(ids.length) : "";
  emptyEl.hidden = ids.length > 0;

  for (const id of ids) listEl.appendChild(buildRow(Number(id), targets[id]));

  if (ids.length) startCountdown();
  else stopCountdown();

  await updateAddButton(targets);
  const { savedSchedules } = await chrome.storage.local.get({ savedSchedules: {} });
  if (current !== draw) return;
  const suggestions = document.getElementById("suggestions");
  suggestions.replaceChildren();
  for (const [id, schedule] of Object.entries(savedSchedules)) {
    if (Object.values(targets).some(t => t.generation === id)) continue;
    const total = Math.max(MIN_TOTAL_SECONDS, schedule.minutes * 60 + schedule.seconds);
    const row = document.createElement("div");
    const reconnect = document.createElement("button");
    reconnect.textContent = "Reconnect " + formatMMSS(total) + " to this tab";
    reconnect.onclick = async () => { await applyPreset(total); await addOrUpdate(id); };
    const forget = document.createElement("button");
    forget.textContent = "Forget";
    forget.onclick = async () => {
      await chrome.runtime.sendMessage({type: "forget", id});
      await renderList();
    };
    row.append(reconnect, " · ", forget);
    suggestions.append(row);
  }
}

async function updateAddButton(targets) {
  const tab = await activeTab();
  const already = tab && String(tab.id) in targets;
  addEl.textContent = already ? t("updateInterval") : t("refreshThisTab");
}

// --- actions ---

async function commitIntervalFields() {
  const { minutes, seconds, total } = readInterval();
  minutesEl.value = minutes;
  secondsEl.value = seconds;
  if (total >= MIN_TOTAL_SECONDS) await syncSet({ minutes, seconds }).catch(() => { statusEl.textContent = t("cannotRefresh"); });
  highlightActivePreset(total);
  return { minutes, seconds, total };
}

const retry = document.getElementById("retrySchedule");
function retrySchedule(action) {
  statusEl.textContent = "Schedule change unconfirmed. Check the tab and retry.";
  retry.hidden = false;
  retry.onclick = action;
}

async function addOrUpdate(reconnect) {
  retry.hidden = true;
  const { minutes, seconds, total } = await commitIntervalFields();
  if (total < MIN_TOTAL_SECONDS) {
    statusEl.textContent = t("minIntervalError", [String(MIN_TOTAL_SECONDS)]);
    return;
  }
  const tab = await activeTab();
  if (!tab) return;
  if (PROTECTED_URL.test(tab.url || "")) {
    statusEl.textContent = t("cannotRefresh");
    return;
  }
  statusEl.textContent = "";
  try {
    const reply = await chrome.runtime.sendMessage({
      type: "arm", reconnect,
      tabId: tab.id,
      totalSeconds: total,
      tabTitle: tab.title || "",
      windowId: tab.windowId,
      minutes,
      seconds,
    });
    if (!reply?.ok) throw Error();
  } catch {
    retrySchedule(() => addOrUpdate(reconnect));
    return;
  }
  await renderList();
}

async function stopTarget(tabId) {
  retry.hidden = true;
  statusEl.textContent = "";
  try {
    const reply = await chrome.runtime.sendMessage({ type: "disarm", tabId });
    if (!reply?.ok) throw Error();
  } catch {
    retrySchedule(() => stopTarget(tabId));
    return;
  }
  await renderList();
}

async function jumpToTab(tabId) {
  try {
    const tab = await chrome.tabs.get(tabId);
    await chrome.tabs.update(tabId, { active: true });
    if (tab.windowId != null) await chrome.windows.update(tab.windowId, { focused: true });
    window.close();
  } catch {
    statusEl.textContent = t("cannotRefresh");
  }
}

async function applyPreset(totalSeconds) {
  minutesEl.value = Math.floor(totalSeconds / 60);
  secondsEl.value = totalSeconds % 60;
  await commitIntervalFields();
  await updateAddButton(await getTargets());
}

function blockNonInteger(e) {
  // block decimal point, exponent, sign — restrict to whole numbers only
  if (["e", "E", "+", "-", "."].includes(e.key)) e.preventDefault();
}

// --- wiring ---

addEl.addEventListener("click", () => addOrUpdate());
themeToggleEl.addEventListener("click", toggleTheme);
document.getElementById("settings").addEventListener("click", () => chrome.runtime.openOptionsPage());

// chrome.permissions.request must run inside the user gesture, before any await.
preserveScrollEl.addEventListener("change", async () => {
  if (preserveScrollEl.checked) {
    const granted = await chrome.permissions.request({ origins: SCROLL_ORIGINS });
    if (!granted) {
      preserveScrollEl.checked = false;
      statusEl.textContent = t("scrollNeedsAccess");
      return;
    }
    statusEl.textContent = "";
    await chrome.storage.local.set({ preserveScroll: true });
  } else {
    await chrome.storage.local.set({ preserveScroll: false });
    await chrome.permissions.remove({ origins: SCROLL_ORIGINS }).catch(() => {}); // tidy up the grant
  }
});

for (const el of [minutesEl, secondsEl]) {
  el.addEventListener("change", commitIntervalFields);
  el.addEventListener("keydown", (e) => {
    blockNonInteger(e);
    if (e.key === "Enter") {
      e.preventDefault();
      commitIntervalFields();
    }
  });
}

presetsEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".preset-btn");
  if (!btn) return;
  const total = Number(btn.dataset.seconds);
  if (Number.isFinite(total) && total > 0) applyPreset(total);
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === (chrome.storage.session ? "session" : "local") && changes[targetKey]) renderList();
});

// Live-refresh the refresh defaults (interval + scroll) when another signed-in
// device changes them — only meaningful while sync is the active area.
chrome.storage.onChanged.addListener(async (_changes, area) => {
  if (area === "sync" && (await isSyncOn())) await loadDefaults();
});

async function loadPreserveScroll() {
  const { preserveScroll } = await chrome.storage.local.get({ preserveScroll: false });
  // Reflect the real grant — the user may have revoked the host permission in settings.
  const granted = preserveScroll && (await chrome.permissions.contains({ origins: SCROLL_ORIGINS }));
  preserveScrollEl.checked = granted;
  if (preserveScroll && !granted) statusEl.textContent = t("scrollNeedsAccess");
}

// Load the synced refresh defaults (interval + scroll) into the popup fields.
// Shared by initial load() and the sync onChanged listener.
async function loadDefaults() {
  const { minutes, seconds } = await syncGet({ minutes: 15, seconds: 0 });
  const total = Math.max(MIN_TOTAL_SECONDS, minutes * 60 + seconds);
  minutesEl.value = Math.floor(total / 60);
  secondsEl.value = total % 60;
  highlightActivePreset(total);
  await loadPreserveScroll();
}

async function load() {
  await loadDefaults();
  await renderList();
}

localize();
if (MIN_TOTAL_SECONDS === 60) {
  const shortest = presetsEl.querySelector('[data-seconds="30"]');
  shortest.disabled = true;
  shortest.textContent = "60s minimum";
}
loadTheme();
load();
