// Audit acceptance scenarios that are pure palette logic (AUD-019).
import test from "node:test";
import assert from "node:assert/strict";
import { mergeFavorites } from "../lib.js";

const hex = (i) => "#" + i.toString(16).padStart(6, "0").toUpperCase();
const palette = (n) => Array.from({ length: n }, (_, i) => ({ hex: hex(i), name: "c" + i }));

test("starring at 99, 100 and 101 keeps every prior color and name", () => {
  const at99 = palette(99);
  const at100 = mergeFavorites(at99, [{ hex: "#ABCDEF" }]);
  assert.equal(at100.length, 100);
  assert.deepEqual(at100.slice(1), at99);
  // The 101st is refused outright: nothing evicted, nothing renamed.
  assert.throws(() => mergeFavorites(at100, [{ hex: "#FEDCBA" }]), RangeError);
  assert.equal(at100.length, 100);
  assert.deepEqual(at100.slice(1), at99);
  // Re-starring a saved color is a no-op, even when full.
  assert.deepEqual(mergeFavorites(at100, [{ hex: "#abcdef", name: "other" }]), at100);
});

test("imports into a full palette: duplicates, renames, invalid and oversized", () => {
  const full = palette(100);
  // Duplicates and renamed duplicates add nothing; saved names win.
  const dup = mergeFavorites(full, [{ hex: hex(3), name: "renamed" }, { hex: hex(4).toLowerCase() }]);
  assert.deepEqual(dup, full);
  assert.equal(dup.length - full.length, 0);
  // Invalid entries reject the whole file before any change.
  for (const bad of [{}, [{ hex: "nope" }], [{ hex: "#fff", name: 7 }]]) {
    assert.throws(() => mergeFavorites(full, bad), TypeError);
  }
  // A file that would overflow is refused as a whole, not partially applied.
  assert.throws(() => mergeFavorites(full, [{ hex: hex(5) }, { hex: "#ABCDEF" }]), RangeError);
  // Accepted count equals the actual change on a partly full palette.
  const some = palette(10);
  const merged = mergeFavorites(some, [{ hex: hex(1) }, { hex: "#ABCDEF", name: "new" }, { hex: "#ABCDEF" }]);
  assert.equal(merged.length - some.length, 1);
});

test("JSON export re-imports with every name intact", () => {
  const saved = [...palette(5), { hex: "#123456", name: "" }];
  const exported = JSON.stringify(saved, null, 2); // as exportFavs writes it
  assert.deepEqual(mergeFavorites([], JSON.parse(exported)), saved);
});

// AUD-020: the real per-item sync limit, an 8810-byte palette and a concurrent
// remove (Options) + record (popup) on the same list.
test("an 8810-byte palette is refused under sync without touching saved data", async () => {
  const area = (seed) => ({
    data: seed,
    get: async (q) => structuredClone(Object.fromEntries(Object.entries(q).map(([k, d]) => [k, k in seed ? seed[k] : d]))),
    set: async (patch) => void Object.assign(seed, structuredClone(patch)),
  });
  const local = area({ syncEnabled: true });
  const sync = area({ favorites: [{ hex: "#000000", name: "kept" }], recent: ["#111111", "#222222"] });
  sync.QUOTA_BYTES_PER_ITEM = 8192;
  globalThis.chrome = { storage: { local, sync } };
  const { syncSet, syncUpdate } = await import("../sync.js");
  const name = (n) => "x".repeat(n);
  const big = Array.from({ length: 100 }, (_, i) => ({ hex: hex(i), name: name(56) }));
  const size = (v) => new TextEncoder().encode("favorites" + JSON.stringify(v)).length;
  big[0].name = name(56 + 8810 - size(big));
  assert.equal(size(big), 8810);
  await assert.rejects(syncSet({ favorites: big }), /QUOTA_BYTES_PER_ITEM/);
  assert.deepEqual(sync.data.favorites, [{ hex: "#000000", name: "kept" }]);
  const short = big.map((f) => ({ ...f, name: "" }));
  await syncSet({ favorites: short });
  assert.equal(sync.data.favorites.length, 100);
  await Promise.all([
    syncUpdate({ recent: [] }, ({ recent }) => ({ recent: recent.filter((c) => c !== "#111111") })),
    syncUpdate({ recent: [] }, ({ recent }) => ({ recent: ["#333333", ...recent] })),
  ]);
  assert.deepEqual(sync.data.recent, ["#333333", "#222222"]);
});
