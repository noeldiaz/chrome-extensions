import test from "node:test";
import assert from "node:assert/strict";

test("worker serializes schedules, rechecks audio and invalidates delayed retries", async (t) => {
  const listeners = new Set();
  const event = () => ({
    addListener(fn) {
      this.fire = fn;
    },
  });
  const tabs = new Map([1, 2, 3].map((id) => [id, { id, url: "https://example.test", audible: id === 1 }]));
  const alarms = new Map(),
    ticks = new Set(),
    retries = [],
    reloads = [];
  let session = {},
    rejectWrite = false,
    rejectCreate = false,
    fail = false;
  t.mock.method(globalThis, "setInterval", (fn) => {
    ticks.add(fn);
    return fn;
  });
  t.mock.method(globalThis, "clearInterval", (fn) => ticks.delete(fn));
  t.mock.method(globalThis, "setTimeout", (fn) => retries.push(fn));
  globalThis.chrome = {
    storage: {
      local: { set: async () => {}, get: async (d) => ({ ...d, targets: { 1: {} } }) },
      session: {
        get: async (d) => structuredClone({ ...d, ...session }),
        set: async (v) => {
          if (rejectWrite) throw Error();
          session = structuredClone(v);
        },
      },
    },
    action: {},
    runtime: { id: "test", onStartup: event(), onInstalled: event(), onMessage: event() },
    tabs: {
      get: async (id) => tabs.get(id),
      onRemoved: event(),
      onUpdated: { addListener: (f) => listeners.add(f), removeListener: (f) => listeners.delete(f) },
      reload: async (id) => {
        reloads.push(id);
        if (fail) throw Error();
      },
    },
    alarms: {
      onAlarm: event(),
      getAll: async () => [...alarms.values()],
      get: async (n) => alarms.get(n),
      clear: async (n) => alarms.delete(n),
      create: async (name, o) => {
        if (rejectCreate) throw Error();
        alarms.set(name, { name, ...o });
      },
    },
  };
  await import("../background.js");
  const msg = (tabId, type = "arm") =>
    new Promise((resolve) =>
      globalThis.chrome.runtime.onMessage.fire(
        { type, tabId, reconnect: "old", totalSeconds: 60, minutes: 1, seconds: 0 },
        { id: "test" },
        (r) => resolve(r.ok),
      ),
    );
  const fire = () => globalThis.chrome.alarms.onAlarm.fire({ name: "refresher-tick:1" });
  await fire();
  assert.equal(await msg(1, "forget"), true);
  assert.deepEqual(reloads, []);
  assert.deepEqual(await Promise.all([msg(1), msg(2)]), [true, true]);
  assert.equal(ticks.size, 0);
  await fire();
  assert.deepEqual(reloads, [2]);
  tabs.get(1).audible = false;
  await Promise.all([fire(), ...Array.from(listeners, (f) => f(1, { title: "Updated" }))]);
  assert.equal(session.targets[1].tabTitle, "Updated");
  assert.equal(session.targets[1].count, 1);
  await msg(1);
  assert.deepEqual(reloads, [2, 1]);
  rejectCreate = true;
  assert.equal(await msg(3), false);
  rejectCreate = false;
  rejectWrite = true;
  assert.equal(await msg(3), false);
  rejectWrite = false;
  assert.equal(alarms.size, 2);
  await msg(2, "disarm");
  assert.equal(ticks.size, 2);
  fail = true;
  for (const action of ["audio", "retry", "arm", "disarm"]) {
    await fire();
    const before = reloads.length;
    if (action === "audio") tabs.get(1).audible = true;
    else if (action !== "retry") await msg(1, action);
    await retries.shift()();
    assert.equal(reloads.length, before + Number(action === "retry"));
    tabs.get(1).audible = false;
  }
  assert.equal(ticks.size, 0);
  assert.equal(alarms.size, 0);
});

