// Instrument disposable copies only. Inventory first so no unexecuted file
// disappears. Chrome and Node both contribute counters on the original source.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as fs from "node:fs";
import instrument from "istanbul-lib-instrument";
import coverage from "istanbul-lib-coverage";
import { chromium } from "playwright-core";
import { vendorTests } from "./vendor.mjs";
import { runPages } from "./pages.mjs";
import { runTools, generators } from "./tooling.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, "../..");
const dir = fs.mkdtempSync(join(tmpdir(), "webext-test-"));
const apps = fs.readdirSync(src).filter((n) => fs.existsSync(join(src, n, "manifest.json")));
const args = process.argv.slice(2);
const selected = args.filter((a) => !a.startsWith("--"));
for (const app of selected) assert.ok(apps.includes(app), "Unknown extension: " + app);
const includes = (name) => !selected.length || selected.includes(name);
const shared = JSON.parse(fs.readFileSync(join(src, "shared/files.json")));
const map = coverage.createCoverageMap({});
const json = (path) => JSON.parse(fs.readFileSync(path));
const files = new Set();
const records = join(dir, "records");
fs.mkdirSync(records);
const save = join(dir, "save.mjs");
fs.writeFileSync(
  save,
  `import fs from "node:fs";
process.on("exit",()=>{ if(globalThis.__coverage__) fs.writeFileSync(${JSON.stringify(records)}+"/"+process.pid+".json",JSON.stringify(globalThis.__coverage__)); });`,
);
function run(argv, status = 0, env = {}) {
  const result = spawnSync(process.execPath, ["--import", save, ...argv], {
    cwd: dir,
    encoding: "utf8",
    env: { ...process.env, ...env },
    maxBuffer: 20_000_000,
  });
  if (result.status !== status)
    throw Error(
      argv.join(" ") +
        "\n" +
        (result.stdout.match(/not ok[\s\S]{1,1200}/)?.[0] || result.stdout.slice(-1800)) +
        "\n" +
        result.stderr.slice(-1300),
    );
  return result;
}

