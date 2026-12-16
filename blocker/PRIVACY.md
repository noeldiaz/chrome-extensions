# Privacy Policy — Blocker

Updated December 12, 2026

Blocker makes local navigation decisions. It sends no activity to a developer service. While enabled it inspects destinations and keeps up to 200 blocked hostnames with times and 500 session events on this device. Session events can include duration and the method used to stop blocking. The blocked-host log excludes paths and query strings. Older records are discarded at the limit. Use Options → Log → Clear log to remove history.

Settings include allowed sites and path rules, blocking state and deadline, a temporary exception, theme, block message and PIN verification data. Session PIN verification ends when the session stops. A master verifier can persist. Ordinary JSON backups exclude logs and PIN material. Opting into the extra export includes activity and the master verifier in readable JSON. CSV exports also expose activity. Protect exported files and remove them separately.

## Sync across devices (optional)

Settings includes an optional **Sync across devices** toggle. It is **off by
default**, which keeps everything on your local device only. When you turn it on,
only your **allowlist** is stored using the browser's built-in account sync
(`chrome.storage.sync`) instead of local storage, so the browser roams it to your
own browser account across the devices where you're signed in. Whether blocking
is currently on always stays local to each device and is never synced.

This syncing is performed by the browser and tied to your own account — the data
still never goes to the developer, and there is still no analytics, no tracking,
and no network requests made by the extension itself.

## Permissions

- **Host access** (`http`/`https`, optional): the `webNavigation` API only
  reports navigations for sites you've granted access to. Blocker requests this
  the first time you start blocking — it's what lets the extension see (and block)
  where you're navigating. Nothing about those pages is stored or transmitted.

## Contact

Questions: noeldiaz@gmail.com
