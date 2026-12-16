import test from "node:test";
import assert from "node:assert/strict";
import { transfer, consume, purgeTransfers, editCode } from "../sync.js";
test("scans and editor transfers are isolated, single use and expire", async () => {
  const data = {};
  globalThis.chrome = {
    storage: {
      session: {
        set: async (patch) => Object.assign(data, patch),
        get: async () => structuredClone(data),
        remove: async (keys) => {
          for (const key of [keys].flat()) delete data[key];
        },
      },
    },
    runtime: { getURL: (v) => v },
    tabs: {
      create: async ({ url }) => {
        assert.equal(url.includes("fixture"), false);
        assert.deepEqual(await consume(new URL(url, "https://example.test").searchParams.get("ref"), "editor"), {
          data: "fixture",
        });
      },
    },
  };
  const refs = [];
  await Promise.all(
    ["first", "second"].map((v) =>
      transfer("page", v, (key) => {
        refs.push(decodeURIComponent(key));
      }),
    ),
  );
  assert.equal(await consume(refs[1], "image"), undefined);
  assert.equal(await consume(refs[1], "page"), "second");
  assert.deepEqual(await Promise.all([consume(refs[0], "page"), consume(refs[0], "page")]), ["first", undefined]);
  await assert.rejects(
    transfer("page", {}, async () => {
      throw Error();
    }),
  );
  await editCode({ data: "fixture" });
  await transfer("page", 1, () => {});
  Object.values(data)[0].expires = 0;
  await purgeTransfers();
  assert.deepEqual(data, {});
});
