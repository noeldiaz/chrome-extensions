// Real-profile QRmaker checks (AUD-018, AUD-034): run against the packaged
// build so storage, IndexedDB and a browser restart are genuine.
// Usage: node build.mjs chrome qrmaker && node tools/qa/qrmaker-profile.mjs
import { chromium } from "playwright-core";
import { mkdtempSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ext = realpathSync(join(dirname(fileURLToPath(import.meta.url)), "../../dist/chrome/qrmaker"));
const profile = mkdtempSync(join(tmpdir(), "qr-prof-"));
const results = [];
const check = (ok, label) => {
  results.push((ok ? "PASS " : "FAIL ") + label);
  console.log((ok ? "PASS " : "FAIL ") + label);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launch() {
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: "chromium",
    headless: true,
    args: ["--disable-extensions-except=" + ext, "--load-extension=" + ext],
  });
  const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker", { timeout: 10000 }));
  const id = new URL(sw.url()).host;
  const errors = [];
  const open = async (path) => {
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(path + ": " + e.message));
    await p.goto(`chrome-extension://${id}/${path}`);
    await sleep(400);
    return p;
  };
  return { ctx, open, errors };
}

const png = async (page, color) =>
  Buffer.from(
    (
      await page.evaluate((color) => {
        const c = document.createElement("canvas");
        c.width = c.height = 64;
        const g = c.getContext("2d");
        g.fillStyle = color;
        g.fillRect(0, 0, 64, 64);
        return c.toDataURL("image/png");
      }, color)
    ).split(",")[1],
    "base64",
  );
const upload = async (editor, color) => {
  await editor.setInputFiles("#logoFile", { name: color + ".png", mimeType: "image/png", buffer: await png(editor, color) });
  await sleep(500);
};
// The popup draws the QR into a canvas; the logo sits at its centre.
const centre = (popup) =>
  popup.evaluate(() => {
    const c = [...document.querySelectorAll("canvas")].find((x) => x.width > 50);
    const g = c.getContext("2d");
    return [...g.getImageData(c.width / 2, c.height / 2, 1, 1).data.slice(0, 3)];
  });
const is = ([r, g, b], name) =>
  ({ red: r > 200 && g < 60 && b < 60, blue: b > 200 && r < 60 && g < 60, green: g > 100 && r < 60 && b < 60 })[name];
const local = (p) => p.evaluate(() => chrome.storage.local.get(null));
const newPreset = async (editor, name) => {
  await editor.click("#presetNew");
  await editor.fill("#presetName", name);
  await editor.click("#presetConfirm");
  await sleep(400);
};

// ---- AUD-018: remove a logo / unset default while the popup is open ----
let b = await launch();
let editor = await b.open("editor.html");
await upload(editor, "#ff0000");
await newPreset(editor, "Brand");
let st = await local(editor);
check(st.presets?.[0]?.config?.logoHash?.length === 64, "preset saved with logo digest");
await editor.check("#presetDefault");
await sleep(1000);
check((await local(editor)).defaultPresetId === st.presets[0].id, "Brand is default");
let popup = await b.open("popup.html");
await popup.fill("#content", "https://example.com/aud-018");
await sleep(500);
check(is(await centre(popup), "red"), "popup shows default preset logo");
// Delete the logo from the editor's library while the popup stays open.
await editor.hover(".logo-wrap");
await editor.click(".logo-wrap .logo-del", { force: true });
await editor.click("[role=dialog] button:has-text('Delete')");
await sleep(700);
check(!(await popup.isHidden("#logoWarning")), "open popup warns the logo is unavailable");
check(!is(await centre(popup), "red"), "open popup drops the removed logo");
await editor.uncheck("#presetDefault");
await sleep(600);
check((await local(editor)).defaultPresetId == null, "default unset");
check((await popup.isHidden("#logoWarning")) && !is(await centre(popup), "red"), "open popup back to no logo, no warning");

