import test from "node:test";
import assert from "node:assert/strict";

export function area(seed = {}) {
  const data = structuredClone(seed);
  return {
    data,
    async get(q) {
      if (q == null) return structuredClone(data);
      const keys = Array.isArray(q) ? q : typeof q === "string" ? [q] : Object.keys(q);
      const defaults = typeof q === "object" && !Array.isArray(q) ? q : {};
      return structuredClone({
        ...defaults,
        ...Object.fromEntries(keys.filter((k) => k in data).map((k) => [k, data[k]])),
      });
    },
    async set(patch) {
      Object.assign(data, structuredClone(patch));
    },
    async remove(keys) {
      for (const k of [].concat(keys)) delete data[k];
    },
  };
}

for (const [app, settings] of Object.entries({
  picker: { recent: ["#ff0000"] },
  blocker: { allowed: ["example.com"] },
  refresher: { minutes: 3, seconds: 1 },
  screener: { endpoint: "https://example.invalid" },
  qrmaker: { presets: [], defaultPresetId: null },
})) {
  test(
    app + " restores active fields without touching a disabled account or dropping unrelated state",
    async () => {
      const { parseBackup, buildBackup, restoreBackup, readBackup, recoverBackup } = await import(
        "../" + app + "/backup.js"
      );
      const local = area({ theme: "dark", extra: 1, ...settings });
      const sync = area({ untouched: true });
      globalThis.chrome = { storage: { local, sync }, runtime: { getManifest: () => ({ version: "1" }) } };
      sync.get = () => {
        throw Error("disabled");
      };
      const snapshot = await buildBackup(app);
      const parse = (x) => parseBackup(JSON.stringify(x), app);
      assert.throws(() => parse({ ...snapshot, schema: "1" }));
      assert.throws(() => parse({ ...snapshot, local: { [Object.keys(settings)[0]]: {} } }));
      await assert.rejects(readBackup({ size: 33554433 }, app), /backupErrSize/);
      const data = parse({ ...snapshot, local: { ...snapshot.local, theme: "light" } });
      const set = local.set;
      local.set = async () => {
        throw Error("quota");
      };
      await assert.rejects(restoreBackup(data), /quota/);
      assert.equal(local.data.theme, "dark");
      local.set = set;
      const remove = local.remove;
      local.remove = async () => {
        throw Error("interrupted");
      };
      await assert.rejects(restoreBackup(data), /interrupted/);
      local.remove = remove;
      await recoverBackup();
      assert.equal(local.data.theme, "dark");
      await restoreBackup(data);
      assert.deepEqual(local.data, { ...settings, theme: "light", extra: 1, syncEnabled: false });
      assert.deepEqual(sync.data, { untouched: true });
      if (app === "qrmaker") {
        assert.throws(() => parse({ ...snapshot, idb: { logos: [{ id: 1 }] } }));
        const adapter = {
          exportAll: async () => ({ history: [{ id: 1 }] }),
          importAll: async () => {
            throw Error("abort");
          },
        };
        await assert.rejects(restoreBackup(parse({ ...snapshot, idb: { history: [] } }), adapter), /abort/);
        assert.equal(local.data.theme, "light");
      }
    },
  );
}

test("serialized edits, stale-key removal on opt-out and quota rejection", async () => {
  const { syncUpdate, setSyncEnabled, syncSet } = await import("../picker/sync.js");
  const local = area({ syncEnabled: true, hexUpper: true });
  const sync = area({ recent: [] });
  globalThis.chrome = { storage: { local, sync } };
  await Promise.all(
    [1, 2].map((n) => syncUpdate({ recent: [] }, ({ recent }) => ({ recent: [...recent, n] }))),
  );
  assert.deepEqual(sync.data.recent, [1, 2]);
  sync.QUOTA_BYTES_PER_ITEM = 20;
  await assert.rejects(syncSet({ recent: ["x".repeat(30)] }), /QUOTA/);
  await setSyncEnabled(false);
  assert.deepEqual(local.data, { syncEnabled: false, recent: [1, 2] });
});

