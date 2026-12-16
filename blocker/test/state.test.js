import test from "node:test";
import assert from "node:assert/strict";
import { logEvent, logBlocked, clearLogs } from "../audit.js";
import { editAllowed } from "../sync.js";
import { buildPolicyReg, buildPolicyJson } from "../lib.js";

test("locked lists, concurrent activity, rule rejection, stale and duplicate expiry", async () => {
  const event = () => ({
    addListener(fn) {
      this.fire = fn;
    },
  });
  let locked = true,
    fail = false,
    rules = [],
    badge,
    alarm;
  const local = {},
    sync = {};
  const area = (data) => ({
    get: async (defaults) => structuredClone({ ...defaults, ...data }),
    set: async (v) => Object.assign(data, structuredClone(v)),
  });
  const api = (globalThis.chrome = {
    storage: {
      local: area(local),
      sync: area(sync),
      managed: { get: async (d) => ({ ...d, lockAllowlist: locked }) },
      onChanged: event(),
    },
    runtime: { onStartup: event(), onInstalled: event() },
    permissions: { contains: async () => true },
    webNavigation: { onBeforeNavigate: event() },
    tabs: { query: async () => [] },
    windows: { onCreated: event() },
    action: {
      setBadgeText: async ({ text }) => {
        badge = text;
      },
    },
    alarms: {
      onAlarm: event(),
      clear: async () => {
        alarm = null;
      },
      get: async () => alarm,
      create: async (_, { when }) => {
        alarm = { scheduledTime: when };
      },
    },
    declarativeNetRequest: {
      getDynamicRules: async () => structuredClone(rules),
      updateDynamicRules: async ({ addRules }) => {
        if (fail) throw Error();
        rules = addRules;
      },
    },
  });
  const add = (host) => editAllowed((list) => [...list, host]);
  assert.equal(await add("locked.test"), false);
  local.syncEnabled = true;
  assert.equal(await add("locked.test"), false);
  locked = false;
  await Promise.all([add("a.test"), add("b.test")]);
  assert.deepEqual(sync.allowed, ["a.test", "b.test"]);
  await Promise.all([
    logBlocked("https://a.test/p"),
    logEvent("start"),
    logBlocked("https://b.test/q"),
    logEvent("stop"),
  ]);
  await logBlocked("https://b.test/q");
  assert.deepEqual(
    local.blockedLog.map((x) => x.host),
    ["b.test", "a.test"],
  );
  assert.equal(local.auditLog.length, 2);
  await Promise.all([logEvent("start"), clearLogs(), logEvent("stop")]);
  assert.deepEqual(
    local.auditLog.map((x) => x.type),
    ["stop"],
  );
  local.auditLog = Array(500).fill({});
  local.blockedLog = Array(200).fill({});
  await Promise.all([logEvent("start"), logBlocked("https://c.test/")]);
  assert.equal(local.auditLog.length, 500);
  assert.equal(local.blockedLog.length, 200);
  Object.assign(local, { blocking: true, blockUntil: Date.now() + 90000 });
  await import("../background.js");
  const wake = () => api.alarms.onAlarm.fire({ name: "blockExpiry" });
  await wake();
  assert.equal(rules.length, 4);
  assert.equal(badge, "ON");
  local.sessionRule = "=temporary.test";
  await wake();
  assert.equal(rules.length, 5);
  local.sessionRule = null;
  await wake();
  assert.equal(alarm.scheduledTime, local.blockUntil);
  fail = true;
  local.syncEnabled = false;
  await api.storage.onChanged.fire({ syncEnabled: {} }, "local");
  assert.equal(rules.length, 4);
  assert.equal(badge, "!");
  fail = false;
  await wake();
  assert.equal(rules.length, 2);
  local.blockUntil = Date.now() - 100;
  await wake();
  await wake();
  assert.equal(local.blocking, false);
  assert.equal(rules.length, 0);
  assert.equal(local.auditLog.filter((e) => e.type === "expire").length, 1);
});

test("importing a shorter export replaces both lists instead of merging", () => {
  // regedit semantics: "[-key]" deletes the key, "[key]" opens it, values merge.
  const registry = { "[other]": { 1: "kept" } };
  function regImport(domains) {
    let section;
    for (const line of buildPolicyReg(domains, "test").split("\r\n")) {
      if (line.startsWith("[-")) delete registry["[" + line.slice(2)];
      else if (line.startsWith("[")) section = line;
      const item = line.match(/^"(\d+)"="(.+)"$/);
      if (item) (registry[section] ??= {})[item[1]] = item[2];
    }
  }
  regImport(["a.test", "b.test", "c.test"]);
  regImport(["a.test"]);
  const expected = buildPolicyJson(["a.test"], "test");
  const [, allowlist, sites] = Object.values(registry).map((v) => Object.values(v));
  assert.deepEqual(allowlist, expected.chromePolicies.URLAllowlist);
  assert.deepEqual(sites, expected.extensionManagedPolicy.policy.allowedSites);
  assert.deepEqual(registry["[other]"], { 1: "kept" });
});