// Expose private units only in the temporary instrumented mirror.
const unitExports = {
  "blocker/popup.js": "buildRow",
  "screener/background.js": "captureVisible,stitchTiles,cropToSelection,measurePage,pickRegion,ensureOffscreen",
  "screener/editor.js": "anno,activateTool",
  "timer/background.js": "startCountdown,tickBadge,refreshBadge,playChime,audible",
  "timer/controllers.js":
    "toggleSilent,toggleLinkedNext,clearMtInputs,tickLabel,state,els,reduceMotionMQ,announce,setPrimaryIcon,bg,persist,renderMultiTimers,renderClock,renderClockControls,renderTimer,renderTimerControls,renderStopwatch,renderPresets,renderTimerDial,tickMultiTimers,multiStart,multiPause,multiResume,multiToggle,multiRestart,multiBeginEdit,multiSaveEdit,multiCancelEdit,multiReorder,multiRemove,multiClearAll,multiResetAll,saveCurrentCollection,updateLoadedCollection,loadCollection,deleteCollection,openManageCollections,renderCollectionBar,renderLoadedName,collectionItemsFromState,chainIdsFor,chainSliceFor,updateWakeLock,fireAlerts,primeAudio,makeIcon,clearInputs,setInputsFromSeconds,multiAdd,openModal,promptModal,confirmModal,beep",
  "timer/options.js": "load",
  "screener/offscreen.js": "waitFor",
  "qrmaker/popup.js": "loadDefaultPreset,recordHistory,copyImage,download",
  "qrmaker/history.js": "fmtDate,render",
  "qrmaker/lib.js": "escapeWifi",
  "qrmaker/result.js":
    "decode,scanSrc,readImage,decodeFile,beginScan,scanLoop,decodeVideoFrame,fitWindow,renderPageResults",
  "qrmaker/editor.js":
    "presetFlash,renderPresetOptions,applyStructured,applyConfig,render,download,save,copyImage,recordHistory,persistPreset,openDeleteModal,deleteSelectedPreset,toggleDefault,updateSelectedPreset,blobToImage",
};
function prepare(folder = "") {
  for (const entry of fs.readdirSync(join(src, folder), { withFileTypes: true })) {
    const name = entry.name;
    const path = join(folder, name);
    if (
      name.startsWith(".") ||
      ["node_modules", "store", "screenshots", "dist", "coverage", "tools/qa"].includes(path) ||
      ["node_modules", "store", "screenshots"].includes(name)
    )
      continue;
    if (entry.isDirectory()) {
      fs.mkdirSync(join(dir, path), { recursive: true });
      prepare(path);
      continue;
    }
    if (!entry.isFile()) continue;
    const raw = fs.readFileSync(join(src, path));
    if (!/\.m?js$/.test(name) || path.includes("/test/") || name.endsWith(".test.mjs")) {
      fs.writeFileSync(join(dir, path), raw);
      continue;
    }
    const group = folder.split("/")[0] || "tools";
    if (!includes(group) && group !== "shared") continue;
    let key = path;
    if (shared[name]?.includes(group)) {
      key = join("shared", name);
      assert.ok(fs.readFileSync(join(src, key)).equals(raw), "Shared drift " + path);
    }
    files.add(key);
    const inst = instrument.createInstrumenter({
      esModules: true,
      coverageGlobalScope: "globalThis",
      coverageGlobalScopeFunc: false,
      compact: true,
    });
    const code = inst.instrumentSync(raw.toString(), key);
    fs.writeFileSync(join(dir, path), code + (unitExports[path] ? "\nexport { " + unitExports[path] + " };" : ""));
    if (!map.files().includes(key)) map.addFileCoverage(inst.lastFileCoverage());
  }
}
function report() {
  for (const f of fs.readdirSync(records)) map.merge(json(join(records, f)));
  const groups = {};
  const totals = coverage.createCoverageSummary();
  const own = coverage.createCoverageSummary();
  const output = [];
  for (const key of [...files].sort()) {
    const group = key.includes("/vendor/") ? "vendor" : key.split("/").length > 1 ? key.split("/")[0] : "tools";
    const file = map.fileCoverageFor(key),
      summary = file.toSummary();
    (groups[group] ??= coverage.createCoverageSummary()).merge(summary);
    totals.merge(summary);
    if (group !== "vendor") own.merge(summary);
    const missing = file.getUncoveredLines();
    output.push({ key, summary: summary.toJSON(), missing });
  }
  const metrics = ["lines", "statements", "functions", "branches"];
  for (const [group, summary] of Object.entries({ ...groups, firstParty: own, all: totals })) {
    console.log(
      group,
      metrics
        .map((k) => k + " " + summary[k].covered + "/" + summary[k].total + " (" + summary[k].pct + "%)")
        .join("  "),
    );
  }
  const out = join(here, "coverage");
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(join(out, "details.json"), JSON.stringify(map));
  fs.writeFileSync(join(out, "summary.json"), JSON.stringify(output, null, 2));
  if (
    !selected.length &&
    !args.includes("--node-only") &&
    (totals.lines.covered !== totals.lines.total || metrics.some((k) => own[k].covered !== own[k].total))
  )
    process.exitCode = 1;
  if (args.includes("--strict") && metrics.some((k) => totals[k].covered !== totals[k].total)) process.exitCode = 1;
}
try {
  prepare();
  const tests = ["tools/storage.test.mjs"];
  for (const app of apps) {
    if (!includes(app)) continue;
    const modules = join(src, app, "node_modules");
    if (fs.existsSync(modules)) fs.symlinkSync(modules, join(dir, app, "node_modules"), "dir");
    const folder = join(app, "test");
    for (const f of fs.readdirSync(join(dir, folder))) if (f.endsWith(".test.js")) tests.push(join(folder, f));
    run([
      "--input-type=module",
      "-e",
      `import config from "./${app}/eslint.config.js"; if(!Array.isArray(config)) throw Error("config")`,
    ]);
  }
  // Storage integration imports each adapter, even in a focused run.
  for (const app of apps.filter((a) => !includes(a))) {
    for (const f of ["sync.js", "sync-core.js", "backup.js"]) {
      if (fs.existsSync(join(src, app, f))) fs.copyFileSync(join(src, app, f), join(dir, app, f));
    }
  }
  console.log(
    run(["--test", ...tests])
      .stdout.split("\n")
      .slice(-9, -1)
      .join(" "),
  );
  vendorTests({ dir, includes, collect: (data) => map.merge(data) });
  if (!args.includes("--node-only")) {
    const browser = await chromium.launch({
      channel: "chromium",
      headless: true,
      args: ["--disable-background-networking", "--disable-sync"],
    });
    try {
      for (const app of apps.filter(includes)) {
        await runPages({ browser, app, dir, collect: (result) => map.merge(result) });
      }
    } finally {
      await browser.close();
    }
  }
  if (!selected.length) await runTools({ run, dir, src });
  generators({ dir, run, includes });
} finally {
  report();
  fs.rmSync(dir, { recursive: true, force: true });
}
