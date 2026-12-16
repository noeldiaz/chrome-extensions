// Runs before the actual HTML scripts in a disposable, routed secure origin.
// All browser and device writes below are test doubles.
export function install({ seed, manifest, messages }) {
  window.addEventListener("pagehide", () => {
    if (location.protocol === "https:")
      sessionStorage.setItem("last-coverage", JSON.stringify(window.__coverage__ || {}));
  });
  const event = () => {
    const listeners = new Set();
    return {
      addListener: (f) => listeners.add(f),
      removeListener: (f) => listeners.delete(f),
      fire: (...args) => Promise.all([...listeners].map((f) => f(...args))),
    };
  };
  const changed = event();
  const fixture = (window.fixture = {
    events: [],
    seed,
    messages: [],
    clips: [],
    fail: {},
    allow: false,
    downloads: [],
    tab: { id: 7, windowId: 1, url: "https://example.test/test", title: "Example", active: true },
    alarms: [],
    opened: [],
  });
  const { fail } = fixture;
  // Real chrome.storage returns object keys sorted (base::Value dicts).
  const sorted = (v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])]))
      : Array.isArray(v) ? v.map(sorted) : v;
  const area = (name) => {
    const data = (seed[name] ??= {});
    return {
      async get(query) {
        if (fail[name + "Read"]) throw Error("read");
        const result = {};
        if (query == null) return structuredClone(data);
        const defaults = typeof query === "object" && !Array.isArray(query);
        for (const k of defaults ? Object.keys(query) : [query].flat()) {
          if (Object.hasOwn(data, k)) result[k] = data[k];
          else if (defaults) result[k] = query[k];
        }
        return structuredClone(result);
      },
      async set(values) {
        if (fail[name]) throw Error("quota");
        const delta = {};
        for (const [k, v] of Object.entries(values)) {
          if (JSON.stringify(data[k]) === JSON.stringify(v)) continue;
          delta[k] = { oldValue: data[k], newValue: sorted(structuredClone(v)) };
          data[k] = sorted(structuredClone(v));
        }
        if (Object.keys(delta).length) queueMicrotask(() => changed.fire(delta, name));
      },
      async remove(keys) {
        if (fail.remove) throw Error("remove");
        const delta = {};
        for (const k of [keys].flat())
          if (k in data) {
            delta[k] = { oldValue: data[k] };
            delete data[k];
          }
        if (Object.keys(delta).length) queueMicrotask(() => changed.fire(delta, name));
      },
    };
  };
  const open = async (spec) => {
    fixture.opened.push(spec);
    return { id: 8, ...spec };
  };
  const granted = async () => fixture.allow;
  const clipboard = async (text) => {
    if (fail.clip) throw Error("denied");
    fixture.clips.push(text);
  };
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: clipboard, write: clipboard },
    configurable: true,
  });
  window.close = () => (fixture.closed = true);
  HTMLAnchorElement.prototype.click = function () {
    fixture.downloads.push({ name: this.download, url: this.href });
  };
  window.chrome ??= {};
  Object.assign(window.chrome, {
    storage: {
      local: area("local"),
      sync: area("sync"),
      session: area("session"),
      managed: area("managed"),
      onChanged: changed,
    },
    i18n: {
      getMessage: (key, subs = []) =>
        messages[key]?.message?.replace(/\$\w+\$/g, () => [subs].flat()[0] || "") ?? "",
    },
    runtime: {
      id: "test",
      getURL: (f) => new URL(f, location.href).href,
      getManifest: () => manifest,
      onMessage: event(),
      onInstalled: event(),
      onStartup: event(),
      openOptionsPage: () => open("options"),
      getPlatformInfo: (cb) => cb?.({}),
      async sendMessage(msg, cb) {
        fixture.messages.push(msg);
        if (fail.message) throw Error("message");
        if (msg.type === "timer:commit" && !fail.reply) await chrome.storage.local.set(msg.patch);
        const answer = { ok: !fail.reply, error: fail.reply || undefined };
        cb?.(answer);
        return answer;
      },
    },
    tabs: {
      create: open,
      getCurrent: async () => (fail.tab ? null : fixture.tab),
      remove: async (id) => (fixture.removed = id),
      get: async () => fixture.tab,
      query: async () => {
        if (fail.query) throw Error("tabs");
        return fixture.tab ? [fixture.tab] : [];
      },
      update: async (id) => (fixture.updated = id),
      onActivated: event(),
      onRemoved: event(),
      onUpdated: event(),
    },
    windows: {
      create: open,
      getCurrent: async () => ({ id: 1, height: 400 }),
      update: async () => {
        if (fail.focus) throw Error("focus");
      },
      onCreated: event(),
    },
    permissions: {
      request: granted,
      contains: granted,
      remove: async () => (fixture.allow = false),
      onAdded: event(),
      onRemoved: event(),
    },
    alarms: {
      getAll: async () => fixture.alarms,
      get: async (n) => fixture.alarms.find((a) => a.name === n),
      create: async (name, o) => fixture.alarms.push({ name, scheduledTime: o.when }),
      onAlarm: event(),
    },
    scripting: {
      executeScript: async (spec) => {
        if (fail.script) throw Error("script");
        return [{ result: spec.func ? await spec.func(...(spec.args || [])) : fixture.injection }];
      },
    },
    downloads: { download: async (spec) => fixture.downloads.push(spec) },
    contextMenus: {
      create: async (spec) => fixture.events.push(spec),
      onClicked: event(),
      removeAll: async (cb) => cb?.(),
    },
    commands: { onCommand: event() },
  });
  const media = matchMedia("(prefers-color-scheme: dark)");
  const original = window.matchMedia;
  window.matchMedia = (q) => (q === media.media ? media : original(q));
  window.qa = {
    el: (s) => document.querySelector(s),
    all: (s) => [...document.querySelectorAll(s)],
    wait: (ms = 10) => new Promise((r) => setTimeout(r, ms)),
    async click(s) {
      const n = typeof s === "string" ? qa.el(s) : s;
      if (!n) throw Error("Missing " + s);
      n.click();
      await qa.wait();
    },
    async input(s, v, evt = "input") {
      const n = typeof s === "string" ? qa.el(s) : s;
      if (!n) throw Error("Missing " + s);
      if (typeof v === "boolean") n.checked = v;
      else n.value = v;
      n.dispatchEvent(new Event(evt, { bubbles: true, cancelable: true }));
      await qa.wait();
    },
    async file(s, value, name = "fixture.json", type = "application/json") {
      const dt = new DataTransfer();
      if (value != null) dt.items.add(new File([value], name, { type }));
      const n = qa.el(s);
      n.files = dt.files;
      n.dispatchEvent(new Event("change", { bubbles: true }));
      await qa.wait(25);
    },
    async key(s, key, options = {}) {
      (typeof s === "string" ? qa.el(s) : s).dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...options }),
      );
      await qa.wait();
    },
    async confirm(ok = true) {
      await qa.click(qa.all('[role="dialog"] button').at(ok ? -1 : 0));
    },
    async until(fn, message, ms = 3000) {
      const end = performance.now() + ms;
      while (!fn()) {
        if (performance.now() > end) throw Error(message);
        await qa.wait(15);
      }
    },
    check(ok, message) {
      if (!ok) throw Error(message);
    },
  };
}
