#!/usr/bin/env node
// Build the extensions into dist/<target>/<ext>/ with per-target feature flags.
//
//   node build.mjs                 # chrome (default), all extensions
//   node build.mjs safari          # safari, all extensions
//   node build.mjs firefox         # firefox, all extensions
//   node build.mjs all             # every target, all extensions
//   node build.mjs safari screener # one target, one extension
//
// One codebase: the source folders are the Chromium build as-is (so load-unpacked
// works without a build step). Per-target differences are applied here:
//   - manifest permissions stripped (e.g. Safari has no offscreen/downloads),
//   - a generated build-config.js flips runtime FEATURES off,
//   - unsupported files dropped from the output.
import { existsSync, readFileSync, writeFileSync, rmSync, mkdirSync, cpSync, readdirSync, renameSync, mkdtempSync, lstatSync } from "node:fs";
import { join, dirname } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const DIST = join(ROOT, "dist");
const EXTENSIONS = ["qrmaker", "refresher", "screener", "picker", "blocker", "timer"];

// Modules kept canonical in shared/ and overlaid into each extension's output, so
// a release is always built from the single source of truth (the committed
// per-extension copies are for load-unpacked dev). See shared/README.md.
const SHARED = JSON.parse(readFileSync(join(ROOT, "shared", "files.json"), "utf8"));

const TARGETS = {
  chrome: {
    features: { fullscreenCapture: true, nativeDownloads: true },
    dropPermissions: [],
    dropFiles: [],
  },
  edge: {
    // Edge is Chromium — identical manifest, permissions, and features to Chrome
    // (offscreen, downloads, EyeDropper all supported). Separate target only so
    // there's a clearly-labelled package to submit to the Edge Add-ons store.
    features: { fullscreenCapture: true, nativeDownloads: true },
    dropPermissions: [],
    dropFiles: [],
  },
  safari: {
    // No offscreen document and no getDisplayMedia in the extension context, so
    // screen capture is off; chrome.downloads is unsupported, fall back to <a>.
    features: { fullscreenCapture: false, nativeDownloads: false },
    dropPermissions: ["offscreen", "downloads"],
    dropFiles: ["offscreen.html", "offscreen.js"],
  },
  firefox: {
    // Firefox MV3: no offscreen API (so no full-page capture), but chrome.downloads
    // is supported. Background runs as an event page, not a service worker, and an
    // add-on id is required — see transformManifest's gecko branch.
    features: { fullscreenCapture: false, nativeDownloads: true },
    dropPermissions: ["offscreen"],
    dropFiles: ["offscreen.html", "offscreen.js"],
    gecko: true,
  },
};

// Explicit runtime inventory. Never copy arbitrary files from working trees.
const runtime = {
  blocker: "audit.js background.js backup.js blocked.html blocked.js dialog.js i18n.js lib.js options.html options.js pin.js pinpad.js popup.css popup.html popup.js psl-data.js schema.json sync-core.js sync.js",
  picker: "LICENSE backup.js dialog.js i18n.js lib.js options.html options.js palette.js popup.css popup.html popup.js sync-core.js sync.js theme.js",
  qrmaker: "LICENSE background.js backup.js dialog.js editor.html editor.js history.html history.js i18n.js icons.js idb.js lib.js options.html options.js popup.css popup.html popup.js result.html result.js scanpage.js sync-core.js sync.js theme.js vendor/jsqr.js vendor/qr-code-styling.js",
  refresher: "background.js backup.js dialog.js i18n.js lib.js options.html options.js popup.css popup.html popup.js sync-core.js sync.js",
  screener: "annotator.js app.css background.js backup.js build-config.js dialog.js editor.html editor.js i18n.js idb.js lib.js offscreen.html offscreen.js options.html options.js popup.html popup.js sync-core.js sync.js theme.js vendor/konva.min.js",
  timer: "app.html app.js background.js chimes.js controllers.js i18n.js lib.js offscreen.html offscreen.js options.html options.js popup.css popup.html popup.js sync-core.js sync.js theme.js",
};
const prepared = new Set();

function prepare(srcDir, ext) {
  if (prepared.has(ext)) return;
  const pkg = JSON.parse(readFileSync(join(srcDir, "package.json")));
  const lock = JSON.parse(readFileSync(join(srcDir, "package-lock.json")));
  const manifest = JSON.parse(readFileSync(join(srcDir, "manifest.json")));
  if (![pkg.version, lock.version, lock.packages[""].version].every(v => v === manifest.version)) {
    throw Error("Version drift in " + ext);
  }
  for (const args of [["run", "lint"], ["test"], ["run", "build:css"]]) {
    execFileSync("npm", args, { cwd: srcDir, stdio: "pipe" });
  }
  prepared.add(ext);
}

