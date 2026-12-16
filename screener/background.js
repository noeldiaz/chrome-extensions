import { PROTECTED_URL, scaleRect, planScrollSteps } from "./lib.js";
import { putCapture, dropCapture, purgeStale } from "./idb.js";
import { FEATURES } from "./build-config.js";

// captureVisibleTab is rate-limited (~2/sec without broad host perms), so the
// full-page loop waits between shots. Caps keep runaway pages bounded.
const CAPTURE_DELAY_MS = 520;
const MAX_PIXELS = 64000000;
const jobs = new Map();
let lastShot = 0;
let shots = Promise.resolve();

function fail() { throw Error(chrome.i18n.getMessage("captureFailed")); }

async function checkSource(tab) {
  const current = await chrome.tabs.get(tab.id).catch(() => null);
  if (!current || jobs.get(tab.windowId)?.invalid || !current.active || current.windowId !== tab.windowId ||
      current.pendingUrl || (current.url || "") !== tab.url) throw Error(chrome.i18n.getMessage("pageChanged"));
}

// Once the source changed, the browser's own error (lost access, closed tab)
// says nothing useful: report the change so the user knows to retry.
function captureError(e, tab) {
  return jobs.get(tab?.windowId)?.invalid ? chrome.i18n.getMessage("pageChanged") : String(e?.message || e);
}

function captureShot(tab) {
  const next = shots.then(async () => {
    const wait = lastShot + CAPTURE_DELAY_MS - Date.now();
    if (wait > 0) await sleep(wait);
    await checkSource(tab);
    lastShot = Date.now();
    const data = await chrome.tabs.captureVisibleTab(tab.windowId, { format: "png" });
    await checkSource(tab);
    return data;
  });
  shots = next.then(() => {}, () => {});
  return next;
}
purgeStale().catch(() => {});
const MAX_FULLPAGE_TILES = 40;
const MAX_CANVAS_PX = 32000; // browser canvas dimension ceiling, with headroom

const expiryPrefix = "expire-capture:";
chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name.startsWith(expiryPrefix)) return purgeStale().catch(() => {});
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- capture storage / editor handoff ---

function newId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function finalizeCapture(dataUrl, mode, tab, extra = {}) {
  if (tab) await checkSource(tab);
  const meta = {
    mode,
    pageUrl: tab?.url || "",
    pageTitle: tab?.title || "",
    capturedAt: new Date().toISOString(),
    ...extra,
  };
  const id = newId();
  await putCapture(id, { dataUrl, meta });
  try {
    if (tab) await checkSource(tab);
    // Open beside the source: a tab opening in another focused window would
    // count as a tab switch there and abort that window's capture.
    await chrome.tabs.create({ url: chrome.runtime.getURL(`editor.html?id=${id}`), windowId: tab?.windowId });
  } catch (err) {
    await dropCapture(id);
    throw err;
  }
  // Independent one-shot alarms prevent a later capture postponing an earlier cleanup.
  try { await chrome.alarms.create(expiryPrefix + id, { when: Date.now() + 301000 }); }
  catch { /* startup and best-effort timer below */ }
  setTimeout(() => purgeStale().catch(() => {}), 301000);
  purgeStale().catch(() => {}); // best-effort sweep of any abandoned captures
  return { ok: true };
}

// Surface a failure the popup can't show (it closes for selection / full screen).
async function openEditorError(message, windowId) {
  await chrome.tabs.create({ url: chrome.runtime.getURL(`editor.html?error=${encodeURIComponent(message)}`), windowId });
}

async function surfaceError(e, tab) {
  const message = captureError(e, tab);
  await openEditorError(message, tab?.windowId);
  return { ok: false, error: message };
}

// --- image helpers (service-worker OffscreenCanvas) ---

async function dataUrlToBitmap(dataUrl) {
  const blob = await (await fetch(dataUrl)).blob();
  return createImageBitmap(blob);
}

function canvasToDataUrl(canvas) {
  return new Promise((resolve, reject) => {
    canvas.convertToBlob({ type: "image/png" }).then((blob) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result);
      fr.onerror = () => reject(fr.error);
      fr.readAsDataURL(blob);
    }, reject);
  });
}

async function cropToSelection(dataUrl, sel) {
  const bmp = await dataUrlToBitmap(dataUrl);
  const { sx, sy, sw, sh } = scaleRect(sel, sel.dpr || 1, { w: bmp.width, h: bmp.height });
  if (sw < 1 || sh < 1) {
    bmp.close();
    throw new Error(chrome.i18n.getMessage("selectionTooSmall"));
  }
  const canvas = new OffscreenCanvas(sw, sh);
  canvas.getContext("2d").drawImage(bmp, sx, sy, sw, sh, 0, 0, sw, sh);
  bmp.close();
  return canvasToDataUrl(canvas);
}

