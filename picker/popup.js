// Picker popup: pick a color from anywhere on screen with the native EyeDropper
// API, show it as a swatch + a set of formats (HEX/RGB/HSL/HSV/OKLCH/… + the
// nearest Tailwind color), plus a shade ramp and a WCAG contrast checker. Click
// any value to copy. A native <input type="color"> is the fallback where
// EyeDropper is unsupported (Firefox, Safari). Recent picks, favorites, the last
// pick, and preferences persist in chrome.storage.local.
import { initTheme } from "./theme.js";
import { localize, t } from "./i18n.js";
import { confirmDialog } from "./dialog.js";
import { syncGet, syncSet, syncUpdate, isSyncOn } from "./sync.js";
import {
  normalizeHex, mergeFavorites,
  hexToRgb,
  rgbToHex,
  rgbToHsl,
  hslToRgb,
  rgbToHsv,
  rgbToOklab,
  rgbToOklch,
  formatRgb,
  formatHsl,
  formatHsv,
  formatRgba,
  formatHsla,
  formatOklch,
  contrastText,
  contrastRatio,
  wcagLevels,
  ramp,
  nearestTailwind,
  FORMATS,
  DEFAULT_FORMATS,
  harmonies,
  HARMONIES,
  DEV_FORMATS,
  formatCssVar,
  formatSwiftUI,
  formatUIColor,
  formatAndroid,
  formatFlutter,
  formatUnity,
  simulateCvd,
  CVD_TYPES,
  apcaContrast,
  accessibleShade,
  gradientCss,
  exportPalette,
  EXPORT_FORMATS,
} from "./lib.js";
import { TAILWIND_COLORS } from "./palette.js";

const MAX_RECENT = 12;
const CONTRAST_BG_DEFAULT = "#ffffff"; // contrast tool's default background
const GRAD_END_DEFAULT = "#ffffff"; // gradient end color default
const GRAD_ANGLE_DEFAULT = "90"; // gradient angle default

let hexUpper = true; // HEX letter case (options)
let visibleFormats = { ...DEFAULT_FORMATS }; // which rows show (options)
let copyOnPick = ""; // format key to auto-copy after a pick, or "" (options)
let favorites = []; // [{ hex, name }]
let current = null; // formatted strings + _hex/_rgb/_twHex
let statusTimer = null;

const fmtHex = (hex) => (hexUpper ? hex.toUpperCase() : hex.toLowerCase());

// Display form for a value pill: drop the redundant `fn(...)` wrapper (the pill's
// label already names the format) and show just the inside. The full string is
// still what gets copied.
const stripFn = (s) => {
  const m = /^[a-z]+\((.*)\)$/i.exec(s);
  return m ? m[1] : s;
};

const els = {
  pick: document.getElementById("pick"),
  noEd: document.getElementById("noEd"),
  swatch: document.getElementById("swatch"),
  fav: document.getElementById("fav"),
  favIco: document.getElementById("fav-ico"),
  values: document.getElementById("values"),
  otherValues: document.getElementById("otherValues"),
  formatsSection: document.getElementById("formats"),
  otherSection: document.getElementById("otherFormats"),
  ramp: document.getElementById("ramp"),
  cbg: document.getElementById("cbg"),
  cbgPick: document.getElementById("cbgPick"),
  cbgReset: document.getElementById("cbgReset"),
  cratio: document.getElementById("cratio"),
  cpreview: document.getElementById("cpreview"),
  cbadges: document.getElementById("cbadges"),
  apca: document.getElementById("apca"),
  apcaTip: document.getElementById("apcaTip"),
  fixShade: document.getElementById("fixShade"),
  fixSwatch: document.getElementById("fixSwatch"),
  fixLabel: document.getElementById("fixLabel"),
  harmonies: document.getElementById("harmonies"),
  devValues: document.getElementById("devValues"),
  cvd: document.getElementById("cvd"),
  adjH: document.getElementById("adjH"),
  adjS: document.getElementById("adjS"),
  adjL: document.getElementById("adjL"),
  adjHv: document.getElementById("adjHv"),
  adjSv: document.getElementById("adjSv"),
  adjLv: document.getElementById("adjLv"),
  exportSource: document.getElementById("exportSource"),
  exportFormat: document.getElementById("exportFormat"),
  exportOut: document.getElementById("exportOut"),
  exportCopy: document.getElementById("exportCopy"),
  gradType: document.getElementById("gradType"),
  gradStops: document.getElementById("gradStops"),
  gradAngle: document.getElementById("gradAngle"),
  gradPreview: document.getElementById("gradPreview"),
  gradCopy: document.getElementById("gradCopy"),
  gradStr: document.getElementById("gradStr"),
  gradReset: document.getElementById("gradReset"),
  native: document.getElementById("native"),
  favWrap: document.getElementById("favWrap"),
  favList: document.getElementById("favList"),
  favExport: document.getElementById("favExport"),
  favImport: document.getElementById("favImport"),
  favFile: document.getElementById("favFile"),
  recentWrap: document.getElementById("recentWrap"),
  recent: document.getElementById("recent"),
  clearRecent: document.getElementById("clearRecent"),
  status: document.getElementById("status"),
  tabBtns: document.querySelectorAll(".tab-btn"),
  panels: {
    color: document.getElementById("panel-color"),
    page: document.getElementById("panel-page"),
    tools: document.getElementById("panel-tools"),
  },
  scanBtn: document.getElementById("scanPage"),
  pageMsg: document.getElementById("pageMsg"),
  pageColors: document.getElementById("pageColors"),
};

