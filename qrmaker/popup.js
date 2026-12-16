import { sensitivePayload, downloadFilename, clamp, degToRad } from "./lib.js";
import { resolveLogo, addHistory } from "./idb.js";
import { syncGet, isSyncOn, editCode } from "./sync.js";
import { initTheme } from "./theme.js";
import { localize, t } from "./i18n.js";

const qrWrapEl = document.getElementById("qrWrap");
const qrMountEl = document.getElementById("qrMount");
const contentEl = document.getElementById("content");
const colorDotsEl = document.getElementById("colorDots");
const colorCornersEl = document.getElementById("colorCorners");
const colorBgEl = document.getElementById("colorBg");
const resetEl = document.getElementById("reset");
const settingsEl = document.getElementById("settings");
const moreTypesEl = document.getElementById("moreTypes");
const controlsEl = document.getElementById("controls");
const downloadEl = document.getElementById("download");
const downloadMenuEl = document.getElementById("downloadMenu");
const downloadCaretEl = document.getElementById("download-caret");
const copyEl = document.getElementById("copy");
const advancedEl = document.getElementById("advanced");
const scanEl = document.getElementById("scan");
const statusEl = document.getElementById("status");
const historyEl = document.getElementById("history");
const themeToggleEl = document.getElementById("theme-toggle");
const moonIconEl = document.getElementById("moon-icon");
const sunIconEl = document.getElementById("sun-icon");

const QR_SIZE = 232; // on-screen preview edge
const DEFAULT_EXPORT = 1024; // export size when the preset doesn't specify one
const CONTENT_MAX_LINES = 5; // the content field grows up to this many lines, then scrolls
// Styling base for the quick code: built-in defaults, or the user's default
// preset once one is set. The popup's colour pickers override colours; dot /
// corner style, error level, gradient, logo and margin all come from here.
const BASE_DEFAULT = {
  dotStyle: "square",
  cornerStyle: "square",
  colorDots: "#000000",
  colorCorners: "#000000",
  colorBg: "#ffffff",
  gradientOn: false,
  gradColor1: "#1e88e5",
  gradColor2: "#ffffff",
  gradType: "linear",
  gradRotation: 0,
  margin: 8,
  ecLevel: "H",
  size: DEFAULT_EXPORT,
  logoSize: 40,
  logoId: null,
};

let qr = null; // QRCodeStyling instance for the preview
let currentUrl = ""; // the active tab's URL, used to seed the content field
let statusTimer = null;
let base = { ...BASE_DEFAULT }; // active styling base (preset or defaults)
let baseLogo = null; // resolved logo dataURL from the preset, or null

// --- status feedback ---

function flash(message, ok = true) {
  statusEl.textContent = message;
  statusEl.classList.toggle("text-red-500", !ok);
  statusEl.classList.toggle("dark:text-red-400", !ok);
  clearTimeout(statusTimer);
  if (ok && message) statusTimer = setTimeout(() => (statusEl.textContent = ""), 2000);
}

// --- QR options + rendering ---

function dataFor() {
  return contentEl.value.trim() ? contentEl.value : "";
}

// Grow the content field to fit its text, up to CONTENT_MAX_LINES; beyond that
// it stops growing and scrolls. The field is border-box, so scrollHeight (which
// omits the border) must be padded by the border or it overflows by ~2px and
// shows a scrollbar even when the text fits — hence the explicit border math.
function autoGrow() {
  contentEl.style.height = "auto";
  const cs = getComputedStyle(contentEl);
  const line = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.375;
  const border = parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
  const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  const max = Math.ceil(line * CONTENT_MAX_LINES + pad + border); // border-box cap
  const full = contentEl.scrollHeight + border; // border-box height to show all text
  const capped = full > max;
  contentEl.style.height = (capped ? max : full) + "px";
  contentEl.style.overflowY = capped ? "auto" : "hidden";
}

// Background comes from the preset gradient when one is set; otherwise the
// popup's own colour picker.
function popupBackground() {
  if (base.gradientOn) {
    return {
      gradient: {
        type: base.gradType,
        rotation: degToRad(base.gradRotation),
        colorStops: [
          { offset: 0, color: base.gradColor1 },
          { offset: 1, color: base.gradColor2 },
        ],
      },
    };
  }
  return { color: colorBgEl.value };
}