test("malformed hosts and public suffixes are handled without an overbroad match", async () => {
  const lib = await import("../lib.js");
  assert.equal(lib.baseDomain("intranet"), "intranet");
  assert.equal(lib.baseDomain("co.uk"), "co.uk");
  assert.equal(lib.normalizeDomain("www."), null);
  for (const s of ["  ", "/path"]) assert.equal(lib.parseRule(s), null);
  for (const s of [null, " ", ".", "https://["]) assert.equal(lib.normalizeRule(s), null);
  let reads = 0;
  const unstable = {
    toString() {
      return ++reads === 1 ? "https://example.test/a" : "invalid";
    },
  };
  assert.equal(lib.ruleMatches(unstable, "example.test/a"), false);
  assert.equal(lib.ruleMatches("https://example.test/", " "), false);
  assert.equal(lib.ruleMatches("https://example.test/", "example.test/a"), false);
  assert.equal(lib.shouldBlock("https://", [], true), false);
  assert.equal(lib.buildDnrRules(null).length, 2);
  assert.deepEqual(buildPolicyJson(null, "id").chromePolicies.URLAllowlist, ["chrome://newtab"]);
  assert.match(buildPolicyReg(null, "id"), /chrome:\/\/newtab/);
});

test("managed changes, unavailable APIs, sweeps, navigation and best effort logging", async (t) => {
  const event = () => ({
    addListener(fn) {
      this.fire = fn;
    },
  });
  const local = { blocking: true },
    log = [],
    removed = [],
    retries = [];
  t.mock.method(globalThis, "setTimeout", (fn) => retries.push(fn));
  const api = (globalThis.chrome = {
    storage: {
      local: {
        get: async (d) => ({ ...d, ...local }),
        set: async () => {
          throw Error("quota");
        },
      },
      managed: {
        get: async () => {
          throw Error("unavailable");
        },
      },
      onChanged: event(),
    },
    runtime: { onStartup: event(), onInstalled: event(), getURL: (name) => name },
    permissions: { onAdded: event(), onRemoved: event() },
    webNavigation: { onBeforeNavigate: event() },
    tabs: {
      query: async () => [{}, { id: 1 }, { id: 2, url: "https://other.test" }],
      update: async (id, spec) => {
        log.push([id, spec.url]);
        throw Error("closed");
      },
    },
    windows: {
      onCreated: event(),
      remove: async (id) => {
        removed.push(id);
        throw Error("closed");
      },
    },
    action: {},
    alarms: { onAlarm: event(), clear: async () => true },
  });
  await import("../background.js?fallback");
  await Promise.all([api.runtime.onStartup.fire(), api.runtime.onInstalled.fire()]);
  assert.deepEqual(log.at(-1), [2, "blocked.html"]);
  await api.permissions.onAdded.fire();
  await api.permissions.onRemoved.fire();
  await api.storage.onChanged.fire({ allowed: {} }, "sync");
  await api.storage.onChanged.fire({}, "managed");
  await api.storage.onChanged.fire({}, "session");
  await api.alarms.onAlarm.fire({ name: "other" });
  await retries.at(-1)();
  for (const incognito of [true, false]) await api.windows.onCreated.fire({ id: 3, incognito });
  assert.deepEqual(removed, [3]);
  const nav = (url, frameId = 0) => api.webNavigation.onBeforeNavigate.fire({ url, frameId, tabId: 4 });
  const before = log.length;
  await nav("https://example.test", 1);
  await nav("about:blank");
  await nav(null);
  assert.equal(log.length, before);
  await nav("view-source:https://example.test");
  await nav("data:text/plain,fixture");
  assert.equal(log.length, before + 2);
  local.allowed = ["example.test"];
  await nav("https://example.test");
  assert.equal(log.length, before + 2);
  await logEvent("start");
  await logBlocked("invalid");
  api.tabs.query = async () => {
    throw Error("closed");
  };
  await api.runtime.onStartup.fire();
  local.blocking = false;
  await nav("https://other.test");
  await api.windows.onCreated.fire({ incognito: true, id: 5 });
  assert.deepEqual(removed, [3]);
  local.blocking = true;
  api.action.setBadgeText = async () => {
    local.blocking = false;
  };
  await api.storage.onChanged.fire({ allowed: {} }, "local");
  api.action.setBadgeText = async () => {};
  local.blocking = true;
  let newer;
  api.tabs.query = async () => {
    if (!newer) newer = api.runtime.onStartup.fire();
    let reads = 0;
    return [
      {
        id: 42,
        get url() {
          return reads++ ? undefined : "https://other.test";
        },
      },
    ];
  };
  const count = log.length;
  await api.runtime.onStartup.fire();
  await newer;
  assert.equal(log.length, count + 1);
  api.storage.local.get = async () => ({});
  await nav("https://example.test");
  api.action.setBadgeText = async () => {
    throw Error("badge");
  };
  api.storage.local.get = async () => {
    throw Error("unavailable");
  };
  await api.runtime.onStartup.fire();
  await new Promise((resolve) => setImmediate(resolve));
});

test("exact host exceptions agree across extension rules and policy output", async () => {
  const { ruleMatches, dnrCondition, parseRule } = await import("../lib.js");
  const host = "=app.demo.test";
  const re = new RegExp(dnrCondition(parseRule(host)).regexFilter);
  for (const [url, expected] of [
    ["https://app.demo.test", true],
    ["https://www.app.demo.test", false],
  ]) {
    assert.equal(ruleMatches(url, host), expected);
    assert.equal(re.test(url), expected);
  }
  assert.equal(buildPolicyJson([host], "id").chromePolicies.URLAllowlist[1], ".app.demo.test");
});