test("worker wake, lost bindings, stale titles, scroll lifecycle and fallback", async (t) => {
  const event = () => {
    const listeners = new Set();
    return {
      addListener: (f) => listeners.add(f),
      removeListener: (f) => listeners.delete(f),
      fire: (...args) => Promise.all([...listeners].map((f) => f(...args))),
      listeners,
    };
  };
  const alarms = new Map(),
    timers = new Set(),
    delays = new Set();
  t.mock.method(globalThis, "setInterval", (fn) => {
    timers.add(fn);
    return fn;
  });
  t.mock.method(globalThis, "clearInterval", (f) => timers.delete(f));
  t.mock.method(globalThis, "setTimeout", (fn) => {
    delays.add(fn);
    return fn;
  });
  t.mock.method(globalThis, "clearTimeout", (f) => delays.delete(f));
  const data = { preserveScroll: true, targets: { 7: { minutes: 1, seconds: 0 }, 8: {} } };
  const area = {
    get: async (d) => structuredClone({ ...d, ...data }),
    set: async (v) => Object.assign(data, structuredClone(v)),
  };
  const tab = { id: 7, url: "https://example.test" },
    restored = [];
  let x = 10,
    fail = false,
    reloads = 0;
  const api = (globalThis.chrome = {
    storage: { local: area, session: area },
    permissions: { contains: async () => true },
    action: {},
    runtime: {
      id: "test",
      onStartup: event(),
      onInstalled: event(),
      onMessage: event(),
      getPlatformInfo: (cb) => cb(),
    },
    tabs: {
      get: async (id) => {
        if (id !== 7) throw Error();
        return { ...tab };
      },
      onUpdated: event(),
      onRemoved: event(),
      reload: async () => {
        reloads++;
      },
    },
    alarms: {
      onAlarm: event(),
      getAll: async () => [...alarms.values()],
      get: async (n) => alarms.get(n),
      create: async (name, spec) => {
        if (!fail) alarms.set(name, { name, ...spec });
      },
      clear: async (n) => alarms.delete(n),
    },
    scripting: { executeScript: async ({ func, args }) => [{ result: func(...(args || [])) }] },
  });
  globalThis.location = { href: tab.url };
  globalThis.window = {
    get scrollX() {
      return x;
    },
    scrollY: 0,
    scrollTo: (...args) => restored.push(args),
  };
  alarms.set("refresher-tick:9", { name: "refresher-tick:9" });
  const name = "refresher-tick:7";
  await import("../background.js?wake");
  const alarm = (scheduledTime = Date.now()) => api.alarms.onAlarm.fire({ name, scheduledTime });
  const send = (overrides = {}) =>
    new Promise((resolve) =>
      api.runtime.onMessage.fire(
        { type: "arm", tabId: 7, totalSeconds: 60, minutes: 1, seconds: 0, ...overrides },
        { id: "test" },
        resolve,
      ),
    );
  await api.runtime.onStartup.fire();
  assert.equal(alarms.size, 1);
  await api.runtime.onInstalled.fire();
  await api.runtime.onMessage.fire({}, { id: "other" }, assert.fail);
  assert.equal((await send({ minutes: 2 })).ok, false);
  assert.equal((await send({ totalSeconds: 1 })).ok, false);
  tab.url = "chrome://settings";
  assert.equal((await send()).ok, false);
  tab.url = globalThis.location.href;
  await send({ tabTitle: "Page", windowId: 1 });
  const update = (info, id = 7) => api.tabs.onUpdated.fire(id, info, tab);
  const complete = () => update({ status: "complete" });
  await alarm(1);
  await api.alarms.onAlarm.fire({ name: "other" });
  assert.equal(reloads, 0);
  for (const tick of timers) {
    tick();
    tick();
  }
  await update({ title: "other" }, 9);
  await alarm();
  await update({ status: "loading" });
  await update({}, 9);
  await Promise.all([complete(), complete()]);
  await send({ type: "barrier" });
  assert.deepEqual(restored, [[10, 0]]);
  await alarm();
  await update({ url: "https://changed.test" });
  await alarm();
  for (const delay of delays) delay();
  await complete();
  assert.equal(restored.length, 1);
  x = 0;
  await alarm();
  assert.equal(delays.size, 0);
  const execute = api.scripting.executeScript;
  api.scripting.executeScript = async () => [];
  await alarm();
  api.scripting.executeScript = async () => {
    throw Error();
  };
  await alarm();
  api.scripting.executeScript = execute;
  tab.pendingUrl = "https://next.test";
  const before = reloads;
  await alarm();
  assert.equal(reloads, before);
  delete tab.pendingUrl;
  const originalGet = api.tabs.get;
  api.tabs.get = async () => {
    throw Error();
  };
  await alarm();
  api.tabs.get = originalGet;
  assert.equal(alarms.size, 0);
  await send();
  const set = area.set;
  area.set = async () => {
    throw Error();
  };
  assert.equal((await send()).ok, false);
  area.set = set;
  let lost = false;
  api.tabs.get = async (id) => {
    if (lost) throw Error();
    lost = true;
    return originalGet(id);
  };
  await alarm();
  api.tabs.get = originalGet;
  fail = true;
  assert.equal((await send()).ok, false);
  data.targets = { 7: { minutes: 1, seconds: 0 } };
  await api.runtime.onInstalled.fire();
  assert.deepEqual(data.targets, {});
  fail = false;
  await send();
  api.tabs.reload = async () => {
    data.targets = {};
  };
  await alarm();
  await api.tabs.onRemoved.fire(7);
  await send();
  await api.tabs.onRemoved.fire(7);
  await send({ type: "disarm" });
  assert.equal(alarms.size, 0);
  api.tabs.reload = async () => {
    reloads++;
  };
  x = 30;
  await send();
  await update({ status: "complete" });
  await send({ type: "barrier" });
  await alarm();
  globalThis.location.href = "https://elsewhere.test";
  await complete();
  await send({ type: "barrier" });
  await alarm();
  await api.tabs.onUpdated.fire(7, { status: "complete" }, { url: "different" });
  await send({ type: "barrier" });
  assert.equal(restored.length, 2);
  tab.url = undefined;
  await send();
  await alarm();
  tab.url = "chrome://settings";
  await alarm();
  tab.url = globalThis.location.href;
  await api.tabs.onRemoved.fire(10);
  alarms.clear();
  const [tick] = timers;
  tick();
  await send({ type: "barrier" });
  await new Promise((resolve) => setImmediate(resolve));
  const badge = api.action.setBadgeText;
  api.action.setBadgeText = async () => {
    throw Error("badge");
  };
  tick();
  await new Promise((resolve) => setImmediate(resolve));
  api.action.setBadgeText = badge;
  await send();
  tick();
  await send({ type: "barrier" });
  await api.tabs.onRemoved.fire(7);
  delete api.storage.session;
  api.runtime.onStartup = event();
  data.sessionTargets = { 7: { minutes: 1, seconds: 0 } };
  await import("../background.js?fallback");
  await api.runtime.onStartup.fire();
  assert.deepEqual(data.sessionTargets, {});
  delete globalThis.window;
  delete globalThis.location;
});