const rowEls = {};
const devRowEls = {};

const X_ICO = `<svg class="h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" /></svg>`;

const svgEl = (markup) => {
  const tpl = document.createElement("template");
  tpl.innerHTML = markup.trim();
  return tpl.content.firstElementChild;
};

function flash(msg) {
  els.status.textContent = msg;
  els.status.classList.remove("hidden");
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => els.status.classList.add("hidden"), 1600);
}

async function copy(text, chip) {
  try {
    await navigator.clipboard.writeText(text);
    if (chip) markCopied(chip);
    flash(t("copied"));
  } catch (e) {
    flash(t("errCopy", String(e?.message || e)));
  }
}

// Flash a chip green to confirm it was copied.
function markCopied(chip) {
  chip.classList.add("is-copied");
  clearTimeout(chip._t);
  chip._t = setTimeout(() => chip.classList.remove("is-copied"), 1200);
}

// All format strings for a hex, plus internals (_hex normalized, _rgb, _twHex).
function values(hex) {
  const rgb = hexToRgb(hex);
  const hsl = rgbToHsl(rgb);
  const tw = nearestTailwind(rgb, TAILWIND_COLORS);
  const H = fmtHex(hex);
  return {
    _hex: hex,
    _rgb: rgb,
    _twHex: tw.hex,
    hex: H,
    rgb: formatRgb(rgb),
    hsl: formatHsl(hsl),
    hsv: formatHsv(rgbToHsv(rgb)),
    oklch: formatOklch(rgbToOklch(rgb)),
    rgba: formatRgba(rgb),
    hsla: formatHsla(hsl),
    hex8: H + (hexUpper ? "FF" : "ff"),
    tw: tw.name,
    // developer formats (Code section)
    cssVar: formatCssVar(hex),
    swiftui: formatSwiftUI(rgb),
    uicolor: formatUIColor(rgb),
    android: formatAndroid(hex),
    flutter: formatFlutter(hex),
    unity: formatUnity(rgb),
  };
}

// Build every format row once, sending the chosen ("favorite") ones to the
// Favorite Formats section and the rest to Other Formats. Both stay populated so
// show() can update them all; empty sections are hidden.
function buildRows() {
  els.values.replaceChildren();
  els.otherValues.replaceChildren();
  for (const { key, tag, chip } of FORMATS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "val-chip";

    const lab = document.createElement("span");
    lab.className = "val-tag";
    lab.textContent = tag;
    btn.appendChild(lab);

    let chipEl = null;
    if (chip) {
      chipEl = document.createElement("span");
      chipEl.className = "h-3 w-3 shrink-0 rounded-sm border border-black/10 dark:border-white/20";
      btn.appendChild(chipEl);
    }
    const nameEl = document.createElement("span");
    nameEl.className = "min-w-0 flex-1 truncate font-mono";
    btn.appendChild(nameEl);

    btn.title = key === "tw" ? t("copyTw") : `${t("copy")} ${tag}`;
    btn.setAttribute("aria-label", key === "tw" ? t("tailwindAria") : `${t("copy")} ${tag}`);
    btn.addEventListener("click", () => {
      if (!current) return;
      copy(current[key], btn);
    });

    (visibleFormats[key] ? els.values : els.otherValues).appendChild(btn);
    rowEls[key] = { nameEl, chipEl };
  }
  els.formatsSection.classList.toggle("hidden", !els.values.childElementCount);
  els.otherSection.classList.toggle("hidden", !els.otherValues.childElementCount);
}

// Build the developer-format pills (Swift/Android/Flutter/…) once; show() fills
// their text. Same click-to-copy behavior as the value rows.
function buildDevRows() {
  els.devValues.replaceChildren();
  for (const { key, tag } of DEV_FORMATS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "val-chip";

    const lab = document.createElement("span");
    lab.className = "val-tag";
    lab.textContent = tag;

    const nameEl = document.createElement("span");
    nameEl.className = "min-w-0 flex-1 truncate font-mono";

    btn.append(lab, nameEl);
    btn.title = `${t("copy")} ${tag}`;
    btn.setAttribute("aria-label", `${t("copy")} ${tag}`);
    btn.addEventListener("click", () => {
      if (!current) return;
      copy(current[key], btn);
    });
    els.devValues.appendChild(btn);
    devRowEls[key] = nameEl;
  }
}

// Render the color-wheel harmony schemes for the current color: one labeled row
// of click-to-load swatches per scheme (base swatch first, ringed).
function renderHarmonies(hex) {
  els.harmonies.replaceChildren(
    ...harmonies(hex).map(({ key, colors }) => {
      const row = document.createElement("div");

      const lab = document.createElement("div");
      lab.className = "mb-0.5 text-[9px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500";
      lab.textContent = t("harmony_" + key);

      const swatches = document.createElement("div");
      swatches.className = "flex gap-1.5";
      colors.forEach((c, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className =
          "h-7 flex-1 rounded-md border border-slate-300 shadow-sm transition hover:scale-105 focus:outline-none focus:ring-2 focus:ring-blue-400 dark:border-slate-600" +
          (i === 0 ? " ring-1 ring-slate-400 dark:ring-slate-300" : "");
        b.style.background = c;
        b.title = fmtHex(c) + (i === 0 ? ` · ${t("harmonyBase")}` : "");
        b.setAttribute("aria-label", `${t("favLoad")} ${fmtHex(c)}`);
        b.addEventListener("click", () => show(c));
        swatches.appendChild(b);
      });

      row.append(lab, swatches);
      return row;
    }),
  );
}

