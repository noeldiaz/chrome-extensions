import test from "node:test";
import assert from "node:assert/strict";

test("source switch discards pixels and a failed desktop initialization is retryable", async () => {
  const event = () => {
    const callbacks = new Set();
    return {
      addListener: (f) => callbacks.add(f),
      removeListener: (f) => callbacks.delete(f),
      fire: (...args) => [...callbacks].forEach((f) => f(...args)),
      callbacks,
    };
  };
  let attempts = 0,
    closed = 0,
    opened = 0;
  const tab = { windowId: 2, id: 3, url: "https://example.test", active: true };
  const api = (globalThis.chrome = {
    runtime: { id: "self", onMessage: event(), sendMessage: async () => ({ cancelled: true }), getURL: (v) => v },
    alarms: { onAlarm: event() },
    commands: { onCommand: event() },
    i18n: { getMessage: (k) => k },
    tabs: {
      get: async () => tab,
      onActivated: event(),
      onUpdated: event(),
      onRemoved: event(),
      create: async () => opened++,
      captureVisibleTab: async () => {
        api.tabs.onActivated.fire({ windowId: 2, tabId: 10 });
        return "fixture";
      },
    },
    offscreen: {
      hasDocument: async () => false,
      createDocument: async () => {
        if (++attempts === 1) throw Error("rejected");
      },
      closeDocument: async () => closed++,
    },
  });
  await import("../background.js");
  const send = (mode) =>
    new Promise((resolve) => api.runtime.onMessage.fire({ tab, mode, type: "capture" }, { id: "self" }, resolve));
  const result = await send("visible");
  assert.equal(result.error, "captureFailed");
  assert.equal(opened, 0);
  assert.equal(api.tabs.onActivated.callbacks.size, 0);
  await send("fullscreen");
  assert.equal(opened, 1);
  await Promise.all([send("fullscreen"), send("fullscreen")]);
  assert.equal(attempts, 2);
  assert.equal(closed, 2);
  assert.equal(opened, 1);
});
