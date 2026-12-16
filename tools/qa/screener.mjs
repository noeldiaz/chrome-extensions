export async function optionsPage(p) {
  await p.evaluate(async () => {
    const { input, key, click, check, el, wait } = qa;
    await input("#token", "fixture");
    await key("#token", "a");
    for (const url of ["bad", "http://test.test", "", "http://localhost", "https://example.test"]) {
      await input("#endpoint", url);
      await key("#endpoint", "Enter");
      check(
        url === "bad" || url.startsWith("http:")
          ? !fixture.seed.local.endpoint
          : fixture.seed.local.endpoint === url,
        "endpoint validation",
      );
    }
    fixture.seed.local.syncEnabled = true;
    await click("#save");
    const { ticketSettings } = await import("./sync.js");
    check((await ticketSettings()).token === "fixture" && !fixture.seed.sync.token, "local token");
    fixture.seed.sync.endpoint = "https://changed.test";
    check(!(await ticketSettings()).token, "endpoint binding");
    fixture.fail.sync = true;
    await click("#save");
    check(el("#status").textContent.includes("Could not"), "failed destination");
    fixture.fail.sync = false;
    fixture.seed.local.syncEnabled = false;
    await input("#token", "");
    await click("#save");
    await wait(2550);
    check(!el("#status").textContent, "flash expired");
  });
}
export async function popup(p) {
  await p.evaluate(async () => {
    const { click, all, check, el } = qa;
    for (const n of all("[data-mode]")) await click(n);
    await click("#captures");
    check(fixture.closed && fixture.messages.length === 4, "all modes");
    fixture.tab.url = "chrome://extensions";
    await click("[data-mode=visible]");
    check(fixture.messages.length === 4, "protected");
    fixture.tab = {};
    fixture.fail.reply = "failed";
    await click("[data-mode=visible]");
    check(el("#status").textContent === "failed", "reported error");
    chrome.runtime.sendMessage = async () => null;
    await click("[data-mode=visible]");
    fixture.tab = null;
    await click("[data-mode=visible]");
  });
}
async function worker() {
  const { check, wait, key } = qa;
  const db = await import("./idb.js");
  const lib = await import("./lib.js");
  check(
    lib.captureFilename("visible").endsWith(".png") && lib.scaleRect({ x: 1, y: 2, w: 3, h: 4 }).sh === 4,
    "default scale",
  );
  check(lib.planScrollSteps(0, 100).join() === "0", "empty");
  check(
    lib.planScrollSteps(0.30000000000000004, 0.1).at(-1) === 0.30000000000000004 - 0.1,
    "fractional bottom",
  );
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 300;
  const dataUrl = canvas.toDataURL();
  const tab = fixture.tab;
  const meta = {
    mode: "visible",
    pageUrl: tab.url,
    pageTitle: "Example",
    capturedAt: new Date().toISOString(),
  };
  await db.putCapture("old", {});
  await db.purgeStale(-1);
  check(!(await db.takeCapture("old")), "purge");
  await db.putCapture("claim", { dataUrl });
  check(
    (await Promise.all([db.takeCapture("claim"), db.takeCapture("claim")])).filter(Boolean).length === 1,
    "atomic claim",
  );
  const schedule = window.setTimeout;
  const timers = [];
  window.setTimeout = (fn, ms, ...args) =>
    ms === 301000 ? timers.push(fn) : schedule(fn, ms > 100 ? 3 : ms, ...args);
  const bg = await import("./background.js");
  const { FEATURES } = await import("./build-config.js");
  const { tabs, runtime, commands } = chrome;
  const send = (mode, t = tab) =>
    new Promise((resolve) =>
      runtime.onMessage.fire({ type: "capture", mode, tab: t }, { id: "test" }, resolve),
    );
  const cmd = () => commands.onCommand.fire("capture-visible");
  await runtime.onMessage.fire({}, {});
  await runtime.onMessage.fire({}, { id: "test" });
  await commands.onCommand.fire("unknown");
  fixture.tab = null;
  await cmd();
  fixture.tab = tab;
  tabs.captureVisibleTab = async () => dataUrl;
  check((await send("visible")).ok, "visible");
  check(!(await send("visible", {})).ok && !(await bg.captureVisible({})).ok, "missing ids");
  check(!(await send("other")).ok, "unknown");
  tab.url = "chrome://extensions";
  await cmd();
  tab.url = "";
  tab.title = "";
  await cmd();
  tab.url = meta.pageUrl;
  tab.title = meta.pageTitle;
  const creating = tabs.create;
  tabs.create = async () => {
    throw "closed";
  };
  check(!(await send("visible")).ok, "failed editor");
  tabs.create = creating;
  for (const event of [
    () => tabs.onRemoved.fire(tab.id),
    () => tabs.onUpdated.fire(tab.id, { url: "https://other.test" }),
    () => tabs.onActivated.fire({ windowId: 1, tabId: 9 }),
  ]) {
    const shot = send("visible");
    await event();
    check(!(await shot).ok, "stale tab");
  }
  const normalRemove = tabs.onRemoved.removeListener;
  tabs.onRemoved.removeListener = () => {
    throw "cleanup";
  };
  check(!(await send("visible")).ok, "callback error");
  await cmd();
  tabs.onRemoved.removeListener = normalRemove;
  const outstanding = send("visible");
  await tabs.onUpdated.fire(9, {});
  await tabs.onActivated.fire({ windowId: 3 });
  check(!(await send("visible")).ok, "busy");
  await outstanding;
  const native = chrome.scripting.executeScript;
  // Switch source between asynchronous stages. No stale pixels may be opened.
  for (const stage of ["measure", "selection", "last", "navigation"]) {
    let shots = 0,
      cleaned = false,
      y = 0;
    const before = fixture.opened.length;
    const switchAway = () => tabs.onActivated.fire({ tabId: 999, windowId: tab.windowId });
    chrome.scripting.executeScript = async ({ func, args }) => {
      if (func.name === "pickRegion") {
        await switchAway();
        return [{ result: { x: 0, y: 0, w: 70, h: 55, dpr: 1 } }];
      }
      if (func.name === "measurePage") {
        if (stage === "measure") await switchAway();
        return [{ result: { vw: 480, vh: 300, total: 600, dpr: 1, scrollY: y, scrollX: 0 } }];
      }
      if (func.name === "scrollToY") y = args[0];
      if (func.name === "restoreScroll" || (func.name === "setFixedHidden" && !args[0])) cleaned = true;
      return [];
    };
    tabs.captureVisibleTab = async () => {
      if (++shots === 2) {
        if (stage === "navigation") await tabs.onUpdated.fire(tab.id, { status: "loading" });
        else await switchAway();
      }
      return dataUrl;
    };
    const result = await send(stage === "selection" ? "selection" : "fullpage");
    check(
      !result.ok && !fixture.opened.slice(before).some((o) => o.url.includes("editor.html?id=")),
      "no mixed capture " + stage,
    );
    check(shots === (stage === "last" || stage === "navigation" ? 2 : 0), "capture count " + stage);
    if (stage === "navigation") check(!cleaned, "no restoration on replacement document");
  }
  chrome.scripting.executeScript = native;
  // A closed tab rejects tabs.get: report the change, not the browser's error.
  tabs.captureVisibleTab = async () => dataUrl;
  const getTab = tabs.get;
  tabs.get = async () => {
    throw Error("No tab with id: 1.");
  };
  const gone = await send("visible");
  check(!gone.ok && gone.error === chrome.i18n.getMessage("pageChanged"), "closed tab");
  tabs.get = getTab;
  // The editor opens beside the source, never in another focused window.
  const shot = await send("visible");
  check(shot.ok && fixture.opened.at(-1).windowId === tab.windowId, "editor in source window");
  const second = { ...tab, id: 50, windowId: 50 };
  tabs.get = async (id) => (id === 50 ? second : tab);
  const times = [];
  tabs.captureVisibleTab = async () => {
    times.push(Date.now());
    return dataUrl;
  };
  window.setTimeout = schedule;
  const pair = await Promise.all([send("visible"), send("visible", second)]);
  check(pair.every((r) => r.ok) && times[1] - times[0] >= 500, "serialized two windows");
  tabs.captureVisibleTab = async () => {
    throw Error("Permission revoked. Retry after granting access.");
  };
  const denied = await send("visible");
  check(!denied.ok && denied.error.includes("Permission revoked"), "revocation surfaced");
  window.setTimeout = (fn, ms, ...args) =>
    ms === 301000 ? timers.push(fn) : schedule(fn, ms > 100 ? 3 : ms, ...args);
  tabs.captureVisibleTab = async () => dataUrl;
  check((await send("visible")).ok, "retry");
  for (const ratio of [1, 2]) {
    const tiles = ["#ff0000", "#00ff00", "#0000ff"].map((color, i) => {
      const tile = document.createElement("canvas");
      tile.width = tile.height = 50 * ratio;
      const ctx = tile.getContext("2d");
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, tile.width, tile.height);
      return { y: i * 50, dataUrl: tile.toDataURL() };
    });
    const stitched = await bg.stitchTiles(tiles, 50, 135, ratio);
    const image = new Image();
    image.src = stitched.dataUrl;
    await image.decode();
    check(image.height === 135 * ratio && image.width === 50 * ratio, "device dimensions");
    const out = document.createElement("canvas");
    out.height = image.height;
    const ctx = out.getContext("2d");
    ctx.drawImage(image, 0, 0);
    const bytes = ctx.getImageData(0, 0, 1, image.height).data;
    for (let y = 0; y < image.height; y++)
      check(
        bytes[y * 4 + Math.floor(y / (50 * ratio))] === 255 && bytes[y * 4 + 3] === 255,
        "missing stripe " + y,
      );
  }
  chrome.scripting.executeScript = async () => {
    throw "denied";
  };
  await send("selection");
  chrome.scripting.executeScript = native;
  for (const action of ["escape", "tiny", "select"]) {
    const result = send("selection");
    await wait(10);
    const overlay = document.documentElement.lastElementChild;
    const mouse = (type, x) => overlay.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: x }));
    mouse("mousemove", 1);
    mouse("mouseup", 1);
    await key(window, "a");
    if (action === "escape") await key(window, "Escape");
    else {
      mouse("mousedown", 2);
      mouse("mousemove", 4);
      mouse("mouseup", action === "tiny" ? 5 : 22);
    }
    check((await result).ok === (action === "select"), "selection " + action);
  }
  chrome.scripting.executeScript = async () => [{ result: { x: 9999, y: 9999, w: 0, h: 0 } }];
  check(!(await send("selection")).ok, "bad crop");
  chrome.scripting.executeScript = native;
  check((await send("fullpage")).ok, "single tile");
  document.body.style.height = "900px";
  const fix = document.createElement("div");
  fix.style.position = "fixed";
  document.body.append(fix);
  check((await send("fullpage")).ok && !fix.style.visibility, "two tiles restore");
  const fail = async () => {
    throw "unavailable";
  };
  for (const type of [
    "size",
    "viewport",
    "after",
    "truncate",
    "tall",
    "zero",
    "cleanup",
    "budget",
    "hidpi",
    "wide",
    "navigate",
  ]) {
    let n = 0,
      y = 0;
    chrome.scripting.executeScript = async ({ func, args }) => {
      if (func.name === "measurePage") {
        ++n;
        if (type === "navigate" && n === 2) await tabs.onUpdated.fire(tab.id, { status: "loading" });
        return [
          {
            result: {
              vw: { size: 40000, wide: 20000, hidpi: 1265 }[type] ?? 20,
              vh: { budget: 0, tall: 16001, wide: 4000, hidpi: 600 }[type] ?? 100,
              dpr: { zero: 0, hidpi: 2 }[type] ?? 1,
              total: ["tall", "hidpi"].includes(type) ? 60000 : 100 + (type === "truncate" && n > 1 ? 1 : 0),
              scrollX: 0,
              scrollY: y + ((type === "viewport" && n === 2) || (type === "after" && n === 3) ? 10 : 0),
            },
          },
        ];
      }
      if (func.name === "scrollToY") y = args[0];
      else if (type === "cleanup") return fail();
      return [];
    };
    const r = await send("fullpage");
    check(
      r.ok === !["size", "viewport", "after", "wide", "navigate"].includes(type),
      "geometry " + type + " " + r.error,
    );
  }
  await bg.stitchTiles([{ dataUrl, y: 40 }], 10, 20, 1);
  chrome.offscreen = { hasDocument: async () => false, createDocument: async () => {}, closeDocument: fail };
  await Promise.all([bg.ensureOffscreen(), bg.ensureOffscreen()]);
  chrome.offscreen.hasDocument = async () => true;
  for (const reply of [{ cancelled: true }, { error: "bad" }, {}, { ok: true, dataUrl }]) {
    runtime.sendMessage = async () => reply;
    check((await send("fullscreen")).ok === !!reply.ok, "screen response");
  }
  FEATURES.fullscreenCapture = false;
  check(!(await send("fullscreen")).ok, "unsupported target");
  const body = document.body;
  body.remove();
  Object.defineProperty(window, "devicePixelRatio", { value: 0 });
  check(bg.measurePage().dpr === 1, "ratio fallback");
  await chrome.alarms.onAlarm.fire({ name: "other" });
  await chrome.alarms.onAlarm.fire({ name: "expire-capture:fixture" });
  const region = bg.pickRegion();
  await key(window, "ArrowRight");
  await key(window, "ArrowDown", { shiftKey: true, altKey: true });
  await key(window, "ArrowLeft", { shiftKey: true });
  await key(window, "Enter");
  const crop = await region;
  check(crop.x === 1 && crop.w === 319 && crop.h === 190, "keyboard crop");
  const pending = bg.pickRegion();
  await key(window, "Escape");
  check((await pending) === null, "keyboard cancel");
  const again = bg.pickRegion();
  await key(window, "ArrowLeft");
  await key(window, "ArrowUp", { shiftKey: true });
  await key(window, "Enter");
  const next = await again;
  check(next.x === 0 && next.y === 0 && next.h === 179, "bounded fresh crop after cancel");
  document.documentElement.append(body);
  const read = FileReader.prototype.readAsDataURL;
  FileReader.prototype.readAsDataURL = function () {
    this.onerror();
  };
  await bg.cropToSelection(dataUrl, { x: 0, y: 0, w: 10, h: 10 }).then(
    () => check(false, "file read"),
    () => {},
  );
  FileReader.prototype.readAsDataURL = read;
  for (const id of ["normal", "desktop", "legacy", "bad"])
    await db.putCapture(id, {
      dataUrl: id === "bad" ? "data:,bad" : dataUrl,
      meta:
        id === "legacy"
          ? undefined
          : {
              ...meta,
              pageUrl: tab.url + "?fixture=secret#details",
              truncated: id === "normal",
              mode: id === "desktop" ? "fullscreen" : "visible",
            },
    });
  const open = indexedDB.open;
  tabs.create = async () => {
    indexedDB.open = () => {
      const req = { error: Error("purge") };
      queueMicrotask(() => req.onerror());
      return req;
    };
  };
  await send("visible");
  indexedDB.open = () => {
    const req = { error: Error("db") };
    queueMicrotask(() => req.onerror());
    return req;
  };
  await db.takeCapture("bad").then(
    () => check(false, "open"),
    () => {},
  );
  for (const fn of timers) fn();
  await import("./background.js?offline");
  await chrome.alarms.onAlarm.fire({ name: "expire-capture:offline" });
  await wait();
  indexedDB.open = open;
  const transaction = IDBDatabase.prototype.transaction;
  for (const event of ["onerror", "onabort"]) {
    IDBDatabase.prototype.transaction = function (...args) {
      const tx = transaction.apply(this, args);
      queueMicrotask(() => tx[event]());
      return tx;
    };
    const results = await Promise.allSettled([db.dropCapture("none"), db.purgeStale()]);
    check(
      results.every((x) => x.status === "rejected"),
      "transaction failure",
    );
  }
}
async function media() {
  const { check } = qa;
  const fire = (msg, sender = { id: "test" }) => chrome.runtime.onMessage.fire(msg, sender);
  await fire({}, {});
  await fire({});
  await fire({ target: "offscreen" });
  const grab = () =>
    new Promise((resolve) =>
      chrome.runtime.onMessage.fire({ target: "offscreen", type: "grabFrame" }, { id: "test" }, resolve),
    );
  const device = navigator.mediaDevices;
  device.getDisplayMedia = async () => {
    throw new DOMException("denied", "NotAllowedError");
  };
  check((await grab()).cancelled, "cancelled picker");
  device.getDisplayMedia = async () => {
    throw "failed";
  };
  check(!(await grab()).ok, "media failure");
  const canvas = document.createElement("canvas");
  let stops = 0;
  device.getDisplayMedia = async () => ({
    getVideoTracks: () => [{}],
    getTracks: () => [{ stop: () => stops++ }],
  });
  window.ImageCapture = class {
    grabFrame() {
      return createImageBitmap(canvas);
    }
  };
  check((await grab()).ok, "bitmap");
  window.ImageCapture = class {
    grabFrame() {
      throw Error();
    }
  };
  const proto = HTMLVideoElement.prototype;
  let reads = 0;
  Object.defineProperties(proto, {
    srcObject: { set() {} },
    videoWidth: {
      get() {
        return ++reads === 2 ? 40 : 0;
      },
    },
    videoHeight: { value: 0 },
    readyState: { value: 2 },
  });
  proto.play = async () => {
    throw Error("play");
  };
  OffscreenCanvasRenderingContext2D.prototype.drawImage = () => {};
  check((await grab()).ok, "video fallback");
  window.ImageCapture = undefined;
  reads = 0;
  FileReader.prototype.readAsDataURL = function () {
    this.onerror();
  };
  check(!(await grab()).ok && stops === 3, "release after failure");
  const { waitFor } = await import("./offscreen.js");
  await waitFor(() => false, -1).then(
    () => check(false, "timeout"),
    () => {},
  );
}
export async function more(page) {
  // Product call 3/5 (2026-12-15): a legacy synced token is removed once sync
  // is on; Options asks for it again only when this device has none.
  const endpoint = "https://tickets.test";
  for (const [local, sync, notice] of [
    [{ syncEnabled: true }, { endpoint, token: "old" }, true],
    [{ syncEnabled: true, token: "mine", tokenEndpoint: endpoint }, { endpoint, token: "old" }, false],
    [{ syncEnabled: true }, { endpoint }, false],
    [{ syncEnabled: false, endpoint }, { token: "old" }, false],
  ])
    await page(
      "options.html",
      (p) =>
        p.evaluate(async ([notice, off]) => {
          await qa.wait(40);
          qa.check(off ? fixture.seed.sync.token === "old" : !("token" in fixture.seed.sync), "legacy token removed only with sync on");
          qa.check(qa.el("#status").textContent.includes("again") === notice, "re-enter notice " + notice);
          if (!notice) return;
          await qa.input("#token", "fresh");
          await qa.click("#save");
          qa.check(!fixture.seed.local.tokenNotice, "notice cleared by saving a token");
        }, [notice, !local.syncEnabled]),
      { local, sync },
    );
  await page(
    "options.html",
    (p) => p.evaluate(() => qa.check(fixture.seed.sync.token === "old" && qa.el("#endpoint").value, "failed cleanup keeps Options usable")),
    { local: { syncEnabled: true }, sync: { endpoint, token: "old" } },
    () => (fixture.fail.remove = true),
  );
  await page("popup.html", async (p) =>
    p.evaluate(async () => {
      (await import("./build-config.js")).FEATURES.fullscreenCapture = false;
      await import("./popup.js?variant");
      qa.check(!qa.el("[data-mode=fullscreen]"), "unsupported");
    }),
  );
  await page("fixture.html", (p) => p.evaluate(worker));
  await page("editor.html?id=offline", null, {}, () => {
    indexedDB.open = () => {
      const req = { error: "bad" };
      queueMicrotask(() => req.onerror());
      return req;
    };
  });
  await page("offscreen.html", (p) => p.evaluate(media));
  for (const path of ["", "?error=bad", "?id=bad"])
    await page("editor.html" + path, (p) =>
      p.evaluate(async () => {
        for (const id of ["download", "copy", "submit", "submitSend"])
          qa.el("#" + id).dispatchEvent(new MouseEvent("click"));
        qa.check(!qa.el("#empty").hidden, "no capture");
      }),
    );
  for (const id of ["normal", "desktop", "legacy"])
    await page(
      "editor.html?id=" + id,
      async (p) => {
        await p.waitForFunction(() => !document.querySelector("#download").disabled);
        if (id === "normal") await p.evaluate(annotate);
        if (id === "desktop") await pointerTools(p);
        await p.evaluate(submit, id);
      },
      { local: { endpoint: "https://dest.test", token: "fixture" } },
    );
}
async function annotate() {
  const { click, key, input, check, wait, confirm } = qa;
  const { anno: a, activateTool } = await import("./editor.js");
  activateTool("absent");
  a.restore("bad");
  a.undo();
  a.redo();
  for (const s of ["#toolbar", "[data-color]", "[data-width]", "#zoomIn", "#zoomOut", "#zoomFit"])
    await click(s);
  for (const k of ["a", "+", "=", "-", "0", "Backspace", "Delete", "x"]) await key(document, k);
  window.dispatchEvent(new Event("resize"));
  const st = a.stage,
    fire = (name, target = st) => st.fire(name, { target, evt: new MouseEvent(name) });
  let point = { x: 130, y: 90 };
  st.getRelativePointerPosition = () => point;
  for (const deltaY of [-1, 1]) st.fire("wheel", { evt: new WheelEvent("wheel", { deltaY }) });
  a.fitToWindow();
  fire("click");
  fire("mousemove");
  fire("mouseup");
  for (const tool of ["rect", "arrow", "pen", "pixelate", "redact", "unknown"]) {
    a.setTool(tool);
    point = { x: 130, y: 90 };
    fire("mousedown");
    fire("mousemove");
    fire("mouseup");
    fire("mousedown");
    point = { x: 60, y: 50 };
    fire("mousemove");
    point = { x: 30, y: 20 };
    fire("mousemove");
    fire("mouseup");
  }
  check(a.shapes().length === 5, "draw, normalize and discard tiny");
  await click("[data-tool=text]");
  fire("mousedown");
  fire("mousedown");
  await wait(30);
  await input(a.textarea, "discard");
  await key(a.textarea, "Escape");
  check(a.shapes().length === 5, "escape discards");
  a.cancelText();
  a.commitText();
  fire("mousedown");
  await wait(30);
  await input(a.textarea, "label");
  await key(a.textarea, "Enter", { shiftKey: true });
  await key(a.textarea, "Enter");
  check(a.shapes().length === 6, "text");
  const text = a.shapes().at(-1);
  check(!a.isTooSmall(text) && !a.pinFromTarget({}), "non-geometric");
  a.drawing = text;
  fire("mousemove");
  a.drawing = null;
  a.setTool("comment");
  fire("mousedown");
  await wait(25);
  let pin = a.pins()[0];
  pin.fire("mouseenter");
  pin.fire("mouseleave");
  const ta = () => a.pinCard.querySelector("textarea");
  await input(ta(), "comment");
  await key(ta(), "Enter", { shiftKey: true });
  await key(ta(), "Enter");
  check(pin.getAttr("comment") === "comment", "pin saved");
  pin.fire("mouseenter");
  pin.fire("mouseleave");
  fire("mousedown", pin.children[0]);
  await wait(25);
  await input(ta(), "discard");
  await key(ta(), "Escape");
  check(pin.getAttr("comment") === "comment", "discard pin draft");
  a.commitPinCard(pin, "", "");
  a.showPinCard(pin, true);
  a.commitPinCard(pin, "same", "same");
  const second = a.addPin({ x: 2000, y: -1000 });
  second.setAttr("pinNumber", 0);
  second.setAttr("comment", undefined);
  a.showPinCard(second, false);
  a.showPinCard(second, true);
  await wait(20);
  a.commitPinCard(second, "long line ".repeat(30) + "\nend", "");
  check(a.toDataURL().startsWith("data:image/png"), "legend export");
  const temp = a.addPin({ x: 60, y: 90 });
  a.toDataURL();
  temp.fire("mouseenter");
  temp.fire("mouseleave");
  for (const ok of [false, true]) {
    a.showPinCard(temp, true);
    const button = a.pinCard.querySelector("button");
    button.dispatchEvent(new MouseEvent("mousedown"));
    await click(button);
    await click(qa.all('[role="dialog"] button').at(ok ? -1 : -2));
  }
  check(a.pins().length === 2, "delete confirmation");
  a.setTool("pen");
  pin.fire("mouseenter");
  pin.fire("dragstart");
  a.setTool("select");
  pin.fire("mouseenter");
  pin.fire("mouseleave");
  fire("mousedown");
  fire("mousedown", pin);
  fire("click");
  fire("click", a.tr.children[0]);
  for (const shape of a.shapes()) {
    fire("click", shape);
    shape.fire("dragstart");
    shape.fire("dragend");
    a.setColor("#123456");
    a.setStrokeWidth(3);
    if (shape.name() === "pixelate") {
      shape.scaleY(1.5);
      shape.fire("transformend");
      shape.scaleX(1.5);
      shape.fire("transformend");
    }
  }
  await click("#delete");
  await click("#undo");
  await click("#redo");
  await key(document, "z", { ctrlKey: true });
  await key(document, "z", { metaKey: true, shiftKey: true });
  a.select(a.shapes()[0]);
  a.deleteSelected();
  for (let i = 0; i < 65; i++) a.snapshot();
  check(a.history.length === 60, "bounded history");
  const detached = { container: document.createElement("div"), natural: { w: NaN, h: 0 }, applyScale() {} };
  a.fit.call(detached);
  check(detached.fitScale === 1, "invalid dimensions");
}
async function submit(id) {
  const { click, key, input, check, el, wait } = qa;
  const schedule = window.setTimeout;
  const timers = [];
  window.setTimeout = (fn, ms, ...args) =>
    ms === 30000 ? schedule(fn, 5) : ms >= 1000 ? timers.push(fn) : schedule(fn, ms, ...args);
  const native = window.fetch;
  const posts = [];
  let reply = () => Response.json({ url: "test" });
  window.fetch = async (url, o) => {
    if (o?.method === "POST") {
      posts.push(o);
      return reply(o);
    }
    return native(url, o);
  };
  const send = async () => {
    await click("#submitSend");
    await wait(25);
  };
  const show = async () => {
    await click("#submit");
    await input("#ticketTitle", "Example");
  };
  fixture.allow = true;
  if (id === "normal") {
    await click("#download");
    await click("#copy");
    check(fixture.downloads.length === 1 && fixture.clips.length === 1, "download and copy");
    for (const problem of ["denied", Error("cancelled")]) {
      chrome.downloads.download = async () => {
        throw problem;
      };
      await click("#download");
    }
    chrome.downloads = null;
    await click("#download");
    fixture.fail.clip = true;
    await click("#copy");
    navigator.clipboard.write = async () => {
      throw "unavailable";
    };
    await click("#copy");
    await click("#openOptions");
    await click("#submit");
    const edges = qa.all(
      "#submitModal input:enabled,#submitModal textarea:enabled,#submitModal button:enabled",
    );
    edges[0].focus();
    await key(edges[0], "Tab", { shiftKey: true });
    check(document.activeElement === edges.at(-1), "reverse trap");
    await key(document.activeElement, "Tab");
    check(document.activeElement === edges[0], "forward trap");
    await key("#ticketTitle", "Tab");
    await key("#ticketTitle", "Escape");
    await click("#submit");
    await key("#ticketDesc", "x");
    await key("#ticketDesc", "Escape");
    await click("#submit");
    await key("#submitModal", "a");
    await key("#submitModal", "Escape");
    await click("#submit");
    await click("#submitModal");
    await click("#submit");
    await input("#ticketTitle", "");
    await key("#ticketTitle", "Enter");
    await input("#ticketTitle", "test");
    await input("#ticketDesc", "description");
    fixture.allow = false;
    await send();
    fixture.allow = true;
    const local = chrome.storage.local;
    fixture.seed.local.syncEnabled = true;
    await chrome.storage.onChanged.fire({ endpoint: {} }, "local");
    fixture.seed.local.syncEnabled = false;
    await chrome.storage.sync.set({ endpoint: "ignored" });
    await local.set({ endpoint: "bad" });
    await wait();
    await send();
    await show();
    await send();
    await local.set({ endpoint: "" });
    await wait();
    el("#submit").dispatchEvent(new Event("click"));
    await send();
    await Promise.all([
      chrome.storage.onChanged.fire({ syncEnabled: {} }, "local"),
      chrome.storage.onChanged.fire({ syncEnabled: {} }, "local"),
    ]);
    await local.set({ endpoint: "https://dest.test" });
    await wait();
    await show();
    const grant = chrome.permissions.request;
    chrome.permissions.request = async () => {
      await click("#submitCancel");
      return true;
    };
    await send();
    for (const failure of ["read", Error("denied")]) {
      await show();
      chrome.permissions.request = async () => {
        throw failure;
      };
      await send();
    }
    chrome.permissions.request = grant;
    const digest = crypto.subtle.digest.bind(crypto.subtle);
    crypto.subtle.digest = async (...args) => {
      await click("#submitCancel");
      return digest(...args);
    };
    await show();
    await send();
    crypto.subtle.digest = digest;
    await show();
    fixture.seed.local.token = "silent";
    await send();
    fixture.seed.local.token = "fixture";
    check(!posts.length, "no stale sends");
    for (const r of [
      () => Response.json({ message: "bad" }, { status: 409 }),
      () => Response.json({}, { status: 400 }),
      () => new Response("", { status: 502 }),
      () => {
        throw "network";
      },
      (o) => new Promise((_, reject) => o.signal.addEventListener("abort", () => reject(Error("timeout")))),
    ]) {
      reply = r;
      await send();
    }
    check(posts[0].body.get("screenshot").name === "screenshot.png", "no capture time in filename");
    check(!posts[0].body.has("meta") && !posts[0].body.has("page_url"), "metadata off by default");
    check(el("#submitStatus").textContent.includes("uncertain"), "lost response");
    check(
      posts.at(-1).headers["Idempotency-Key"] === posts.at(-2).headers["Idempotency-Key"],
      "same retry key",
    );
    check(!el("#partial").hidden, "partial displayed");
    // A compatible server commits the request, then loses its first response.
    const tickets = new Set();
    reply = (request) => {
      tickets.add(request.headers["Idempotency-Key"]);
      throw Error("disconnected after commit");
    };
    await send();
    check(el("#ticketTitle").value && el("#ticketDesc").value, "retained draft");
    let release;
    reply = (request) =>
      new Promise((r) => {
        tickets.add(request.headers["Idempotency-Key"]);
        release = r;
      });
    await send();
    await click("#submit");
    await key("#ticketTitle", "Enter");
    release(Response.json({ id: 3 }));
    await wait(20);
    check(tickets.size === 1, "one committed ticket after retry");
    const count = posts.length;
    await send();
    check(count === posts.length, "duplicate send");
    await click("#submitCancel");
    await show();
    for (const name of ["Url", "Title", "Device"]) await click("#include" + name);
    reply = () => new Response("");
  } else {
    if (id === "legacy") {
      await click("#download");
      check(fixture.downloads[0].url, "fallback filename without metadata");
      Object.defineProperties(window.screen, { width: { value: 0 }, height: { value: 0 } });
      Object.defineProperty(window, "devicePixelRatio", { value: 0 });
      await chrome.storage.local.set({ token: "" });
      await wait();
    }
    await show();
  }
  await send();
  const last = posts.at(-1);
  check(
    last?.body.get("screenshot").size > 0 && last.redirect === "error" && last.credentials === "omit",
    "multipart",
  );
  if (id === "normal") {
    check(
      !/[?#]/.test(last.body.get("page_url")) && last.body.get("page_url") === el("#urlPreview").textContent,
      "preview matches URL without query",
    );
    const { pageTitle, ...device } = JSON.parse(last.body.get("meta"));
    check(pageTitle === "Example" && pageTitle === el("#titlePreview").textContent, "opt-in original title");
    check(JSON.stringify(device) === el("#devicePreview").textContent, "exact device preview");
  }
  check(last.body.has("page_url") === (id === "normal"), "source privacy");
  for (const fn of timers) fn();
  check(el("#submitModal").hidden, "success closes");
}
// Real pointer interactions complement direct Konva unit events.
async function pointerTools(p) {
  const layer = p.locator(".konvajs-content");
  await layer.scrollIntoViewIfNeeded();
  const box = await layer.boundingBox();
  const move = (dx, dy) => p.mouse.move(box.x + dx, box.y + dy, { steps: 6 });
  const drag = async (x, y, w, h) => {
    await move(x, y);
    await p.mouse.down();
    await move(x + w, y + h);
    await p.mouse.up();
  };
  await p.locator("[data-tool=rect]").click();
  await drag(30, 30, 100, 75);
  await p.locator("[data-tool=select]").click();
  await p.waitForTimeout(45);
  await drag(30, 55, 18, 12);
  await p.mouse.wheel(0, -32);
  await p.keyboard.press("0");
  await p.evaluate(async () => {
    const { anno } = await import("./editor.js");
    qa.check(anno.shapes().length === 1, "real pointer rectangle");
    const [rect] = anno.shapes();
    qa.check(rect.width() > 80 && rect.height() > 50, "geometry");
    const stage = anno.stage;
    qa.check(stage.toJSON().includes("Rect"), "scene serialization");
    const img = await stage.toImage({ pixelRatio: 1 });
    qa.check(img.width === stage.width(), "raster output dimensions");
  });
  await p.keyboard.press("Control+z");
}