function copyExt(srcDir, outDir, ext) {
  const locales = readdirSync(join(srcDir, "_locales"), { withFileTypes: true })
    .filter(entry => entry.isDirectory()).map(entry => "_locales/" + entry.name + "/messages.json");
  const manifest = JSON.parse(readFileSync(join(srcDir, "manifest.json")));
  const files = ["manifest.json", ...runtime[ext].split(" "), ...Object.values(manifest.icons), ...locales];
  for (const name of files) {
    if (name.startsWith("/") || name.includes("..")) throw Error("Invalid path " + name);
    const path = join(srcDir, name);
    if (!lstatSync(path).isFile()) throw Error("Expected regular file " + name);
    cpSync(path, join(outDir, name));
  }
}

function verify(dir) {
  const manifest = JSON.parse(readFileSync(join(dir, "manifest.json")));
  const references = [manifest.action.default_popup, manifest.options_ui.page,
    manifest.background?.service_worker, ...(manifest.background?.scripts || []),
    manifest.storage?.managed_schema, "_locales/" + manifest.default_locale + "/messages.json"];
  for (const name of readdirSync(dir)) {
    if (!/\.(html|js)$/.test(name)) continue;
    const text = readFileSync(join(dir, name), "utf8");
    const pattern = name.endsWith(".html")
      ? /<(?:script|link)\b[^>]*?\b(?:src|href)=["']([^"']+)["']/g
      : /(?:from\s+|import\s*)["'](\.\/[^"']+)["']/g;
    for (const match of text.matchAll(pattern)) references.push(match[1]);
  }
  for (const name of references.filter(Boolean)) {
    if (!existsSync(join(dir, name))) throw Error("Missing runtime dependency " + name);
  }
}

// Overlay the canonical shared modules from shared/ onto the output (authoritative
// over the committed per-extension copy).
function overlayShared(outDir, ext) {
  for (const [file, exts] of Object.entries(SHARED)) {
    if (exts.includes(ext)) cpSync(join(ROOT, "shared", file), join(outDir, file));
  }
}

function transformManifest(outDir, target, ext) {
  if (!target.dropPermissions.length && !target.gecko) return;
  const p = join(outDir, "manifest.json");
  const m = JSON.parse(readFileSync(p, "utf8"));
  if (target.dropPermissions.length && Array.isArray(m.permissions)) {
    m.permissions = m.permissions.filter((x) => !target.dropPermissions.includes(x));
  }
  if (target.gecko) {
    // Firefox MV3 runs the background as a non-persistent event page (no service
    // worker), needs a stable add-on id, and ignores Chromium-only keys.
    if (m.background?.service_worker) {
      m.background = {
        scripts: [m.background.service_worker],
        ...(m.background.type ? { type: m.background.type } : {}),
      };
    }
    m.browser_specific_settings = { gecko: { id: `${ext}@noeldiaz.dev`, strict_min_version: "121.0" } };
    delete m.minimum_chrome_version;
  }
  writeFileSync(p, JSON.stringify(m, null, 2) + "\n");
}

// Only the extensions that import ./build-config.js get one regenerated; the
// committed source copy stays the Chromium dev default.
function writeBuildConfig(srcDir, outDir, targetName, target) {
  if (!existsSync(join(srcDir, "build-config.js"))) return;
  const body = `// GENERATED by build.mjs for target "${targetName}" — do not edit.
export const TARGET = ${JSON.stringify(targetName)};
export const FEATURES = ${JSON.stringify(target.features)};
`;
  writeFileSync(join(outDir, "build-config.js"), body);
}

function dropFiles(outDir, target) {
  for (const f of target.dropFiles) rmSync(join(outDir, f), { force: true });
}

function build(targetName, only) {
  const target = TARGETS[targetName];
  if (!Object.hasOwn(TARGETS, targetName)) {
    console.error(`Unknown target "${targetName}". Known: ${Object.keys(TARGETS).join(", ")}`);
    process.exit(1);
  }
  for (const ext of only ? [only] : EXTENSIONS) {
    if (!EXTENSIONS.includes(ext)) throw Error("Unknown extension " + ext);
    const srcDir = join(ROOT, ext);
    const outDir = join(DIST, targetName, ext);
    console.log(`• ${ext} → dist/${targetName}/${ext}`);
    prepare(srcDir, ext);
    mkdirSync(dirname(outDir), { recursive: true });
    const stage = mkdtempSync(join(dirname(outDir), ".stage-"));
    try {
      copyExt(srcDir, stage, ext);
      overlayShared(stage, ext);
      transformManifest(stage, target, ext);
      writeBuildConfig(srcDir, stage, targetName, target);
      dropFiles(stage, target);
      verify(stage);
      rmSync(outDir, { recursive: true, force: true });
      renameSync(stage, outDir);
    } finally {
      rmSync(stage, { recursive: true, force: true });
    }
  }
}

execFileSync(process.execPath, [join(ROOT, "tools/check-shared.mjs")]);
const [, , targetArg = "chrome", extArg] = process.argv;
const targets = targetArg === "all" ? Object.keys(TARGETS) : [targetArg];
for (const tn of targets) build(tn, extArg);
console.log("done.");