test("backup validation covers nested records, ignored metadata and size limits", async (t) => {
  const parse = async (app, local, extra = {}) =>
    (await import("../" + app + "/backup.js")).parseBackup(
      JSON.stringify({ app, schema: 1, local, ...extra }),
      app,
    );
  assert.deepEqual(
    (
      await parse("picker", {
        formats: { hex: true },
        favorites: [{ hex: "#aabbcc", name: "demo" }],
        constructor: 2,
      })
    ).local.formats,
    { hex: true },
  );
  await parse("blocker", {
    pinLength: 4,
    masterPinDigits: 5,
    masterPinHash: "0".repeat(64),
    blockedLog: [{ host: "test", ts: 1 }],
    auditLog: [{ type: "stop", ts: 1 }],
  });
  await parse("screener", { endpoint: "" });
  await parse("qrmaker", { presets: [{ id: 1, name: "p", config: {} }], defaultPresetId: 1 });
  await parse("picker", {}, { sync: { recent: [] } });
  const h = { id: 1, date: 4, content: "sample" };
  const logo = { id: 1, dataUrl: "data:image/png;base64,AA==" };
  await parse("qrmaker", {}, { idb: { logos: [logo] } });
  const data = await parse("qrmaker", {}, { idb: { history: [h, { ...h, id: 2, config: {}, fields: {} }] } });
  for (const history of [[h, h], [null], [{}], [{ ...h, date: null }], [{ ...h, fields: false }]]) {
    await assert.rejects(parse("qrmaker", {}, { idb: { history } }));
  }
  const m = await import("../qrmaker/backup.js");
  assert.throws(() => m.parseBackup(" ".repeat(33554433), "qrmaker"), /Size/);
  const local = area({ syncEnabled: true }),
    sync = area({ presets: [] });
  globalThis.chrome = { storage: { local, sync }, runtime: { getManifest: () => ({ version: "1" }) } };
  let records = { history: [], logos: [] };
  const db = {
    exportAll: async () => records,
    importAll: async (d) => {
      records = d;
    },
  };
  const snapshot = await m.buildBackup("qrmaker", db);
  assert.deepEqual(snapshot.sync.presets, []);
  const remove = local.remove;
  local.remove = async (k) => {
    if (k === "_restorePending") throw Error("interrupt");
    await remove(k);
  };
  await assert.rejects(m.restoreBackup(data, db), /interrupt/);
  local.remove = remove;
  await m.recoverBackup(db);
  assert.equal(local.data._restorePending, undefined);
  assert.equal(records.history.length, 2);
  const pending = { before: {}, after: { theme: "light" }, keys: ["theme"] };
  local.data._restorePending = pending;
  local.data.theme = "dark";
  await m.recoverBackup();
  assert.equal(local.data.theme, "dark");
  const cloud = m.parseBackup(JSON.stringify(snapshot), "qrmaker");
  await m.restoreBackup(cloud, db);
  assert.equal(local.data.syncEnabled, false);
  await assert.rejects(
    m.downloadBackup("qrmaker", { exportAll: async () => ({ history: ["x".repeat(33554433)] }) }, true),
    /Size/,
  );
  let timer;
  t.mock.method(globalThis, "setTimeout", (fn) => {
    timer = fn;
  });
  globalThis.document = { createElement: () => ({ click() {}, remove() {} }), body: { append() {} } };
  await m.downloadBackup("qrmaker");
  timer();
  delete globalThis.document;
});

test("sync seeds once, handles empty areas, and refuses repeated rebasing conflicts", async () => {
  const { syncSet, syncUpdate, syncRemove, setSyncEnabled, isSyncOn } = await import("../picker/sync.js");
  const local = area(),
    sync = area();
  globalThis.chrome = { storage: { local, sync } };
  await setSyncEnabled(false);
  await setSyncEnabled(true);
  await syncSet({ recent: [] });
  await syncRemove("recent");
  assert.deepEqual(sync.data, {});
  await setSyncEnabled(false);
  await syncSet({ recent: ["#aaaaaa"] });
  sync.QUOTA_BYTES_PER_ITEM = 8192;
  await setSyncEnabled(true);
  assert.deepEqual(sync.data.recent, ["#aaaaaa"]);
  await setSyncEnabled(false);
  sync.data.recent = ["#000000"];
  await setSyncEnabled(true);
  assert.deepEqual(sync.data.recent, ["#000000"]);
  await syncUpdate({ recent: [] }, () => null);
  await assert.rejects(
    syncUpdate({ recent: [] }, ({ recent }) => {
      sync.data.recent.push("#ffffff");
      return { recent };
    }),
    /Concurrent/,
  );
  assert.equal(sync.data.recent.length, 4);
  const get = local.get;
  local.get = async () => ({});
  assert.equal(await isSyncOn(), false);
  local.get = get;
  await syncSet({ hexUpper: true, formats: {}, copyOnPick: "", favorites: [] });
  await setSyncEnabled(false);
  assert.equal(local.data.hexUpper, true);
});