async function stitchTiles(tiles, vw, total, dpr, maxH = MAX_CANVAS_PX) {
  const W = Math.min(Math.round(vw * dpr), MAX_CANVAS_PX);
  const H = Math.min(Math.round(total * dpr), maxH);
  const canvas = new OffscreenCanvas(W, H);
  const ctx = canvas.getContext("2d");
  let truncated = total * dpr > H || vw * dpr > W;
  for (const t of tiles) {
    const bmp = await dataUrlToBitmap(t.dataUrl);
    const dy = Math.round(t.y * dpr);
    if (dy >= H) {
      bmp.close();
      truncated = true;
      continue;
    }
    const drawH = Math.min(bmp.height, H - dy);
    ctx.drawImage(bmp, 0, 0, bmp.width, drawH, 0, dy, bmp.width, drawH);
    bmp.close();
  }
  const dataUrl = await canvasToDataUrl(canvas);
  return { dataUrl, truncated };
}

// --- functions injected into the page (must be self-contained) ---

function measurePage() {
  const de = document.documentElement;
  const body = document.body;
  const total = Math.max(de.scrollHeight, body ? body.scrollHeight : 0, de.offsetHeight, window.innerHeight);
  return {
    total,
    vw: window.innerWidth,
    vh: window.innerHeight,
    dpr: window.devicePixelRatio || 1,
    scrollX: window.scrollX,
    scrollY: window.scrollY,
  };
}

function scrollToY(y) {
  window.scrollTo({ left: 0, top: y, behavior: "instant" });
  return window.scrollY;
}

function restoreScroll(x, y) {
  window.scrollTo(x, y);
}

// Hide / restore fixed & sticky elements so they don't repeat in every tile.
function setFixedHidden(hidden) {
  const MARK = "data-screener-hid";
  if (!hidden) {
    for (const el of document.querySelectorAll(`[${MARK}]`)) {
      el.style.visibility = el.getAttribute(MARK);
      el.removeAttribute(MARK);
    }
    return 0;
  }
  let n = 0;
  for (const el of document.querySelectorAll("*")) {
    const pos = getComputedStyle(el).position;
    if (pos === "fixed" || pos === "sticky") {
      el.setAttribute(MARK, el.style.visibility || "");
      el.style.visibility = "hidden";
      n++;
    }
  }
  return n;
}

// Drag-to-select overlay. Resolves {x,y,w,h,dpr} in CSS px, or null if cancelled.
function pickRegion() {
  return new Promise((resolve) => {
    const dpr = window.devicePixelRatio || 1;
    const overlay = document.createElement("div");
    Object.assign(overlay.style, {
      position: "fixed",
      inset: "0",
      zIndex: "2147483647",
      cursor: "crosshair",
      background: "rgba(15,23,42,0.35)",
      userSelect: "none",
    });
    const box = document.createElement("div");
    Object.assign(box.style, {
      position: "fixed",
      display: "none",
      border: "1.5px solid #3b82f6",
      background: "rgba(59,130,246,0.12)",
      pointerEvents: "none",
    });
    overlay.appendChild(box);
    document.documentElement.appendChild(overlay);

    let startX = 0;
    let startY = 0;
    let dragging = false;

    const rectOf = (e) => {
      const x = Math.min(startX, e.clientX);
      const y = Math.min(startY, e.clientY);
      const w = Math.abs(e.clientX - startX);
      const h = Math.abs(e.clientY - startY);
      return { x, y, w, h };
    };

    const cleanup = (result) => {
      window.removeEventListener("keydown", onKey, true);
      overlay.remove();
      // Wait two frames so the overlay is fully gone before the screenshot.
      requestAnimationFrame(() => requestAnimationFrame(() => resolve(result)));
    };

    const hint = document.createElement("div");
    hint.style.cssText = "position:fixed;top:8px;left:8px;padding:8px;background:#111;color:white;font:14px sans-serif;pointer-events:none";
    hint.textContent = "Drag or use arrows to move · Shift + arrows to resize · Enter to capture · Esc to cancel";
    hint.setAttribute("role", "status");
    overlay.append(hint);
    const region = { x: 0, y: 0, w: Math.min(320, innerWidth), h: Math.min(180, innerHeight) };
    const onKey = (e) => {
      if (!["Escape","Enter","ArrowLeft","ArrowRight","ArrowDown","ArrowUp"].includes(e.key)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key === "Escape") return cleanup(null);
      if (e.key === "Enter") return cleanup({ ...region, dpr });
      const delta = (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1) * (e.altKey ? 10 : 1);
      const [pos, size, limit] = ["ArrowLeft", "ArrowRight"].includes(e.key) ? ["x","w",innerWidth] : ["y","h",innerHeight];
      if (e.shiftKey) region[size] = Math.max(5, Math.min(limit - region[pos], region[size] + delta));
      else region[pos] = Math.max(0, Math.min(limit - region[size], region[pos] + delta));
      const {x,y,w,h} = region;
      Object.assign(box.style, { display: "block", left: x+"px", top: y+"px", width: w+"px", height: h+"px" });
      hint.textContent = "Position " + x + ", " + y + " · Size " + w + " × " + h + " · Enter to capture · Esc to cancel";
    };

    overlay.addEventListener("mousedown", (e) => {
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      box.style.display = "block";
      box.style.left = startX + "px";
      box.style.top = startY + "px";
      box.style.width = "0px";
      box.style.height = "0px";
    });
    overlay.addEventListener("mousemove", (e) => {
      if (!dragging) return;
      const r = rectOf(e);
      box.style.left = r.x + "px";
      box.style.top = r.y + "px";
      box.style.width = r.w + "px";
      box.style.height = r.h + "px";
    });
    overlay.addEventListener("mouseup", (e) => {
      if (!dragging) return;
      dragging = false;
      const r = rectOf(e);
      if (r.w < 5 || r.h < 5) {
        cleanup(null);
        return;
      }
      cleanup({ ...r, dpr });
    });
    window.addEventListener("keydown", onKey, true);
  });
}