// Render the picked color as seen with each type of color blindness.
function renderCvd(rgb) {
  els.cvd.replaceChildren(
    ...CVD_TYPES.map((type) => {
      const hex = rgbToHex(simulateCvd(rgb, type));
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className =
        "flex flex-col items-center gap-1 rounded-md border border-slate-200 bg-white p-1 shadow-sm transition hover:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-300 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-blue-500";
      cell.title = `${t("cvd_" + type)} · ${fmtHex(hex)}`;
      cell.setAttribute("aria-label", `${t("cvd_" + type)} ${fmtHex(hex)}`);

      const sw = document.createElement("span");
      sw.className = "h-8 w-full rounded";
      sw.style.background = hex;

      const lab = document.createElement("span");
      lab.className = "text-[9px] font-semibold text-slate-500 dark:text-slate-400";
      lab.textContent = t("cvdShort_" + type);

      cell.append(sw, lab);
      cell.addEventListener("click", () => show(hex));
      return cell;
    }),
  );
}

function renderRamp(rgb) {
  const items = ramp(rgb);
  // Mark the swatch nearest the picked color (OKLab distance).
  const q = rgbToOklab(rgb);
  let activeIdx = 0;
  let bd = Infinity;
  items.forEach((s, i) => {
    const o = rgbToOklab(hexToRgb(s.hex));
    const d = (q.L - o.L) ** 2 + (q.a - o.a) ** 2 + (q.b - o.b) ** 2;
    if (d < bd) {
      bd = d;
      activeIdx = i;
    }
  });
  els.ramp.replaceChildren(
    ...items.map(({ step, hex }, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className =
        "relative h-8 flex-1 transition hover:scale-y-125 focus:outline-none focus:ring-2 focus:ring-blue-400 first:rounded-l-md last:rounded-r-md";
      b.style.background = hex;
      if (i === activeIdx) {
        // theme-aware ring (dark on light, light on dark) + the matching step number
        b.classList.add("shade-active", "flex", "items-center", "justify-center", "text-[9px]", "font-bold", "tabular-nums");
        b.style.color = contrastText(hexToRgb(hex));
        b.textContent = String(step);
        b.setAttribute("aria-current", "true");
        b.title = `${step} · ${fmtHex(hex)} — ${t("shadeCurrent")}`;
        b.setAttribute("aria-label", `${step} ${fmtHex(hex)} ${t("shadeCurrent")}`);
      } else {
        b.title = `${step} · ${fmtHex(hex)}`;
        b.setAttribute("aria-label", `${step} ${fmtHex(hex)}`);
      }
      b.addEventListener("click", () => show(hex));
      return b;
    }),
  );
}

function renderBadges(lv) {
  const defs = [
    ["AA", t("normalText"), lv.aaNormal],
    ["AAA", t("normalText"), lv.aaaNormal],
    ["AA", t("largeText"), lv.aaLarge],
    ["AAA", t("largeText"), lv.aaaLarge],
  ];
  els.cbadges.replaceChildren(
    ...defs.map(([lbl, sub, ok]) => {
      const d = document.createElement("div");
      d.className =
        "rounded-md py-1 " +
        (ok
          ? "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300"
          : "bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-300");
      const a = document.createElement("div");
      a.textContent = lbl;
      const c = document.createElement("div");
      c.className = "text-[9px] font-normal opacity-80";
      c.textContent = sub;
      d.append(a, c);
      return d;
    }),
  );
}

// Qualitative APCA tier for a |Lc| value (rough WCAG-3 draft guidance).
function apcaTier(absLc) {
  if (absLc >= 75) return t("apcaBody");
  if (absLc >= 60) return t("apcaContent");
  if (absLc >= 45) return t("apcaLarge");
  if (absLc >= 30) return t("apcaUi");
  return t("apcaFail");
}

function updateContrast() {
  if (!current) return;
  const bg = hexToRgb(els.cbg.value) || { r: 255, g: 255, b: 255 };
  const ratio = contrastRatio(current._rgb, bg);
  const levels = wcagLevels(ratio);
  els.cratio.textContent = `${ratio.toFixed(2)} : 1`;
  els.cpreview.style.background = els.cbg.value;
  els.cpreview.style.color = current._hex;
  renderBadges(levels);
  els.cbgReset.classList.toggle("hidden", els.cbg.value.toLowerCase() === CONTRAST_BG_DEFAULT);

  // APCA (perceptual) contrast — current color as text over the chosen bg.
  const lc = apcaContrast(current._rgb, bg);
  els.apca.textContent = `Lc ${Math.abs(lc).toFixed(0)}`;
  els.apcaTip.textContent = apcaTier(Math.abs(lc));

  // When the pick fails AA for normal text, offer the nearest shade that passes.
  const fix = levels.aaNormal ? null : accessibleShade(current._rgb, bg);
  if (fix && fix.hex !== current._hex) {
    els.fixSwatch.style.background = fix.hex;
    els.fixLabel.textContent = t("useAccessible", [String(fix.step), `${fix.ratio.toFixed(1)}:1`]);
    els.fixShade.dataset.hex = fix.hex;
    els.fixShade.classList.remove("hidden");
    els.fixShade.classList.add("flex");
  } else {
    els.fixShade.classList.add("hidden");
    els.fixShade.classList.remove("flex");
  }
}

