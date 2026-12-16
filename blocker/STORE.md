# Chrome Web Store submission — Blocker

Paste-ready copy for the Web Store developer dashboard. Not shipped in the zip.

---

## Store listing

**Item name**

```
Blocker
```

**Summary** (short description, ≤132 chars)

```
Allow only the sites you choose and block navigation to everything else. One-click on/off, syncable allowlist. Local logs.
```

**Category**

```
Productivity / Tools
```

**Detailed description**

```
Blocker turns your browser into an allowlist: pick the sites you want reachable
and everything else is blocked. Great for focus sessions, kiosks, shared
computers, or keeping yourself on task.

FEATURES
• Choose a host, whole domain or temporary exception before you start.
  A warning badge appears when blocking is incomplete.
• Allow by base domain — allowing example.com allows every subdomain (www, app, …).
  Add the current tab with a button, or type any domain by hand.
• Friendly block page — disallowed sites land on a plain warning with a single
  Go back action — not a cryptic browser error, and no shortcut to disable.
• Unlock PIN — set a PIN when you start blocking; stopping requires it, so it
  can't be turned off on impulse. While blocking, the allowlist and Options lock.
• Master PIN — set an override PIN ahead of time that always stops blocking, in
  case someone locks it with a PIN you don't know.
• Timed sessions — block for a set length (15–120 min) that ends on its own, or
  block until you stop. A live countdown shows the time left.
• Path-scoped sites — allow a whole domain, or just part of it (example.com/exam).
• Bulk add — paste many sites at once (one per line or comma-separated).
• Activity log + export — Options keeps a read-only timeline of session events
  (started/stopped/expired) and blocked sites (host and time), exportable to CSV.
• Custom block-page message — set your own message in Options, or lock one by
  policy on managed machines.
• Sweeps open tabs — turning blocking on also handles tabs you already had open.
• Sync across devices (optional) — roam your allowlist through your own browser
  account. Off by default; whether blocking is on stays per-device.
• Backup & restore — export portable settings to a JSON file and import
  it on another machine. Importing replaces what's on the device.
• Exam-kiosk / managed mode — on machines you manage, an administrator can push a
  locked allowlist and force blocking on via Chrome policy; the student then can't
  edit the list, stop blocking, or open Options. Options can generate the Windows
  policy file straight from your allowlist.
• Asks for access only when you start — not at install.
• Dark and light themes that follow your system preference.

PRIVACY
Blocker keeps blocked hosts, timestamps and session events locally. Use Options → Log to review or clear activity. Backups omit activity and PIN verification data by default. Optional account sync shares only your allowlist through your browser account.
```

---

## Privacy practices

**Single purpose**

```
Blocker blocks navigation to any website that is not on a user-defined allowlist.
```

**Permission justifications**

| Permission | Justification |
|------------|---------------|
| `storage` | Saves the user's allowlist, the blocking on/off state, and theme preference locally so they persist between sessions. Also covers the optional account-synced storage used when the user enables "Sync across devices," which roams only the allowlist via `chrome.storage.sync`. |
| `tabs` | Reads the active tab's URL/title so the user can allow it with one click, and redirects already-open disallowed tabs to the block page when blocking is turned on. |
| `webNavigation` | Observes top-level navigations so a destination that isn't on the allowlist can be intercepted and replaced with the block page (the backstop enforcement layer, and the gate for `data:` URLs). |
| `declarativeNetRequest` | Enforces the allowlist at the network layer: dynamic rules redirect disallowed navigations to the block page before the page loads and block disallowed iframes. This is the primary enforcement layer; no request data is read or sent — the rules are evaluated entirely in-browser. |
| Host permissions (`http://*/*`, `https://*/*`, optional) | The `webNavigation` API only delivers navigation events, and `declarativeNetRequest` `redirect` rules only act, for hosts the extension can access. Declared as an optional permission, requested at runtime only when the user first starts blocking. Not requested at install. |

**Are you using remote code?** No — all code is bundled in the package.

**Data usage** — Explain local URL evaluation, retention of up to 200 blocked hostnames and 500 session events, optional activity and PIN-verifier exports and optional browser-account sync of allowlist entries. Clear activity under Options → Log. No activity is sent to a developer service.

**Privacy policy URL**

```
https://github.com/noeldiaz/chrome-extensions/blob/main/blocker/PRIVACY.md
```

---

## Assets to produce (not text — you create these)

- [ ] **Screenshots** — 1–5 at 1280×800 (or 640×400). Suggested: Control tab with blocking on; the Allowed list; the block page.
- [ ] **Store icon** — 128×128 (already in `icons/icon128.png`).
- [ ] **Small promo tile** — 440×280 (optional, improves placement).
- [ ] **Marquee** — 1400×560 (optional).

## Pre-submit checklist

- [ ] Bump `manifest.json` version if changed since last upload.
- [ ] `npm run lint && npm test` clean.
- [ ] `npm run build:css` then rebuild `blocker.zip` (runtime files only — see README).
- [ ] Confirm the zip excludes `src/`, `node_modules/`, `test/`, `eslint.config.js`,
      `scripts/`, `icons/icon512.png`.
- [ ] Load the zip's contents unpacked once more and smoke-test before uploading.
- [ ] Tag the release: `git tag blocker-v<version> && git push --tags`.
