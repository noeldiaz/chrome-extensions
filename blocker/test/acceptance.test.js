// Audit acceptance scenarios for activity retention (AUD-010, AUD-011).
import test from "node:test";
import assert from "node:assert/strict";
import { logEvent, logBlocked } from "../audit.js";

test("blocked attempts keep the host only, and a rejected audit write never blocks the caller", async () => {
  const local = {};
  let reject = false;
  globalThis.chrome = {
    storage: {
      local: {
        get: async (d) => structuredClone({ ...d, ...local }),
        set: async (v) => {
          if (reject) throw Error("QUOTA_BYTES");
          Object.assign(local, structuredClone(v));
        },
      },
    },
  };
  await logBlocked("https://a.test/private/path?q=secret#frag");
  assert.equal(local.blockedLog.length, 1);
  assert.equal(local.blockedLog[0].host, "a.test");
  assert.doesNotMatch(JSON.stringify(local.blockedLog), /private|secret|frag/);
  reject = true;
  await assert.doesNotReject(logEvent("stop"));
  assert.equal(local.auditLog, undefined);
});