// --- gradient builder ---
// Stop 0 follows the current pick until the user edits it (then it's unlinked).
const GRAD_MAX_STOPS = 5;
let gradStops = ["#1e88e5", GRAD_END_DEFAULT];
let gradLinked = true;

const PLUS_ICO = `<svg class="h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M12 5v14M5 12h14" /></svg>`;
const X_MINI = `<svg class="h-2.5 w-2.5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" /></svg>`;

// Build the stop color-inputs (with hover-✕ remove) plus an add-stop tile.
function renderGradStops() {
  const removable = gradStops.length > 2;
  els.gradStops.replaceChildren(
    ...gradStops.map((hex, i) => {
      const wrap = document.createElement("div");
      wrap.className = "group relative";

      const inp = document.createElement("input");
      inp.type = "color";
      inp.value = hex;
      inp.className = "h-8 w-10 cursor-pointer rounded border border-slate-300 bg-white p-0.5 dark:border-slate-600 dark:bg-slate-800";
      inp.setAttribute("aria-label", t("gradStopAria", String(i + 1)));
      inp.addEventListener("input", () => {
        gradStops[i] = inp.value;
        if (i === 0) gradLinked = false;
        renderGradient();
      });
      wrap.appendChild(inp);

      if (removable) {
        const del = document.createElement("button");
        del.type = "button";
        del.title = t("gradRemoveStop");
        del.setAttribute("aria-label", t("gradRemoveStop"));
        del.className = "absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-slate-700 text-white shadow transition hover:bg-red-600 opacity-0 focus:opacity-100 group-hover:opacity-100";
        del.appendChild(svgEl(X_MINI));
        del.addEventListener("click", () => {
          gradStops.splice(i, 1);
          if (i === 0) gradLinked = false;
          renderGradStops();
          renderGradient();
        });
        wrap.appendChild(del);
      }
      return wrap;
    }),
  );
  if (gradStops.length < GRAD_MAX_STOPS) {
    const add = document.createElement("button");
    add.type = "button";
    add.title = t("gradAddStop");
    add.setAttribute("aria-label", t("gradAddStop"));
    add.className = "flex h-8 w-10 items-center justify-center rounded border border-dashed border-slate-300 text-slate-400 transition hover:border-blue-400 hover:text-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-300 dark:border-slate-600 dark:text-slate-500 dark:hover:border-blue-500";
    add.appendChild(svgEl(PLUS_ICO));
    add.addEventListener("click", () => {
      const last = gradStops[gradStops.length - 1].toLowerCase();
      gradStops.push(last === GRAD_END_DEFAULT ? "#000000" : GRAD_END_DEFAULT);
      renderGradStops();
      renderGradient();
    });
    els.gradStops.appendChild(add);
  }
}

function renderGradient() {
  const type = els.gradType.value;
  els.gradAngle.disabled = type === "radial"; // angle is meaningless for radial
  const css = gradientCss(gradStops, Number(els.gradAngle.value), type);
  els.gradPreview.style.background = css;
  els.gradStr.textContent = css;
  els.gradCopy._css = css;
  // "default" = 2 stops, start linked to the pick, end white, linear, 90°.
  const isDefault =
    gradLinked &&
    type === "linear" &&
    els.gradAngle.value === GRAD_ANGLE_DEFAULT &&
    gradStops.length === 2 &&
    gradStops[1].toLowerCase() === GRAD_END_DEFAULT;
  els.gradReset.classList.toggle("hidden", isDefault);
}

function resetGradient() {
  gradLinked = true;
  gradStops = [current ? current._hex : "#1e88e5", GRAD_END_DEFAULT];
  els.gradType.value = "linear";
  els.gradAngle.value = GRAD_ANGLE_DEFAULT;
  renderGradStops();
  renderGradient();
}

// --- fine-tune (H/S/L sliders) ---
// `adjusting` guards show() from rewriting the sliders mid-drag (HSL rounding
// would make them jump); only external loads re-sync the slider positions.
let adjusting = false;
let adjustment = 0;
function flushAdjust() {
  if (!adjustment) return;
  cancelAnimationFrame(adjustment);
  adjustment = 0;
  applyAdjust();
}

function syncAdjust(rgb) {
  const { h, s, l } = rgbToHsl(rgb);
  els.adjH.value = h;
  els.adjS.value = s;
  els.adjL.value = l;
  els.adjHv.textContent = `${h}°`;
  els.adjSv.textContent = `${s}%`;
  els.adjLv.textContent = `${l}%`;
}

function applyAdjust() {
  const h = Number(els.adjH.value);
  const s = Number(els.adjS.value);
  const l = Number(els.adjL.value);
  els.adjHv.textContent = `${h}°`;
  els.adjSv.textContent = `${s}%`;
  els.adjLv.textContent = `${l}%`;
  adjusting = true;
  show(rgbToHex(hslToRgb({ h, s, l })));
  adjusting = false;
}

