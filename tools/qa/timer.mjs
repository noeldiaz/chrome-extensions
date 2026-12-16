export const seed = {
  local: {
    tool: "timers",
    timerLast: 3661,
    timerPresets: [10, 60, 3600, 7200, 3601],
    alerts: { sound: true, flash: true },
  },
};
export async function optionsPage(p) {
  await p.evaluate(async () => {
    const { click, all, input, key, el, check, wait } = qa;
    for (const n of all("[data-otab]")) await click(n);
    for (const n of all("input[type=radio],input[type=checkbox]:not(#syncToggle)")) {
      await input(n, true, "change");
      await input(n, false, "change");
    }
    fixture.fail.local = true;
    await input("#alert-notify", true, "change");
    await input("#chime-volume", "25", "change");
    check(!el("#writeError").hidden, "write error shown");
    fixture.fail.local = false;
    await click("#retrySettings");
    check(
      el("#writeError").hidden && fixture.seed.local.chimeVolume === 0.25 && fixture.seed.local.alerts.notify,
      "retry changes",
    );
    await input("#chime-select", "ding", "change");
    for (const v of ["0", "50"]) {
      await input("#chime-volume", v, "change");
      await click("#chime-preview");
    }
    const context = window.AudioContext;
    window.AudioContext = class {
      constructor() {
        throw Error("unavailable");
      }
    };
    await click("#chime-preview");
    window.AudioContext = context;
    const resume = context.prototype.resume;
    context.prototype.resume = async () => {
      throw Error("audio");
    };
    await click("#chime-preview");
    context.prototype.resume = resume;
    const volume = el("#chime-volume");
    volume.dispatchEvent(new Event("change"));
    volume.dispatchEvent(new Event("change"));
    await wait();
    window.AudioContext = window.webkitAudioContext = null;
    await click("#chime-preview");
    await click("#preset-add");
    await key("#preset-h", "a");
    for (const v of [10, 12, 13, 14, 15]) {
      await input("#preset-s", String(v));
      await key("#preset-s", "Enter");
    }
    check(
      fixture.seed.local.timerPresets.length === 8 && !el("#preset-error").classList.contains("hidden"),
      "cap",
    );
    await click("#presets-list button");
    check(fixture.seed.local.timerPresets.length === 7, "remove");
    await chrome.storage.local.set({ timerPresets: null });
    await wait();
    const { load } = await import("./options.js");
    await Promise.all([load(), load()]);
    await chrome.storage.local.set({ syncEnabled: true });
    await wait();
    await chrome.storage.sync.set({ clockFormat: "12" });
    await wait();
    await chrome.storage.local.set({ clockFormat: "24" });
    await wait();
    check(el("[name=clockFormat]:checked").value === "12", "active sync area");
    chrome.storage.sync.get = async () => {
      throw "error";
    };
    // Change away from a failing backend without initiating any external login.
    fixture.seed.local.syncEnabled = false;
    await input("#syncToggle", true, "change");
  });
}
async function audio() {
  const { check, wait } = qa;
  const { playChime } = await import("./chimes.js");
  const ctx = new AudioContext();
  check(playChime(ctx) > 0 && playChime(ctx, { volume: "bad", chime: "unknown" }) > 0, "fallback");
  check(playChime(ctx, { volume: 0 }) === 0, "mute");
  await ctx.close();
  const event = chrome.runtime.onMessage;
  await event.fire({}, {});
  await event.fire({}, { id: "test" });
  await event.fire({ target: "offscreen" }, { id: "test" });
  const beep = (chime) =>
    new Promise((r) => event.fire({ target: "offscreen", type: "beep", chime }, { id: "test" }, r));
  const schedule = setTimeout;
  window.setTimeout = (fn, ms) => schedule(fn, ms >= 300 ? 1 : ms);
  AudioContext.prototype.close = async () => {
    throw Error();
  };
  for (const name of ["classic", "bell", "ding"]) check((await beep(name)).ok, "preview " + name);
  await wait(20);
  AudioContext.prototype.resume = async () => {
    throw Error();
  };
  check(!(await beep("bell")).ok, "unavailable audio");
}
async function worker() {
  const { check, wait } = qa;
  const callbacks = {};
  window.setInterval = (fn, t) => {
    callbacks[t] = fn;
    return t;
  };
  window.clearInterval = () => {};
  const { runtime, alarms, storage, commands } = chrome;
  const log = [];
  let button,
    badge = "";
  chrome.notifications = {
    onButtonClicked: {
      addListener(fn) {
        button = fn;
      },
    },
    create: async (id, spec) => log.push({ id, ...spec }),
    clear: async () => {},
  };
  chrome.action = { setBadgeText: async (spec) => (badge = spec.text) };
  const jobs = new Map();
  alarms.get = async (k) => jobs.get(k);
  alarms.clear = async (k) => jobs.delete(k);
  alarms.getAll = async () => [...jobs.values()];
  alarms.create = async (name, { when }) => jobs.set(name, { name, scheduledTime: when });
  const local = fixture.seed.local;
  const w = await import("./background.js");
  await runtime.onInstalled.fire();
  const send = (msg) => new Promise((r) => runtime.onMessage.fire(msg, { id: "test" }, (v) => r(v.ok)));
  const alarm = (name) => alarms.onAlarm.fire({ name });
  await runtime.onMessage.fire({ target: "offscreen" }, {});
  await runtime.onMessage.fire({}, {});
  await commands.onCommand.fire("other");
  const toggle = () => commands.onCommand.fire("toggle-timer");
  await toggle();
  local.timerLast = 30;
  await toggle();
  await toggle();
  check(local.tm.status === "paused", "pause");
  await toggle();
  check(local.tm.status === "running", "resume");
  local.timerBadge = true;
  await w.refreshBadge();
  check(badge, "badge");
  callbacks[20000]();
  await w.refreshBadge();
  local.tm.status = "ended";
  await callbacks[1000]();
  check(!badge, "clear badge");
  await toggle();
  await storage.onChanged.fire({ timerBadge: {} }, "sync");
  await storage.onChanged.fire({ syncEnabled: {} }, "local");
  await storage.onChanged.fire({ timerBadge: {} }, "local");
  await w.startCountdown(null);
  check(local.tm.duration === 1000, "shortest");
  const commit = (patch, expected) => send({ type: "timer:commit", patch, expected });
  check(
    !(await commit({})) && !(await commit({ foo: 1 }, {})) && !(await commit({ tm: {} }, { tm: null })),
    "invalid patches",
  );
  const future = Date.now() + 30000;
  const current = { status: "running", endTime: future };
  local.tm = current;
  check(await commit({ tm: { ...current, label: "a" } }, { tm: current }), "same deadline");
  check(!(await commit({ tm: { status: "running", endTime: null } }, { tm: local.tm })), "invalid deadline");
  const get = alarms.get;
  alarms.get = async () => null;
  check(!(await commit({ tm: { ...current, endTime: future + 50 } }, { tm: local.tm })), "missing alarm");
  alarms.get = get;
  await alarms.clear("timerEnd");
  await alarm("timerEnd");
  check(jobs.has("timerEnd"), "early alarm");
  await alarm("unknown");
  await send({ type: "legacy" });
  const due = { status: "running", endTime: 1 };
  local.tm = { ...due };
  local.alerts = { sound: true, notify: true };
  chrome.offscreen = { hasDocument: async () => true, createDocument: async () => {} };
  await w.audible("bell", 0);
  await w.playChime("bell", 0);
  await w.playChime("bell", 0.5);
  fixture.fail.message = true;
  await w.playChime("bell", 0.5);
  await w.audible("bell", 0.5);
  check(local.timerWarning.includes("notifications"), "playback warning");
  fixture.fail.local = true;
  await w.audible("bell", 0.5);
  fixture.fail.local = false;
  fixture.fail.message = false;
  chrome.offscreen.hasDocument = async () => false;
  await send({ type: "timer:ended", endTime: 2 });
  check(local.tm.status === "running", "stale");
  await alarm("timerEnd");
  check(local.tm.status === "ended", "expired");
  await button("other:2", 2);
  await button("other:1", 0);
  await button("timerDone:2", 1);
  await button("timerDone:1", 0);
  local.alerts.notify = false;
  local.tm = { ...due };
  await send({ type: "timer:ended", endTime: 1 });
  local.alerts.notify = true;
  local.timers = [
    { id: "a", label: "clock", silent: false, ...due, linkedNext: true },
    { id: "b", status: "idle" },
    { id: "c", ...due },
  ];
  await send({ type: "multi:ended", id: "none" });
  await send({ type: "multi:ended", id: "a", endTime: 2 });
  await runtime.onStartup.fire();
  await alarm("multiEnd:b");
  check(
    log.some((x) => x.id === "multiDone:a:1"),
    "labels",
  );
  await button("multiDone:a:1", 1);
  await button("multiDone:gone:1", 1);
  chrome.i18n.getMessage = () => "";
  local.timers = [{ id: "x", ...due, label: "x" }];
  await alarm("multiEnd:x");
  local.alerts.notify = false;
  local.timers = [{ id: "y", ...due }];
  await alarm("multiEnd:y");
  local.timers = "bad";
  await alarms.create("multiEnd:ghost", { when: 1 });
  await alarms.create("other", { when: 1 });
  alarms.clear = async () => {
    throw Error();
  };
  await runtime.onStartup.fire();
  alarms.create = async () => {
    throw Error();
  };
  local.tm = { ...current, endTime: future + 1 };
  await runtime.onStartup.fire();
  check(local.scheduleFailed, "alarm outage persisted");
  badge = "";
  local.timerBadge = true;
  fixture.fail.local = true;
  await runtime.onStartup.fire();
  fixture.fail.local = false;
  check(badge, "badge recovers even when the status write fails");
  fixture.fail.localRead = true;
  await alarm("timerEnd");
  fixture.fail.localRead = false;
  await wait(30);
}
export async function popup(p) {
  await p.evaluate(async () => {
    const { click, check, el } = qa;
    check(el("[data-tool=timer]").classList.contains("is-active"), "compact mode");
    for (const s of [
      "#clk-analog",
      "#tm-analog",
      ".tm-preset",
      "#sw-start",
      "#sw-second",
      "#sw-start",
      "#sw-second",
      "#tm-start",
      "#tm-reset",
      "#expand",
    ])
      await click(s);
    check(fixture.closed, "expand");
  });
}
export async function more(page) {
  await page("fixture.html", (p) => p.evaluate(worker));
  await page("offscreen.html", (p) => p.evaluate(audio));
  await page(
    "app.html",
    async (p) => {
      await p.evaluate(clocks);
      await p.evaluate(rows);
      await p.evaluate(collections);
      await p.evaluate(incomplete);
    },
    seed,
  );
  await page("fixture.html", (p) => p.evaluate(sparse));
}
async function clocks() {
  const { click, input, key, wait, check, el, all } = qa;
  const u = await import("./controllers.js"),
    s = u.state;
  const area = chrome.storage.local;
  await area.set({ scheduleFailed: true });
  await click("#retryAlarms");
  check(fixture.messages.at(-1).type === "timer:reconcile", "retry missing alarms");
  await area.set({ scheduleFailed: false });
  await area.set({ timerWarning: "Sound unavailable" });
  check(!el("#alertWarning").hidden, "background sound failure");
  await area.set({ timerWarning: "" });
  let released = 0;
  Object.defineProperty(navigator, "wakeLock", {
    value: {
      request: async () => {
        const sentinel = new EventTarget();
        sentinel.release = async () => {
          released++;
          sentinel.dispatchEvent(new Event("release"));
        };
        return sentinel;
      },
    },
  });
  document.documentElement.requestFullscreen = async () => {
    throw Error();
  };
  await key(document, "f");
  document.exitFullscreen = async () => {};
  Object.defineProperty(document, "fullscreenElement", { value: document.body, configurable: true });
  await key(document, "F");
  document.dispatchEvent(new Event("fullscreenchange"));
  for (const k of ["a", " "]) await key(document, k);
  await key("#fullscreen", " ");
  await key("#mt-label", " ");
  for (const id of ["alarm-toggle", "flash-toggle"]) for (let i = 0; i < 2; i++) await click("#" + id);
  await click("[data-tool=clock]");
  for (const id of [
    "clk-12",
    "clk-analog",
    "clk-seconds",
    "clk-numbers",
    "clk-date",
    "clk-24",
    "clk-digital",
    "clk-date",
  ])
    await click("#" + id);
  u.reduceMotionMQ.dispatchEvent(new MediaQueryListEvent("change", { matches: true }));
  await click("#clk-analog");
  await click("#clk-seconds");
  await click("[data-tool=stopwatch]");
  await key(document, " ");
  await wait(45);
  await click("#sw-second");
  await click("#sw-trim");
  check(all("#sw-laps li").length === 1, "lap");
  await click("#sw-start");
  await click("#sw-second");
  await click("[data-tool=timer]");
  await click("#tm-reset");
  await click("#tm-start");
  await key("#tm-h", "a");
  await click(".tm-preset");
  await input("#tm-s", "20");
  await key("#tm-s", "Enter");
  await wait(60);
  check(s.tm.status === "running" && document.title.includes("—"), "title");
  await click("#tm-analog");
  await click("#tm-numbers");
  await key(document, " ");
  await click("#tm-start");
  for (const [ms, total] of [
    [20000, 20000],
    [800000, 900000],
    [1, 900000],
    [0, 0],
  ])
    u.renderTimerDial(ms, total, ms ? "running" : "ended");
  check(u.tickLabel(61, 60) === "1:01", "fractional tick");
  await click("#tm-trim");
  await click("#tm-digital");
  await area.set({ tm: { status: "running", endTime: 5, duration: 10000 }, timerOvertime: true });
  await wait(70);
  check(fixture.messages.filter((x) => x.type === "timer:ended").length === 1, "single expiry");
  await area.set({ tm: { status: "ended", endTime: 5, duration: 10000 } });
  await wait(30);
  check(el("#tm-time").textContent.startsWith("+"), "overtime");
  await click("#tm-start");
  await click("#tm-reset");
  check(released, "wake release");
  await area.set({ timerPresets: "invalid" });
  await wait();
  await chrome.storage.session.set({ other: "x" });
  await area.remove("tool");
  await Promise.all([
    chrome.storage.onChanged.fire({ clockDate: {} }, "sync"),
    chrome.storage.onChanged.fire({ clockDate: {} }, "local"),
  ]);
  await area.set({ syncEnabled: true });
  await wait();
  await area.set({ syncEnabled: false });
  await wait();
  const translate = chrome.i18n.getMessage;
  chrome.i18n.getMessage = () => "";
  await chrome.storage.onChanged.fire({}, "local");
  chrome.i18n.getMessage = translate;
  u.announce("");
  u.setPrimaryIcon(null, "play");
  fixture.fail.reply = "rejected";
  await click(".tm-preset");
  await click("#tm-start");
  await wait(50);
  fixture.fail.reply = false;
  check(u.state.tm.status === "idle", "revert rejected schedule");
  check(!el("#saveFailure").hidden, "schedule warning");
  await click("#retryChange");
  check(el("#saveFailure").hidden && u.state.tm.status === "running", "manual retry");
  fixture.fail.local = true;
  await u.persist({ timerCollections: [{ name: "Draft", items: [] }] });
  check(!el("#saveFailure").hidden, "collection failure");
  fixture.fail.local = false;
  await click("#dismissChange");
  delete document.fullscreenElement;
  document.dispatchEvent(new Event("fullscreenchange"));
  await click("[data-tool=timers]");
}
async function rows() {
  const { el, all, click, key, input, check, wait, confirm } = qa;
  const u = await import("./controllers.js");
  const row = (i) => all("[data-mtid]")[i],
    btn = (i, j) => row(i).querySelectorAll("button")[j];
  await click("#mt-add");
  await key("#mt-h", "a");
  for (let i = 0; i < 4; i++) {
    await input("#mt-s", "30");
    if (!i) await input("#mt-label", "Example");
    if (i === 1) await key("#mt-s", "Enter");
    else await click("#mt-add");
  }
  const ids = u.state.timers.map((x) => x.id);
  const grip = () => el("[aria-keyshortcuts]");
  await key(grip(), "x");
  await key(grip(), "ArrowUp");
  await key(grip(), "ArrowDown");
  check(u.state.timers[1].id === ids[0], "keyboard move " + u.state.timers.map((t) => ids.indexOf(t.id)));
  check(
    document.activeElement.hasAttribute("aria-keyshortcuts"),
    "grip focus " +
      document.activeElement.tagName +
      " " +
      u.state.tool +
      " " +
      grip().getBoundingClientRect().width,
  );
  await key(document.activeElement, "ArrowUp");
  check(u.state.timers[0].id === ids[0], "keyboard restore");
  check(ids.length === 4, "add timers");
  await input(row(0).querySelector("input"), "Changed", "change");
  await click(btn(0, 4));
  await click(btn(0, 5));
  check(u.state.timers[0].linkedNext && !u.state.timers[0].silent, "link");
  const transfer = new DataTransfer();
  const drag = (i, type, y = 0) =>
    row(i).dispatchEvent(new DragEvent(type, { dataTransfer: transfer, clientY: y }));
  for (const type of ["pointerdown", "pointerup"]) btn(0, 0).dispatchEvent(new PointerEvent(type));
  drag(0, "dragend");
  drag(0, "dragover");
  drag(0, "drop");
  drag(0, "dragstart");
  drag(0, "dragover");
  drag(0, "drop");
  drag(1, "dragover");
  drag(2, "dragover");
  drag(2, "dragover");
  drag(2, "dragover", 900);
  drag(3, "dragover");
  drag(2, "dragleave");
  drag(3, "dragleave");
  drag(3, "drop", 1000);
  drag(0, "dragend");
  await wait();
  check(u.state.timers.at(-1).id === ids[1], "chain moved together");
  u.multiReorder(ids[0], ids[2], false);
  await wait();
  u.multiReorder(ids[0], ids[0], false);
  u.multiReorder(ids[0], ids[1], true);
  u.multiReorder("bad", ids[0], true);
  u.multiReorder(ids[0], "bad", false);
  await click(btn(0, 1));
  u.multiBeginEdit(ids[0]);
  u.multiSaveEdit(ids[0], 5000);
  await wait();
  await click(btn(0, 1));
  await click(btn(0, 3));
  const field = () => row(0).querySelectorAll("input[type=number]")[2];
  await input(field(), "10");
  await key(field(), "x");
  await key(field(), "Enter");
  check(u.state.timers[0].remaining === 10000, "edit paused");
  await click(btn(0, 1));
  await click(btn(1, 1));
  check(u.state.timers[0].status === "idle", "sibling reset");
  await click(btn(1, 2));
  await click(btn(0, 3));
  await key(field(), "Escape");
  u.multiCancelEdit();
  await click(btn(0, 3));
  await click(btn(0, 2));
  await click(btn(0, 3));
  await input(field(), "0");
  await click(btn(0, 1));
  await input(field(), "20");
  await click(btn(0, 1));
  await click(btn(0, 3));
  u.renderMultiTimers();
  const patch = async (timers) => {
    await chrome.storage.local.set({ timers });
    await wait(35);
  };
  const current = () => structuredClone(u.state.timers);
  let batch = current();
  Object.assign(batch[0], { status: "running", endTime: 4 });
  Object.assign(batch[1], { status: "paused", remaining: 1000 });
  await patch(batch);
  await wait(50);
  check(fixture.messages.filter((x) => x.type === "multi:ended").length === 1, "one end message");
  u.multiResume(ids[1]);
  await wait();
  check(u.state.timers[0].status === "idle", "resume chain");
  batch = current();
  batch[1].status = "paused";
  await patch(batch);
  u.multiStart(ids[0]);
  await wait();
  batch = current();
  batch[0].status = "ended";
  batch[1].status = "other";
  await patch(batch);
  u.multiToggle(ids[0]);
  u.multiToggle(ids[1]);
  await wait();
  await click(btn(0, 6));
  await confirm(false);
  await click(btn(3, 6));
  await confirm();
  await u.multiRemove("missing");
  u.multiToggle("missing");
  check(u.state.timers.length === 3, "remove");
  batch = current();
  await patch(Array.from({ length: 8 }, (_, i) => ({ id: "row" + i, status: "idle", duration: 2000 })));
  await input("#mt-s", "20");
  await click("#mt-add");
  check(u.state.timers.length === 8, "timer cap");
  await patch(batch);
}
async function collections() {
  const { el, all, click, key, input, check, wait, confirm } = qa;
  const u = await import("./controllers.js");
  const bar = (i) => all("#mt-bar button").at(i);
  const save = async (name) => {
    await click(bar(0));
    await input("[role=dialog] input", name);
    await key("[role=dialog] input", "Enter");
    await wait(30);
  };
  await click(bar(0));
  await key("[role=dialog] input", "x");
  await confirm(true);
  await confirm(false);
  await save("B");
  await save("A");
  check(u.state.timerCollections.map((x) => x.name).join() === "A,B", "sorted");
  for (const ok of [false, true]) {
    await save("B");
    await confirm(ok);
    await wait(25);
    await click(bar(1));
    await confirm(ok);
    await click("#mt-loaded-name button");
    await confirm(ok);
    await input("#mt-bar select", ok ? "A" : "B", "change");
    await confirm(ok);
  }
  await input("#mt-bar select", "A", "change");
  await click(bar(-2));
  await click("[role=dialog] li button");
  await confirm(false);
  await wait();
  await click(all("[role=dialog] button").at(-1));
  for (const ok of [false, true]) {
    await click(bar(-1));
    await confirm(ok);
  }
  check(!u.state.timers.length, "clear");
  await u.multiClearAll();
  await u.multiResetAll();
  await u.saveCurrentCollection();
  await u.updateLoadedCollection();
  await input("#mt-bar select", "", "change");
  await u.loadCollection("missing");
  await u.loadCollection("B");
  await wait();
  for (const name of ["A", "B"]) {
    const pending = u.deleteCollection(name);
    await confirm();
    await pending;
  }
  u.openManageCollections();
  await key(document, "Escape");
  const choice = u.promptModal({ initial: "X", confirmLabel: "ok", cancelLabel: "cancel" });
  await wait();
  await key(document, "Tab", { shiftKey: true });
  await key(document, "Tab");
  await key(document, "Tab");
  // AUD-049: focus stays inside the prompt and F never toggles fullscreen behind it.
  const modal = document.querySelector('[aria-modal="true"]');
  check(modal?.contains(document.activeElement), "focus contained in prompt");
  const fs = document.documentElement.requestFullscreen;
  let toggled = 0;
  document.documentElement.requestFullscreen = async () => void toggled++;
  await key(document.activeElement, "f");
  await key(document.activeElement, "F");
  document.documentElement.requestFullscreen = fs;
  check(!toggled, "F ignored behind prompt");
  await confirm();
  check((await choice) === "X", "prompt");
  const older = u.confirmModal({});
  const newer = u.confirmModal({ cancelLabel: "no" });
  await key(document, "Escape");
  await newer;
  await click(el("[role=dialog]").parentElement);
  await older;
  await chrome.storage.local.set({
    timerCollections: [{ name: "old" }, { name: "one", items: [{}] }],
    timerCollectionLoaded: "gone",
  });
  await wait();
  await u.updateLoadedCollection();
  u.openManageCollections();
  await key(document, "Escape");
  await chrome.storage.local.set({ timers: [] });
  await wait();
  await u.loadCollection("old");
  await wait();
  await u.loadCollection("one");
  await wait();
  u.multiBeginEdit(u.state.timers[0].id);
  u.multiCancelEdit();
  u.collectionItemsFromState();
}
async function sparse() {
  const u = await import("./controllers.js");
  window.matchMedia = undefined;
  await import("./controllers.js?noMedia");
  fixture.seed.local.alerts = null;
  await u.initApp();
  u.announce("test");
  u.multiAdd();
  u.renderTimerDial(0, 0, "idle");
  u.clearInputs();
  u.setInputsFromSeconds(5);
  u.clearMtInputs();
  u.makeIcon("unknown");
  u.bg("legacy");
  u.beep();
  u.state.alerts = { sound: false, flash: false };
  u.fireAlerts();
  const ctx = window.AudioContext;
  window.AudioContext = window.webkitAudioContext = null;
  u.primeAudio();
  window.AudioContext = ctx;
  ctx.prototype.resume = ctx.prototype.close = async () => {
    throw Error();
  };
  u.primeAudio();
  document.dispatchEvent(new Event("visibilitychange"));
  Object.defineProperty(document, "hidden", { value: true });
  document.dispatchEvent(new Event("visibilitychange"));
  Object.defineProperty(document, "activeElement", { value: null });
  const modal = u.openModal((card, close) => {
    card.onclick = () => close(null);
  });
  await qa.click("[role=dialog]");
  await modal;
}
async function incomplete() {
  const u = await import("./controllers.js");
  const { check, input, click, confirm, wait, key, el } = qa;
  const { els } = u;
  for (const key of [
    "clockTime",
    "clockDate",
    "swStartLabel",
    "swSecondLabel",
    "swSecond",
    "tmTime",
    "tmStartLabel",
  ])
    els[key] = null;
  u.state.clockStyle = u.state.timerStyle = "digital";
  u.renderClock();
  u.renderStopwatch();
  u.renderTimer();
  const sample = { id: "stale", duration: 30000, status: "idle", silent: true };
  u.state.timers = [sample];
  u.renderMultiTimers();
  const label = el("[data-mtid] input");
  u.state.timers = null;
  u.tickMultiTimers();
  await u.updateWakeLock();
  u.renderLoadedName();
  u.state.timerCollections = null;
  u.state.timerCollectionLoaded = "gone";
  u.renderCollectionBar();
  u.openManageCollections();
  await key(document, "Escape");
  await u.updateLoadedCollection();
  await u.loadCollection("stale");
  const del = u.deleteCollection("gone");
  await confirm(false);
  await del;
  u.multiBeginEdit("gone");
  await u.multiRemove("stale");
  u.multiToggle("missing");
  u.multiReorder("bad", "absent");
  check(!u.collectionItemsFromState().length, "no rows");
  u.state.timers = [sample];
  u.multiBeginEdit("stale");
  u.state.timers = null;
  u.renderMultiTimers();
  for (const action of [
    u.multiStart,
    u.multiPause,
    u.multiResume,
    u.multiRestart,
    u.toggleSilent,
    u.toggleLinkedNext,
    u.multiSaveEdit,
  ]) {
    u.state.timers = null;
    action("stale", 5000);
    await wait();
    check(!u.state.timers.length, "stale edits stay empty");
  }
  u.state.timers = null;
  await input(label, "stale", "change");
  await wait();
  u.state.timers = null;
  await input("#mt-s", "30");
  await click("#mt-add");
  await wait();
  check(u.state.timers.length === 1, "add without existing rows");
  u.state.timerCollections = null;
  const save = u.saveCurrentCollection();
  await wait();
  await input("[role=dialog] input", "New");
  await confirm();
  await save;
  await chrome.storage.local.set({ timers: [{ ...sample, status: "running", endTime: 1 }] });
  await wait(60);
  check(
    fixture.messages.some((x) => x.id === "stale" && x.type === "multi:ended"),
    "silent end",
  );
  await wait(1700);
}
