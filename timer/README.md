# Timer

A clean **clock**, **stopwatch**, and **countdown timer** for Chrome — glanceable in
the toolbar popup, or opened full-screen in a tab.

## Tools

- **Clock** — a large running clock. 24- or 12-hour, optional seconds.
- **Stopwatch** — start / stop / resume, with laps (split + total).
- **Timer** — set H : M : S or tap a preset (5 / 10 / 30 min, 1 hour), then Start.
  Pause, resume, or reset at any time.

The full page also supports up to eight linked countdowns, individual mute and named collections. Alt+T toggles the single countdown when assigned.

All three run in the popup *and* in a full tab, and they stay in sync — start a
timer in the popup, open the tab, and it's the same running timer. State survives
the popup closing.

## Full page & fullscreen

Click the **expand** icon in the popup (or the toolbar action) to open Timer in a
tab. There, **Fullscreen** (or the `F` key) hides every control and shows just the
big readout for the current tool. `Space` starts/stops the stopwatch or timer; `Esc`
leaves fullscreen.

## When a countdown ends

Pick any combination in **Settings**:

- **Sound** — a Chromium offscreen document plays the chime. Other builds need an open, audio-enabled page.
- **Screen flash** — the open window pulses, for muted/glance use (no permission).
- **System notification** — shows even when no Timer window is open (uses the
  `notifications` permission).

> Background alarms can be delayed by browser minimums, throttling and sleep. An open page also checks the deadline. Verify delivery on each supported engine.

## Permissions

- `storage` — remember your settings and the running clock/stopwatch/timer state.
- `alarms` — fire the countdown's end event after the popup is closed.
- `notifications` — the optional end-of-countdown system notification.

- `offscreen` — Chromium background playback.

No host permissions or site scripts. Running rows, lap times and the loaded collection name remain local. With sync enabled, saved collection labels, durations, links, mute choices, quick presets, clock display and alert preferences can roam through browser storage. Notifications may expose labels on the lock screen.

## Develop

```bash
npm install
npm run build:css   # compile Tailwind → popup.css
npm run lint
npm test            # node:test, pure logic in lib.js
```

Load `timer/` unpacked in `chrome://extensions` (Developer mode). Package a release
folder with `node build.mjs chrome timer` from the repository root. Zip the contents of `dist/chrome/timer/` with the manifest at archive root.

Use the reorder handle with Up or Down to move a timer and its chain. A full list rejects snooze without replacing a row. Review [privacy and clearing data](PRIVACY.md) and [listing copy](STORE.md) before distribution.
