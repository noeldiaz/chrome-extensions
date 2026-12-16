// Opt-in cross-device sync config. The mechanism is shared (sync-core.js); only
// SYNC_KEYS differs. Here the allowlist roams; the per-device `blocking` switch,
// theme, and the flag itself stay local (whether blocking is on is a per-machine
// decision). See shared/README.md.
import { createSync } from "./sync-core.js";

export const SYNC_KEYS = ["allowed"];
export const { isSyncOn, syncGet, syncSet, syncUpdate, syncRemove, setSyncEnabled } = createSync(SYNC_KEYS);

// Check policy inside the write lock, including after a confirmation or rebase.
export async function editAllowed(reduce) {
  let changed = false;
  await syncUpdate({ allowed: [] }, async ({ allowed }) => {
    changed = false;
    const managed = await chrome.storage.managed?.get({ lockAllowlist: false, allowedSites: [], forceBlocking: false });
    const { blocking } = await chrome.storage.local.get({ blocking: false });
    if (managed?.lockAllowlist || managed?.forceBlocking || blocking) return null;
    const next = reduce(allowed, managed?.allowedSites || []);
    if (!next) return null;
    changed = true;
    return { allowed: next };
  });
  return changed;
}
