// Core of the opt-in cross-device sync shared by every extension. Each
// extension's sync.js calls createSync(SYNC_KEYS) with its own key list; the
// mechanism is identical and lives here:
//
//   - an opt-in flag in chrome.storage.local, so each device decides for itself;
//   - when ON, SYNC_KEYS live in chrome.storage.sync (small config/data only —
//     never large blobs; the sync quota is ~8KB/item, 100KB total), else local;
//   - get/set/remove that target the active area;
//   - migration of SYNC_KEYS between the two areas when the flag is toggled.
//
// See shared/README.md.
const FLAG = "syncEnabled";

// Shared by extension pages and the worker. Only local writers participate,
// so keep the read/modify/write section short and check the affected keys again.
let tail = Promise.resolve();
export function storageLock(task) {
  if (globalThis.navigator?.locks) return navigator.locks.request("settings-write", task);
  const next = tail.then(task);
  tail = next.catch(() => {});
  return next;
}

function preflight(store, patch) {
  const limit = store.QUOTA_BYTES_PER_ITEM;
  if (!limit) return;
  for (const [key, value] of Object.entries(patch)) {
    if (new TextEncoder().encode(key + JSON.stringify(value)).length > limit) {
      throw new Error("QUOTA_BYTES_PER_ITEM");
    }
  }
}

export function createSync(SYNC_KEYS) {
  async function isSyncOn() {
    const { [FLAG]: on = false } = await chrome.storage.local.get({ [FLAG]: false });
    return on;
  }

  // The active storage area: sync when enabled, else local.
  async function area() {
    return (await isSyncOn()) ? chrome.storage.sync : chrome.storage.local;
  }

  // get/set/remove that target the active area. `defaults` works like the native
  // storage API (object of key->default, or an array/string of keys).
  async function syncGet(defaults) {
    return (await area()).get(defaults);
  }
  function syncSet(obj) {
    return storageLock(async () => {
      const store = await area();
      preflight(store, obj);
      await store.set(obj);
    });
  }

  // Callers supply a pure reducer, so a concurrent remote edit can be rebased.
  function syncUpdate(defaults, reduce) {
    return storageLock(async () => {
      const store = await area();
      for (let attempt = 0; attempt < 3; attempt++) {
        const before = await store.get(defaults);
        const patch = await reduce(JSON.parse(JSON.stringify(before)));
        if (!patch) return before;
        preflight(store, patch);
        const latest = await store.get(defaults);
        if (Object.keys(defaults).some(k => JSON.stringify(before[k]) !== JSON.stringify(latest[k]))) continue;
        await store.set(patch);
        return { ...before, ...patch };
      }
      throw new Error("Concurrent storage update");
    });
  }

  function syncRemove(keys) {
    return storageLock(async () => (await area()).remove(keys));
  }

  async function setSyncEnabled(on, review) {
    if (on === await isSyncOn()) return;
    const { local, sync } = chrome.storage;
    const cloud = await sync.get(SYNC_KEYS);
    const device = await local.get(SYNC_KEYS);
    const differences = SYNC_KEYS.filter(k => JSON.stringify(device[k]) !== JSON.stringify(cloud[k]));
    let source = "cloud";
    // A user can leave the dialog open indefinitely. Other writes, including
    // session expiry, must still run. Validate both snapshots under the lock.
    if (review && differences.length && Object.keys(cloud).length) {
      source = await review(on, differences, device, cloud);
      if (!source) return false;
    }
    return storageLock(async () => {
      if (JSON.stringify(await sync.get(SYNC_KEYS)) !== JSON.stringify(cloud) ||
          JSON.stringify(await local.get(SYNC_KEYS)) !== JSON.stringify(device) || on === await isSyncOn()) {
        throw new Error("Settings changed during review. Please try again.");
      }
      if (!on && source === "device") {
        await local.set({ [FLAG]: false });
        return;
      }
      if (!on) {
        // Remove stale values before switching authority. A failure leaves
        // sync active. A retry snapshots the current cloud state again.
        const missing = SYNC_KEYS.filter(key => !(key in cloud));
        if (missing.length) await local.remove(missing);
        await local.set({ ...cloud, [FLAG]: false });
        return;
      }
      if (source === "device" || !Object.keys(cloud).length) {
        const seed = device;
        if (Object.keys(seed).length) {
          preflight(sync, seed);
          await sync.set(seed);
        }
      }
      // Never delete remote values in an attempt to roll back a failed flag
      // write. A retry adopts that copy without seeding over later edits.
      await local.set({ [FLAG]: true });
    });
  }

  return { isSyncOn, syncGet, syncSet, syncUpdate, syncRemove, setSyncEnabled };
}

// Use a native modal so the tab order and Escape work in every options page.
// Show the affected fields without echoing private values into the dialog.
export function chooseSettings(on, keys, device, cloud) {
  return new Promise(resolve => {
    const dialog = document.createElement("dialog");
    dialog.style.cssText = "margin:auto;padding:1rem;border-radius:12px;max-width:min(90vw,30rem);overflow:auto";
    dialog.setAttribute("aria-label", "Review sync conflicts");
    const heading = document.createElement("strong");
    heading.textContent = "Choose settings for " + (on ? "sync" : "this device");
    dialog.append(heading);
    for (const k of keys) {
      const row = document.createElement("p");
      row.textContent = k + " — " + (!(k in device) ? "cloud only" : !(k in cloud) ? "device only" : "different values");
      dialog.append(row);
    }
    const help = document.createElement("p");
    help.textContent = on
      ? "Device uploads local values, replacing matches and keeping cloud-only fields. Cloud uses the existing cloud settings."
      : "Cloud copies cloud settings onto this device. Device keeps the previous local settings. Neither deletes cloud data.";
    dialog.append(help);
    for (const [label, value] of [["Cancel", ""], ["Device", "device"], ["Cloud", "cloud"]]) {
      const button = document.createElement("button");
      button.style.cssText = "margin:8px 8px 0 0;padding:6px;border:1px solid;border-radius:6px";
      button.textContent = label;
      button.onclick = () => dialog.close(value);
      dialog.append(button);
    }
    dialog.onclose = () => { dialog.remove(); resolve(dialog.returnValue); };
    document.body.append(dialog);
    dialog.showModal();
  });
}
