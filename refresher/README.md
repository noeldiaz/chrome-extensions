# Refresher

Refresh chosen browser tabs on periodic intervals you control. Manifest V3.

## Features

- **Multiple tabs** — refresh several tabs at once, each on its own interval. One alarm per tab.
- **Smart badge** — live `m:ss` countdown when exactly one tab is active; a tab count when two or more (so the service worker can sleep between refreshes instead of being pinned awake).
- **Scroll preservation** *(opt-in)* — restores scroll position after each reload. Requests host access only when you enable it.
- **Per-tab stats** — refresh count and "last refreshed" time per tab.
- **Skips audible tabs** — won't reload a tab that's playing audio; retries once on transient failure.
- **Survives page navigation** — keeps the target's title current.
- **Sync across devices** *(opt-in)* — a toggle in Options syncs your refresh defaults (interval only) across the devices you're signed in to. Per-tab refresh rules and transient tab state stay local. Off by default.
- **Backup & restore** — export portable settings to a JSON file, or import one to restore them on another machine (Options → Backup & restore). Review differences before confirming. Restoring turns off sync on this device and leaves the account copy intact.
- **Dark / light theme** — slate palette, follows OS preference, manual toggle.

## Permissions

| Permission | Why |
|------------|-----|
| `storage` | Persist targets, intervals, theme; sync refresh defaults across devices when the Sync toggle is on. |
| `alarms` | Schedule periodic refreshes. Refresher offers 30 seconds on Chromium 120+ and 60 seconds on other targets. |
| `tabs` | Reload tabs by id and keep their titles current after navigation. |
| `scripting` | Read/restore scroll position around a reload. |
| `optional_host_permissions` (`http`/`https`) | Requested **only** when scroll preservation is turned on; removal requested when turned off. |

No network requests of its own. State is stored locally via `chrome.storage.local`; with the **Sync across devices** toggle on, the refresh defaults are also held in `chrome.storage.sync` (synced by the browser to your account). Per-tab targets always stay local.

## Develop

```bash
npm install
npm run watch:css   # recompile popup.css on change
npm run lint
npm test
```

Load unpacked from `chrome://extensions` (Developer mode → Load unpacked → this directory).

## Package for distribution

From the repository root with dependencies installed, build and package a clean runtime tree.
The ZIP must open directly to `manifest.json`. Extract into a fresh folder and smoke-test the popup,
settings and background behavior before release.

```bash
node build.mjs chrome refresher &&
  (cd dist/chrome/refresher && zip -qr -FS ../refresher.zip .)
unzip -t dist/chrome/refresher.zip
```

Excludes source/tooling (`src/`, `node_modules/`, `eslint.config.js`, `test/`, `icon.svg`, `icons/icon512.png`).

## Architecture

- `background.js` — service worker (`type: module`): alarms, badge, reload logic, scroll capture/restore, stats.
- `popup.js` — popup UI: target list, countdown ticker, interval controls, theme.
- `options.js` / `options.html` — options page: the **Sync across devices** toggle, About panel, theme.
- `sync.js` — opt-in cross-device sync. A `syncEnabled` flag in `chrome.storage.local` selects the active area (`sync` when on, else `local`) for the refresh defaults (`minutes`, `seconds`); toggling migrates those keys between the two areas. Live targets use session storage where available. Reconnect an interval explicitly on the intended tab after a restart. Scroll access is device-only. Chromium 120 and later offer 30 seconds. Other engines use a conservative 60-second minimum.
- `backup.js` — settings/data export & import: bundles portable `chrome.storage` key into a tagged JSON file and restores it (used by the Options → Backup & restore controls).
- `dialog.js` — minimal promise-based confirm modal (used to confirm a restore before it overwrites current data).
- `lib.js` — pure helpers (formatting, clamping, alarm-name parsing, URL guards), shared by popup/background and unit-tested.
- `i18n.js` / `_locales/` — localization. `_locales/en/messages.json` is the message catalog; `i18n.js`'s `localize()` applies it to each page on load via `data-i18n` / `data-i18n-attr`, and `t()` wraps `chrome.i18n.getMessage` for dynamic strings. Add a locale by dropping in `_locales/<lang>/messages.json`. (Pluralized count strings like the per-tab stats stay English — Chrome i18n has no plural rules.)
- `src/styles.css` → `popup.css` — Tailwind v4 source and compiled output.

Built with vanilla JS (ES modules) and Tailwind v4. No runtime dependencies.

## Edge, Safari & Firefox

A shared `build.mjs` at the repo root emits per-target builds under `dist/<target>/`:

```bash
node ../build.mjs edge refresher      # → dist/edge/refresher
node ../build.mjs safari refresher    # → dist/safari/refresher
node ../build.mjs firefox refresher   # → dist/firefox/refresher
```

See [`../SAFARI.md`](../SAFARI.md) for the full packaging/signing flow. Refresher-specific notes:

- **Edge** — Chromium-based, so it runs the Chrome build unchanged (same MV3 service worker, same APIs); `node ../build.mjs edge refresher` just emits a clean copy for the Edge Add-ons store.
- **Safari** — the countdown badge **text** shows, but the badge **colors** (blue background / white text) may be ignored; Safari styles badges its own way. The color setters are guarded so the text still appears. No build-time change.
- **Firefox** — the background becomes an event page (the build converts `service_worker` → `background.scripts`, keeping `type: module`), so all background listeners must be registered at the top level. They are: `runtime.onMessage`, `alarms.onAlarm`, `tabs.onRemoved`, `tabs.onUpdated`, and `runtime.onStartup`/`onInstalled` are all top-level in `background.js`.
