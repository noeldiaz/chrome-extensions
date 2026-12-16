export async function popup(p) {
  await p.evaluate(async () => {
    const { check, click, el, input, key, all, wait } = qa;
    const unit = await import("./popup.js");
    await click("#download");
    await key("#downloadMenu", "x");
    for (const k of ["x", "ArrowDown", "ArrowUp"]) await key("#download", k);
    for (const k of ["ArrowDown", "ArrowRight", "ArrowLeft", "ArrowUp", "Home", "End", "x", "Escape"])
      await key(document.activeElement, k);
    check(el("#downloadMenu").hidden, "escape");
    const schedule = window.setTimeout;
    window.setTimeout = (fn, ms, ...args) => schedule(fn, ms >= 1500 ? 2 : ms, ...args);
    await unit.copyImage();
    check(fixture.clips.length === 1, "copy image");
    for (const item of all("[data-format]")) await click(item);
    await wait(180);
    check(fixture.downloads.length === all("[data-format]").length, "all downloads");
    el("#content").style.lineHeight = "normal";
    await input("#content", "abc\n".repeat(10));
    await input("#colorDots", "#233333");
    await click("#advanced");
    await click("#scan");
    await click("#history");
    fixture.fail.clip = true;
    await unit.copyImage();
    fixture.fail.clip = false;
    await input("#content", "");
    await click("#copy");
    await click("[data-format]");
    await input("#colorDots", "#223344");
    await input("#moreTypes", "", "change");
    await input("#moreTypes", "wifi", "change");
    await click("#reset");
    check(el("#content").value === fixture.tab.url, "reset");
    await unit.recordHistory("");
    await unit.recordHistory("WIFI:S:Test;P:demo;;", {});
    const fail = async () => {
      throw "closed";
    };
    chrome.tabs.create = chrome.windows.create = chrome.runtime.openOptionsPage = fail;
    for (const s of ["#advanced", "#scan", "#history", "#settings"]) await click(s);
    await input("#moreTypes", "wifi", "change");
    await chrome.storage.local.set({
      presets: [
        {
          id: 1,
          config: { logoId: 456, ecLevel: "", dotStyle: "", cornerStyle: "", gradientOn: true, size: 0 },
        },
      ],
      defaultPresetId: 1,
    });
    await wait();
    await unit.download("png");
    await unit.recordHistory("abc", {});
    await chrome.storage.sync.set({ presets: [] });
    await chrome.storage.local.set({ syncEnabled: true });
    await wait();
    await chrome.storage.sync.set({ presets: [{ id: 1 }] });
    await wait();
    await chrome.storage.sync.set({ logoRevision: 2 });
    await wait();
    await Promise.all([unit.loadDefaultPreset(), unit.loadDefaultPreset()]);
    fixture.fail.localRead = true;
    await Promise.all([unit.loadDefaultPreset(), unit.loadDefaultPreset()]);
    fixture.fail.localRead = false;
    window.QRCodeStyling = class {
      constructor() {
        throw "bad";
      }
    };
    await unit.download("png");
    await unit.copyImage();
    await input("#content", "test");
    window.QRCodeStyling = class {
      constructor() {
        throw Error("bad");
      }
    };
  });
}
async function menus() {
  const { check, wait } = qa;
  await import("./background.js");
  await chrome.runtime.onInstalled.fire();
  const fire = (menuItemId, info = {}, tab) =>
    chrome.contextMenus.onClicked.fire({ menuItemId, ...info }, tab);
  for (const { id } of fixture.events) {
    await fire(id);
    await fire(
      id,
      { srcUrl: "fixture", selectionText: " ok ", pageUrl: "page", linkUrl: "link" },
      fixture.tab,
    );
  }
  await fire("unknown");
  await wait(40);
  check(fixture.events.length === 7 && fixture.opened.length >= 8, "context actions");
  fixture.fail.script = true;
  await fire("qr-scan-page", {}, fixture.tab);
  chrome.scripting.executeScript = async () => {
    throw "unavailable";
  };
  await fire("qr-scan-page", {}, fixture.tab);
  await wait(20);
  fixture.fail.session = true;
  await fire("qr-scan-page", {}, fixture.tab);
  await fire("qr-scan-image", { srcUrl: "x" });
  await fire("qr-link", { linkUrl: "x" });
  chrome.tabs.create = async () => {
    throw Error();
  };
  await fire("qr-history");
  await wait(20);
  check(fixture.opened.at(-1).url.includes("failed"), "failed handoff");
  fixture.fail.sessionRead = true;
  await import("./background.js?failed");
}
async function dbCases() {
  const db = await import("./idb.js");
  const { check } = qa;
  const reject = (promise) =>
    promise.then(
      () => check(false, "expected failure"),
      () => {},
    );
  const open = indexedDB.open.bind(indexedDB);
  const upgraded = await new Promise((resolve) => {
    const req = open("migration", 1);
    req.onupgradeneeded = () => {
      for (const name of ["logos", "history"])
        req.result.createObjectStore(name, { keyPath: "id", autoIncrement: true });
    };
    req.onsuccess = () => resolve(req.result);
  });
  upgraded.close();
  indexedDB.open = (_, version) => open("migration", version);
  check(!(await db.getLogos()).length, "existing stores");
  indexedDB.open = open;
  const { consume } = await import("./sync.js");
  delete chrome.storage.session;
  fixture.seed.local["handoff:test"] = { kind: "page", expires: 0 };
  check(!(await consume("handoff:test", "page")) && !(await consume("unsupported", "page")), "expired");
  check((await import("./lib.js")).escapeWifi(null) === "", "absent");
  const logo = document.createElement("canvas").toDataURL();
  await db.importAll({
    logos: [{ id: 1, dataUrl: logo, createdAt: 2 }],
    history: Array.from({ length: 200 }, (_, i) => ({ id: i + 1, date: i, content: "C" + i })),
  });
  const added = await db.addLogo("other");
  check((await db.getLogos()).length === 2, "logos");
  check(
    (await db.resolveLogo({ logoId: 1 }, true)).id === 1 && !(await db.resolveLogo({ logoId: 1 }, false)),
    "legacy policy",
  );
  check(
    (await db.resolveLogo({ logoId: added, logoHash: await db.logoHash(logo) })).id === 1 &&
      !(await db.resolveLogo({ logoId: 1, logoHash: "wrong" })),
    "hash",
  );
  await db.deleteLogo(added);
  const id = await db.addHistory({ content: "unique" });
  check(
    (await db.addHistory({ content: "unique" })) === id && !(await db.getHistoryItem(1)),
    "retention and dedup",
  );
  await db.updateHistoryItem(id, { content: "revised" });
  await reject(db.updateHistoryItem(1, {}));
  await reject(db.importAll({ history: [{ id: 1 }, { id: 1 }] }));
  await reject(db.importAll({ history: [{ fn() {} }] }));
  const snapshot = await db.exportAll();
  check(snapshot.history.length === 200 && snapshot.logos.length === 1, "transaction rollback");
  await db.importAll({
    history: [
      { id: 1, content: "test", config: { gradientOn: true }, date: 5 },
      { id: 2, content: "a", source: "url", date: 1 },
    ],
  });
  const proto = IDBDatabase.prototype,
    trans = proto.transaction;
  proto.transaction = function (...args) {
    const tx = trans.apply(this, args);
    if (args[1] === "readwrite") queueMicrotask(() => tx.abort());
    return tx;
  };
  for (const run of [
    () => db.addHistory({ content: "other" }),
    () => db.addLogo(logo),
    () => db.deleteLogo(1),
    () => db.deleteHistoryItem(1),
    () => db.clearHistory(),
  ])
    await reject(run());
  proto.transaction = trans;
  const store = IDBObjectStore.prototype;
  for (const event of ["onerror", "onsuccess"]) {
    store.getAll = store.get = () => {
      const req = { error: Error("read") };
      queueMicrotask(() => req[event]());
      return req;
    };
    for (const fn of [db.getLogos, db.getHistory, db.getHistoryItem, db.exportAll])
      await (event === "onerror" ? reject(fn(1)) : fn(1));
    if (event === "onsuccess") await db.addHistory({ content: "new" });
  }
}
async function historyPage() {
  const { click, confirm, check, el } = qa;
  const db = await import("./idb.js");
  const unit = await import("./history.js");
  await click(".qr-btn-primary");
  chrome.tabs.create = async () => {
    throw Error();
  };
  await click(".qr-btn-primary");
  check(!unit.fmtDate(Symbol()), "invalid date");
  await click(".qr-btn-del");
  await confirm(false);
  for (let n = 0; n < 5 && el(".qr-btn-del"); n++) {
    await click(".qr-btn-del");
    await confirm();
  }
  check(!el("#empty").hidden, "empty after last");
  await unit.render();
  await db.addHistory({
    content: "test",
    config: {
      gradientOn: true,
      gradType: "linear",
      gradRotation: 30,
      gradColor1: "#ffffff",
      gradColor2: "#ffffff",
      dotStyle: "dots",
      ecLevel: "L",
      cornerStyle: "dot",
      colorDots: "#000000",
      colorCorners: "#000000",
    },
  });
  await db.addHistory({ content: "WIFI:S:Demo;P:example;;", source: "private" });
  await unit.render();
  check(!document.querySelector("#list").textContent.includes("WIFI:"), "sensitive row masked");
  for (const ok of [false, true]) {
    await click("#clearAll");
    await confirm(ok);
  }
  check(!(await db.getHistory()).length, "cleared");
  indexedDB.open = () => {
    const req = { error: "closed" };
    queueMicrotask(() => req.onerror());
    return req;
  };
  await unit.render();
}
export async function more(page) {
  await page("fixture.html", (p) => p.evaluate(menus));
  await page("fixture.html", (p) => p.evaluate(dbCases));
  await page("history.html", (p) => p.evaluate(historyPage));
  await page(
    "popup.html",
    (p) => p.evaluate(() => qa.click("#reset")),
    {},
    () => {
      fixture.tab = null;
    },
  );
  await page("popup.html", null, {}, () => {
    chrome.tabs.query = async () => {
      throw "denied";
    };
  });
  await page("popup.html", null, {}, () => {
    fixture.fail.query = true;
  });
  await page("editor.html", null, { local: { presets: {} } });
  await page("editor.html?data=test", (p) => p.evaluate(editor));
  for (const params of [
    "history=1",
    "history=2",
    "history=99",
    "type=wifi",
    "type=sms&data=sms:1",
    "type=tel&data=tel:1",
    "type=tel&data=random",
  ])
    await page("editor.html?" + params, null);
  await page("editor.html?ref=handoff:test", null, {
    local: { presets: [{ id: 4, config: {} }], defaultPresetId: 4 },
    session: {
      "handoff:test": { kind: "editor", payload: { config: {}, type: "wifi", data: "wifi" }, expires: 9e12 },
    },
  });
  for (const error of ["bad", { message: "closed" }])
    await page("editor.html?history=1", null, { local: { error } }, () => {
      const get = chrome.storage.local.get;
      chrome.storage.local.get = async (q) => {
        if (q?.presets) throw fixture.seed.local.error;
        return get(q);
      };
      indexedDB.open = () => {
        const req = { error: fixture.seed.local.error };
        queueMicrotask(() => req.onerror());
        return req;
      };
    });
  await roundTrip(page);
  await page("result.html", (p) => p.evaluate(scanner));
  for (const query of ["?mode=page&ref=handoff:expired", "?ref=handoff:expired"])
    await page("result.html" + query, (p) =>
      p.evaluate(() => qa.check(document.body.textContent.includes("expired"), "expired transfer")),
    );
  await page("result.html?mode=page&failed=1", null);
  await page("result.html?mode=page", null, { session: { pageScan: { error: "fixture" } } });
  await page("result.html?mode=page&ref=handoff:test", (p) => p.evaluate(pageResults), {
    session: {
      "handoff:test": {
        kind: "page",
        expires: 9e12,
        payload: { results: [{ text: "https://example.test" }, { text: "note" }] },
      },
    },
  });
  await page("result.html?ref=handoff:test", null, {}, () => (fixture.fail.sessionRead = true));
  await page("result.html?src=invalid", null);
}
async function scanner() {
  const { click, el, check, file, wait } = qa;
  const u = await import("./result.js");
  const text = "https://example.test/ok";
  const png = async (data) =>
    new QRCodeStyling({ width: 160, height: 160, margin: 12, data }).getRawData("png");
  const blob = await png(text);
  // Exercise alternate symbol sizes, encoding modes, correction, inversion and reflection.
  const sample = document.createElement("canvas");
  sample.width = sample.height = 360;
  const ctx = sample.getContext("2d", { willReadFrequently: true });
  for (const [mode, data, level] of [
    ["Numeric", "1234567", "L"],
    ["Numeric", "12345", "M"],
    ["Alphanumeric", "ALPHA", "Q"],
    ["Byte", "mixed ".repeat(45), "H"],
  ]) {
    const generated = new QRCodeStyling({
      width: 360,
      height: 360,
      margin: 18,
      data,
      qrOptions: { mode, errorCorrectionLevel: level },
    });
    const bitmap = await createImageBitmap(await generated.getRawData("png"));
    for (const variant of ["plain", "mirror", "inverted", "damaged", "occluded", "rotate", "negative"]) {
      ctx.save();
      if (variant === "rotate") {
        ctx.translate(360, 0);
        ctx.rotate(Math.PI / 2);
      }
      if (variant === "negative") ctx.filter = "invert(1)";
      if (variant === "mirror") {
        ctx.translate(360, 0);
        ctx.scale(-1, 1);
      }
      if (variant === "inverted") ctx.filter = "invert(1)";
      ctx.drawImage(bitmap, 0, 0);
      ctx.restore();
      if (variant === "damaged") ctx.fillRect(180, 180, 14, 14);
      if (variant === "occluded") ctx.fillRect(130, 130, 150, 165);
      const result = jsQR(ctx.getImageData(0, 0, 360, 360).data, 360, 360, {
        inversionAttempts:
          variant === "inverted" ? "invertFirst" : variant === "plain" ? "dontInvert" : "attemptBoth",
      });
      if (variant === "plain") check(result?.data === data, "QR round trip " + mode);
      else if (result) check(result.data === data, "no false decode");
    }
    bitmap.close();
  }
  for (const type of ["square", "dots", "rounded", "classy", "classy-rounded", "extra-rounded"]) {
    const code = new QRCodeStyling({
      type: "svg",
      width: 240,
      height: 240,
      margin: 20,
      data: "test",
      dotsOptions: { type },
      cornersSquareOptions: { type: "extra-rounded" },
      cornersDotOptions: { type: "dot" },
    });
    const svg = await code.getRawData("svg");
    check((await svg.text()).includes("<svg"), "svg " + type);
    const raster = await code.getRawData("png");
    check(raster.size > 100, "raster " + type);
  }
  let invalid = false;
  try {
    jsQR(new Uint8ClampedArray(3), 1, 1);
  } catch {
    invalid = true;
  }
  check(invalid, "invalid pixels");
  for (const id of ["pick", "copy", "edit", "goto", "grant"]) await click("#" + id);
  await file("#file", null);
  await file("#file", "bad");
  await file("#file", blob, "qr.png", "image/png");
  await wait(50);
  check(el("#content").value === text, "encode/decode");
  for (const id of ["copy", "edit", "goto"]) await click("#" + id);
  const fail = async () => {
    throw "denied";
  };
  fixture.fail.clip = true;
  await click("#copy");
  navigator.clipboard.writeText = fail;
  chrome.tabs.create = fail;
  for (const id of ["copy", "edit", "goto"]) await click("#" + id);
  for (const content of [null, "plain", blob]) {
    const dt = new DataTransfer();
    if (content)
      dt.items.add(new File([content], "test", { type: content === blob ? "image/png" : "text/plain" }));
    for (const type of ["dragenter", "dragenter", "dragover", "dragleave", "dragleave", "drop"]) {
      document.dispatchEvent(new DragEvent(type, { dataTransfer: dt }));
      document.dispatchEvent(new DragEvent(type));
    }
    document.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt }));
    document.dispatchEvent(new ClipboardEvent("paste"));
    await wait(50);
  }
  await u.decodeFile(await png("tel:123"));
  check(!el("#typeBadge").hidden, "structured type");
  await click("#goto");
  const cv = document.createElement("canvas");
  check(!u.decode(cv) && !u.decode({}) && !u.decode({ width: 2 }), "empty");
  await u.decodeFile(await new Promise((r) => cv.toBlob(r)));
  u.beginScan();
  await wait(20);
  const raw = await (await fetch("./scanpage.js")).text();
  const scan = () => window.eval(raw);
  const img = new Image();
  img.src = URL.createObjectURL(blob);
  await img.decode();
  document.body.append(img);
  const img2 = new Image();
  document.body.append(img2);
  cv.width = cv.height = 160;
  cv.getContext("2d").drawImage(img, 0, 0);
  document.body.append(cv);
  const duplicate = await scan();
  check(duplicate.results.length === 1 && duplicate.scanned === 2, "dedup " + JSON.stringify(duplicate));
  img.remove();
  check((await scan()).results[0].src === null, "canvas source");
  const tiny = document.createElement("canvas");
  tiny.width = 2;
  document.body.append(tiny);
  for (let n = 0; n < 402; n++) {
    const el = document.createElement("canvas");
    el.width = el.height = 40;
    document.body.append(el);
  }
  const clock = performance.now.bind(performance);
  let i = 0;
  performance.now = () => ++i * 6;
  const decoder = jsQR;
  window.jsQR = () => {
    throw Error("tainted");
  };
  check((await scan()).tainted === 400, "bounded canvas scan");
  for (let n = 0; n < 402; n++) document.body.append(img.cloneNode());
  await wait(50);
  performance.now = () => ++i * 6;
  window.jsQR = () => null;
  check((await scan()).scanned === 400, "bounded image scan");
  performance.now = clock;
  window.jsQR = decoder;
  const remote = "https://images.test/test.png";
  window.fetch = async () => new Response(blob);
  await u.scanSrc(remote);
  await click("#grant");
  check(!el("#grant").hidden, "grant retry");
  fixture.allow = true;
  await click("#grant");
  await wait(60);
  check(el("#content").value === text, "granted");
  await u.scanSrc(remote);
  await u.scanSrc(cv.toDataURL());
  window.fetch = async () => new Response("", { status: 500 });
  await u.scanSrc(remote);
  window.fetch = fail;
  await u.scanSrc(remote);
  chrome.permissions.contains = chrome.permissions.request = fail;
  await u.scanSrc(remote);
  await click("#grant");
  chrome.permissions.request = async () => {
    u.beginScan();
    return true;
  };
  await click("#grant");
  chrome.permissions.contains = async () => {
    u.beginScan();
    return true;
  };
  await u.scanSrc(remote);
  window.fetch = async () => {
    u.beginScan();
    throw Error();
  };
  await u.scanSrc("blob:test");
  await u.readImage(blob, -1);
  const create = createImageBitmap;
  window.createImageBitmap = async () => {
    u.beginScan();
    throw Error();
  };
  await u.decodeFile(blob);
  window.createImageBitmap = fail;
  await u.decodeFile(blob);
  window.createImageBitmap = create;
  const device = navigator.mediaDevices;
  for (const error of ["NotAllowedError", "SecurityError", "NotFoundError", "Other", null]) {
    device.getUserMedia = async () => {
      throw error ? new DOMException("test", error) : "error";
    };
    await click("#camera");
  }
  let stops = 0;
  const stream = { getTracks: () => [{ stop: () => stops++ }] };
  device.getUserMedia = async () => {
    u.beginScan();
    return stream;
  };
  await click("#camera");
  device.getUserMedia = async () => {
    u.beginScan();
    throw Error();
  };
  await click("#camera");
  const video = el("#video");
  let w = 0,
    h = 0;
  Object.defineProperties(video, {
    srcObject: { writable: true, value: null },
    videoWidth: { get: () => w },
    videoHeight: { get: () => h },
  });
  device.getUserMedia = async () => stream;
  video.play = fail;
  await click("#camera");
  video.play = async () => {
    u.beginScan();
    throw Error();
  };
  await click("#camera");
  video.play = async () => {
    u.beginScan();
  };
  await click("#camera");
  video.play = async () => {};
  await click("#camera");
  await wait(30);
  w = 50;
  u.decodeVideoFrame();
  h = 50;
  const draw = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = () => {
    throw Error("frame");
  };
  await wait(40);
  CanvasRenderingContext2D.prototype.drawImage = () => {};
  await wait(40);
  h = 51;
  u.decodeVideoFrame();
  await click("#cameraStop");
  u.scanLoop();
  window.jsQR = () => ({ data: "read" });
  await click("#camera");
  await wait(50);
  check(stops >= 5 && el("#content").value === "read", "camera released");
  CanvasRenderingContext2D.prototype.drawImage = draw;
}
async function pageResults() {
  const u = await import("./result.js");
  const buttons = qa.all("#pageList button");
  qa.check(buttons.length === 5, "safe open action");
  for (const b of buttons) await qa.click(b);
  fixture.fail.clip = true;
  chrome.tabs.create = async () => {
    throw Error();
  };
  for (const b of buttons) await qa.click(b);
  navigator.clipboard.writeText = async () => {
    throw "denied";
  };
  await qa.click(buttons[1]);
  for (const tainted of [0, 1])
    for (const results of [[], [{ text: "hi" }]]) u.renderPageResults({ results, tainted });
  chrome.windows.getCurrent = async () => ({ id: 1 });
  u.fitWindow();
  u.fitWindow();
  await qa.wait(35);
  chrome.windows.getCurrent = async () => null;
  u.fitWindow();
}
async function editor() {
  const { click, key, input, file, el, all, wait, check, until } = qa;
  const u = await import("./editor.js"),
    db = await import("./idb.js");
  const schedule = window.setTimeout;
  window.setTimeout = (fn, ms, ...args) => schedule(fn, ms >= 1800 ? 5 : ms, ...args);
  const type = (v) => input("#qrType", v, "change");
  u.presetFlash("");
  u.renderPresetOptions();
  u.renderPresetOptions(null);
  await type("wifi");
  await input("#wifiEnc", "nopass");
  await type("text");
  await input("#content", "");
  await u.copyImage();
  await u.save();
  await u.download("png");
  const open = indexedDB.open;
  indexedDB.open = () => {
    throw Error("quota");
  };
  check(!(await u.recordHistory({ content: "test", config: {} })), "storage failure");
  indexedDB.open = open;
  check(!(await u.recordHistory({ content: " " })), "empty discarded");
  for (const [kind, id] of Object.entries({
    wifi: "wifiSsid",
    email: "emailTo",
    vcard: "vcFirst",
    sms: "smsNumber",
    tel: "telNumber",
    geo: "geoLat",
  })) {
    u.applyStructured(kind, {});
    await type(kind);
    await input("#" + id, "12");
  }
  u.applyStructured("other", {});
  for (const code of [1, 2, 3, 4, 0]) {
    navigator.geolocation.getCurrentPosition = (ok, err) =>
      code
        ? err({ code, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 })
        : ok({ coords: { latitude: 32, longitude: 22 } });
    await click("#geoLocate");
  }
  check(Number(el("#geoLat").value) === 32, "geo");
  // AUD-036: an out-of-range field is flagged and blocks output; the corrected
  // poles/antimeridian code decodes back to exactly what was typed.
  await new Promise((done) => document.head.append(Object.assign(document.createElement("script"), { src: "vendor/jsqr.js", onload: done })));
  const decode = async () => {
    await wait(60);
    const source = el("#qrMount canvas") || el("#qrMount svg");
    const img = source.tagName === "canvas" || source instanceof HTMLCanvasElement ? source
      : await createImageBitmap(new Blob([new XMLSerializer().serializeToString(source)], { type: "image/svg+xml" })).catch(() => null);
    const c = new OffscreenCanvas(img.width, img.height), g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, img.width, img.height); g.drawImage(img, 0, 0);
    return jsQR(g.getImageData(0, 0, img.width, img.height).data, img.width, img.height)?.data;
  };
  for (const [lat, lng, ok] of [["91", "0", false], ["-90", "abc", false], ["", "", false], ["-90", "-180", true], ["90", "180", true], ["0", "0", true]]) {
    await type("geo");
    await input("#geoLat", lat);
    await input("#geoLng", lng);
    const flagged = el("#geoLat").getAttribute("aria-invalid") === "true" || el("#geoLng").getAttribute("aria-invalid") === "true";
    if (!ok) check(flagged && el("#save").disabled && !el("#empty").hidden && el("#empty").textContent.includes("90"), "geo rejected " + lat + "," + lng);
    else check(!flagged && !el("#save").disabled && (await decode()) === "geo:" + lat + "," + lng, "geo decodes " + lat + "," + lng);
  }
  Object.defineProperty(navigator, "geolocation", { value: null });
  await click("#geoLocate");
  await type("text");
  await input("#content", "Hello");
  await input("#size", 240);
  for (const chip of all(".chip")) await click(chip);
  await click("#dotStyle");
  await input("#gradientOn", true);
  await input("#gradType", "radial");
  await click("#history");
  await click("#logoUpload");
  await file("#logoFile", null);
  await file("#logoFile", "bad");
  await click("#retryLogo");
  const read = FileReader.prototype.readAsDataURL;
  FileReader.prototype.readAsDataURL = function () {
    this.onerror();
  };
  await file("#logoFile", "bad");
  await click("#retryLogo");
  FileReader.prototype.readAsDataURL = read;
  const logo = await new Promise((r) => document.createElement("canvas").toBlob(r));
  await file("#logoFile", logo, "ok.png", "image/png");
  await until(() => el("[data-logo-id].is-active"), "logo loaded");
  await click("#logoNone");
  await click("[data-logo-id]");
  await input("#logoSize", 33);
  await click("#presetNew");
  await click("#presetCancel");
  await click("#presetNew");
  await click("#presetModal");
  await click("#presetNew");
  await key("#presetName", "Escape");
  await click("#presetNew");
  await click("#presetConfirm");
  await input("#presetName", "Fixture");
  fixture.fail.local = true;
  await click("#presetConfirm");
  fixture.fail.local = false;
  await key("#presetName", "Enter");
  await until(() => fixture.seed.local.presets?.length, "preset saved");
  const preset = fixture.seed.local.presets[0];
  check(preset.config.logoHash.length === 64, "logo hash");
  // Real Chrome storage returns keys sorted; a fresh preset must still accept
  // a default toggle in the same session (found in a real-profile run 2026-12-15).
  const sortKeys = (v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])]))
      : v;
  fixture.seed.local.presets = fixture.seed.local.presets.map(sortKeys);
  await input("#presetDefault", true, "change");
  check(fixture.seed.local.defaultPresetId === preset.id && !el("#saveNotice").textContent, "sorted storage is not a conflict");
  await input("#presetDefault", false, "change");
  await click("#presetSave");
  for (const on of [true, false, true]) await input("#presetDefault", on, "change");
  await input("#presetSelect", "", "change");
  await u.updateSelectedPreset();
  u.openDeleteModal();
  await u.deleteSelectedPreset();
  await u.toggleDefault();
  await input("#presetSelect", preset.id, "change");
  await u.save();
  await click("#save");
  await wait(30);
  check((await db.getHistory()).length === 1, "bound edits");
  await Promise.all([u.applyConfig(preset.config), u.applyConfig({})]);
  await u.applyConfig(null);
  for (const ok of [false, true]) {
    await click(".logo-del");
    await click(all("[role=dialog] button").at(ok ? -1 : -2));
  }
  await wait(40);
  if (el("[data-logo-id]")) {
    await click("[data-logo-id]");
    fixture.fail.local = true;
    await click(".logo-del");
    await click(all("[role=dialog] button").at(-1));
    await wait(50);
    fixture.fail.local = false;
  }
  await click("#presetDelete");
  await key(document, "Escape");
  await click("#presetDelete");
  await click("#presetDeleteModal");
  await click("#presetDelete");
  await click("#presetDeleteCancel");
  fixture.seed.local.defaultPresetId = null;
  await input("#presetDefault", true, "change");
  fixture.seed.local.presets[0].name = "changed";
  await click("#presetSave");
  fixture.fail.local = true;
  await click("#presetDelete");
  await click("#presetDeleteConfirm");
  fixture.fail.local = false;
  await input("#presetDefault", true, "change");
  await click("#presetDelete");
  await click("#presetDeleteConfirm");
  check(!fixture.seed.local.presets.length, "delete preset");
  fixture.fail.localRead = true;
  await u.persistPreset(77, null, "set");
  fixture.fail.localRead = false;
  await u.persistPreset(77, null, "set");
  el("#presetSelect").add(new Option("stale", "77"));
  await input("#presetSelect", "77", "change");
  u.openDeleteModal();
  await u.deleteSelectedPreset();
  await click("#presetDeleteCancel");
  await input("#size", 240);
  await input("#content", "roundtrip");
  await u.copyImage();
  for (const id of ["dlPng", "dlSvg", "dlJpg", "copy"]) await click("#" + id);
  await until(() => fixture.downloads.length >= 3, "exports");
  await input("#cardGradRotation", "0");
  await input("#cardOn", true);
  await input("#cardText", "");
  await input("#cardGradOn", false);
  await u.download("svg");
  await u.download("jpeg");
  await input("#cardText", "line one ".repeat(15) + "\n\nsecond");
  await input("#cardGradOn", true);
  for (const gradient of ["linear", "radial"]) {
    await input("#cardGradType", gradient);
    await u.copyImage();
  }
  check(fixture.clips.length >= 3, "card");
  const encode = HTMLCanvasElement.prototype.toBlob;
  HTMLCanvasElement.prototype.toBlob = function (cb, ...args) {
    if (this.width !== this.height) cb(null);
    else encode.call(this, cb, ...args);
  };
  await u.download("png");
  HTMLCanvasElement.prototype.toBlob = encode;
  fixture.fail.clip = true;
  await u.copyImage();
  await u.blobToImage(new Blob(["bad"])).then(
    () => check(false, "image error"),
    () => {},
  );
  await db.clearHistory();
  await u.save();
  check(!(await db.getHistory()).length, "deleted history stays deleted");
  check(!el("#saveAs").hidden, "save as offered");
  await click("#saveAs");
  await until(() => el("#saveAs").hidden, "save as completed");
  await input("#content", "WIFI:S:Demo;P:sample;;");
  check(!(await u.recordHistory({ content: el("#content").value })), "private auto-save blocked");
  for (const decision of [false, true]) {
    await click("#save");
    await qa.confirm(decision);
    check((await db.getHistory())[0].content.startsWith("WIFI:") === decision, "sensitive consent");
  }
  const fail = async () => {
    throw "unavailable";
  };
  chrome.tabs.create = chrome.runtime.openOptionsPage = fail;
  await click("#settings");
  await click("#history");
  window.QRCodeStyling = class {
    constructor() {
      throw "bad";
    }
  };
  await u.download("png");
  await u.copyImage();
  window.QRCodeStyling = class {
    constructor() {
      throw Error("bad");
    }
  };
  await u.download("png");
  await click("#reset");
  await input("#content", "");
  await input("#content", "bad");
  await db.importAll({
    history: [
      { id: 1, content: "test", source: "site" },
      { id: 2, content: "tel:1", kind: "tel", fields: { number: "1" }, config: {} },
    ],
  });
}
async function roundTrip(page) {
  const exact = "  first line\n  second line  ";
  let incoming, key;
  await page(
    "popup.html",
    async (p) => {
      await p.evaluate(async (text) => {
        await qa.click("#reset");
        qa.check(!qa.el("#content").value, "internal page reset");
        await qa.input("#content", text);
        await qa.input("#colorDots", "#113355");
        await qa.click("#advanced");
        await qa.until(() => fixture.opened.some((x) => x.url?.includes("editor.html")), "editor handoff");
      }, exact);
      incoming = await p.evaluate(() => fixture.seed);
      key = Object.keys(incoming.session)[0];
    },
    {},
    () => (fixture.tab.url = "chrome://extensions"),
  );
  let id;
  await page(
    "editor.html?ref=" + encodeURIComponent(key),
    async (p) => {
      await p.addScriptTag({ url: "https://qrmaker.test/vendor/jsqr.js" });
      id = await p.evaluate(async (text) => {
        const { check, input, el, until } = qa;
        await until(() => el("#content").value === text, "exact handoff");
        check(el("#colorDots").value === "#113355", "quick color");
        const unit = await import("./editor.js"),
          db = await import("./idb.js");
        await db.clearHistory();
        const generate = QRCodeStyling.prototype.getRawData;
        let result;
        for (const format of ["png", "svg", "jpeg"]) {
          await input("#content", text);
          await input("#colorDots", "#113355");
          await input("#size", 480);
          let release;
          const gate = new Promise((r) => (release = r));
          QRCodeStyling.prototype.getRawData = async function (...args) {
            await gate;
            return generate.apply(this, args);
          };
          const before = fixture.downloads.length;
          const pending = unit.download(format);
          await input("#content", "newer");
          await input("#colorDots", "#ee2244");
          release();
          await pending;
          check(fixture.downloads.length === before + 1, "download " + format);
          const image = new Image();
          image.src = fixture.downloads.at(-1).url;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = canvas.height = 480;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(image, 0, 0, 480, 480);
          const pixels = ctx.getImageData(0, 0, 480, 480).data;
          check(jsQR(pixels, 480, 480)?.data === text, "exact decoded " + format);
          check(
            new Uint32Array(pixels.buffer).some(
              (x) => (x & 255) < 50 && ((x >> 16) & 255) > 55 && ((x >> 16) & 255) < 120,
            ),
            "original color",
          );
          const rows = await db.getHistory();
          check(
            rows.length === 1 && rows[0].content === text && rows[0].config.colorDots === "#113355",
            "history snapshot",
          );
          result = rows[0].id;
        }
        return result;
      }, exact);
    },
    incoming,
  );
  await page("editor.html?history=" + id, (p) =>
    p.evaluate(async (text) => {
      await qa.until(() => qa.el("#content").value === text, "reopen");
      qa.check(qa.el("#colorDots").value === "#113355", "reopened color");
    }, exact),
  );
  for (const [kind, data] of [
    ["email", "mailto:user@example.test?subject=abc&cc=other@example.test"],
    ["vcard", "BEGIN:VCARD\nVERSION:3.0\nFN:Test\nX-EXTRA:keep\nEND:VCARD"],
  ]) {
    await page("editor.html?type=" + kind + "&data=" + encodeURIComponent(data), (p) =>
      p.evaluate(async (expected) => {
        await qa.until(() => qa.el("#content").value === expected, "raw content");
        qa.check(qa.el("#qrType").value === "text", "unsupported fields preserved");
      }, data),
    );
  }
}
