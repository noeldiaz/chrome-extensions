export async function common(p) {
  await p.evaluate(async () => {
    const { click, el, wait, check } = qa;
    if (el("#theme-toggle")) {
      const media = matchMedia("(prefers-color-scheme: dark)");
      media.dispatchEvent(new MediaQueryListEvent("change", { matches: true }));
      await wait();
      await click("#theme-toggle");
      await click("#theme-toggle");
      media.dispatchEvent(new MediaQueryListEvent("change", { matches: false }));
      check(["light", "dark"].includes(fixture.seed.local.theme), "persisted theme");
    }
    if (el("#settings")) await click("#settings");
    if (el("#winClose")) {
      await click("#winClose");
      fixture.fail.tab = true;
      await click("#winClose");
      fixture.fail.tab = false;
    }
  });
}

export async function options(p, app) {
  await p.evaluate(async (app) => {
    const { el, all, wait, input, file, confirm, click, check, key } = qa;
    for (const btn of all(".tab-btn")) await click(btn);
    if (el("#syncToggle")) {
      fixture.fail.syncRead = true;
      await input("#syncToggle", true, "change");
      fixture.fail.syncRead = false;
      check(!el("#syncToggle").checked, "failed sync should revert");
    }
    if (app === "timer") {
      const { chooseSettings } = await import("./sync-core.js");
      for (const on of [true, false]) {
        const choice = chooseSettings(
          on,
          ["clockDate", "timerBadge", "timerStyle"],
          { clockDate: true, timerStyle: "dial" },
          { clockDate: false, timerBadge: true },
        );
        check(el("dialog").textContent.includes("different values"), "conflicts preview");
        await click(all("dialog button")[on ? 1 : 0]);
        check((await choice) === (on ? "device" : ""), "sync selection");
      }
      return;
    }
    const { confirmDialog } = await import("./dialog.js");
    let pending = confirmDialog({ body: "fixture" });
    await key(document, "Tab", { shiftKey: true });
    check(document.activeElement.textContent === "OK", "reverse trap");
    await key(document, "Tab");
    await key(document, "Tab");
    await key(document, "Enter");
    check(document.activeElement.textContent === "Cancel", "forward trap");
    await key(document, "Escape");
    check(!(await pending), "escape");
    Object.defineProperty(document, "activeElement", { value: null, configurable: true });
    pending = confirmDialog({});
    delete document.activeElement;
    await click(el("[role=dialog]").parentElement);
    check(!(await pending), "outside");
    await click("#exportBtn");
    await qa.until(() => fixture.downloads.some((x) => x.name?.endsWith(".json")), "backup");
    fixture.fail.localRead = true;
    await click("#exportBtn");
    fixture.fail.localRead = false;
    await click("#importBtn");
    await file("#importFile", null);
    await file("#importFile", "invalid");
    const data = JSON.stringify({ app, schema: 1, local: { theme: "light" } });
    await file("#importFile", data);
    await confirm(false);
    await file("#importFile", data);
    fixture.fail.local = true;
    await confirm(true);
    await wait();
    fixture.fail.local = false;
    check(!fixture.seed.local._restorePending, "no partial restore");
    const { localize } = await import("./i18n.js");
    const root = document.createElement("section");
    root.innerHTML = '<span data-i18n="absent" data-i18n-attr="title:absent">fallback</span>';
    localize(root);
    check(root.textContent === "fallback", "missing translation fallback");
  }, app);
}
