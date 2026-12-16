// Exercise packaged UI in the available engines. Browser APIs are local doubles.
// This does not load a native Safari wrapper or grant access to any real site.
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { firefox, webkit } from "playwright-core";
import { install } from "./fixture.mjs";

const root = resolve(process.argv[2] || "dist");
for (const [target, engine] of [
  ["firefox", firefox],
  ["safari", webkit],
]) {
  if (process.argv[3] && process.argv[3] !== target) continue;
  const browser = await engine.launch({ headless: true, timeout: 20000 });
  console.log(target, browser.version());
  try {
    for (const app of ["blocker", "picker", "qrmaker", "refresher", "screener", "timer"]) {
      const folder = join(root, target, app);
      const read = (name) => JSON.parse(readFileSync(join(folder, name)));
      const manifest = read("manifest.json");
      assert.ok(!manifest.permissions.includes("offscreen"));
      const ctx = await browser.newContext({ serviceWorkers: "block" });
      const base = "https://" + app + ".test/";
      const failures = [];
      await ctx.route("**/*", (route) => {
        const url = route.request().url();
        if (!url.startsWith(base)) return route.abort();
        const path = join(folder, new URL(url).pathname);
        if (!existsSync(path)) return route.fulfill({ status: 404, body: "" });
        return route.fulfill({ path });
      });
      await ctx.addInitScript(install, { seed: {}, manifest, messages: read("_locales/en/messages.json") });
      const page = await ctx.newPage();
      page.setDefaultTimeout(4500);
      page.on("pageerror", (e) => failures.push([page.url(), e.message, e.stack?.slice(0, 200)]));
      for (const surface of ["options", "popup", "app", "editor", "result", "history"]) {
        if (!existsSync(join(folder, surface + ".html"))) continue;
        await page.goto(base + surface + ".html");
        await page.waitForTimeout(130);
        if (surface === "options") {
          await page.evaluate(async () => {
            const { SYNC_KEYS } = await import("./sync.js");
            fixture.seed.sync[SYNC_KEYS[0]] = "from account";
            document.getElementById("syncToggle").click();
          });
          await page.locator("dialog button").first().click();
          await page.waitForFunction(
            () => !document.querySelector("dialog") && !document.getElementById("syncToggle").checked,
          );
        }
        if (app === "refresher" && surface === "popup")
          assert.ok(await page.locator('[data-seconds="30"]').isDisabled());
        if (app === "picker" && surface === "popup") {
          await page.locator("#tab-color").press("ArrowRight");
          assert.equal(await page.locator("#tab-page").getAttribute("aria-selected"), "true");
        }
        if (await page.evaluate(() => document.body.classList.contains("invisible")))
          failures.push(surface + " invisible");
      }
      console.log(app, failures.length ? failures : "passed");
      if (failures.length) process.exitCode = 1;
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
}