// --- palette export (shade ramp / a harmony, as CSS vars / Tailwind / JSON) ---
function populateExports() {
  els.exportSource.replaceChildren(
    ...[
      { val: "shades", label: t("shades") },
      ...HARMONIES.map((h) => ({ val: "h:" + h.key, label: t("harmony_" + h.key) })),
    ].map(({ val, label }) => {
      const o = document.createElement("option");
      o.value = val;
      o.textContent = label;
      return o;
    }),
  );
  const fmtLabels = { css: t("fmtCss"), tailwind: t("fmtTailwind"), json: t("fmtJson") };
  els.exportFormat.replaceChildren(
    ...EXPORT_FORMATS.map((f) => {
      const o = document.createElement("option");
      o.value = f;
      o.textContent = fmtLabels[f];
      return o;
    }),
  );
}

function exportStops() {
  if (!current) return [];
  const src = els.exportSource.value;
  if (src === "shades") return ramp(current._rgb).map((s) => [String(s.step), s.hex]);
  const scheme = harmonies(current._hex).find((s) => "h:" + s.key === src);
  return scheme ? scheme.colors.map((hex, i) => [String(i + 1), hex]) : [];
}

function renderExport() {
  const txt = exportPalette(exportStops(), els.exportFormat.value, "color");
  els.exportOut.textContent = txt;
  els.exportCopy._txt = txt;
}

// --- favorites (storage.local: { favorites: [{hex, name}] }) ---

const isFav = (hex) => favorites.some((f) => f.hex === hex);

function updateStar() {
  const on = current && isFav(current._hex);
  els.favIco.setAttribute("fill", on ? "currentColor" : "none");
  els.fav.classList.toggle("text-amber-500", !!on);
  els.fav.classList.toggle("text-slate-400", !on);
  els.fav.title = on ? t("favRemove") : t("favSave");
  els.fav.setAttribute("aria-label", els.fav.title);
}

async function saveFavs(reduce) {
  const saved = await syncUpdate({ favorites: [] }, ({ favorites }) => ({ favorites: reduce(favorites) }));
  favorites = saved.favorites;
  if (!els.favList.contains(document.activeElement)) renderFavs();
  updateStar();
}

const drafts = new Map();
const favNotice = document.getElementById("favNotice");

function renderFavs() {
  els.favWrap.classList.toggle("hidden", !favorites.length);
  els.favList.replaceChildren(
    // Re-validate at the render boundary: a malformed/hand-edited stored or synced
    // entry must never reach style.background (or throw in fmtHex).
    ...favorites
      .filter((f) => normalizeHex(f?.hex))
      .map((f) => {
      const row = document.createElement("div");
      row.className = "flex items-center gap-2";

      const sw = document.createElement("button");
      sw.type = "button";
      sw.className =
        "h-6 w-6 shrink-0 rounded-md border border-slate-300 shadow-sm transition hover:scale-110 focus:outline-none focus:ring-2 focus:ring-blue-400 dark:border-slate-600";
      sw.style.background = normalizeHex(f.hex);
      sw.title = fmtHex(f.hex);
      sw.setAttribute("aria-label", `${t("favLoad")} ${fmtHex(f.hex)}`);
      sw.addEventListener("click", () => show(f.hex));

      const name = document.createElement("input");
      name.type = "text";
      name.value = drafts.get(f.hex) ?? f.name;
      const retry = document.createElement("button");
      retry.type = "button";
      retry.textContent = "Retry";
      retry.hidden = !drafts.has(f.hex);
      retry.onclick = () => name.dispatchEvent(new Event("change"));
      name.placeholder = fmtHex(f.hex);
      name.className =
        "min-w-0 flex-1 rounded border border-transparent bg-transparent px-1 py-0.5 text-xs text-slate-700 hover:border-slate-300 focus:border-blue-400 focus:bg-white focus:outline-none dark:text-slate-200 dark:hover:border-slate-600 dark:focus:bg-slate-900";
      name.setAttribute("aria-label", fmtHex(f.hex));
      name.addEventListener("change", async () => {
        const value = name.value;
        try {
          await saveFavs(list => {
            const saved = list.find(item => item.hex === f.hex);
            if (!saved || saved.name !== f.name) throw Error("conflict");
            return list.map(item => item.hex === f.hex ? { ...item, name: value } : item);
          });
          drafts.delete(f.hex);
          retry.hidden = true;
          name.removeAttribute("aria-invalid");
          favNotice.textContent = "";
          f.name = value;
        } catch {
          drafts.set(f.hex, value);
          retry.hidden = false;
          favNotice.textContent = "Name not saved. Check for changes or storage limits, then retry.";
          name.value = value;
          name.setAttribute("aria-invalid", "true");
        }
      });

      const del = document.createElement("button");
      del.type = "button";
      del.title = t("favRemove");
      del.setAttribute("aria-label", `${t("favRemove")} ${fmtHex(f.hex)}`);
      del.className = "shrink-0 rounded p-1 text-slate-400 transition hover:text-red-500 focus:outline-none";
      del.appendChild(svgEl(X_ICO));
      del.addEventListener("click", () => removeFav(f.hex));

      row.append(sw, name, retry, del);
      return row;
    }),
  );
}

async function toggleFav() {
  if (!current) return;
  const hex = current._hex;
  if (isFav(hex)) return removeFav(hex);
  const entry = { hex, name: current.tw || "" };
  try {
    await saveFavs(list => mergeFavorites(list, [entry]));
  } catch (e) {
    favNotice.textContent = e instanceof RangeError ? "100 favorites saved. Remove a color before adding another." : "Favorite not saved. Check storage and retry.";
    updateStar();
  }
}

const confirmRemoveFav = () =>
  confirmDialog({ title: t("favRemoveConfirm"), confirmLabel: t("remove"), cancelLabel: t("cancel") });

