// In-place upgrade check: load an older checkout of one extension unpacked,
// seed settings, swap the current source into the same folder (same ID) and
// reload, then diff storage and confirm every page starts without errors.
//   git worktree add /tmp/old <ref>
//   node tools/qa/upgrade.mjs <app> /tmp/old <off|on>   (sync off / on)
import { createHash } from "node:crypto";
import { cpSync, rmSync, mkdirSync, realpathSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
const [, , app, oldRoot, mode = "off"] = process.argv;
const repo = join(dirname(fileURLToPath(import.meta.url)), "../..");
const S = mkdtempSync(join(tmpdir(), "webext-upgrade-"));
const dir = join(S, app + "-" + mode);
rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const copy = (root) => { rmSync(dir, { recursive: true, force: true }); cpSync(join(root, app), dir, { recursive: true, filter: (p) => !/node_modules|\/test\b|\/src\b/.test(p.slice(root.length)) }); };
copy(oldRoot);
const real = realpathSync(dir);
const id = createHash("sha256").update(real).digest("hex").slice(0, 32).replace(/./g, (c) => String.fromCharCode(97 + parseInt(c, 16)));
let origin = `chrome-extension://${id}/`;
const SEEDS = {
  blocker: { local: { pinLength: 6, blockMessage: "Ask the proctor", theme: "dark", masterPinHash: "a".repeat(64), masterPinDigits: 6, blockedLog: [{ host: "bad.test", ts: 1765000000000 }], auditLog: [{ type: "start", ts: 1765000000000 }] }, roam: { allowed: ["example.com", "school.test"] } },
  picker: { local: { theme: "light" }, roam: { recent: ["#112233", "#abcdef"], favorites: [{ name: "Brand", hex: "#ff0000" }], hexUpper: true, formats: { hex: true, rgb: false, hsl: true }, copyOnPick: "hex" } },
  qrmaker: { local: { theme: "dark" }, roam: { presets: [{ id: 1, name: "Mine", config: { dotsColor: "#000000" } }], defaultPresetId: 1 } },
  refresher: { local: { theme: "dark" }, roam: { preserveScroll: true, minutes: 5, seconds: 30 } },
  screener: { local: { theme: "dark" }, roam: { endpoint: "https://tickets.example/api/tickets", token: "tok-123" } },
  timer: { local: { theme: "dark" }, roam: { clockFormat: "24", clockSeconds: false, chimeVolume: 0.4, swHundredths: true } },
};
const ctx = await chromium.launchPersistentContext("", { channel: "chromium", headless: true, args: ["--disable-extensions-except=" + real, "--load-extension=" + real] });
const errors = [];
{ const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker", { timeout: 5000 }).catch(() => null);
  await new Promise(r => setTimeout(r, 1500)); if (sw) origin = sw.url().replace(/[^/]*$/, ""); else {
    const p0 = await ctx.newPage(); await p0.goto("chrome://extensions"); await p0.waitForTimeout(800);
    const ids = await p0.evaluate(() => new Promise(r => chrome.management ? chrome.management.getAll(l => r(l.map(e => e.id))) : r([])));
    console.log("ids", ids); if (ids[0]) origin = `chrome-extension://${ids[0]}/`; await p0.close(); } }
ctx.on("weberror", (e) => errors.push("weberror " + e.error().message));
const page = async (path) => { const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(path + ": " + e.message)); p.on("console", (m) => m.type() === "error" && errors.push(path + " console: " + m.text())); await p.goto(origin + path); await p.waitForTimeout(1200); return p; };
const dump = (p) => p.evaluate(async () => ({ local: await chrome.storage.local.get(null), sync: await chrome.storage.sync.get(null) }));
let p = await page("options.html");
const seed = SEEDS[app];
await p.evaluate(async ({ seed, on }) => {
  await chrome.storage.local.set(seed.local);
  if (on) { await chrome.storage.sync.set(seed.roam); await chrome.storage.local.set({ syncEnabled: true }); }
  else await chrome.storage.local.set(seed.roam);
}, { seed, on: mode === "on" });
for (const f of ["popup.html", "options.html"]) await (await page(f)).close();
const before = await dump(p);
errors.length && console.log("OLD errors:", errors.splice(0));
// in-place update
copy(repo);
// Chromium disables a command-line unpacked extension on reload unless
// Developer mode is on (disableReasons.unsupportedDeveloperExtension).
{ const d = await ctx.newPage(); await d.goto("chrome://extensions"); await d.waitForTimeout(500);
  await d.evaluate(() => new Promise((r) => chrome.developerPrivate.updateProfileConfiguration({ inDeveloperMode: true }, r))); await d.close(); }
const back = ctx.waitForEvent("serviceworker", { timeout: 15000 }).catch(() => null);
await p.evaluate(() => chrome.runtime.reload()).catch(() => {});
console.log("new worker:", (await back)?.url() || "NONE");
await new Promise((r) => setTimeout(r, 1500));
p = await page("options.html");
const isVisible = async (q) => q.waitForFunction(() => !document.body.classList.contains("invisible"), null, { timeout: 10000 }).then(() => true, () => false);
const pages = { blocker: ["popup.html", "options.html"], picker: ["popup.html", "options.html"], qrmaker: ["popup.html", "options.html", "editor.html", "history.html"], refresher: ["popup.html", "options.html"], screener: ["popup.html", "options.html"], timer: ["popup.html", "options.html", "app.html"] }[app];
const vis = {};
for (const f of pages) { const q = await page(f); vis[f] = await isVisible(q); }
const after = await dump(p);
const diff = [];
for (const area of ["local", "sync"]) {
  const keys = new Set([...Object.keys(before[area]), ...Object.keys(after[area])]);
  for (const k of keys) if (JSON.stringify(before[area][k]) !== JSON.stringify(after[area][k])) diff.push(`${area}.${k}: ${JSON.stringify(before[area][k])?.slice(0, 80)} -> ${JSON.stringify(after[area][k])?.slice(0, 80)}`);
}
console.log(JSON.stringify({ app, mode, version: await p.evaluate(() => chrome.runtime.getManifest().version), visible: vis, errors, diff }, null, 1));
await ctx.close();
rmSync(S, { recursive: true, force: true });
if (errors.length || Object.values(vis).includes(false)) process.exitCode = 1;
