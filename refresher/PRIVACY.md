# Privacy Policy — Refresher

Updated December 12, 2026

Refresher does **not** collect, transmit, sell, or share any personal data.

## What it stores

Refresher keeps the following information on this device.

- Live tab identifiers and titles in session storage where supported. Inactive interval suggestions are local. They require explicit reconnection and may be forgotten individually. Older profiles can retain inactive target records. Scroll restoration and its site grant stay on this device.
- Your refresh statistics (count and last-refresh time) per tab.
- Your interval and theme (light/dark) preferences.

Reloading a tab contacts the site as a normal page refresh would. Refresher has no developer-operated server, analytics or tracking.

## Sync across devices (optional)

Settings includes an optional **Sync across devices** toggle. It is **off by
default**, which keeps everything on your local device only. When you turn it on,
only your **refresh defaults** — the interval in minutes and seconds — are stored using the browser's built-in account
sync (`chrome.storage.sync`) instead of local storage, so the browser roams them
to your own browser account across the devices where you're signed in. Your
per-tab selections (which tabs are being refreshed) and other transient state
always stay local and are never synced.

This syncing is performed by the browser and tied to your own account — the data
still never goes to the developer, and there is still no analytics, no tracking,
and no network requests made by the extension itself.

## Permissions

- **Scroll preservation** (optional): when you enable it, Refresher runs a small
  script on the refreshed page solely to read and restore the scroll position.
  Refresher keeps a pending scroll position temporarily for the matching reload.
  Enabling the feature requests site access. Turning it off requests removal.
  Review access in browser extension settings if removal fails.

## Contact

Questions: noeldiaz@gmail.com