async function removeFav(hex) {
  if (!(await confirmRemoveFav())) return;
  const index = favorites.findIndex(item => item.hex === hex);
  try {
    await saveFavs(list => list.filter(f => f.hex !== hex));
    drafts.delete(hex);
    renderFavs();
    const controls = els.favList.querySelectorAll("input");
    (controls[Math.min(index, controls.length - 1)] || els.fav).focus();
  } catch {
    favNotice.textContent = "Could not remove favorite. Retry after checking storage.";
    updateStar();
  }
}

function exportFavs() {
  if (!favorites.length) return;
  const blob = new Blob([JSON.stringify(favorites, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "picker-favorites.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function importFavs(file) {
  try {
    if (file.size > 1024 * 1024) throw RangeError("1 MiB");
    const data = JSON.parse(await file.text());
    // Deduplicate before comparing with capacity, including a file larger than 100.
    const incoming = mergeFavorites([], data);
    const additions = incoming.filter(item => !isFav(item.hex));
    const duplicates = data.length - additions.length;
    const excess = additions.length + favorites.length - 100;
    if (excess > 0) {
      favNotice.textContent = "Import exceeds 100 favorites by " + excess + ". No changes made.";
      return;
    }
    if (duplicates && !await confirmDialog({ title: "Review favorites",
      body: additions.length + " new colors. Skip " + duplicates + " duplicate entries and keep existing names?",
      confirmLabel: "Import", cancelLabel: "Cancel" })) return;
    let added = 0;
    await saveFavs(list => {
      const merged = mergeFavorites(list, data);
      added = merged.length - list.length;
      return merged;
    });
    favNotice.textContent = t("favImported", String(added));
  } catch (e) {
    if (e instanceof RangeError && e.message === "100") favNotice.textContent = "More than 100 distinct colors. Reduce the file and retry.";
    else flash(t("errImport", String(e?.message || e)));
  }
}

// --- recent picks (storage.local: { recent: ["#rrggbb", …] }) ---

function recentSwatch(hex) {
  const wrap = document.createElement("div");
  wrap.className = "group relative";

  const b = document.createElement("button");
  b.type = "button";
  b.title = fmtHex(hex);
  b.setAttribute("aria-label", `${t("favLoad")} ${fmtHex(hex)}`);
  b.className =
    "block h-7 w-7 rounded-md border border-slate-300 shadow-sm transition hover:scale-110 focus:outline-none focus:ring-2 focus:ring-blue-400 dark:border-slate-600";
  b.style.background = hex;
  b.addEventListener("click", () => show(hex));

  // hover/focus ✕ to remove just this color
  const del = document.createElement("button");
  del.type = "button";
  del.title = t("recentRemove");
  del.setAttribute("aria-label", `${t("recentRemove")} ${fmtHex(hex)}`);
  del.className =
    "absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-slate-700 text-white shadow transition hover:bg-red-600 opacity-0 focus:opacity-100 group-hover:opacity-100";
  del.innerHTML =
    '<svg class="h-2.5 w-2.5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" /></svg>';
  del.addEventListener("click", (e) => {
    e.stopPropagation();
    removeRecent(hex);
  });

  wrap.append(b, del);
  return wrap;
}

const RECENT_SHOWN = 6;
function renderRecent(list) {
  // Re-validate at the render boundary: drop anything that isn't a valid color
  // before it reaches recentSwatch's style.background.
  const clean = (Array.isArray(list) ? list : []).map(normalizeHex).filter(Boolean);
  els.recentWrap.classList.toggle("hidden", !clean.length);
  const overflow = clean.length > RECENT_SHOWN;
  els.recent.replaceChildren(...(overflow ? clean.slice(0, RECENT_SHOWN) : clean).map(recentSwatch));
  if (overflow) {
    // "More" → open Settings on the Recent Colors tab (flag read by options.js)
    const more = document.createElement("button");
    more.type = "button";
    more.title = t("recentMoreTitle");
    more.setAttribute("aria-label", t("recentMoreTitle"));
    more.className =
      "ml-auto inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 text-[10px] font-semibold text-blue-600 transition hover:border-blue-300 hover:bg-blue-100 focus:outline-none focus:ring-2 focus:ring-blue-400 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300 dark:hover:bg-blue-900";
    more.innerHTML =
      '<svg class="h-3 w-3" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M12 5v14M5 12h14" /></svg>';
    const moreLabel = document.createElement("span");
    moreLabel.textContent = t("recentMore");
    more.appendChild(moreLabel);
    more.addEventListener("click", async () => {
      try {
        await chrome.storage.local.set({ optionsTab: "recent" });
      } catch {
        /* opening the options page still works without the deep-link flag */
      }
      chrome.runtime.openOptionsPage();
    });
    els.recent.appendChild(more);
  }
}

async function removeRecent(hex) {
  const ok = await confirmDialog({
    title: t("recentRemoveConfirm"),
    confirmLabel: t("remove"),
    cancelLabel: t("cancel"),
  });
  if (!ok) return;
  const saved = await syncUpdate({ recent: [] }, ({ recent }) => ({ recent: recent.filter((c) => c !== hex) }));
  renderRecent(saved.recent);
}

async function pushRecent(hex) {
  const saved = await syncUpdate({ recent: [] }, ({ recent }) => ({ recent: [hex, ...recent.filter((c) => c !== hex)].slice(0, MAX_RECENT) }));
  renderRecent(saved.recent);
}

// Render a hex into the swatch, value rows, ramp, contrast, and star.
function show(hexInput) {
  const hex = normalizeHex(hexInput);
  if (!hex) return false;
  current = values(hex);

  els.swatch.style.background = hex;
  els.swatch.style.color = contrastText(current._rgb);
  els.swatch.textContent = current.hex;
  els.swatch.setAttribute("aria-label", `${t("swatchAria")} ${current.hex}`);

  for (const { key } of FORMATS) {
    const r = rowEls[key];
    r.nameEl.textContent = stripFn(current[key]);
    if (r.chipEl) r.chipEl.style.background = current._twHex;
  }
  // dev formats show their literal verbatim (no fn-stripping)
  for (const { key } of DEV_FORMATS) devRowEls[key].textContent = current[key];

  renderRamp(current._rgb);
  renderHarmonies(hex);
  renderCvd(current._rgb);
  updateContrast();
  updateStar();
  els.native.value = hex;
  if (!adjusting) {
    cancelAnimationFrame(adjustment);
    adjustment = 0;
    syncAdjust(current._rgb);
  }
  renderExport();
  if (gradLinked) {
    gradStops[0] = hex;
    renderGradStops();
    renderGradient();
  }
  return true;
}

// --- tabs + page-color extraction ---



function switchTab(name) {
  for (const b of els.tabBtns) {
    const on = b.dataset.tab === name;
    b.tabIndex = on ? 0 : -1;
    b.classList.toggle("is-active", on);
    b.setAttribute("aria-selected", String(on));
  }
  for (const [k, panel] of Object.entries(els.panels)) panel.classList.toggle("hidden", k !== name);

}

function pageNote(msg) {
  els.pageMsg.textContent = msg;
  els.pageMsg.classList.remove("hidden");
}

// Runs in the inspected page (no closures) — collect the most-used colors from
// computed styles and return them as { hex, count }, most common first.
async function collectColors() {
  const cache = new Map();
  let ctx;
  function resolve(c) {
    if (!c || c === "none") return null;
    const m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/.exec(c);
    let rgb;
    if (m) {
      if (Number(m[4]) < 0.5) return null;
      rgb = m.slice(1, 4);
    } else {
      if (!CSS.supports("color", c)) return null;
      ctx ||= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      if (a < 128) return null;
      rgb = [r, g, b];
    }
    return "#" + rgb.map(n => (+n).toString(16).padStart(2, "0")).join("");
  }
  const counts = new Map();
  const add = (c) => {
    if (!cache.has(c)) cache.set(c, resolve(c));
    const hex = cache.get(c);
    if (!hex) return;
    counts.set(hex, (counts.get(hex) || 0) + 1);
  };
  const nodes = document.querySelectorAll("*");
  const cap = Math.min(nodes.length, 9000);
  for (let i = 0; i < cap; i++) {
    if (i && i % 1500 === 0) await new Promise(r => setTimeout(r, 0));
    const s = getComputedStyle(nodes[i]);
    if (s.display === "none" || s.visibility === "hidden" || s.opacity === "0") continue;
    add(s.color);
    add(s.backgroundColor);
    if (s.borderTopWidth !== "0px") add(s.borderTopColor);
    if (s.borderRightWidth !== "0px") add(s.borderRightColor);
    if (s.borderBottomWidth !== "0px") add(s.borderBottomColor);
    if (s.borderLeftWidth !== "0px") add(s.borderLeftColor);
    if (nodes[i] instanceof SVGElement) { add(s.fill); add(s.stroke); }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 30)
    .map(([hex, count]) => ({ hex, count }));
}

function renderPageColors(colors) {
  els.pageColors.replaceChildren(
    ...colors.map(({ hex, count }) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className =
        "h-8 w-full rounded-md border border-slate-300 shadow-sm transition hover:scale-110 focus:outline-none focus:ring-2 focus:ring-blue-400 dark:border-slate-600";
      b.style.background = hex;
      b.title = `${fmtHex(hex)} · ${count}`;
      b.setAttribute("aria-label", fmtHex(hex));
      b.addEventListener("click", () => {
        show(hex);
        switchTab("color");
      });
      return b;
    }),
  );
}

async function scanPage() {
  els.pageMsg.classList.add("hidden");
  els.pageColors.replaceChildren();
  let tab;
  try {
    [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  } catch {
    /* no tab */
  }
  if (!tab?.id) {
    pageNote(t("pageErr"));
    return;
  }
  try {
    const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: collectColors });
    const colors = res?.result || [];
    if (!colors.length) pageNote(t("pageEmpty"));
    else renderPageColors(colors);
  } catch {
    pageNote(t("pageErr")); // restricted page (chrome://, Web Store, etc.)
  }
}

// Record a freshly picked/chosen color: render it and remember it.
async function record(hexInput) {
  const hex = normalizeHex(hexInput);
  if (!hex || !show(hex)) return;
  await pushRecent(hex).catch(() => {});
}

async function openEyeDropper() {
  return new EyeDropper().open();
}

async function pick() {
  if (!("EyeDropper" in window)) return;
  try {
    const { sRGBHex } = await openEyeDropper();
    if (!show(sRGBHex)) return;
    const picked = current;
    if (copyOnPick && picked[copyOnPick]) copy(picked[copyOnPick]);
    await pushRecent(picked._hex).catch(() => {});
  } catch (e) {
    if (e?.name === "AbortError") flash(t("pickCancelled"));
    else flash(t("errPick", String(e?.message || e)));
  }
}

async function pickInto(input) {
  if (!("EyeDropper" in window)) return;
  try {
    const { sRGBHex } = await openEyeDropper();
    input.value = sRGBHex;
    updateContrast();
  } catch (e) {
    if (e?.name !== "AbortError") flash(t("errPick", String(e?.message || e)));
  }
}

let version = 0;
async function loadState(changes = null) {
  const owner = ++version;
  const store = await syncGet({
    recent: [],
    favorites: [],
    hexUpper: true,
    formats: DEFAULT_FORMATS,
    copyOnPick: "",
  });
  if (owner !== version) return;
  if (changes && current && !changes.syncEnabled) {
    if (changes.recent) renderRecent(store.recent);
    if (changes.favorites) {
      favorites = store.favorites;
      const active = document.activeElement;
      if (els.favList.contains(active) && active.tagName === "INPUT") {
        active.addEventListener("blur", () => setTimeout(renderFavs, 0), { once: true });
      } else renderFavs();
      updateStar();
    }
    copyOnPick = store.copyOnPick;
    if (!changes.formats && !changes.hexUpper) return;
  }
  hexUpper = store.hexUpper;
  visibleFormats = { ...DEFAULT_FORMATS, ...store.formats };
  copyOnPick = store.copyOnPick;
  favorites = store.favorites;

  buildRows();
  buildDevRows();
  populateExports();
  renderFavs();
  renderRecent(store.recent);
  // Always show a color so the Formats / Shades / Contrast sections are visible
  // on open: restore the last pick, else the first favorite, else the default.
  show(current?._hex || store.recent[0] || favorites[0]?.hex || els.native.value);
}

function init() {
  localize();
  initTheme({
    toggle: document.getElementById("theme-toggle"),
    moon: document.getElementById("moon-icon"),
    sun: document.getElementById("sun-icon"),
  });

  if ("EyeDropper" in window) {
    els.pick.addEventListener("click", pick);
    els.cbgPick.addEventListener("click", () => pickInto(els.cbg));
  } else {
    els.pick.disabled = true;
    els.noEd.classList.remove("hidden");
    els.cbgPick.classList.add("hidden");
  }

  els.swatch.addEventListener("click", () => current && copy(current.hex));
  els.fav.addEventListener("click", toggleFav);
  els.cbg.addEventListener("input", updateContrast);
  els.cbgReset.addEventListener("click", () => {
    els.cbg.value = CONTRAST_BG_DEFAULT;
    updateContrast();
  });
  els.fixShade.addEventListener("click", () => {
    const h = els.fixShade.dataset.hex;
    if (h) show(h);
  });
  els.native.addEventListener("input", () => {
    if (!show(els.native.value)) flash(t("errInvalidHex"));
  });
  els.native.addEventListener("change", () => record(els.native.value));

  // fine-tune sliders nudge the current color live
  for (const s of [els.adjH, els.adjS, els.adjL]) s.addEventListener("input", () => {
    adjustment ||= requestAnimationFrame(flushAdjust);
  });
  document.addEventListener("click", flushAdjust, true);

  // palette export
  els.exportSource.addEventListener("change", renderExport);
  els.exportFormat.addEventListener("change", renderExport);
  els.exportCopy.addEventListener("click", () => {
    if (!els.exportCopy._txt) return;
    copy(els.exportCopy._txt, els.exportCopy);
  });

  // gradient builder: stop colors live-update via renderGradStops; type/angle here
  els.gradType.addEventListener("change", renderGradient);
  els.gradAngle.addEventListener("change", renderGradient);
  els.gradReset.addEventListener("click", resetGradient);
  els.gradCopy.addEventListener("click", () => {
    if (!els.gradCopy._css) return;
    copy(els.gradCopy._css, els.gradCopy);
  });

  els.favExport.addEventListener("click", exportFavs);
  els.favImport.addEventListener("click", () => els.favFile.click());
  els.favFile.addEventListener("change", () => {
    if (els.favFile.files[0]) importFavs(els.favFile.files[0]);
    els.favFile.value = "";
  });

  const tabs = Array.from(els.tabBtns);
  for (const [i, b] of tabs.entries()) {
    b.tabIndex = b.getAttribute("aria-selected") === "true" ? 0 : -1;
    b.addEventListener("click", () => switchTab(b.dataset.tab));
    b.addEventListener("keydown", event => {
      const index = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 }[event.key];
      if (index === undefined) return;
      event.preventDefault();
      const next = tabs[(index + tabs.length) % tabs.length];
      switchTab(next.dataset.tab);
      next.focus();
    });
  }
  els.scanBtn.addEventListener("click", scanPage);

  document
    .getElementById("settings")
    .addEventListener("click", () => chrome.runtime.openOptionsPage());

  els.clearRecent.addEventListener("click", async () => {
    const ok = await confirmDialog({
      title: t("clearRecentConfirm"),
      confirmLabel: t("confirmClear"),
      cancelLabel: t("cancel"),
    });
    if (!ok) return;
    await syncSet({ recent: [] });
    renderRecent([]);
  });

  // Live-refresh when another signed-in device changes the synced data.
  chrome.storage.onChanged.addListener(async (changes, areaName) => {
    if (changes.syncEnabled || areaName === (await isSyncOn() ? "sync" : "local")) await loadState(changes);
  });

  loadState();
}

init();
