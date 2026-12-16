export const seed = {
  local: {
    optionsTab: "recent",
    recent: ["#123456", "#ff0000", "#000000", "#0000ff", "#ffeeee", "#334455", "#aaffaa"],
    favorites: [{ hex: "#aaaaaa", name: "ash" }],
    copyOnPick: "hex",
    hexUpper: false,
  },
};
export async function optionsPage(p) {
  await p.evaluate(async () => {
    const { click, confirm, check, input, all } = qa;
    check(!fixture.seed.local.optionsTab, "consume deep link");
    await click("#formatList input");
    await input("#copyOnPick", "rgb", "change");
    await input("#hexCase", "upper", "change");
    await click("#recentList button");
    fixture.fail.clip = true;
    await click("#recentList button");
    check(fixture.clips.length === 1, "successful clipboard only");
    navigator.clipboard.writeText = async () => {
      throw "offline";
    };
    await click("#recentList button");
    for (const ok of [false, true]) {
      await click(all("#recentList button")[1]);
      await confirm(ok);
    }
    for (const ok of [false, true]) {
      await click("#clearRecent");
      await confirm(ok);
    }
    check(
      !fixture.seed.local.recent.length && fixture.seed.local.copyOnPick === "rgb",
      "saved preferences and recent removal",
    );
    await qa.wait(1650);
  });
}
export async function popup(p) {
  await p.evaluate(async () => {
    const { click, input, all, el, wait, file, check, confirm } = qa;
    await click("#recent > button");
    check(fixture.seed.local.optionsTab === "recent", "more colors");
    await click("#recent button");
    for (const ok of [false, true]) {
      await click(all("#recent button")[1]);
      await confirm(ok);
    }
    for (const selector of ["#swatch", "#values button", "#devValues button", "#exportCopy", "#gradCopy"]) {
      fixture.fail.clip = true;
      await click(selector);
      check(!el(selector).classList.contains("is-copied"), "failed write");
      fixture.fail.clip = false;
      await click(selector);
      check(fixture.clips.at(-1)?.length, "clipboard");
    }
    for (const selector of ["#ramp button", "#harmonies button", "#cvd button", "#favList button"])
      await click(selector);
    const field = el("#favList input");
    field.focus();
    await input(field, "renamed", "change");
    field.blur();
    await wait();
    check(fixture.seed.local.favorites[0].name === "renamed", "rename saved");
    fixture.fail.local = true;
    await input("#favList input", "rejected", "change");
    fixture.fail.local = false;
    check(fixture.seed.local.favorites[0].name === "renamed", "rename rejected");
    check(el("#favList input").value === "rejected", "draft retained");
    await click("#favList button:not([hidden]):nth-child(3)");
    check(fixture.seed.local.favorites[0].name === "rejected", "retry saved");
    await click("#favExport");
    await click("#favImport");
    await file("#favFile", null);
    await file("#favFile", "{");
    await file("#favFile", new Uint8Array(1048577));
    await file("#favFile", JSON.stringify([{ hex: "#abc" }, { hex: "#aabbcc" }]));
    await confirm(false);
    check(fixture.seed.local.favorites.length === 1, "cancel duplicate review");
    await file("#favFile", JSON.stringify([{ hex: "#abc" }, { hex: "#aabbcc" }]));
    await confirm(true);
    check(fixture.seed.local.favorites.length === 2, "dedup");
    for (const ok of [false, true]) {
      await click(all("#favList button")[2]);
      await confirm(ok);
    }
    await input("#native", "#dd0077", "change");
    await click("#fav");
    await click("#fav");
    await confirm();
    check(!fixture.seed.local.favorites.some((f) => f.hex === "#dd0077"), "toggle");
    fixture.fail.local = true;
    await click("#fav");
    fixture.fail.local = false;
    for (const v of [0, 75, 110, 130, 145, 165, 185, 200, 235, 255])
      await input("#native", "#" + v.toString(16).padStart(2, "0").repeat(3));
    await click("#fixShade");
    await input("#cbg", "#222222");
    await click("#cbgReset");
    await input("#adjH", 299);
    await wait(40);
    for (const select of ["#gradType", "#gradAngle", "#exportSource", "#exportFormat"]) {
      for (const opt of all(select + " option")) await input(select, opt.value, "change");
    }
    check(Object.keys(JSON.parse(el("#exportOut").textContent)).length, "JSON palette");
    await input("#gradStops input", "#663311");
    await click("#gradStops button");
    await click("#gradStops button");
    await click("#gradReset");
    await click("#tab-tools");
    const extra = document.createElement("div");
    extra.style.cssText =
      "color:oklch(50% 0.1 180);background-color:color(srgb 1 0 0 / .2);border:1px solid red";
    document.body.append(extra, ...Array.from({ length: 1500 }, () => document.createElement("span")));
    for (const k of ["Home", "ArrowLeft", "ArrowRight", "End", "x"])
      await qa.key(
        document.activeElement.matches("[role=tab]") ? document.activeElement : el("#tab-tools"),
        k,
      );
    await click("#tab-page");
    check(!all("#pageColors button").length, "wait for explicit scan");
    await click("#scanPage");
    await wait(80);
    check(all("#pageColors button").length > 0 && all("#pageColors button").length <= 30, "sample cap");
    await click("#pageColors button");
    await click("#tab-page");
    fixture.fail.query = true;
    await click("#scanPage");
    fixture.fail.query = false;
    fixture.fail.script = true;
    await click("#scanPage");
    fixture.fail.script = false;
    chrome.scripting.executeScript = async () => [];
    await click("#scanPage");
    for (const ok of [false, true]) {
      await click("#clearRecent");
      await confirm(ok);
    }
    check(!fixture.seed.local.recent.length, "clear recent");
    const addStop = () => click(el("#gradStops > button"));
    await input(all("#gradStops input")[1], "#223344");
    while (el("#gradStops > button")) await addStop();
    await click(all("#gradStops button")[1]);
    await input("#gradStops input", "#ffaaee");
    await input("#native", "#dada33");
    await input("#exportSource", "none", "change");
    await click("#exportCopy");
    const stale = el("#favList input");
    await chrome.storage.local.set({
      favorites: [
        { hex: "#aaaaaa", name: "remote" },
        { hex: "#ababab", name: "test" },
      ],
    });
    await wait();
    await input(stale, "old", "change");
    await input("#favList input", "new", "change");
    await chrome.storage.sync.set({ recent: ["#bbccdd"] });
    const selected = el("#native").value;
    await chrome.storage.local.set({ syncEnabled: true });
    await chrome.storage.sync.set({ hexUpper: true, formats: { rgb: true }, recent: ["#123456"] });
    await wait();
    check(el("#native").value === selected, "active color survives sync");
  });
}
export async function more(page) {
  await page(
    "popup.html",
    (p) =>
      p.evaluate(async () => {
        const { file, input, click, el, check } = qa;
        await input("#native", "#ffff00", "change");
        await click("#fav");
        check(el("#favNotice").textContent.includes("100"), "capacity warning");
        await file("#favFile", JSON.stringify([{ hex: "#eeeeee" }]));
        check(el("#favNotice").textContent.includes("exceeds"), "import preview");
        await file(
          "#favFile",
          JSON.stringify(Array.from({ length: 101 }, (_, i) => ({ hex: "#" + (100000 + i) }))),
        );
        check(el("#favNotice").textContent.includes("distinct"), "oversized palette");
        fixture.fail.local = true;
        await click(qa.all("#favList button")[2]);
        await qa.confirm(true);
        check(el("#favNotice").textContent.includes("remove"), "remove rejection");
      }),
    {
      local: {
        favorites: Array.from({ length: 100 }, (_, i) => ({ hex: "#" + (100000 + i), name: "saved" })),
      },
    },
  );

  await page(
    "options.html",
    async (p) =>
      p.evaluate(async () => {
        qa.check(qa.el("#hexCase").value === "upper", "legacy defaults");
      }),
    {},
    () => {
      chrome.i18n.getMessage = () => "";
      chrome.storage.local.get = async () => ({});
    },
  );
  await page(
    "popup.html",
    async (p) =>
      p.evaluate(async () => {
        const { click, el, input, check, wait } = qa;
        for (const s of [
          "#values button",
          "#devValues button",
          "#gradReset",
          "#fav",
          "#favExport",
          "#fixShade",
          "#gradCopy",
          "#exportCopy",
        ])
          await click(s);
        await input("#cbg", "#ddffee");
        await input("#exportFormat", "css", "change");
        el("#native").type = "text";
        await input("#native", "broken");
        await input("#native", "bad-hex", "change");
        check(!fixture.seed.local.favorites, "invalid initial color");
        await click("#pick");
        window.EyeDropper = class {
          async open() {
            return { sRGBHex: "#bbccdd" };
          }
        };
        await click("#pick");
        fixture.fail.local = true;
        await click("#pick");
        await input("#native", "#ff1122", "change");
        fixture.fail.local = false;
        const { TAILWIND_COLORS } = await import("./palette.js");
        for (const c of TAILWIND_COLORS) c.name = "";
        await input("#native", "#991122");
        await click("#fav");
        check(fixture.seed.local.favorites[0].name === "", "unnamed color");
        await click("#fav");
        await qa.confirm(true);
        check(
          !fixture.seed.local.favorites.length && document.activeElement === el("#fav"),
          "last removal returns focus",
        );
        el("#gradCopy")._css = "";
        const prior = fixture.clips.length;
        await click("#gradCopy");
        check(prior === fixture.clips.length, "empty gradient not copied");
        window.EyeDropper = class {
          async open() {
            throw "unavailable";
          }
        };
        await click("#pick");
        await click("#cbgPick");
        delete window.EyeDropper;
        await click("#pick");
        await click("#cbgPick");
        navigator.clipboard.writeText = async () => {
          throw "offline";
        };
        await click("#values button");
        el("#cbg").type = "text";
        await input("#cbg", "bad-hex");
        const file = new File(["{}"], "broken.json");
        file.text = async () => {
          throw "unreadable";
        };
        Object.defineProperty(el("#favFile"), "files", { value: [file] });
        el("#favFile").dispatchEvent(new Event("change"));
        await chrome.storage.local.set({ recent: {} });
        await wait(1700);
      }),
    { local: { recent: ["bad-hex"] } },
    () => {
      window.EyeDropper = class {
        async open() {
          return { sRGBHex: "invalid" };
        }
      };
    },
  );

  await page(
    "popup.html",
    async (p) =>
      p.evaluate(async () => {
        const { click, check, el } = qa;
        fixture.fail.local = true;
        await click("#pick");
        check(fixture.clips[0] === "#AABBCC", "copy despite rejected recent");
        await click("#cbgPick");
        for (const error of ["AbortError", "NotAllowedError"]) {
          fixture.error = error;
          await click("#pick");
          await click("#cbgPick");
        }
        check(el("#status").textContent, "failure feedback");
        await qa.wait(1650);
      }),
    { local: { copyOnPick: "hex" } },
    () => {
      window.EyeDropper = class {
        async open() {
          if (fixture.error) throw new DOMException("denied", fixture.error);
          return { sRGBHex: "#aabbcc" };
        }
      };
    },
  );
  await page(
    "popup.html",
    async (p) =>
      p.evaluate(async () => {
        qa.check(qa.el("#pick").disabled || !qa.el("#noEd").classList.contains("hidden"), "native fallback");
      }),
    {},
    () => {
      delete window.EyeDropper;
    },
  );
}
