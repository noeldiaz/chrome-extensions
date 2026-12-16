import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { install } from "./fixture.mjs";
import { options, common } from "./shared.mjs";

export async function runPages({ browser, app, dir, collect }) {
  const root = join(dir, app);
  const json = (name) => JSON.parse(readFileSync(join(root, name)));
  const context = await browser.newContext({ serviceWorkers: "block", acceptDownloads: false });
  const host = "https://" + app + ".test/";
  await context.route("**/*", (route) => {
    const url = route.request().url();
    if (!url.startsWith(host)) return route.abort();
    const name = new URL(url).pathname.slice(1);
    if (name === "fixture.html") return route.fulfill({ contentType: "text/html", body: "<body></body>" });
    if (!existsSync(join(root, name))) return route.fulfill({ status: 404, body: "missing" });
    return route.fulfill({ path: join(root, name) });
  });
  async function page(name, fn, seed = {}, setup) {
    const p = await context.newPage();
    const errors = [];
    p.setDefaultTimeout(3500);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript(install, {
      seed,
      manifest: json("manifest.json"),
      messages: json("_locales/en/messages.json"),
    });
    if (setup) await p.addInitScript(setup);
    try {
      await p.goto(host + name, { waitUntil: "load" });
      await p.waitForTimeout(40);
      await common(p);
      if (fn) await fn(p);
      await p.waitForTimeout(30);
      assert.deepEqual(errors, [], app + "/" + name);
      console.log("passed", app, name.split("?")[0]);
    } catch (e) {
      console.error("page failed", app, name, errors.slice(0, 3));
      throw e;
    } finally {
      if (!p.isClosed()) {
        // Serialize in the renderer to avoid per-property protocol traffic on bundles.
        const [current, previous] = await p.evaluate(() => [
          JSON.stringify(window.__coverage__ || {}),
          sessionStorage.getItem("last-coverage") || "{}",
        ]);
        collect(JSON.parse(current));
        collect(JSON.parse(previous));
        await p.close();
      }
    }
  }
  try {
    const path = "./" + app + ".mjs";
    const tests = existsSync(new URL(path, import.meta.url)) ? await import(path) : {};
    await page(
      "options.html",
      async (p) => {
        await options(p, app);
        await tests.optionsPage?.(p);
      },
      tests.seed,
    );
    await page(
      "options.html",
      async (p) => {
        await p.evaluate(async (app) => {
          const { SYNC_KEYS } = await import("./sync.js");
          const key = SYNC_KEYS[0];
          fixture.seed.sync[key] = "remote";
          if (app === "screener") fixture.seed.local.token = "legacy";
          await qa.click("#syncToggle");
          await qa.until(() => qa.el("dialog[open]"), "preview");
          await qa.click("dialog button");
          await qa.until(() => !qa.el("dialog"), "closed");
          qa.check(!qa.el("#syncToggle").checked && !fixture.seed.local.syncEnabled, "cancel sync");
          if (app !== "timer") {
            fixture.fail.localRead = true;
            await qa.file("#importFile", JSON.stringify({ app, schema: 1, local: { theme: "dark" } }));
            fixture.fail.localRead = false;
            qa.check(!qa.el("[role=dialog]"), "unreadable preview");
          }
        }, app);
      },
      {},
      () => {
        chrome.offscreen = {};
      },
    );
    await page("options.html", async (p) => {
      await p.evaluate(() => document.querySelector("#syncToggle").click());
      await p.waitForTimeout(100);
    });
    if (app !== "timer")
      await page("options.html", async (p) => {
        await p.evaluate(async (app) => {
          await qa.file("#importFile", JSON.stringify({ app, schema: 1, local: { theme: "dark" } }));
          qa.all('[role="dialog"] button').at(-1).click();
        }, app);
        await p.waitForTimeout(100);
      });
    if (app !== "timer")
      await page(
        "options.html",
        async (p) => {
          await p.evaluate(async (app) => {
            const { click, file, confirm, input } = qa;
            const reject = async () => {
              throw "offline";
            };
            chrome.storage.sync.get = reject;
            await input("#syncToggle", true, "change");
            const get = chrome.storage.local.get;
            chrome.storage.local.get = reject;
            await click("#exportBtn");
            chrome.storage.local.get = get;
            await file("#importFile", JSON.stringify({ app, schema: 1, local: { theme: "light" } }));
            chrome.storage.local.set = reject;
            await confirm(true);
          }, app);
        },
        {},
        () => {
          const get = chrome.storage.local.get;
          chrome.storage.local.get = async (q) => {
            if (q === "_restorePending") throw "unavailable";
            return get(q);
          };
        },
      );
    await page("popup.html", tests.popup, tests.seed);
    await tests.more?.(page);
  } finally {
    await context.close();
  }
}
