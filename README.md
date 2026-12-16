# Chrome Extensions

A monorepo of Chrome extensions. Each subdirectory is a self-contained
Manifest V3 extension with its own manifest, build, version, and tests.

## Layout

```
chrome-extensions/
  refresher/        Periodic tab refresher (MV3)
  screener/         Screenshot capture, annotate, and ticket submit (MV3)
  qrmaker/          QR code for the active tab's URL (MV3)
  picker/           On-screen color picker / eyedropper (MV3)
  blocker/          Allowlist navigation blocker (MV3)
  timer/            Clock, stopwatch, countdowns and saved timer groups (MV3)
  build.mjs         Multi-target packager → dist/<target>/<ext>/
  <next-extension>/
```

The repo boundary is the workspace boundary — new extensions are added as
new subdirectories here, not as separate repos.

## Extensions

| Extension | Description |
|-----------|-------------|
| [refresher](refresher/) | Refresh chosen browser tabs on intervals you control |
| [screener](screener/) | Capture, annotate, and submit screenshots as support tickets |
| [qrmaker](qrmaker/) | Show a scannable QR code for the current tab's URL |
| [picker](picker/) | Pick any on-screen color with the eyedropper; copy HEX/RGB/HSL and more |
| [blocker](blocker/) | Allow only the sites you choose; block navigation to everything else |
| [timer](timer/) | Clock, stopwatch, countdowns and linked groups |

## Repository tests

See [the test guide](tools/qa/README.md) for the Node, Chromium and Python suites, individual extension runs and the strict coverage gate.

## Working in an extension

Each extension is independent. Work from its directory:

```bash
cd refresher
npm install        # one-time
npm run build:css  # compile Tailwind -> popup.css
npm test           # node:test unit tests
npm run lint       # eslint
```

### Load unpacked

1. `npm run build:css` in the extension directory (each extension's compiled CSS is committed, so this is only needed after CSS changes).
2. Open `chrome://extensions`, enable **Developer mode**.
3. **Load unpacked** → select the extension's directory.

### Packaging for other browsers

The source folders are the Chromium build as-is. `build.mjs` emits per-target
folders under `dist/<target>/<ext>/`, applying manifest/permission/feature
differences automatically:

```bash
node build.mjs                 # chrome (default), all extensions
node build.mjs edge            # Edge (Chromium — identical to Chrome)
node build.mjs safari          # Safari (no offscreen/downloads)
node build.mjs firefox         # Firefox (event-page background + gecko id)
node build.mjs all             # every target (chrome + edge + safari + firefox)
node build.mjs firefox screener  # one target, one extension
```

`dist/` is git-ignored. See [SAFARI.md](SAFARI.md) for Safari, Firefox, and Edge details.

## Conventions

- **Manifest V3**, service-worker background, narrow permissions.
- **Tailwind v4** compiled to a committed CSS file (`popup.css`, `app.css`, …) so the extension loads without a build step. CSP forbids remote/inline styles.
- Pure logic lives in a `lib.js`, unit-tested with **`node:test`** (no test-runner dependency). Third-party runtime libs, if any, are vendored locally (e.g. Screener's `vendor/konva.min.js`) — never remote-loaded.
- Per-extension versioning via each `manifest.json`; tag releases prefixed, e.g. `refresher-v0.4.1`, `screener-v0.1.0`.

## Security

Found a vulnerability? Please report it privately — see [SECURITY.md](SECURITY.md)
for how, what's in scope, and the disclosure policy. Each extension's data
handling is described in each extension’s documentation. Timer still needs a reviewed privacy notice.

## Requirements

Node 22+ (for the built-in `node:test` runner) and a Chromium browser. Minimum
Chrome version is per-extension (Refresher 110+, Screener 116+, QRmaker 110+,
Picker 95+, Blocker 110+, Timer 110+). Microsoft Edge (Chromium) runs the same build as
Chrome. Safari and Firefox 121+ are supported via `build.mjs` targets (see
[SAFARI.md](SAFARI.md)).