// A full QRCodeStyling option set: the styling base (preset or defaults) with
// the popup's editable colours layered on top. Dot/corner style and error level
// come from the base — they're tuned in the advanced editor.
function qrOptions(data, size = QR_SIZE) {
  return {
    width: size,
    height: size,
    type: "canvas",
    data,
    margin: base.margin,
    qrOptions: { errorCorrectionLevel: base.ecLevel || "H" },
    dotsOptions: { color: colorDotsEl.value, type: base.dotStyle || "square" },
    cornersSquareOptions: { color: colorCornersEl.value, type: base.cornerStyle || "square" },
    cornersDotOptions: { color: colorCornersEl.value },
    backgroundOptions: popupBackground(),
    image: baseLogo || "",
    imageOptions: { imageSize: clamp(base.logoSize, 10, 50) / 100, margin: 4, hideBackgroundDots: true },
  };
}

// Seed the popup's colour pickers from the styling base so they reflect the preset.
function seedFromBase() {
  colorDotsEl.value = base.colorDots;
  colorCornersEl.value = base.colorCorners;
  colorBgEl.value = base.colorBg;
}

// Adopt the user's default preset (if any) as the styling base.
let version = 0;
async function loadDefaultPreset() {
  const owner = ++version;
  try {
    const { presets, defaultPresetId } = await syncGet({
      presets: [],
      defaultPresetId: null,
    });
    const def =
      defaultPresetId != null && Array.isArray(presets)
        ? presets.find((p) => p.id === defaultPresetId)
        : null;
    const next = { ...BASE_DEFAULT, ...def?.config };
    const found = await resolveLogo(next, !await isSyncOn());
    if (owner !== version) return;
    document.getElementById("logoWarning").hidden = next.logoId == null || !!found;
    base = { ...next, logoId: found?.id ?? null };
    baseLogo = found?.dataUrl ?? null;
  } catch {
    if (owner !== version) return;
    base = { ...BASE_DEFAULT };
    baseLogo = null;
  }
  seedFromBase();
}

function hideQr(message) {
  qr = null;
  qrWrapEl.classList.add("hidden");
  controlsEl.classList.add("hidden");
  qrMountEl.replaceChildren();
  flash(message, false);
}

function renderQr(data) {
  try {
    // qrcode-generator throws "code length overflow" synchronously when the
    // payload exceeds the symbol's capacity at this error-correction level.
    qr = new QRCodeStyling(qrOptions(data));
  } catch {
    hideQr(t("tooLong"));
    return;
  }
  qrMountEl.replaceChildren();
  qr.append(qrMountEl);
  qrWrapEl.classList.remove("hidden");
  controlsEl.classList.remove("hidden");
  flash("");
}

// Decide what (if anything) to show, then render. Called on content changes.
function updatePreview() {
  const data = dataFor();
  if (!data) {
    hideQr(t("flashEnterContent"));
    return;
  }
  renderQr(data);
}

// Recolour the existing preview live without rebuilding (no flicker).
function applyLive() {
  if (!qr) return;
  qr.update(qrOptions(dataFor()));
}

// --- download format menu ---

const menuItems = () => [...downloadMenuEl.querySelectorAll('[role="menuitem"]')];

function setMenuOpen(open) {
  // Don't strand keyboard focus on an item we're about to hide.
  const refocus = !open && downloadMenuEl.contains(document.activeElement);
  downloadMenuEl.hidden = !open;
  downloadEl.setAttribute("aria-expanded", String(open));
  downloadCaretEl.classList.toggle("rotate-180", open);
  if (refocus) downloadEl.focus();
}

downloadEl.addEventListener("click", () => setMenuOpen(downloadMenuEl.hidden));
// Open with the arrow keys, landing focus on the first/last format (menu pattern).
downloadEl.addEventListener("keydown", (e) => {
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  e.preventDefault();
  setMenuOpen(true);
  (e.key === "ArrowDown" ? menuItems()[0] : menuItems().at(-1))?.focus();
});
// Roving focus inside the open menu. The formats sit in a row, so accept both
// axes (Down/Right = next, Up/Left = prev) plus Home/End.
downloadMenuEl.addEventListener("keydown", (e) => {
  const items = menuItems();
  const i = items.indexOf(document.activeElement);
  if (i === -1) return;
  let next = null;
  if (e.key === "ArrowDown" || e.key === "ArrowRight") next = (i + 1) % items.length;
  else if (e.key === "ArrowUp" || e.key === "ArrowLeft") next = (i - 1 + items.length) % items.length;
  else if (e.key === "Home") next = 0;
  else if (e.key === "End") next = items.length - 1;
  if (next === null) return;
  e.preventDefault();
  items[next].focus();
});

document.addEventListener("click", (e) => {
  if (!controlsEl.contains(e.target)) setMenuOpen(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !downloadMenuEl.hidden) setMenuOpen(false);
});

