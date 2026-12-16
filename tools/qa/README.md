# Extension tests

Run from the repository root. Use Node 22, npm and Python 3 with a virtual environment. The test dependencies and browser stay outside the packaged extensions.

```sh
for app in blocker picker qrmaker refresher screener timer
do
  npm ci --prefix "$app"
done
npm ci --prefix tools/qa
tools/qa/node_modules/.bin/playwright-core install chromium
python3 -m venv tools/qa/.venv
. tools/qa/.venv/bin/activate
python3 -m pip install -r tools/qa/requirements.txt
npm --prefix tools/qa run python
npm --prefix tools/qa test
npm --prefix tools/qa run coverage
```

* `python` runs Blocker's icon converter on copies with real and blank artwork, compares the output icons and enforces complete statement and branch coverage.
* `test` runs the JavaScript suite and requires all instrumented lines plus all first-party statements, functions and branches to run. It reports third-party coverage separately and in the total.
* `coverage` runs the same suite and enforces 100% across **all** JavaScript, including bundled libraries. Any missed metric returns a failing status.
* `node tools/qa/run.mjs timer` focuses on one extension. Supply names separated by spaces to combine runs. Shared coverage can be partial in a focused run. Add `--node-only` for fast diagnostics without browser pages.
* Each run replaces `tools/qa/coverage/summary.json` and `details.json`. The summary lists missed source lines per file. Use Istanbul's statement, function and branch maps in the details file to find individual conditions. A failed run can leave partial results. Use a complete run for release decisions.

## Packaged checks

After building, run `node tools/qa/packaged.mjs dist/chrome` from the repository root. You can also pass the directory containing six extracted Chrome packages. This separate test opens unpacked extensions in a disposable offline Chromium profile. It exercises real keyboard events, restores synthetic settings and removes test records from that profile. It does not contribute counters to the instrumented runs.

## Upgrade check

`node tools/qa/upgrade.mjs <app> <old-checkout> <off|on>` loads an older checkout of one extension unpacked (make one with `git worktree add <dir> <ref>`), seeds settings with sync off or on, swaps the current source into the same folder so the ID is kept, and reloads it as an update. It prints the storage diff and fails if a page stays hidden or reports an error. It does not replace signed store upgrades.

## Scope and isolation

The runner inventories JavaScript before execution and includes zero-hit files, build scripts, generators, lint configuration, generated modules and bundled runtime code. It verifies the shared copies byte for byte and groups their counters under the canonical source. Dependency installations, distribution folders, store artwork, test programs and this harness sit outside the application denominator. The Python check measures the repository's only Python utility. JSON, styles, translations, markup and images have no JavaScript counters.

The suite instruments disposable copies with Istanbul. It adds named exports for private unit tests only in that mirror. The jsQR loader test exposes bundled decoder units and their module loader inside a temporary VM for decoder, format and error-correction tests. The tests never set hits or suppress Istanbul branches. Node's test runner exercises logic and workers. Playwright opens real HTML in headless Chromium on locally routed test origins with an English locale fixture. It exercises DOM events, IndexedDB, canvas, media error paths, dialogs, forms and downloads. Browser extensions, account storage, permission prompts, notifications, device streams and network requests use local doubles. Selected timer tests advance delays or invoke callbacks directly.

The tooling tests substitute external processes and work in scratch folders. Run the real packager and exercise unpacked artifacts separately before release. Coverage records code executed for these fixtures. It cannot establish correct behavior on every engine, mixed-version account, live enterprise policy or physical device.

Run `node tools/qa/compatibility.mjs dist` after building all targets with Playwright Firefox and WebKit installed. It opens the packaged pages on local test origins with API doubles and checks startup, conflict cancellation, interval limits and keyboard navigation. These checks do not establish native extension support on minimum versions.

## Real-profile check (QRmaker)

`node build.mjs chrome qrmaker && node tools/qa/qrmaker-profile.mjs` loads the packaged QRmaker in a real Chromium profile: logo removal and default changes reach an open popup, a legacy local preset remaps and survives a browser restart, and two editors save disjoint presets without losing the default. The storage double in `fixture.mjs` keeps insertion order; real Chrome storage returns object keys sorted, so compare stored objects by value, never by `JSON.stringify` order.

