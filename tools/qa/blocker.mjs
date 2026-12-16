export const seed = {
  local: {
    allowed: ["school.test"],
    blockMessage: "fixture",
    blockedLog: [{ host: "example.test", ts: 5 }],
    auditLog: ["start", "stop", "expire", "other", "start", "stop"].map((type, i) => ({
      type,
      detail: i === 0 ? "15" : i === 1 ? "master" : "",
      ts: 10 + i,
    })),
  },
};
async function lists(p) {
  await p.evaluate(async () => {
    const { click, el, all, input, check, confirm } = qa;
    await click("#otab-allowed, #tab-allowed");
    for (const name of ["not a site", "extra.test"]) {
      await input("#addInput", name);
      el("#addForm").requestSubmit();
      await qa.wait();
    }
    check(fixture.seed.local.allowed.includes("extra.test"), "add exception");
    for (const ok of [false, true]) {
      await click("#list button:enabled");
      await confirm(ok);
    }
    for (const ok of [false, true]) {
      await click("#clearAll");
      await confirm(ok);
    }
    check(!fixture.seed.local.allowed.length, "clear confirmed");
    el("#clearAll").dispatchEvent(new MouseEvent("click"));
    await qa.wait();
    await input("#addInput", "pending.test");
    fixture.seed.managed.lockAllowlist = true;
    el("#addForm").requestSubmit();
    await qa.wait();
    fixture.seed.managed.lockAllowlist = false;
    await chrome.storage.local.set({ allowed: ["example.test"] });
    await qa.wait();
    await click("#list button:enabled");
    fixture.seed.managed.lockAllowlist = true;
    await confirm();
    fixture.seed.managed.lockAllowlist = false;
    await click("#clearAll");
    fixture.seed.local.allowed.push("concurrent.test");
    await confirm();
    check(fixture.seed.local.allowed.includes("concurrent.test"), "stale clear");
    const stale = el("#list button:enabled");
    await chrome.storage.local.set({ allowed: [] });
    await chrome.storage.managed.set({ allowedSites: ["managed.test"], lockAllowlist: true });
    await qa.wait();
    await click(stale);
    check(!el("[role=dialog]"), "old row locked");
    check(!all("#list button:enabled").length, "managed entries immutable");
    for (const selector of ["#clearAll", "#allowThis", "#bulkBtn", "#list button"]) {
      el(selector)?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }
    if (el("#genPolicyJsonBtn")) await click("#genPolicyJsonBtn");
    el("#addForm").requestSubmit();
    await chrome.storage.managed.set({ allowedSites: [], lockAllowlist: false });
  });
}
export async function optionsPage(p) {
  await lists(p);
  await p.evaluate(async () => {
    const { click, all, el, input, key, confirm, wait, check } = qa;
    const digits = async (value) => {
      for (const c of value) await key(document, c);
    };
    await click("#otab-settings");
    await input("#pinLength", "4", "change");
    await click("#setMaster");
    await key(document, "Escape");
    await click("#setMaster");
    const buttons = all('[role="dialog"] button');
    buttons[0].focus();
    await key(document, "Tab", { shiftKey: true });
    await key(document, "Tab");
    await click(buttons[0]);
    await click(buttons.at(-1));
    await key(document, "Backspace");
    await digits("12340000");
    await digits("45674567");
    check(fixture.seed.local.masterPinHash?.length === 64, "verified master saved");
    await click("#setMaster");
    await key(document, "Escape");
    await click("#removeMaster");
    await key(document, "Escape");
    await click("#removeMaster");
    await digits("11114567");
    check(!fixture.seed.local.masterPinHash, "master removed");
    await input("#blockMessage", "message");
    await wait(430);
    check(fixture.seed.local.blockMessage === "message", "autosaved message");
    await input("#blockMessage", "");
    await wait(430);
    check(!fixture.seed.local.blockMessage, "message cleared");
    await click("#bulkBtn");
    await input("#bulkInput", "example.test,example.test,school.test,!!");
    fixture.fail.local = true;
    await click("#bulkBtn");
    fixture.fail.local = false;
    check(el("#bulkInput").value, "failed batch retains draft");
    const set = chrome.storage.local.set;
    chrome.storage.local.set = async () => {
      throw Error("concurrent");
    };
    await click("#bulkBtn");
    check(el("#bulkStatus").textContent.includes("retry"), "conflict recovery");
    chrome.storage.local.set = set;
    await click("#bulkBtn");
    check(fixture.seed.local.allowed.length === 2, "unique domains");
    await click("#genPolicyBtn");
    await click("#genPolicyJsonBtn");
    await click("#exportLog");
    check(fixture.downloads.length >= 4, "policy files and activity export");
    for (const ok of [false, true]) {
      await click("#clearLog");
      await confirm(ok);
    }
    check(!fixture.seed.local.blockedLog.length && !fixture.seed.local.auditLog.length, "both logs cleared");
    for (const s of ["#exportLog", "#clearLog"]) el(s).dispatchEvent(new MouseEvent("click"));
    await input("#bulkInput", "locked.test");
    fixture.seed.managed.lockAllowlist = true;
    await click("#bulkBtn");
    await wait(2050);
  });
}
export async function popup(p) {
  await lists(p);
  await p.evaluate(async () => {
    const { click, el, input, wait, check, key } = qa;
    const digits = async (value) => {
      for (const c of value) await key(document, c);
    };
    await click("#tab-control");
    await chrome.storage.local.set({ enforcementFailed: true });
    await click("#retryRules");
    check(!el("#ruleWarning").hidden && fixture.seed.local.retryRules, "degraded state");
    await click("#allowThis");
    check(fixture.seed.local.allowed.includes("=example.test"), "exact host");
    el("#allowThis").dispatchEvent(new Event("click"));
    await wait();
    await chrome.storage.local.set({ allowed: ["other.test"] });
    await wait();
    await input("#scope", "session", "change");
    await click("#allowThis");
    check(!fixture.seed.local.allowed.includes("example.test"), "temporary not persisted");
    await input("#scope", "domain", "change");
    await click("#allowThis");
    check(fixture.seed.local.allowed.includes("example.test"), "current domain");
    await click("#toggleBlock");
    check(el("#status").textContent, "grant denied");
    fixture.allow = true;
    await click("#toggleBlock");
    await key(document, "Escape");
    await input("#duration", "90", "change");
    const get = chrome.alarms.get;
    chrome.alarms.get = async () => null;
    await click("#toggleBlock");
    await digits("22222222");
    check(!fixture.seed.local.blocking, "missing alarm");
    fixture.alarms = [];
    chrome.alarms.get = get;
    check(!el("#retryStart").hidden, "activation error");
    await click("#retryStart");
    fixture.seed.local.blocking = true;
    await digits("22222222");
    await chrome.storage.local.set({ blocking: false });
    await wait();
    await click("#toggleBlock");
    await digits("12341234");
    await wait(50);
    check(fixture.seed.local.blocking && fixture.alarms.length === 1, "timed start");
    await click("#toggleBlock");
    await key(document, "Escape");
    el("#settings").dispatchEvent(new MouseEvent("click"));
    await click("#toggleBlock");
    fixture.seed.local.sessionId = "replacement";
    await digits("1234");
    check(fixture.seed.local.blocking, "stale stop");
    await click("#toggleBlock");
    await digits("99991234");
    check(!fixture.seed.local.blocking, "verified stop");
    const { hashPin } = await import("./pin.js");
    await chrome.storage.local.set({ masterPinHash: await hashPin("4444"), masterPinDigits: 4 });
    await input("#duration", "0", "change");
    await click("#toggleBlock");
    await digits("12341234");
    await click("#toggleBlock");
    await digits("4444");
    check(fixture.seed.local.auditLog[0].detail === "master", "master stop recorded");
    await chrome.storage.local.set({ blocking: true, blockUntil: Date.now() + 200 });
    await wait(1050);
    check(el("#countdown").classList.contains("hidden"), "expiry");
    await click("#toggleBlock");
    await chrome.storage.managed.set({ forceBlocking: true });
    await wait();
    check(el("#toggleBlock").disabled, "forced");
    el("#toggleBlock").dispatchEvent(new MouseEvent("click"));
    await chrome.storage.sync.set({ allowed: ["synced.test"] });
  });
}
export async function more(page) {
  function sparse() {
    chrome.storage.local.get = async () => ({ ...fixture.seed.local });
    chrome.storage.managed.get = async () => ({ ...fixture.seed.managed });
    fixture.tab = null;
    fixture.allow = true;
  }
  await page("blocked.html", null, {}, sparse);
  await page(
    "options.html",
    async (p) => {
      await p.evaluate(async () => {
        await qa.input("#pinLength", "bad", "change");
        qa.check(fixture.seed.local.pinLength === 4, "invalid PIN fallback");
        delete fixture.seed.local.pinLength;
        Object.defineProperty(document, "activeElement", { value: null, configurable: true });
        await qa.click("#setMaster");
        await qa.key(document, "Escape");
        delete document.activeElement;
        qa.el("#clearAll").dispatchEvent(new MouseEvent("click"));
        await qa.click("#genPolicyJsonBtn");
        await chrome.storage.managed.set({ lockAllowlist: true });
      });
      await Promise.all([
        p.waitForEvent("load"),
        p.evaluate(() => chrome.storage.local.set({ blocking: true })),
      ]);
    },
    {},
    sparse,
  );
  await page(
    "popup.html",
    async (p) =>
      p.evaluate(async () => {
        const { buildRow } = await import("./popup.js");
        qa.check(buildRow("test.com").querySelector("button"), "default removable");
        await chrome.storage.managed.set({ lockAllowlist: true });
        await qa.click("#toggleBlock");
        for (const k of "12341234") await qa.key(document, k);
        qa.check(fixture.seed.local.blocking, "no current tab");
        qa.check(fixture.seed.local.sessionRule === null, "managed lock forbids temporary exception");
        await chrome.storage.managed.set({ lockAllowlist: false });
        for (const k of ["sessionId", "pinHash", "pinDigits"]) delete fixture.seed.local[k];
        await chrome.storage.local.set({ blockUntil: 1 });
        await qa.wait();
        await qa.click("#toggleBlock");
        const { editAllowed } = await import("./sync.js");
        fixture.seed.local.blocking = false;
        await editAllowed((_, sites) => sites);
        qa.check(fixture.seed.local.allowed.length === 0, "missing managed sites");
      }),
    {},
    sparse,
  );
  for (const data of [{ managed: { blockMessage: "policy" } }, { local: { blockMessage: "local" } }, {}]) {
    await page(
      "blocked.html",
      async (p) =>
        p.evaluate(async () => {
          const text = fixture.seed.managed.blockMessage || fixture.seed.local.blockMessage;
          if (text) qa.check(document.body.textContent.includes(text), "custom message");
          history.back = () => (fixture.back = true);
          Object.defineProperty(history, "length", { value: text ? 2 : 1 });
          await qa.click("#back");
          qa.check(text ? fixture.back : fixture.closed, "back action");
        }),
      data,
    );
  }
  await page("fixture.html", async (p) =>
    p.evaluate(async () => {
      const { pinPad } = await import("./pinpad.js");
      const { key, click, all, el, check } = qa;
      const digits = async (value) => {
        for (const c of value) await key(document, c);
      };
      let result = pinPad();
      await digits("1234");
      check((await result) === "1234", "default length");
      result = pinPad({ mode: "set", length: 1 });
      await digits("11");
      check((await result) === "1", "fallback title");
      result = pinPad();
      const cancel = all("button")[9];
      await click(cancel);
      await click(cancel);
      check((await result) === null, "cancel");
      result = pinPad();
      await key(document, "x");
      await key(document, "Tab");
      await click(el("[role=dialog]").parentElement);
      check((await result) === null, "outside");
      let finish;
      result = pinPad({ length: 1, verify: () => new Promise((r) => (finish = r)) });
      await digits("11");
      await key(document, "Escape");
      finish(true);
      check((await result) === null, "late verifier");
      result = pinPad({ length: 4, minLength: 1, verify: async () => false });
      await digits("2");
      for (const n of all("button")) n.remove();
      await key(document, "Tab");
      await key(document, "Escape");
      await result;
    }),
  );
  await page(
    "options.html",
    async (p) => p.evaluate(() => qa.check(!qa.el("#lockNotice").classList.contains("hidden"), "locked")),
    { local: { blocking: true } },
  );
  await page(
    "popup.html",
    async (p) => p.evaluate(() => qa.check(qa.el("#allowThis").disabled, "no site")),
    { managed: { lockAllowlist: true } },
    () => (fixture.tab = null),
  );
}