// Build a fresh instance at the export size so the preview is undisturbed.
async function rawData(format) {
  const data = dataFor();
  const exporter = new QRCodeStyling(qrOptions(data, base.size || DEFAULT_EXPORT));
  return { config: historyConfig(), blob: await exporter.getRawData(format), data };
}

// The styling base plus the popup's editable colours — the same shape the
// editor stores, so a history entry re-opens there faithfully.
function historyConfig() {
  return {
    ...base,
    colorDots: colorDotsEl.value,
    colorCorners: colorCornersEl.value,
    colorBg: colorBgEl.value,
  };
}

// Log a created code (best-effort; never block the download/copy).
async function recordHistory(content, config) {
  if (!content) return;
  if (sensitivePayload(content)) return flash("Sensitive code left out of history. Use Save in the editor to keep it.");
  try {
    await addHistory({ content, source: content === currentUrl ? currentUrl : null, config });
  } catch {
    /* history is non-critical */
  }
}

async function download(format) {
  if (!qr) return;
  setMenuOpen(false);
  try {
    const { blob, data, config } = await rawData(format);
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = downloadFilename(data, format);
    a.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
    await recordHistory(data, config);
  } catch (e) {
    flash(t("errDownload", [e?.message || String(e)]), false);
  }
}

async function copyImage() {
  if (!qr) return;
  try {
    const { blob, data, config } = await rawData("png"); // clipboard images are PNG
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    flash(t("copiedToClipboard"));
    await recordHistory(data, config);
  } catch (e) {
    flash(t("errCopy", [e?.message || String(e)]), false);
  }
}

// Reset returns colours to the styling base and the content to the tab URL.
function reset() {
  contentEl.value = /^https?:\/\//i.test(currentUrl) ? currentUrl : "";
  autoGrow();
  seedFromBase();
  updatePreview();
}

// --- wiring ---

for (const item of downloadMenuEl.querySelectorAll("[data-format]")) {
  item.addEventListener("click", () => download(item.dataset.format));
}
copyEl.addEventListener("click", copyImage);
advancedEl.addEventListener("click", () => {
  const data = dataFor();
  editCode({ data, config: historyConfig() }).catch(e => flash(t("errLoadCode", [e.message]), false));
});
scanEl.addEventListener("click", () => {
  chrome.windows
    .create({
      url: chrome.runtime.getURL("result.html"),
      type: "popup",
      width: 460,
      height: 300, // result.js grows/shrinks the window to fit its content
    })
    .catch(() => {});
  window.close();
});
historyEl.addEventListener("click", () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("history.html") }).catch(() => {});
  window.close();
});
settingsEl.addEventListener("click", () => chrome.runtime.openOptionsPage().catch(() => {}));

contentEl.addEventListener("input", () => {
  autoGrow();
  updatePreview();
});
for (const el of [colorDotsEl, colorCornersEl, colorBgEl]) {
  el.addEventListener("input", applyLive);
}
resetEl.addEventListener("click", reset);
// Open the editor ready to build a structured type (the popup itself stays the
// quick URL/text tool). The tab URL isn't relevant to a Wi-Fi/contact/etc code.
moreTypesEl.addEventListener("change", () => {
  const kind = moreTypesEl.value;
  if (!kind) return;
  moreTypesEl.value = "";
  chrome.tabs.create({ url: chrome.runtime.getURL("editor.html") + "?type=" + kind }).catch(() => {});
  window.close();
});

async function main() {
  await loadDefaultPreset(); // seeds colours + styling base before first render
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    currentUrl = tab?.url || "";
  } catch (e) {
    currentUrl = "";
    flash(t("errReadTab", [e?.message || String(e)]), false);
  }
  // Only prefill from the tab when it's a real web page — skip chrome://, the new
  // tab page, about:blank, file://, etc. (a QR of those is useless); the user can
  // still type anything.
  contentEl.value = /^https?:\/\//i.test(currentUrl) ? currentUrl : "";
  autoGrow();
  updatePreview();
}

// Live-refresh when another signed-in device changes the synced presets.
chrome.storage.onChanged.addListener(async (changes, areaName) => {
  if (changes.syncEnabled || ((changes.defaultPresetId || changes.presets || changes.logoRevision) &&
      (changes.logoRevision || areaName === (await isSyncOn() ? "sync" : "local")))) {
    await loadDefaultPreset(); // re-seed the styling base from the (possibly new) default
    updatePreview();
  }
});

localize();
initTheme({ toggle: themeToggleEl, moon: moonIconEl, sun: sunIconEl });
main();
