// Exercise real extension pages in a fresh offline Chromium profile.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
const root = realpathSync(process.argv[2] || "dist/chrome");
const apps = ["blocker", "picker", "qrmaker", "refresher", "screener", "timer"];
const paths = apps.map((app) => join(root, app));
const dir = paths.join(",");
const context = await chromium.launchPersistentContext("", {
  channel: "chromium",
  headless: true,
  offline: true,
  args: [
    "--disable-background-networking",
    "--disable-sync",
    "--disable-extensions-except=" + dir,
    "--load-extension=" + dir,
  ],
});
const errors = [];
try {
  await context.route(/^https?:/, (r) => r.abort());
  for (const [i, app] of apps.entries()) {
    const id = createHash("sha256")
      .update(paths[i])
      .digest("hex")
      .slice(0, 32)
      .replace(/./g, (c) => String.fromCharCode(97 + parseInt(c, 16)));
    const origin = "chrome-extension://" + id + "/";
    const p = await context.newPage();
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => errors.push(e.message));
    const go = async (target) => {
      await p.goto(origin + target + ".html");
      // A fresh profile loads Blocker's managed policy (managed_schema) for a few
      // seconds before chrome.storage.managed.get first resolves.
      await p.waitForFunction(() => !document.body.classList.contains("invisible"), null, { timeout: 20000 });
    };
    const dismiss = async (action) => {
      const dialog = p.locator('[role="dialog"]:visible');
      await dialog.waitFor();
      assert.ok(
        await dialog
          .locator("button")
          .first()
          .evaluate((b) => document.activeElement === b),
        "focus cancel",
      );
      if (action === "outside") await p.mouse.click(1, 1);
      else if (action === "confirm") {
        await p.keyboard.press("Tab");
        await p.keyboard.press("Enter");
      } else await p.keyboard.press(action);
      await dialog.waitFor({ state: "hidden" });
    };
    await go("options");
    if (app !== "timer") {
      // Observe writes from a second extension page that survives Options reload.
      const observer = await context.newPage();
      await observer.goto(origin + "options.html");
      await observer.evaluate(async () => {
        await chrome.storage.local.set({ theme: "light" });
        window.restores = 0;
        chrome.storage.onChanged.addListener((changes, area) => {
          if (area === "local" && changes._restorePending?.newValue) window.restores++;
        });
      });
      const actions = ["Enter", "Space", "Escape", "outside", "confirm"];
      for (const action of actions) {
        await p.setInputFiles("#importFile", {
          name: "test.json",
          mimeType: "application/json",
          buffer: Buffer.from(JSON.stringify({ app, schema: 1, local: { theme: "dark" } })),
        });
        // The journal may clear before Options finishes its own reload.
        if (action === "confirm") {
          await Promise.all([p.waitForEvent("load"), dismiss(action)]);
          await observer.waitForFunction(async () => {
            const state = await chrome.storage.local.get(null);
            return window.restores === 1 && state.theme === "dark" && !state._restorePending;
          });
        } else {
          await dismiss(action);
        }
        const theme = await observer.evaluate(async () => [
          (await chrome.storage.local.get("theme")).theme,
          window.restores,
        ]);
        assert.deepEqual(theme, action === "confirm" ? ["dark", 1] : ["light", 0]);
      }
      await observer.close();
      if (app === "picker") {
        await go("options");
        await p.evaluate(() => chrome.storage.local.set({ recent: ["#345678"] }));
        await go("options");
        await p.click("#otab-recent");
        for (const action of actions) {
          await p.locator("#recentList button").last().click();
          await dismiss(action);
          const expected = action === "confirm" ? 0 : 1;
          await p.waitForFunction(
            async (n) => (await chrome.storage.local.get("recent")).recent.length === n,
            expected,
          );
        }
      }
      if (app === "qrmaker") {
        await go("history");
        await p.evaluate(async () => {
          await (await import("./idb.js")).addHistory({ content: "fixture" });
        });
        await go("history");
        for (const action of actions) {
          await p.click("#clearAll");
          await dismiss(action);
          await p.waitForFunction(
            async (n) => (await (await import("./idb.js")).getHistory()).length === n,
            action === "confirm" ? 0 : 1,
          );
        }
      }
    }
    await go("popup");
    if (app === "screener") {
      // Both tabs are disposable local pages. A closed source and an inactive
      // source must be refused before the browser can acquire any pixels.
      const other = await context.newPage();
      await other.goto(origin + "options.html");
      await other.bringToFront();
      const tab = await p.evaluate(async () => {
        const { id, windowId, url } = await chrome.tabs.getCurrent();
        return { id, windowId, url };
      });
      const tryInactive = (source) =>
        other.evaluate(
          (tab) => chrome.runtime.sendMessage({ type: "capture", mode: "visible", tab }),
          source,
        );
      assert.equal((await tryInactive(tab)).ok, false);
      const closed = await other.evaluate(async () => {
        const { id, windowId, url } = await chrome.tabs.getCurrent();
        return { id, windowId, url };
      });
      await other.close();
      assert.equal(
        (
          await p.evaluate(
            (tab) => chrome.runtime.sendMessage({ type: "capture", mode: "visible", tab }),
            closed,
          )
        ).ok,
        false,
      );
      assert.equal(
        context.pages().some((page) => page.url().includes("editor.html?id=")),
        false,
      );
    }
    if (app === "timer") await go("app");
    if (["screener", "qrmaker"].includes(app)) await go("editor");
    if (app === "qrmaker") {
      await go("result");
      await go("history");
    }
    console.log(app, "passed");
    await p.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await context.close();
}