// ---- AUD-018: legacy local preset, deliberate remap, survives restart ----
await upload(editor, "#0000ff");
const logos = await editor.evaluate(async () => (await import("./idb.js")).getLogos());
const blueId = logos.at(-1).id;
await editor.evaluate(async (blueId) => {
  const { presets } = await chrome.storage.local.get({ presets: [] });
  await chrome.storage.local.set({
    presets: [...presets, { id: 99, name: "Legacy", config: { logoId: blueId, colorDots: "#000000" } }],
    defaultPresetId: 99,
  });
}, blueId);
await popup.reload();
await sleep(500);
await popup.fill("#content", "https://example.com/legacy");
await sleep(500);
check(is(await centre(popup), "blue"), "legacy local preset resolves by id with sync off");
await editor.reload();
await sleep(500);
await editor.selectOption("#presetSelect", "99");
await sleep(400);
await upload(editor, "#00a000");
await editor.click("#presetSave");
await sleep(600);
st = await local(editor);
const legacy = st.presets.find((p) => p.id === 99);
check(legacy?.config?.logoHash?.length === 64 && legacy.config.logoId !== blueId, "remapped preset saved with new logo digest");
await b.ctx.close();
check(!b.errors.length, "no page errors before restart " + b.errors.join(" | "));

b = await launch();
popup = await b.open("popup.html");
await popup.fill("#content", "https://example.com/restart");
await sleep(600);
check(is(await centre(popup), "green"), "remap survives browser restart");
check(await popup.isHidden("#logoWarning"), "no warning after restart");

// ---- AUD-034: two editors, disjoint saves, default identity, old schema ----
const a = await b.open("editor.html");
const c = await b.open("editor.html");
await newPreset(a, "Alpha");
await newPreset(c, "Beta"); // c never saw Alpha
st = await local(a);
const names = st.presets.map((p) => p.name);
check(names.includes("Alpha") && names.includes("Beta") && names.includes("Legacy"), "both editors' presets kept: " + names);
check(st.defaultPresetId === 99, "default identity unchanged by other saves");
// Stale default toggle in c must not silently overwrite a default changed in a.
await a.selectOption("#presetSelect", String(st.presets.find((p) => p.name === "Alpha").id));
await sleep(300);
await a.check("#presetDefault");
await sleep(500);
const alphaId = st.presets.find((p) => p.name === "Alpha").id;
check((await local(a)).defaultPresetId === alphaId, "Alpha set as default in editor A");
await c.selectOption("#presetSelect", String(st.presets.find((p) => p.name === "Beta").id));
await sleep(300);
await c.check("#presetDefault").catch(() => {});
await sleep(600);
const after = await local(c);
const notice = await c.textContent("#saveNotice");
check(after.defaultPresetId === alphaId || /changed elsewhere/.test(notice), "stale default toggle is refused or rechecked, not lost (default " + after.defaultPresetId + ", notice '" + notice + "')");
// Old-schema preset (no logo fields, partial config) loads and saves.
await a.evaluate(async () => {
  const { presets } = await chrome.storage.local.get({ presets: [] });
  await chrome.storage.local.set({ presets: [...presets, { id: 7, name: "Old", config: { colorDots: "#123456" } }] });
});
await a.reload();
await sleep(500);
await a.selectOption("#presetSelect", "7");
await sleep(400);
await a.click("#presetSave");
await sleep(500);
const old = (await local(a)).presets.find((p) => p.id === 7);
check(old?.config?.colorDots === "#123456" && (await a.isHidden("#logoWarning")), "old-schema preset loads and re-saves");
await b.ctx.close();
check(!b.errors.length, "no page errors after restart " + b.errors.join(" | "));
const failed = results.filter((r) => r.startsWith("FAIL")).length;
console.log(failed ? failed + " FAILED" : "ALL PASSED");
process.exit(failed ? 1 : 0);
