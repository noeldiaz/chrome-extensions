export const seed = {
  session: {
    targets: {
      7: { tabTitle: "Example", count: 3, lastRefresh: 1, minutes: 1, seconds: 2 },
      8: { minutes: 0, seconds: 30 },
    },
  },
};
export async function popup(p) {
  await p.evaluate(async () => {
    const { check, el, all, click, key, input, wait } = qa;
    check(all("[data-countdown]").length === 2, "armed tabs");
    fixture.alarms = [{ name: "refresher-tick:7", scheduledTime: Date.now() + 30000 }];
    await chrome.storage.session.set({ targets: { ...fixture.seed.session.targets, 9: { count: 0 } } });
    await wait();
    check(el("[data-countdown]").textContent.includes(":"), "countdown");
    const read = chrome.storage.local.get;
    let release;
    chrome.storage.local.get = async (query) => {
      if (query.savedSchedules) await new Promise((r) => (release = r));
      return read(query);
    };
    await chrome.storage.session.set({ targets: { ...fixture.seed.session.targets, 12: { minutes: 2 } } });
    await wait();
    chrome.storage.local.get = read;
    await chrome.storage.session.set({ targets: { ...fixture.seed.session.targets, 13: { minutes: 2 } } });
    await wait();
    release();
    await wait();
    check(all("[data-countdown]").length === 5, "stale suggestions discarded");
    await click("#presets");
    await click(".preset-btn");
    await input("#minutes", 0, "change");
    await input("#seconds", 1, "change");
    await key("#minutes", "e");
    await key("#seconds", "Enter");
    await click("#add");
    check(!fixture.messages.length && el("#status").textContent, "minimum");
    await input("#minutes", 1, "change");
    const tab = fixture.tab;
    fixture.tab = null;
    await click("#add");
    fixture.tab = { ...tab, url: "chrome://settings" };
    await click("#add");
    check(!fixture.messages.length, "protected page");
    fixture.tab = tab;
    fixture.fail.reply = true;
    await click("#add");
    await click("#retrySchedule");
    await click(all("#list button")[1]);
    fixture.fail.reply = false;
    await click("#retrySchedule");
    fixture.fail.focus = true;
    await click("#list button");
    fixture.fail.focus = false;
    check(fixture.messages.length === 4, "focus failure must keep target");
    await click("#add");
    await click("#list button");
    await click(all("#list button")[1]);
    check(fixture.messages.at(-1).type === "disarm", "stop target");
    await input("#preserveScroll", true, "change");
    check(!el("#preserveScroll").checked, "permission denied");
    fixture.allow = true;
    await input("#preserveScroll", true, "change");
    check(fixture.seed.local.preserveScroll, "granted");
    await input("#preserveScroll", false, "change");
    await chrome.storage.session.set({ targets: {} });
    await chrome.storage.local.set({ syncEnabled: true });
    await chrome.storage.sync.set({ minutes: 25, preserveScroll: true });
    await wait();
    check(el("#minutes").value === "25" && !all("#list button").length, "active preferences");
    await Promise.all([
      chrome.storage.session.set({ targets: { 1: {} } }),
      chrome.storage.session.set({ targets: { 7: {} } }),
    ]);
    await wait();
    fixture.tab = { id: 7 };
    await click("#add");
    await click("#list button");
    const invalid = document.createElement("button");
    invalid.className = "preset-btn";
    invalid.dataset.seconds = "-1";
    el("#presets").append(invalid);
    await click(invalid);
    chrome.permissions.remove = async () => {
      throw Error("revoked");
    };
    await input("#preserveScroll", false, "change");
    fixture.fail.sync = true;
    await input("#minutes", 10, "change");
  });
}

export async function more(page) {
  await page(
    "popup.html",
    (p) =>
      p.evaluate(async () => {
        qa.check(
          qa.el('[data-seconds="30"]').disabled && qa.el("#status").textContent,
          "fallback and revocation",
        );
        await qa.click("#suggestions button");
        qa.check(
          fixture.messages.at(-1).reconnect === "old" && fixture.messages.at(-1).totalSeconds === 60,
          "manual rebind",
        );
        await qa.click(qa.all("#suggestions button")[1]);
        qa.check(fixture.messages.at(-1).type === "forget", "forget");
      }),
    {
      local: {
        preserveScroll: true,
        savedSchedules: { old: { minutes: 0, seconds: 30 }, live: { minutes: 1, seconds: 0 } },
      },
      session: { targets: { 7: { generation: "live", minutes: 1, seconds: 0 } } },
    },
    () => Object.defineProperty(navigator, "userAgent", { value: "Chrome/119.0" }),
  );
  await page(
    "popup.html",
    async (p) => {
      await p.evaluate(async () => {
        const original = chrome.alarms.getAll;
        let release;
        chrome.alarms.getAll = () =>
          new Promise((r) => {
            release = r;
          });
        await chrome.storage.local.set({ sessionTargets: { 7: { minutes: 3 } } });
        await qa.wait();
        await chrome.storage.local.set({ sessionTargets: { 7: { minutes: 4 } } });
        await qa.wait();
        release([]);
        chrome.alarms.getAll = original;
        await qa.wait();
        qa.check(qa.el("[data-countdown]"), "local fallback");
      });
    },
    {},
    () => {
      delete chrome.storage.session;
    },
  );
}
