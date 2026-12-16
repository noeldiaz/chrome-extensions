import { test } from "node:test";
import assert from "node:assert/strict";
import { removeRow, chainBoundary, mergeCollections } from "../lib.js";

test("reordering and deleting do not transfer a link", () => {
  const rows = [{ id: 1, linkedNext: true }, { id: 2, linkedNext: true }, { id: 3 }];
  assert.equal(chainBoundary(rows, 1, true), 3);
  assert.equal(chainBoundary(rows, 1, false), 0);
  assert.equal(removeRow(rows, 2)[0].linkedNext, false);
  assert.equal(removeRow(rows, 3)[1].linkedNext, false);
});
test("collection updates preserve new names and detect replacement conflicts", () => {
  const a = { name: "a" },
    b = { name: "b" };
  assert.deepEqual(mergeCollections([], [a], [b]), [a, b]);
  assert.throws(() => mergeCollections([a], [], [{ ...a, items: [1] }]));
});

test("a stored collection with Chrome's sorted keys is not a conflict", () => {
  const mine = { name: "a", rows: [{ ms: 60000, label: "x", linkedNext: false }] };
  const stored = { rows: [{ label: "x", linkedNext: false, ms: 60000 }], name: "a" };
  const renamed = { ...mine, rows: [{ ...mine.rows[0], label: "y" }] };
  assert.deepEqual(mergeCollections([mine], [renamed], [stored]), [renamed]);
  assert.throws(() => mergeCollections([mine], [renamed], [{ ...stored, rows: [] }]));
});

test("worker handles competing ends, stale pages, scheduling rejection and snooze replay", async () => {
  const event = () => ({
    addListener(fn) {
      this.fire = fn;
    },
  });
  const alarms = new Map(),
    sent = [],
    cleared = [];
  const data = { alerts: { sound: false, notify: true }, timers: [] };
  let rejectCreate = false,
    rejectWrite = false;
  const api = (globalThis.chrome = {
    runtime: { id: "self", onStartup: event(), onInstalled: event(), onMessage: event() },
    i18n: { getMessage: () => "" },
    storage: {
      onChanged: event(),
      local: {
        get: async (d) => structuredClone({ ...d, ...data }),
        set: async (v) => {
          if (rejectWrite) throw Error();
          Object.assign(data, structuredClone(v));
        },
      },
    },
    notifications: {
      onButtonClicked: event(),
      create: async (id) => sent.push(id),
      clear: async (id) => cleared.push(id),
    },
    alarms: {
      onAlarm: event(),
      getAll: async () => [...alarms.values()],
      get: async (n) => alarms.get(n),
      create: async (name, { when }) => {
        if (rejectCreate) throw Error();
        alarms.set(name, { name, scheduledTime: when });
      },
      clear: async (n) => alarms.delete(n),
    },
  });
  await import("../background.js");
  const send = (msg) =>
    new Promise((resolve) => api.runtime.onMessage.fire(msg, { id: "self" }, (r) => resolve(r.ok)));
  const commit = (patch, expected) => send({ type: "timer:commit", patch, expected });
  const due = (id) => ({ id, status: "running", endTime: Date.now() - 500, duration: 90000 });
  const rows = [
    due("a"),
    due("b"),
    { ...due("c"), silent: true, linkedNext: true },
    { ...due("d"), status: "idle" },
  ];
  await api.runtime.onStartup.fire();
  rejectCreate = true;
  assert.equal(await commit({ timers: rows }, { timers: [] }), false);
  rejectCreate = false;
  rejectWrite = true;
  assert.equal(await commit({ timers: rows }, { timers: [] }), false);
  assert.equal(alarms.size, 0);
  rejectWrite = false;
  assert.equal(await commit({ timers: rows }, { timers: [] }), true);
  await Promise.all(
    rows.flatMap(({ id, endTime }) => [
      send({ type: "multi:ended", id, endTime }),
      api.alarms.onAlarm.fire({ name: "multiEnd:" + id }),
    ]),
  );
  await api.runtime.onStartup.fire();
  assert.deepEqual(
    data.timers.map((x) => x.status),
    ["ended", "ended", "ended", "running"],
  );
  assert.equal(sent.length, 2);
  assert.equal(alarms.size, 1);
  assert.equal(await commit({ timers: [] }, { timers: rows }), false);
  const click = api.notifications.onButtonClicked.fire;
  await Promise.all([click(sent[0], 0), click(sent[0], 1)]);
  assert.equal(data.timers.length, 5);
  assert.equal(cleared.length, 1);
  data.timers.push(...[1, 2, 3].map((id) => ({ id, status: "idle" })));
  await click(sent[1], 0);
  assert.equal(sent.at(-1), "timerFull");
  assert.equal(data.timers.length, 8);
  assert.equal(cleared.length, 1);
  data.tm = due("solo");
  await api.runtime.onStartup.fire();
  const original = sent.at(-1);
  rejectCreate = true;
  await assert.rejects(click(original, 1));
  assert.equal(data.tm.status, "ended");
  rejectCreate = false;
  await click(original, 1);
  const next = data.tm.endTime;
  await click(original, 0);
  await send({ type: "timer:ended", endTime: next - 300000 });
  assert.equal(data.tm.endTime, next);
  assert.equal(data.tm.status, "running");
  assert.equal(cleared.length, 2);
});

test("defaults, dial bounds and collection changes", async () => {
  const lib = await import("../lib.js");
  assert.equal(lib.hmsToMs(), 0);
  assert.equal(lib.stopwatchElapsed(), 0);
  assert.deepEqual(lib.lapRows(), []);
  for (const seconds of [0, 1, 10, 61, 3600, 86400, 360000]) {
    const { major, minor } = lib.timerTickStep(seconds);
    assert.ok(major >= 5 && minor === major / 5);
  }
  const rows = [{ id: "a" }];
  assert.deepEqual(lib.removeRow(rows, "missing"), rows);
  const items = [{ name: "first" }, { name: "second" }];
  assert.deepEqual(mergeCollections(items, items.slice(1), items), items.slice(1));
});