test("explicit private export, cloud review, stale choices and sync consent", async () => {
  const { buildBackup, parseBackup, reviewRestore, restoreBackup } = await import("../blocker/backup.js");
  const local = area({ syncEnabled: true, blockedLog: [{ host: "test", ts: 1 }], allowed: ["a.test"] });
  const sync = area({ allowed: ["b.test"] });
  globalThis.chrome = { storage: { local, sync }, runtime: { getManifest: () => ({ version: "1" }) } };
  const plain = await buildBackup("blocker");
  assert.equal(plain.local.blockedLog, undefined);
  const full = await buildBackup("blocker", null, true);
  full.sync.allowed = ["c.test"];
  const data = parseBackup(JSON.stringify(full), "blocker");
  assert.match(await reviewRestore(data), /blockedLog.*allowed/);
  sync.data.allowed = ["d.test"];
  await assert.rejects(restoreBackup(data), /review/);
  await reviewRestore(data);
  await restoreBackup(data);
  assert.equal(local.data.syncEnabled, false);
  assert.deepEqual(sync.data.allowed, ["d.test"]);
  assert.deepEqual(local.data.allowed, ["c.test"]);
  local.data.syncEnabled = true;
  assert.doesNotMatch(
    await reviewRestore(parseBackup(JSON.stringify(await buildBackup("blocker")), "blocker")),
    /differences/,
  );
  local.data.syncEnabled = false;
  const { setSyncEnabled } = await import("../blocker/sync.js");
  assert.equal(await setSyncEnabled(true, () => ""), false);
  await assert.rejects(
    setSyncEnabled(true, () => {
      sync.data.allowed = [];
      return "cloud";
    }),
    /changed/,
  );
  await setSyncEnabled(true, () => "device");
  assert.deepEqual(sync.data.allowed, local.data.allowed);
  await setSyncEnabled(false);
  sync.data.allowed = ["z.test"];
  await setSyncEnabled(true, () => "cloud");
  await setSyncEnabled(false, () => "device");
  assert.deepEqual(local.data.allowed, ["c.test"]);
  const qr = await import("../qrmaker/backup.js");
  const doc = qr.parseBackup(
    JSON.stringify({ app: "qrmaker", schema: 1, local: { theme: "dark" }, idb: { history: [] } }),
    "qrmaker",
  );
  assert.match(await qr.reviewRestore(doc), /history/);
  assert.ok(!(await buildBackup("blocker")).local.blockedLog);
});

test("review permits other writers and refuses stale local settings or changed authority", async () => {
  const { setSyncEnabled, syncSet } = await import("../blocker/sync.js");
  const local = area({ allowed: ["local.test"] });
  const sync = area({ allowed: ["cloud.test"] });
  globalThis.chrome = { storage: { local, sync } };
  await assert.rejects(
    setSyncEnabled(true, async () => {
      await syncSet({ allowed: ["updated.test"] });
      return "device";
    }),
    /changed/,
  );
  assert.deepEqual(local.data, { allowed: ["updated.test"] });
  await assert.rejects(
    setSyncEnabled(true, async () => {
      await setSyncEnabled(true, () => "cloud");
      return "device";
    }),
    /changed/,
  );
  assert.equal(local.data.syncEnabled, true);
  assert.deepEqual(sync.data.allowed, ["cloud.test"]);
});

test("Screener import refuses HTTP and never imports or rebinds credentials", async () => {
  const { parseBackup, restoreBackup } = await import("../screener/backup.js");
  const local = area({ endpoint: "https://old.test", token: "sample" });
  globalThis.chrome = { storage: { local } };
  const parse = (endpoint) =>
    parseBackup(
      JSON.stringify({ app: "screener", schema: 1, local: { endpoint, token: "demo" } }),
      "screener",
    );
  for (const url of ["http://test", "bad", "https://user@test", "https://user:pass@test"])
    assert.throws(() => parse(url));
  await restoreBackup(parse("https://new.test"));
  assert.equal(local.data.token, undefined);
});
