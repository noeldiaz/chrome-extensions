import test from "node:test";
import assert from "node:assert/strict";
import { mergeFavorites } from "../lib.js";

test("favorite cap rejects overflow without eviction, rename or partial import", () => {
  const list = Array.from({ length: 99 }, (_, i) => ({ hex: "#" + i.toString(16).padStart(6, "0"), name: "a" }));
  const full = mergeFavorites(list, [{ hex: "fff" }, { hex: "#FFFFFF" }]);
  assert.equal(full.length, 100);
  assert.deepEqual(mergeFavorites(full, [{ hex: "#000", name: "b" }]), full);
  assert.throws(() => mergeFavorites(full, [{ hex: "#abc" }]), RangeError);
  assert.throws(() => mergeFavorites(full, {}), TypeError);
  assert.throws(() => mergeFavorites(full, [{ hex: "invalid" }]), TypeError);
  assert.equal(full.at(-1).name, "a");
});

test("color edge cases and empty exports", async () => {
  const { rgbToHsv, simulateCvd, gradientCss, exportPalette, apcaContrast } = await import("../lib.js");
  const magenta = { r: 255, g: 0, b: 255 };
  assert.equal(rgbToHsv(magenta).h, 300);
  assert.deepEqual(simulateCvd(magenta, "missing"), magenta);
  const grey = (n) => ({ r: n, g: n, b: n });
  for (const delta of [1, -1]) assert.equal(apcaContrast(grey(120), grey(120 + delta)), 0);
  assert.equal(gradientCss(null), "");
  assert.equal(exportPalette(), "");
});