async function exec(tabId, func, args = []) {
  const [res] = await chrome.scripting.executeScript({ target: { tabId }, func, args });
  return res?.result;
}

// --- offscreen document (desktop capture needs a DOM the SW doesn't have) ---

let offscreenCreating = null;

async function ensureOffscreen() {
  if (await chrome.offscreen.hasDocument()) return;
  if (!offscreenCreating) {
    offscreenCreating = chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: ["DISPLAY_MEDIA"],
      justification: "Capture a screenshot of the chosen screen or window.",
    });
  }
  try { await offscreenCreating; } finally { offscreenCreating = null; }
}

// --- capture orchestration ---

async function captureVisible(tab) {
  if (tab?.id == null || tab?.windowId == null) {
    return { ok: false, error: chrome.i18n.getMessage("captureFailed") };
  }
  try {
    const dataUrl = await captureShot(tab);
    return await finalizeCapture(dataUrl, "visible", tab);
  } catch (e) {
    return { ok: false, error: captureError(e, tab) };
  }
}

async function captureSelection(tab) {
  try {
    const sel = await exec(tab.id, pickRegion);
    if (!sel) return { ok: false, error: "Selection cancelled." }; // intentional — stay quiet
    const shot = await captureShot(tab);
    const cropped = await cropToSelection(shot, sel);
    return await finalizeCapture(cropped, "selection", tab);
  } catch (e) {
    return surfaceError(e, tab); // popup already closed for selection
  }
}

async function captureFullPage(tab) {
  const tabId = tab.id;
  try {
    const m = await exec(tabId, measurePage);
    // A long page on a high-DPI screen outgrows the pixel budget: keep the top
    // part that fits and flag it truncated. Fail only when one screen can't fit.
    const width = Math.round(m.vw * m.dpr);
    const maxH = Math.min(MAX_CANVAS_PX, Math.floor(MAX_PIXELS / width));
    if (width > MAX_CANVAS_PX || m.vh * m.dpr > maxH) fail();
    const steps = planScrollSteps(m.total, m.vh, MAX_FULLPAGE_TILES);
    const pageBottom = Math.max(0, m.total - m.vh);
    const maxY = maxH / m.dpr; // tiles starting past this can't fit the stitched canvas
    const tiles = [];
    let truncated = false;
    try {
      for (let i = 0; i < steps.length; i++) {
        if (steps[i] > maxY) {
          truncated = true; // stop before capturing tiles the canvas can't hold
          break;
        }
        await checkSource(tab);
        await exec(tabId, scrollToY, [steps[i]]);
        if (i === 1) await exec(tabId, setFixedHidden, [true]); // keep header in top tile only
        await sleep(i === 0 ? 120 : CAPTURE_DELAY_MS); // settle paint / lazy load + rate limit
        const frame = await exec(tabId, measurePage);
        if (!frame || frame.vw !== m.vw || frame.vh !== m.vh || m.dpr !== frame.dpr ||
            Math.abs(frame.scrollY - steps[i]) > 1) fail();
        if (frame.total !== m.total) truncated = true;
        const dataUrl = await captureShot(tab);
        const after = await exec(tabId, measurePage);
        if (!after || after.scrollY !== frame.scrollY || after.scrollX !== frame.scrollX ||
            after.vw !== frame.vw || after.vh !== frame.vh || after.dpr !== frame.dpr) fail();
        tiles.push({ y: frame.scrollY, dataUrl });
      }
    } finally {
      if (!jobs.get(tab.windowId)?.navigated) {
        await exec(tabId, setFixedHidden, [false]).catch(() => {});
        await exec(tabId, restoreScroll, [m.scrollX, m.scrollY]).catch(() => {});
      }
    }
    // Honest truncation: also flag it when the tile budget never reached the bottom.
    if (steps[steps.length - 1] < pageBottom) truncated = true;
    if (tiles.length === 1) {
      return await finalizeCapture(tiles[0].dataUrl, "fullpage", tab, truncated ? { truncated: true } : {});
    }
    const stitched = await stitchTiles(tiles, m.vw, m.total, m.dpr, maxH);
    return await finalizeCapture(stitched.dataUrl, "fullpage", tab, stitched.truncated || truncated ? { truncated: true } : {});
  } catch (e) {
    return surfaceError(e, tab);
  }
}

async function captureFullScreen() {
  try {
    await ensureOffscreen();
    const res = await chrome.runtime.sendMessage({ target: "offscreen", type: "grabFrame" });
    if (res?.cancelled) return { ok: false, error: "Screen capture was cancelled." }; // user dismissed picker
    if (!res?.ok) throw new Error(res?.error || chrome.i18n.getMessage("couldNotCaptureScreen"));
    return await finalizeCapture(res.dataUrl, "fullscreen", null);
  } catch (e) {
    return surfaceError(e); // popup is gone, so show it in a tab
  } finally {
    await chrome.offscreen.closeDocument().catch(() => {});
  }
}

async function handleCapture(msg) {
  const { tab, mode } = msg;
  const desktop = mode === "fullscreen";
  const key = desktop ? "desktop" : tab?.windowId;
  if (key == null || jobs.has(key)) return { ok: false, error: chrome.i18n.getMessage("captureFailed") };
  const job = {};
  const activate = info => {
    if (info.windowId === key && info.tabId !== tab.id) job.invalid = true;
  };
  const navigate = (id, info) => {
    if (id === tab.id && (info.url || info.status === "loading")) job.navigated = job.invalid = true;
  };
  const removed = id => navigate(id, { status: "loading" });
  jobs.set(key, job);
  try {
    if (!desktop) {
      chrome.tabs.onActivated.addListener(activate);
      chrome.tabs.onUpdated.addListener(navigate);
      chrome.tabs.onRemoved.addListener(removed);
      await checkSource(tab);
    }
    return await runCapture(msg);
  } catch (err) {
    return { ok: false, error: err.message };
  } finally {
    jobs.delete(key);
    if (!desktop) {
      chrome.tabs.onActivated.removeListener(activate);
      chrome.tabs.onUpdated.removeListener(navigate);
      chrome.tabs.onRemoved.removeListener(removed);
    }
  }
}

async function runCapture(msg) {
  const { mode, tab } = msg;
  if (mode !== "fullscreen" && PROTECTED_URL.test(tab?.url || "")) {
    return { ok: false, error: chrome.i18n.getMessage("cantCapturePage") };
  }
  switch (mode) {
    case "visible":
      return captureVisible(tab);
    case "selection":
      return captureSelection(tab);
    case "fullpage":
      return captureFullPage(tab);
    case "fullscreen":
      if (FEATURES.fullscreenCapture) return captureFullScreen();
      return { ok: false, error: chrome.i18n.getMessage("modeNotSupported", ["fullscreen"]) };
    default:
      return { ok: false, error: chrome.i18n.getMessage("modeNotSupported", [mode]) };
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) return false; // only our own contexts may drive a capture
  if (msg?.type === "capture") {
    handleCapture(msg)
      .then(sendResponse)
      .catch((e) => sendResponse({ ok: false, error: String(e?.message || e) }));
    return true; // async response
  }
  return false;
});

// Keyboard shortcut (Alt+Shift+S by default) → capture the visible area. The
// command grants activeTab for the focused tab, same as clicking the icon.
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "capture-visible") return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;
  const res = await handleCapture({
    mode: "visible",
    tab: { id: tab.id, windowId: tab.windowId, url: tab.url || "", title: tab.title || "" },
  }).catch((e) => ({ ok: false, error: String(e?.message || e) }));
  if (!res?.ok && res?.error) await openEditorError(res.error, tab.windowId); // no popup to show it in
});
