# Browser extensions · production readiness audit

<a id="follow-up"></a>

## Approved follow-up · 2026-12-12

**49 Applied · 0 Skipped · 3 Deferred · 52 findings reviewed · 0 decisions pending**

All 36 follow-up recommendations were approved. Of these, 33 are applied locally and three need technical verification. The other 16 findings were applied at the earlier checkpoint. Work continued at `48bd943` in the existing working tree, preserving the earlier implementation, tests, audit and Refresher edit. The original 600 audit passes and supporting observations remain below. The dated result on each finding supersedes its original tracking label and proposed scope. Checkboxes track exact scenarios, including work that requires a browser lab.

**Hold the combined release.** Nothing was published, deployed or changed on live devices. The following checks remain open and can proceed independently.

| Finding | Remaining verification | Risk |
| --- | --- | --- |
| [AUD-023](#aud-023) · All six | Run clean and upgrade installs at supported minimum versions with signed packages. Repeat on Firefox, native Safari and Edge. | Undetected compatibility or migration failures |

**Rollout order.** Check migrations, interruption, recovery and mixed-version sync in isolated profiles with synthetic records first. Keep the previous build and a verified profile copy. Check the three items above before distributing the affected targets. Test Screener against an authorized staging service that honors the retry key. Confirm physical capture, audio, notifications, assistive technology and delayed worker wake on supported systems. Release each product separately only after its checks pass. Stop on lost data, stale schedules, mismatched images or unintended disclosure. Recover from a tested profile copy without replaying old tab IDs, tokens, captures or submissions.

**Behavior worth reviewing — decided 2026-12-15.**

- Device restore switches sync off after confirmation — kept.
- Optional private backups are plaintext — kept (opt-in, labelled private; no passphrase to lose).
- Legacy synced Screener token — now deleted from the account once sync is on (`screener/sync.js` `dropLegacyToken`).
- HTTPS required even for local ticket endpoints — kept (local Herd sites serve HTTPS).
- Re-enter a token on the device — Options now says so once when the legacy token was removed and this device has none.
- Older Refresher schedules require explicit reconnection — kept (auto-rebinding could reload the wrong tab).
- Failed edits retained in open views can be lost on close — kept (failures are announced with retry; popups cannot block closing).

### Current coverage and package checks

The [test guide](tools/qa/README.md) lists commands, fixtures and exclusions. All 161 Node tests passed together and by suite. The default JavaScript run, browser fixtures, build checks, ESLint and shared-copy checks passed. Blocker’s Python icon converter passed 32/32 statements and 16/16 branches. No other application languages require a test runner here.

| Area | Node tests | Lines | Statements | Functions | Branches |
| --- | ---: | ---: | ---: | ---: | ---: |
| Blocker | 36 | 996/996 | 1175/1175 | 195/195 | 662/662 |
| Picker | 26 | 1062/1062 | 1246/1246 | 229/229 | 424/424 |
| QRmaker | 32 | 1683/1683 | 1947/1947 | 338/338 | 1094/1094 |
| Refresher | 19 | 503/503 | 600/600 | 112/112 | 287/287 |
| Screener | 17 | 1292/1292 | 1480/1480 | 253/253 | 721/721 |
| Timer | 20 | 1810/1810 | 2131/2131 | 322/322 | 1205/1205 |
| Shared | 11 | 306/306 | 376/376 | 90/90 | 253/253 |
| Root build and tools | separate | 154/154 | 171/171 | 18/18 | 73/73 |
| **First-party JavaScript** | **161** | **7806/7806** | **9126/9126** | **1557/1557** | **4719/4719** |
| QRmaker · jsQR | fixtures | 957/957 | 1046/1046 | 131/131 | 367/372 |
| QRmaker · QRCodeStyling | fixtures | 1/1 | 720/1116 | 161/224 | 630/1061 |
| Screener · Konva | fixtures | 3/3 | 1482/3679 | 429/906 | 1125/2871 |
| **All JavaScript** | | **8767/8767** | **12374/14967** | **2278/2818** | **6841/9023** |

**The requested 100% across all bundled code remains unmet.** The final `node tools/qa/run.mjs --strict` run completed all functional checks and failed the vendor coverage threshold. Its per-file coverage summary matched the default run byte for byte. Including libraries, coverage is 100% lines, 82.67% statements, 80.83% functions and 75.81% branches. All misses are inside the three bundled libraries. The two minified files span four executable lines. Added widening-strip decoder fixtures still leave the five unreachable jsQR branches described in the earlier checkpoint. Achieving literal full branch coverage would require changing the code being measured or bypassing the counters. Vendor files and counters were left intact.

A disposable build produced all 24 Chrome, Edge, Safari and Firefox target folders. All 24 ZIPs passed integrity and extracted-file comparisons. Each of the six extracted Chrome extensions opened offline in a temporary profile. The destructive confirmation checks passed, and Screener refused both a closed and an inactive source. All six Safari-target interfaces passed WebKit 27.2 checks with simulated APIs. Firefox startup failed in the test environment even with an explicitly created temporary profile. WebKit page tests do not certify signed Safari extensions.

### Follow-up verification log

The entries below record interim runs. Current totals are in the table above.

- Shared backup and sync review, Blocker, Refresher and Screener are implemented for local testing. Focused Chromium runs passed the Screener, Blocker and Refresher pages. A Blocker quota fixture caught an enforcement interruption from the new status write. Isolating that write restored the sweep and passed the regression. Windows policy, old engines, mixed account sync and server-side deduplication remain unverified.

- Picker and QRmaker passed focused Chromium tests, including manual scanning, name retry, deletion recovery and sensitive history consent. All 24 unpacked target folders built in a disposable tree. All six Chrome packages passed isolated startup and keyboard checks. Timer's reorder test required exiting the simulated fullscreen view before testing focus. The minimal-page fixture exposed a missing status element guard. Both have been corrected for the next run.

- The final settings test interleaved another write and an authority change with an open sync dialog. Both stale choices were rejected and the concurrent write finished. The Timer startup test verified that a rejected status write leaves badge refresh working.

<details>
<summary>Earlier implementation checkpoint and pre-approval recommendations · superseded</summary>

## Earlier implementation · 2026-12-12

**16 Applied · 0 Skipped · 36 Deferred · 0 remaining of 52**

Starting point was main at 48bd9431153995761ac6240919127010c4981f08, one local commit ahead, with untracked CODEX_AUDIT.md and the existing Refresher first-arm edit (background.js blob b6e8be80d27ea380e015420dacb2fb0999bd3648). Only this six-extension repository is in scope. No Fleet server, PHP, Go agent or native client appears in the audit. No live devices, published artifacts, credentials or browser permissions changed.

The original six sections, including source line references, counts, tracking labels and observations, are the historical baseline. Dated results on the original work items supersede those labels. Unchecked scenarios remain unverified as written. A partial fix stays deferred. Paths below are relative to this repository.

### Implementation verification

Local pass completed against all 52 IDs. At this checkpoint 141 extension tests and six shared tests passed with Node 22.23.5. ESLint found no errors and three existing console warnings. Shared copies matched and Git whitespace checks passed. Two scratch builds produced the 24 target folders. All 24 archives passed integrity, extraction and file comparisons. Six unpacked Chrome packages opened in Chrome for Testing 158 using temporary offline profiles. Negative build checks failed as intended for a missing import and absent npm. Test fixtures used synthetic content, local browser storage and stubbed permission, network and device APIs. No actual account sync, hardware capture, live ticket service, managed policy, signed package, upgrade or minimum-engine certification was performed.

**Release remains on hold.** Resolve the privacy, consent, scheduling and recovery decisions below before distributing affected workflows. Re-run the same local gates after any changes, then test migrations from a prior build with synthetic data, including interruption, rollback to an isolated copy and mixed-version sync. Retain the prior build and an independently verified profile copy. Older builds use different session and handoff formats. Do not replay live tab IDs, pending tickets or expired transfers across versions.

### Coverage verification · 2026-12-12

After the implementation pass, all 156 Node tests passed together and separately by suite. Chromium fixture tests, loader checks, shared-copy validation, generators and packaging tests completed. ESLint reported zero errors and three existing console warnings. The Python unittest passed at 32/32 statements and 16/16 branches using coverage.py and Pillow on private copies. This covers the only Python program, Blocker’s icon converter. No Go, PHP, Rust or native source was present.

The [test guide](tools/qa/README.md) describes reproduction and scope. The full JavaScript inventory matched all 95 tracked application, generator, configuration, build and vendor paths. The 22 identical shared copies were compared byte for byte and grouped under four canonical modules, leaving 73 unique measured files. Test harnesses, installed packages, generated distribution trees and static assets are outside the source coverage denominator. HTML, styles and other assets were exercised through pages and packaging.

| Area | Node tests | Lines | Statements | Functions | Branches |
| --- | ---: | ---: | ---: | ---: | ---: |
| Blocker | 35 | 966/966 | 1141/1141 | 189/189 | 634/634 |
| Picker | 26 | 1020/1020 | 1199/1199 | 225/225 | 402/402 |
| QRmaker | 32 | 1644/1644 | 1900/1900 | 333/333 | 1047/1047 |
| Refresher | 18 | 459/459 | 541/541 | 103/103 | 262/262 |
| Screener | 17 | 1239/1239 | 1412/1412 | 248/248 | 684/684 |
| Timer | 20 | 1756/1756 | 2058/2058 | 308/308 | 1170/1170 |
| Shared modules | 8 | 242/242 | 299/299 | 81/81 | 194/194 |
| Root build and tools | separate checks | 154/154 | 171/171 | 18/18 | 73/73 |
| **First-party JavaScript** | **156** | **7480/7480** | **8721/8721** | **1505/1505** | **4466/4466** |
| QRmaker · jsQR | fixture and VM | 957/957 | 1046/1046 | 131/131 | 367/372 |
| QRmaker · QRCodeStyling | fixture and VM | 1/1 | 720/1116 | 161/224 | 630/1061 |
| Screener · Konva | fixture and VM | 3/3 | 1482/3679 | 429/906 | 1125/2871 |
| **All JavaScript** | | **8441/8441** | **11969/14562** | **2226/2766** | **6588/8770** |

**The all-code strict gate remains red.** The final `node tools/qa/run.mjs --strict` completed its tests and exited 1 for vendor coverage. All first-party metrics reached 100%. Including vendors, Istanbul reported 100% lines, 82.19% statements, 80.47% functions and 75.11% branches. The two minified libraries occupy just four executable lines. Their untested internals still count. No vendor sources were changed. The browser tests instrument temporary copies and use test-only exports for private functions. The VM tests exercise alternate loaders, QR decoder internals and damaged inputs. Browser APIs and external services use test doubles in this suite.

All five missed jsQR branches are unreachable with the bundled implementation and normal inputs. At [line 367](qrmaker/vendor/jsqr.js#L367) the options fallback has an initialized object. At [lines 9937–9940](qrmaker/vendor/jsqr.js#L9937) and [9957–9960](qrmaker/vendor/jsqr.js#L9957) an enclosing horizontal run already satisfies the preceding overlap test, so the last two ratio operands at each site cannot execute. QRCodeStyling and Konva also include operations unused by these extensions. Their remaining gaps are enumerated by the local [Istanbul counters](tools/qa/coverage/details.json) and [per-file summary](tools/qa/coverage/summary.json), regenerated on every run and ignored by Git. Keep the vendor-inclusive gate visible. Substituting a custom bundle would change the dependency under test.

During verification, tests caught a partially initialized Screener editor and a second DOM removal triggered by blur. Both were corrected and retested. Timer dropped redundant conditions for clamped durations, tick sizes, valid chains and non-editing row buttons. The original Refresher first-arm behavior was retained with safety checks. The final uninstrumented scratch build again produced 24 directories and all 24 ZIPs passed extraction and comparison. All six extracted Chrome builds passed offline page checks, including the 35 import and deletion checks in tools/qa/packaged.mjs. A repeat packaged run exposed a test navigation race after restore. The harness now waits for the Options reload and passed twice consecutively. The default coverage gate exited successfully with a byte-identical per-file summary to the strict run. No store publication or live migration took place.

### Earlier decision list · all choices now resolved

This table records the recommendations presented before approval. Current dispositions appear directly under the numbered work items.

| IDs | Choice and recommendation | Risk while pending |
| --- | --- | --- |
| 002, 010, 016, 022 | Choose what leaves a device. Default to settings only, require explicit protected export or history for sensitive data, and preview conflicts before changing sync authority. Leave existing records untouched pending a retention decision. | Backups may disclose history or credentials. Remote settings can mask imported values. |
| 003, 007, 008, 040, 041 | Choose Screener's submission and retention rules. Require HTTPS for remote tickets, device-local tokens, a metadata preview and server-supported duplicate protection. Flag partial captures, disclose cleanup on wake and require a separate permission decision for hard expiry. | A report can expose context, duplicate a ticket or omit pixels. Abandoned images can outlive the intended interval. |
| 006, 011, 024, 026 | Choose Blocker's activation and exception workflow. Show degraded or failed enforcement, offer a narrow exception before adding a site, keep blocked edits recoverable and make unused grants manageable. | Users can assume protection or allow broader access than intended. |
| 012, 013, 023, 037, 038 | Choose minimum versions and restart behavior. Verify floors per target, require Chrome 120 for 30-second refresh or show a 60-second fallback, make scroll consent local and offer explicit session rebinding and retry. | Older browsers may delay alarms. Schedules require manual recovery and roaming settings can disagree with local access. |
| 014, 015, 048, 050 | Choose Timer's failure and disclosure policy. Show scheduling and playback limits, warn at capacity without replacing a timer and approve storage, clearing and notification language before distribution. | Users can miss a countdown or snooze, and published privacy claims remain unapproved. |
| 017, 018, 019, 020, 032, 034, 036, 045 | Choose save and recovery controls. Keep drafts with retry, show quota and conflict details, offer explicit Save As for deleted history, require logo remapping on ambiguity and distinguish expired transfers and invalid coordinates. | Failed edits can look saved, work can be lost and a roaming preset can lose its branding. |
| 029, 030, 043, 049 | Approve keyboard access for palette actions, region selection and timer reordering, plus a sampling limits disclosure before access. | Some workflows still require a pointer and sampled colors may be mistaken for exact pixel counts. |

**Technical checks independent of those choices.** AUD-009 needs packaged browser verification of source identity and permission-revocation recovery. AUD-027 needs a disposable Windows policy host to demonstrate effective replacement and rollback. No live policy change is authorized. Other validation still needed includes old-to-new profile migrations, mixed versions, cloud conflicts, real background suspension, hardware capture and sound, assistive technology and signed builds on each supported engine.

</details>

## 1. Executive summary

The numbered sections preserve the original assessment. For current release status, see the [approved follow-up](#follow-up) and the dated results under each work item.

[Per-extension priorities](#decisions-by-extension) · [Feature inventory](#3-current-feature-inventory) · [Work items](#4-prioritized-work-items) · [Rollout order](#5-implementation-sequence) · [Checks and limitations](#6-verification-and-open-questions) · [Pass records](#numbered-pass-records)

**2026-12-12 · Hold the combined release.** Six independent Manifest V3 extensions serve browser users, support reporters, and administrators. Each has a viable local workflow. There are reproducible failures in confirmation, recovery, scheduling and save feedback. Resolve the applicable P1 paths or explicitly withhold those capabilities before distributing each extension. No confirmed incident, store outage or immediate production emergency was established.

**600 of 600 requested substantive passes completed** across six source applications, 100 each. The passes combine source review with isolated checks. Each pass addresses a distinct question within its product. Shared code paths were exercised separately for each consumer. Generated platform folders are outputs of the same six products. Shared root causes have one assignment regardless of how many packages consume them.

**52 unique items** · 49 Open · 3 Candidate. P0 requires credible immediate harm or a demonstrated release emergency. P1 is significant near-term work, P2 is planned improvement, P3 is optional. Candidate items require evidence before implementation.

| Category | P0 | P1 | P2 | P3 | Total |
| --- | --- | --- | --- | --- | --- |
| Compatibility | 0 | 0 | 1 | 0 | 1 |
| Correctness | 0 | 0 | 7 | 0 | 7 |
| Data | 0 | 8 | 6 | 0 | 14 |
| Delivery | 0 | 1 | 3 | 0 | 4 |
| Performance | 0 | 0 | 2 | 2 | 4 |
| Privacy | 0 | 5 | 2 | 0 | 7 |
| Reliability | 0 | 6 | 4 | 0 | 10 |
| UX | 0 | 1 | 4 | 0 | 5 |
| All | 0 | 21 | 29 | 2 | 52 |

### First five assignments

1. **[AUD-001](#aud-001) — Make Cancel safe for keyboard users**. A focused Cancel can authorize replacement across five products. Start with the shared module and a keyboard regression fixture. No backend prerequisite.
2. **[AUD-002](#aud-002) — Make restores recoverable and separate cloud consent**. All five consumers of the shared restore function lost local state under a rejected replacement. Agree on portable fields before changing import behavior.
3. **[AUD-003](#aud-003) — Send only the screenshot context the user approves**. A redacted desktop capture can still carry unrelated browser context. The documented API already makes context optional.
4. **[AUD-004](#aud-004) — Serialize countdown transitions and reject stale completions**. Two simultaneous expiries each notified, yet one row remained running. Establish one state owner before extending alerts.
5. **[AUD-005](#aud-005) — Recheck consent and audio on every reload**. The local first-start change reloads audible tabs, and an existing retry survives Stop. Guard both before shipping the change.

### Decisions by extension

Counts below include applicable shared work and must not be added across products. The First column gives the product-specific starting point. Use the clickable lists below the table for all shared and dedicated items.

| Product | Passes | P1 | P2 | P3 | First | Release decision |
| --- | --- | --- | --- | --- | --- | --- |
| Blocker | 100/100 | 6 | 6 | 0 | [AUD-006](#aud-006) | Hold standalone assurance claims until applied rules and timed sessions reconcile. Verify the independent managed layer with an administrator. |
| Picker | 100/100 | 4 | 5 | 1 | [AUD-019](#aud-019) | Closest to a limited local release. Protect named favorites and make failed writes visible before recommending palette sync. |
| QRmaker | 100/100 | 6 | 8 | 1 | [AUD-016](#aud-016) | Hold history-dependent use and cross-device branding. Minimize retained input and prove save and logo identity first. |
| Refresher | 100/100 | 6 | 5 | 0 | [AUD-005](#aud-005) | Hold the working change. Make Stop, audible protection and schedule identity reliable before enabling immediate refresh. |
| Screener | 100/100 | 7 | 6 | 0 | [AUD-003](#aud-003) | Hold ticket rollout. Minimize shared context, pin destination and prevent duplicate sends. Verify capture identity before promoting long captures. |
| Timer | 100/100 | 3 | 9 | 0 | [AUD-004](#aud-004) | Hold unattended and chained timing. Serialize expiry, acknowledge arming and reject stale snoozes. |

**Blocker** · [AUD-001](#aud-001), [AUD-002](#aud-002), [AUD-006](#aud-006), [AUD-010](#aud-010), [AUD-011](#aud-011), [AUD-021](#aud-021), [AUD-022](#aud-022), [AUD-023](#aud-023), [AUD-024](#aud-024), [AUD-025](#aud-025), [AUD-026](#aud-026), [AUD-027](#aud-027)

**Picker** · [AUD-001](#aud-001), [AUD-002](#aud-002), [AUD-019](#aud-019), [AUD-020](#aud-020), [AUD-022](#aud-022), [AUD-023](#aud-023), [AUD-028](#aud-028), [AUD-029](#aud-029), [AUD-030](#aud-030), [AUD-051](#aud-051)

**QRmaker** · [AUD-001](#aud-001), [AUD-002](#aud-002), [AUD-016](#aud-016), [AUD-017](#aud-017), [AUD-018](#aud-018), [AUD-021](#aud-021), [AUD-022](#aud-022), [AUD-023](#aud-023), [AUD-031](#aud-031), [AUD-032](#aud-032), [AUD-033](#aud-033), [AUD-034](#aud-034), [AUD-035](#aud-035), [AUD-036](#aud-036), [AUD-052](#aud-052)

**Refresher** · [AUD-001](#aud-001), [AUD-002](#aud-002), [AUD-005](#aud-005), [AUD-012](#aud-012), [AUD-013](#aud-013), [AUD-021](#aud-021), [AUD-022](#aud-022), [AUD-023](#aud-023), [AUD-037](#aud-037), [AUD-038](#aud-038), [AUD-039](#aud-039)

**Screener** · [AUD-001](#aud-001), [AUD-002](#aud-002), [AUD-003](#aud-003), [AUD-007](#aud-007), [AUD-008](#aud-008), [AUD-009](#aud-009), [AUD-021](#aud-021), [AUD-022](#aud-022), [AUD-023](#aud-023), [AUD-040](#aud-040), [AUD-041](#aud-041), [AUD-042](#aud-042), [AUD-043](#aud-043)

**Timer** · [AUD-004](#aud-004), [AUD-014](#aud-014), [AUD-015](#aud-015), [AUD-022](#aud-022), [AUD-023](#aud-023), [AUD-044](#aud-044), [AUD-045](#aud-045), [AUD-046](#aud-046), [AUD-047](#aud-047), [AUD-048](#aud-048), [AUD-049](#aud-049), [AUD-050](#aud-050)

Preserve the local-first design, explicit host prompts, limited roaming key sets, offline vendoring, unit-tested pure helpers and canonical shared modules. All 131 tests passed. Browser permission prompts, actual network or notification delivery, device behavior and published versions remain unverified. Passing helper tests and generating 24 folders do not establish runtime readiness.

## 2. Scope and system map

**Baseline.** Repository root `/Users/noel/Code/chrome-extensions`, branch `main` one commit ahead of the locally recorded origin/main, HEAD `48bd9431153995761ac6240919127010c4981f08`. Included the only tracked modification, `refresher/background.js` blob `b6e8be80d27ea380e015420dacb2fb0999bd3648`, adding immediate first activation and statistics. No untracked source or prior root audit at start. No AGENTS.md discovered. Ignored dist, installed modules, screenshots and operator assets were considered separately from shipping source. No Git remote or deployment state was queried.

**Runtime.** Darwin 27.2.0 arm64, Node 22.23.5, npm 10.9.9, Python 3.15.2 for isolated inventory and checks. All installed direct versions matched their locks. Tailwind CSS and CLI 4.3.0, ESLint and @eslint/js 9.39.4, globals 15.15.0. QRmaker bundles jsqr 1.4.0 and qr-code-styling 1.9.2. Screener bundles Konva 10.3.0. Vendored bytes matched installed files. Picker’s generated palette matched its generator. Blocker’s ICANN-only suffix data ships from source, no upstream refresh attempted.

Paths are repository-relative. Unprefixed files in a product row or card belong to its source directory unless explicitly root or shared. The per-product manifests define the following targets and capabilities.

| Root | Version | Chrome floor | Required APIs | Optional hosts | Worker / page |
| --- | --- | --- | --- | --- | --- |
| blocker/ | 0.13.0 | 110 | storage, tabs, webNavigation, alarms, declarativeNetRequest | HTTP and HTTPS | background.js |
| picker/ | 0.13.0 | 95 | storage, activeTab, scripting | none | popup and options only |
| qrmaker/ | 0.11.0 | 110 | activeTab, storage, clipboardWrite, contextMenus, scripting | HTTP and HTTPS | background.js |
| refresher/ | 1.0.1 | 110 | storage, alarms, tabs, scripting | HTTP and HTTPS | background.js |
| screener/ | 0.8.0 | 116 | activeTab, scripting, storage, downloads, offscreen, clipboardWrite | HTTP and HTTPS | background.js |
| timer/ | 0.1.0 | 110 | storage, alarms, notifications, offscreen | none | background.js |

**Trust and operation.** The browser profile owns local settings, alarms, grants and extension contexts. A signed-in browser can propagate selected settings between opted-in profiles. There is no repository account server or cross-extension shared database. The shared source is compiled or copied into separate products. Site DOM, tab metadata, imported files, scanned images, clipboard, screen and camera data cross into extension UI. Output leaves through user-selected downloads, clipboard, navigation, browser sync, and Screener’s operator-configured HTTP service. QRmaker can load remote image content. Refresher causes page requests on reload. SECURITY.md’s network description needs those distinctions.

The service worker or Firefox event page handles asynchronous work where present. Stored deadlines and named alarms carry scheduling state, while intervals and pending promises are volatile. Blocker additionally consults managed policy. QRmaker uses session storage and IndexedDB v2 for logos and history. Screener uses IndexedDB v1 for a transient capture handoff. Timer has no generic backup UI. There is no checked-in ticket service, SQL server, paid job queue, central telemetry or hosted restore process. The backend prompt is a contract proposal. The main recurring costs are browser CPU, memory, storage, reload traffic and any operator-owned ticket service. No production volume, latency or cost figures were available.

**Deployment.** Root build.mjs uses six explicit products, overlays shared/files.json and emits Chrome and Edge packages, Safari inputs with selected APIs removed, and Firefox 121+ event-page builds with stable IDs where appropriate. SAFARI.md describes conversion, signing, store submission and manual checks. No signed native wrappers or separate mobile product were established in tracked source. Existing ignored outputs covered 22 of 24 combinations, with Timer absent from Edge and Firefox. Store state and actual platform minimums were not inferred from these files.

### Coverage matrix

| Area | Status | Evidence and outcome | Remaining boundary |
| --- | --- | --- | --- |
| Product and lifecycle | Reviewed | Six manifests, action/options registration, menus, commands and workers mapped below | Published feature mix unknown |
| Data and recovery | Sampled | Storage transition fakes, failure injection and IDB transaction traces show partial writes and stale references | Real quota, account conflict and upgrade tests |
| Architecture and cleanup | Reviewed | shared/files.json and check-shared match. Consolidate delivery and state authority, preserve generated copies | No removal recommended solely from static reachability |
| Privacy and access | Reviewed | Manifest permissions, prompts, managed overrides, export, remote image and multipart paths | No production identities, grants or server checks |
| Performance and cost | Sampled | Node-count bounds, captured bytes, interval counts and serialized fixture size | Profile live CPU, battery and large images before tuning |
| Reliability and operations | Sampled | Synthetic alarms, rejected writes, fallback build, stale dist comparisons | Actual wake, signing, deployment and rollback |
| Web and API | Sampled | HTML identifiers, accessibility references, injected scripts and fake FormData | Screen reader, zoom, CORS and backend contract |
| Installed clients | Sampled | All 24 generated packages inspected, desktop target changes recorded | Real install, browser upgrades, OS policy and device APIs |
| Tests and delivery | Reviewed | Six helper suites, lint and static dependency resolution. Four manual ZIP recipes incomplete | No tracked end-to-end CI gate |
| Feature opportunities | Reviewed | Safer imports, status recovery, explicit sharing and keyboard alternatives tied to existing failures | Validate choices with users before expanding scope |
| External production | Unverified | No live service or store probes | Owner inventory and staging records needed |
| Other systems | Inapplicable | No tracked server migrations, billing, meeting roles, media conference service or standalone mobile client | Reassess if a backend or wrapper enters scope |

## 3. Current feature inventory

Source-established paths below describe availability in this tree. Local observations are separated in section 6. A packaged path does not prove store availability.

### Blocker

| Actor and workflow | Entry and authority | Behavior, gate and recovery expectation | Related |
| --- | --- | --- | --- |
| Proctor starts and stops blocking | popup.js startBlocking, stopBlocking and pinpad.js | Host grant and PIN setup, timed or manual stop, master override. Session must survive worker sleep and end once. | [AUD-006](#aud-006), [AUD-011](#aud-011), [AUD-024](#aud-024) |
| Browser filters navigation | background.js state, applyDnr, onBeforeNavigate and blocked.js | Managed plus local intent, dynamic redirect and frame block with top-level fallback. Changes should update already open tabs and badge together. | [AUD-006](#aud-006) |
| Admin maintains lists and kiosks | options.js bulkAdd and policySites, schema.json, enterprise/KIOSK.md | Options locked while active. Managed lock filters user entries. REG and JSON exports are operator inputs, not a deployed policy. | [AUD-026](#aud-026), [AUD-027](#aud-027), [AUD-024](#aud-024) |
| Reviewer reads and exports activity | options.js getActivity and logCsv, audit.js logEvent | Local merged history, CSV and confirmed clear outside blocking. Retain only intended records. | [AUD-010](#aud-010), [AUD-025](#aud-025) |
| User manages settings | options.js and sync.js | Local theme, optional browser-account sync of allowed. JSON export and confirmation before import. Failed replacement should leave the old profile recoverable. | [AUD-022](#aud-022), [AUD-001](#aud-001), [AUD-002](#aud-002) |

### Picker

| Actor and workflow | Entry and authority | Behavior, gate and recovery expectation | Related |
| --- | --- | --- | --- |
| Designer samples and copies | popup.js pick, record, values, buildRows | Gesture or native fallback, optional auto-copy on eyedropper. Clipboard denial should leave a reusable value. | [AUD-028](#aud-028), [AUD-020](#aud-020) |
| Designer scans active tab | popup.js switchTab, collectColors, scanPage | Page tab triggers injection, restricted pages show status. No persistent page script. | [AUD-029](#aud-029), [AUD-051](#aud-051) |
| Designer evaluates a color | popup.js updateContrast, renderCvd, renderRamp, renderGradient and renderExport | Contrast against selected background, shade advice, harmonies, developer literals and formatted snippets. Adjustments stay in popup. | [AUD-051](#aud-051), [AUD-030](#aud-030) |
| Designer curates palettes | popup.js importFavs, toggleFav, pushRecent and options.js buildFormatToggles | Named favorites with JSON import/export, 100 favorites, 12 recents, selectable copy formats. Failed saves should preserve previous palette. | [AUD-019](#aud-019), [AUD-020](#aud-020) |
| User manages settings | options.js and sync.js | Local theme, optional browser-account sync of recent, favorites, hexUpper, formats, copyOnPick. JSON export and confirmation before import. Failed replacement should leave the old profile recoverable. | [AUD-022](#aud-022), [AUD-001](#aud-001), [AUD-002](#aud-002) |

### QRmaker

| Actor and workflow | Entry and authority | Behavior, gate and recovery expectation | Related |
| --- | --- | --- | --- |
| Creator generates and shares | popup.js main, rawData and background.js MENUS | Web prefill, manual text or context-menu content. PNG clipboard and file output should match preview. | [AUD-035](#aud-035), [AUD-016](#aud-016) |
| Creator designs cards | editor.js payload, renderCard, applyConfig and geoLocate listener | Wi-Fi, contact, mail, SMS, telephone, coordinates or text. Optional device location, local logos, presets and raster cards. | [AUD-018](#aud-018), [AUD-036](#aud-036), [AUD-034](#aud-034) |
| User decodes or edits | result.js scanSrc, decodeFile, startCamera, showPageScan and scanpage.js | Image, paste, drop, live video or page results. Release tracks on exit and keep results associated with origin. | [AUD-031](#aud-031), [AUD-033](#aud-033), [AUD-032](#aud-032), [AUD-052](#aud-052) |
| User revisits history | history.js render and idb.js addHistory | History and logos in IndexedDB v2 with generated IDs. Reopen, delete and clear. Preserve committed entries on interrupted write. | [AUD-017](#aud-017), [AUD-016](#aud-016) |
| User manages settings | options.js and sync.js | Local theme, optional browser-account sync of presets, defaultPresetId. JSON export and confirmation before import. Failed replacement should leave the old profile recoverable. | [AUD-022](#aud-022), [AUD-001](#aud-001), [AUD-002](#aud-002) |

### Refresher

| Actor and workflow | Entry and authority | Behavior, gate and recovery expectation | Related |
| --- | --- | --- | --- |
| User adds or updates a tab | popup.js addOrUpdate and background.js arm | Presets or custom interval, protected scheme check, immediate first reload in working tree only. Stop should cancel pending work. | [AUD-005](#aud-005), [AUD-012](#aud-012), [AUD-037](#aud-037) |
| Worker maintains refreshes | background.js onAlarm, tryReload, restoreScrollAfterLoad | Periodic bypass-cache request, audible skip, optional scroll injection with host consent, one transient retry. | [AUD-005](#aud-005), [AUD-038](#aud-038) |
| User checks or recovers work | popup.js buildRow, jumpToTab, background.js updateBadge and rehydrate | Time, last request and count, focus or stop. Identity must remain valid across interruption. | [AUD-039](#aud-039), [AUD-013](#aud-013) |
| User manages settings | options.js and sync.js | Local theme, optional browser-account sync of preserveScroll, minutes, seconds. JSON export and confirmation before import. Failed replacement should leave the old profile recoverable. | [AUD-022](#aud-022), [AUD-001](#aud-001), [AUD-002](#aud-002) |

### Screener

| Actor and workflow | Entry and authority | Behavior, gate and recovery expectation | Related |
| --- | --- | --- | --- |
| User captures a page | popup.js capture, background.js handleCapture, captureFullPage | Visible shortcut, region selection, bounded scroll and stitch. Restore original scroll on interruption and avoid mixed frames. | [AUD-009](#aud-009), [AUD-041](#aud-041) |
| User captures a desktop | background.js captureFullScreen and offscreen.js grabFrame | Chrome and Edge feature enabled, picker permission required, no audio. Release tracks on all exits. | [AUD-042](#aud-042), [AUD-003](#aud-003) |
| User annotates and exports | idb.js takeCapture, annotator.js snapshot and toDataURL, editor.js download and copyImage | One-use capture, drawing, redaction, zoom, pins, legend and 60-snapshot undo. Download or clipboard should not need endpoint. | [AUD-040](#aud-040), [AUD-041](#aud-041) |
| Reporter submits a ticket | options.js save, editor.js doSubmit, LARAVEL_BACKEND_PROMPT.md | Configured endpoint and optional bearer, runtime origin grant, multipart form. Keep draft and show honest outcome if interrupted. | [AUD-003](#aud-003), [AUD-007](#aud-007), [AUD-008](#aud-008), [AUD-043](#aud-043) |
| User manages settings | options.js and sync.js | Local theme, optional browser-account sync of endpoint, token. JSON export and confirmation before import. Failed replacement should leave the old profile recoverable. | [AUD-022](#aud-022), [AUD-001](#aud-001), [AUD-002](#aud-002) |

### Timer

| Actor and workflow | Entry and authority | Behavior, gate and recovery expectation | Related |
| --- | --- | --- | --- |
| User checks clock and stopwatch | popup.js and app.js initApp, controllers.js renderClock and renderStopwatch | Compact or full, digital or analog clock, elapsed time and lap splits persist locally through popup close. | [AUD-047](#aud-047), [AUD-050](#aud-050) |
| User manages one countdown | controllers.js tmStart, background.js toggleTimer and endNow | Presets, pause, resume, reset, overtime, badge and Alt+T. Alarm must agree with current run after restart. | [AUD-014](#aud-014), [AUD-004](#aud-004) |
| User manages groups | controllers.js multiStart, multiReorder, loadCollection and background.js endMultiNow | Full page only, up to eight, initially silent, ordered chains and named collections. Concurrent completions must persist together. | [AUD-046](#aud-046), [AUD-045](#aud-045), [AUD-004](#aud-004) |
| Browser signals expiration | background.js playChime, snoozeMulti, offscreen.js and controllers.js fireAlerts | Sound and flash default on, notifications default off. Sound path depends on platform and view lifetime. | [AUD-048](#aud-048), [AUD-015](#aud-015), [AUD-044](#aud-044) |
| Presenter uses fullscreen | controllers.js wireFullscreen and updateWakeLock | Full tab F and Space, visible countdown requests wake lock if supported. Timer continues after denial. | [AUD-049](#aud-049) |
| User manages settings | options.js and sync.js | Local theme, optional browser-account sync of clockStyle, clockFormat, clockSeconds, clockNumerals, clockDate, swHundredths, swTrim, timerStyle, timerNumerals, timerTrim, timerBadge, timerOvertime, timerPresets, alerts, chime, chimeVolume, timerCollections. Settings and named collections only, no full restore. | [AUD-022](#aud-022) |

**Operator workflow.** From the root, tools/check-shared.mjs verifies development copies. build.mjs builds selected targets, transforms manifests and stages files. Installation still needs a separate packaging and store or managed rollout step. Preserve the last known good signed artifact and migration compatibility for rollback. See [AUD-021](#aud-021) and [AUD-023](#aud-023).

## 4. Prioritized work items

Each card is independently assignable at the baseline above. Evidence is established by source unless a local observation or external limit is identified. Fakes show reachable interleavings, not incident rates. Acceptance checks are proposed manual scenarios or new tests, not existing integration coverage. Use synthetic data and isolated profiles. Effort is relative to this repository.

<a id="aud-001"></a>

### AUD-001 — Make Cancel safe for keyboard users

> **2026-12-12 · Applied** — shared/dialog.js and its five copies rely on native Enter and Space activation and focus Cancel. tools/qa/packaged.mjs passed all 35 cases on extracted Chrome 158 builds. Enter and Space on Cancel, Escape and outside clicks caused zero restores in each Options import. Tab then Enter produced exactly one journal and committed the expected setting per product. The same actions preserved or deleted a synthetic Picker recent and QRmaker history as intended. node tools/check-shared.mjs passed. Other engines need release checks.

- **Tracking** — Open · defect · P1 · UX · small effort · frontend and accessibility. High, corroborated by an isolated check. Applies to Blocker, Picker, QRmaker, Refresher, Screener.
- **Source locations** — [shared/dialog.js L59](shared/dialog.js#L59).
- **Evidence** — shared/dialog.js confirmDialog focuses OK and document onKey resolves true for every Enter. In all five copies, synthetic Enter with Cancel focused returned true before native activation. Escape returned false. Options import checks that boolean before replacing local data.
- **Impact and priority** — Keyboard users can approve irreversible overwrites or deletes while explicitly cancelling. Recovery depends on an older backup. No incidence data.
- **Proposed scope** — Use native button activation, keep Escape, Tab trap and focus restoration. Default focus to Cancel on destructive prompts. Regenerate the five consumers via tools/sync-shared.mjs. Keep Timer separate.
- **Dependencies and delivery** — Start independently in shared/dialog.js. Propagate once and smoke-test all five consumers before other destructive workflows. No data migration.
- **Acceptance criteria**
  - [x] Open each Options import with a synthetic backup. Focus Cancel, press Enter and Space separately, verify no restore. Repeat Escape and outside click.
  - [x] Tab to confirm, activate once and check exactly one restore. Repeat a delete in Picker and a history clear in QRmaker. Run node tools/check-shared.mjs from root.

<a id="aud-002"></a>

### AUD-002 — Make restores recoverable and separate cloud consent

**Owner decision · 2026-12-12 · 1 of 36 — Implement.** Make sensitive data optional in backups and let users review cloud conflicts before restoring. Require separate consent for cloud writes.

> **2026-12-12 · Applied** — Approved follow-up 1 of 36. `shared/backup.js`, the five Options import flows and `qrmaker/idb.js` validate and stage a device restore. Review lists sensitive sections and conflicting cloud keys. Confirming switches sync off and leaves the cloud untouched. Blocker logs and master PIN verifier and QRmaker history require explicit export to an unencrypted file. Omitted private sections survive restore. Live sessions and ticket tokens stay out. `tools/storage.test.mjs` exercised interrupted and rejected writes, stale review, recovery, QR transaction aborts and endpoint changes. `tools/qa/packaged.mjs` checked confirmation in all five products. Two-device convergence still needs an account fixture.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

shared/backup.js, five options.js adapters and qrmaker/idb.js now preflight bytes and types, restrict keys, avoid cloud writes and preserve unrelated live state, journal local replacement and recover on Options load. tools/storage.test.mjs passed rejected write, interruption and QR abort simulations. Both-synced restores leave live cloud authoritative. Owner decision needed on portable secrets, logs, history and a separate cloud conflict/restore flow. Until then files can still contain sensitive data and existing cloud settings can mask imported values. Test profile interruption and actual cloud convergence before release.

</details>

- **Tracking** — Open · defect · P1 · Data · large effort · extension storage and state. High, corroborated by an isolated check. Applies to Blocker, Picker, QRmaker, Refresher, Screener.
- **Source locations** — [shared/backup.js L40](shared/backup.js#L40), [shared/backup.js L76](shared/backup.js#L76), [shared/backup.js L107](shared/backup.js#L107), [qrmaker/idb.js L204](qrmaker/idb.js#L204).
- **Evidence** — shared/backup.js buildBackup reads both areas regardless of the flag. parseBackup accepts string schemas and unchecked fields. restoreBackup clears local before set, writes sync even when disabled. All five options.js importFile change handlers describe device replacement in _locales/en/messages.json. Fakes lost every local key on rejected replacement and overwrote remote C while opted out.
- **Impact and priority** — A routine import can hide or destroy unrelated local and account data. File tag, sanitization and confirmation help with mistakes but cannot roll back a partial write. Portable JSON can contain dormant credentials, browsing data and private history.
- **Proposed scope** — Check file.size before reading text, validate version and per-app keys before mutation, apply identical export and import byte limits. Use explicit selected sections, exclude secrets and live sessions by default. Separate cloud restore with consent. Stage a recoverable snapshot, verify commits and unwind failures across areas. For qrmaker/idb.js validate both lists before importAll and preserve omitted stores.
- **Dependencies and delivery** — Land after [AUD-001](#aud-001). Agree on portable key contracts with [AUD-010](#aud-010), [AUD-013](#aud-013) and [AUD-016](#aud-016) owners during design. Keep schema-1 readers, stage one consumer first and preserve the prior snapshot through verification.
- **Acceptance criteria**
  - [x] Run synthetic schema-1 round trips in each Options page with sync off and on. Verify no cloud reads in local-only export, no writes without separate consent, no dormant credentials. Test legacy choices and oversized or malformed sections before any clear.
  - [x] Reject local, sync and QR database writes separately, interrupt after staging and reopen. Original state must be recoverable, with actionable status and no false success. Confirm missing QR sections never erase existing rows.

> **2026-12-15 · Verified** — `tools/storage.test.mjs` runs schema-1 round trips for Picker, Blocker, Refresher, Screener and QRmaker (Timer has no backup): local-only export reads no cloud area, restore never writes sync without separate consent, credentials are never imported, and legacy, oversized (32 MiB) and malformed sections are rejected before any clear. Local quota, interruption after staging and QR transaction aborts each reject with recoverable state (`recoverBackup`) and no false success; a backup with no QR history leaves existing rows alone. `tools/qa/packaged.mjs` opens each Options page from the built package.

<a id="aud-003"></a>

### AUD-003 — Send only the screenshot context the user approves

**Owner decision · 2026-12-12 · 2 of 36 — Implement.** Let users preview the page URL, title and device details and choose which to include before submitting a ticket. Omit unselected details and update the privacy disclosures.

> **2026-12-12 · Applied** — Approved follow-up 2 of 36. `screener/editor.html` and `editor.js` preview the destination, URL without query or fragment, original page title and device details. The latter three fields default off. Desktop captures omit page context. The upload filename contains no capture time. `screener/PRIVACY.md` and `STORE.md` describe submission. `tools/qa/screener.mjs` inspected multipart bodies, URL preview, opt-in, blank defaults and local copy and download. The user should review the path and the screenshot itself.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

screener/background.js no longer attaches the active tab to a desktop capture and editor.js strips legacy desktop details. Chrome 158 synthetic fullscreen edit, fake grant and POST passed with blank default and no source fields. Owner to choose page URL, title and device metadata opt-in preview and update privacy disclosures. Page submissions still include potentially sensitive details.

</details>

- **Tracking** — Open · defect · P1 · Privacy · medium effort · privacy and client engineering. High, corroborated by an isolated check. Applies to Screener.
- **Source locations** — [screener/background.js L19](screener/background.js#L19), [screener/editor.js L194](screener/editor.js#L194), [screener/PRIVACY.md L23](screener/PRIVACY.md#L23).
- **Evidence** — screener/popup.js capture passes tab details even for fullscreen. background.js finalizeCapture retains them. editor.js doSubmit sends page_url and meta including original title, UA, screen dimensions and DPR despite title edits. Synthetic fullscreen FormData confirmed these keys. PRIVACY.md describes fewer fields and root SECURITY.md denies network use.
- **Impact and priority** — Anyone submitting a ticket can include private query strings or unrelated tab context despite editing the image and title. Explicit Submit and an operator-selected endpoint limit exposure. Sent information may be irretrievable.
- **Proposed scope** — Omit page fields for desktop capture, remove unnecessary device details and default to a minimal payload. Offer explicit preview and opt-in for sanitized context. Never silently restore original title. Align docs, STORE.md and optional fields in LARAVEL_BACKEND_PROMPT.md.
- **Dependencies and delivery** — Independent of server changes if optional fields remain optional. Coordinate editor.js with [AUD-007](#aud-007) and [AUD-008](#aud-008). Disable optional metadata if compatibility is unclear.
- **Acceptance criteria**
  - [x] Capture a synthetic window unrelated to the active tab, edit title and submit to a fake fetch. Expect only approved fields, no original tab details in defaults or request.
  - [x] For a page with dummy query and fragment, check opt-in preview equals submitted values. Verify copy and download stay local and never call endpoint.

<a id="aud-004"></a>

### AUD-004 — Serialize countdown transitions and reject stale completions

> **2026-12-12 · Applied** — timer/background.js serializes commits, page messages, alarm wakes, shortcuts and snoozes. controllers.js supplies expected rows and deadlines. test/transitions.test.js passed simultaneous ends, duplicate delivery, stale mutation rejection, muted handoff and startup replay. Stale pages reload state and must retry their own edit. Chrome 158 start and pause worked with actual alarms.

- **Tracking** — Open · defect · P1 · Data · large effort · extension storage and state. High, corroborated by an isolated check. Applies to Timer.
- **Source locations** — [timer/background.js L115](timer/background.js#L115), [timer/background.js L263](timer/background.js#L263), [timer/controllers.js L1654](timer/controllers.js#L1654).
- **Evidence** — timer/background.js endMultiNow locks by ID yet replaces timers from a snapshot. Simultaneous fake ends 0 and 1 notified both but left 0 running. endNow accepted timer:ended against a future deadline. controllers.js tick sends no expected deadline. Startup rechecks overdue rows.
- **Impact and priority** — Parallel timers can repeat or miss state transitions and a delayed signal can end a replacement countdown. Subsequent alerts cannot be recalled. Per-ID locks help only with duplicates for one row.
- **Proposed scope** — Route transitions from both views, commands and alarms through one serialized owner. Carry generation and expected deadline, validate due state, commit latest list and chain once before effects. Preserve idle-neighbor and mute rules. Migrate live rows without restarting duration.
- **Dependencies and delivery** — First Timer change. Keep a versioned reader of existing tm and timers. Validate replay in a disposable profile before upgrading active users.
- **Acceptance criteria**
  - [x] Finish two timers concurrently from both page and alarms, replay and reopen. Both ended once, one eligible notification per row, muted chain activates next idle row once.
  - [x] Restart, pause or remove while an old end arrives. No early finish or resurrection, unrelated edits retained. Repeat after worker restart.

> **2026-12-15 · Verified** — `timer/test/transitions.test.js` ("worker handles competing ends, stale pages, scheduling rejection and snooze replay") restarts, pauses and removes rows while an old end arrives: no early finish or resurrection, unrelated rows kept, and the same holds after a fresh worker import (startup replay). `tools/qa/timer.mjs` covers "stale", "same deadline" and "single expiry".

<a id="aud-005"></a>

### AUD-005 — Recheck consent and audio on every reload

> **2026-12-12 · Applied** — refresher/background.js unifies initial, scheduled and retry eligibility and checks generation, audio, navigation and restricted URLs. test/worker.test.js passed quiet and audible activations, interval change, stop, rearm, new audio and single retry with synthetic alarms. Real scroll grant untested.

- **Tracking** — Open · defect · P1 · Reliability · medium effort · browser lifecycle and QA. High, corroborated by an isolated check. Applies to Refresher.
- **Source locations** — [refresher/background.js L72](refresher/background.js#L72), [refresher/background.js L175](refresher/background.js#L175), [refresher/background.js L221](refresher/background.js#L221).
- **Evidence** — refresher/background.js arm firstArm calls tryReload directly in the working change. Only onAlarm checks audible. Its 5s retry skips membership, sound and scroll checks. Worker fake counted a reload on audible first arm and another after disarm, contradicting STORE.md. Re-arm alone did not repeat it.
- **Impact and priority** — A call or edit can be interrupted on first activation or after Stop. A stats check after reload cannot undo that. Existing alarms skip audible tabs.
- **Proposed scope** — Route all attempts through one eligibility check, bind them to schedule generation and tab, invalidate pending work on stop or change. Preserve intentional immediate refresh on eligible first start, document it. Recheck current URL, audio and scroll grant before reload.
- **Dependencies and delivery** — First Refresher change. Preserve the current uncommitted first-arm intent. Disable immediate attempts if a regression appears, never revert to unguarded retries.
- **Acceptance criteria**
  - [x] Arm an audible tab, wait a cycle, then silence it. Verify no earlier reload and one next eligible reload. Quiet first arm reloads once and interval edit does not.
  - [x] Reject one reload then stop, rearm or start audio within five seconds. No stale retry. An unchanged eligible tab retries once with its scroll preference.

> **2026-12-15 · Verified** — `refresher/test/worker.test.js` ("worker serializes schedules, rechecks audio and invalidates delayed retries") rejects a reload, then stops, rearms or starts audio inside the retry window: no stale retry fires, and an unchanged eligible tab retries exactly once with its scroll preference.

<a id="aud-006"></a>

### AUD-006 — Show actual enforcement and reconcile policy changes

> **2026-12-12 · Applied** — Approved follow-up 3 of 36. `blocker/background.js` reconciles rules on policy, access and storage changes and retains working rules if replacement fails. `blocker/popup.js` offers retry and the badge signals degraded status. A rejected status write no longer aborts enforcement. `blocker/test/state.test.js` and `tools/qa/blocker.mjs` covered rejection, recovery, authority change, quota and locked edits. Check real managed access on each target.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

blocker/background.js serializes reconciliation, compares rule sets, preserves previous rules on rejected replacement, reacts to grant and authority changes, retries twice and withholds ON when unhealthy. test/state.test.js passed authority change, rejected replacement, recovery and cleanup. Owner to approve explicit degraded UI. Prior rules or fallback may still differ from policy. Check managed profiles and grant revocation on packaged engines. The subsequent browser tests in tools/qa/blocker.mjs also confirmed a stale row cannot remove entries after a management lock.

</details>

- **Tracking** — Open · defect · P1 · Reliability · large effort · browser lifecycle and QA. High, corroborated by an isolated check. Applies to Blocker.
- **Source locations** — [blocker/background.js L56](blocker/background.js#L56), [blocker/background.js L167](blocker/background.js#L167).
- **Evidence** — blocker/background.js applyDnr silently returns on read error and attempts to remove existing rules after rejected replacement. In the worker fake rejection left zero rules with blocking true. onChanged omits syncEnabled, switching lists left the old condition until startup. setBadge reflects intent. webNavigation covers top frames only.
- **Impact and priority** — Standalone users and operators can trust an ON indicator during degraded coverage or remain filtered after stopping. Native enterprise policy is independent and remains mandatory for kiosks. No live policy failure inferred.
- **Proposed scope** — Serialize reconciliation for policy, flag, permission and activation changes. Compare installed rules with latest state, preserve known-good compatible coverage where safe, retry with bounds and report degraded or stale state through popup and badge. Reconcile open tabs only under current effective policy.
- **Dependencies and delivery** — First Blocker worker change. Coordinate session revision with [AUD-011](#aud-011). Use a pilot policy profile and retain independent managed policy during rollback.
- **Acceptance criteria**
  - [x] Use fake rule store with two distinct lists. Toggle authority, force and revoke grants, overlap edits then restart. Assert latest rules and badge agree, including frame coverage and disable cleanup.
  - [x] Reject get and update separately. Show actionable degraded state, retry after recovery, avoid claiming healthy coverage or leaving silent stale rules. Verify managed policy separately.

> **2026-12-15 · Verified** — `blocker/test/state.test.js` drives the real worker against a fake rule store with two lists: authority toggles, a temporary rule, a rejected update keeping the working rules with badge "!", recovery on the next wake, and disable cleanup to zero rules; `lib.test.js` proves every rule set includes the iframe block. `tools/qa/blocker.mjs` shows the actionable degraded state and retry ("degraded state"). Effective managed policy was verified in a Windows 11 / Chrome 159 VM under AUD-027.

<a id="aud-007"></a>

### AUD-007 — Bind ticket consent to a verified secure destination

> **2026-12-12 · Applied** — Approved follow-up 4 of 36. `screener/lib.js`, `manifest.json`, `sync.js`, `options.js`, `editor.js` and `shared/backup.js` require HTTPS even on loopback, display the origin, reject redirects and bind a local token to the configured endpoint. An old synced token is ignored and stays in the account. Re-enter it locally if required. `tools/qa/screener.mjs` and `tools/storage.test.mjs` covered HTTP rejection, changed credentials, interrupted permission, import and a synthetic HTTPS request. No real host grants were changed.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

Editor binds a modal to a settings revision, compares the active pair again before sending and rejects redirects. Chrome fake permission delay with changed token produced zero posts. Owner to approve HTTPS-only migration, local-only credential storage and review UI. Existing HTTP endpoints and synced credentials remain a risk. Test old configurations before rollout.

</details>

- **Tracking** — Open · risk · P1 · Privacy · medium effort · privacy and client engineering. Medium, deployment or timing determines the realized impact. Applies to Screener.
- **Source locations** — [screener/options.js L37](screener/options.js#L37), [screener/editor.js L228](screener/editor.js#L228), [screener/editor.js L302](screener/editor.js#L302).
- **Evidence** — screener/options.js save accepts HTTP before isInsecure warns only for certain token cases. editor.js doSubmit obtains permission then uses mutable settings after image processing. onChanged updates individual values and misses flag-only switches. No endpoint preview in editor.html.
- **Impact and priority** — Ticket users may send an image or bearer credential over an insecure or stale connection. User setup and host grant reduce likelihood. No actual disclosure observed.
- **Proposed scope** — Require HTTPS at save, import and submission with a deliberate development policy for loopback. Re-read the active endpoint and token as one pair, display origin, invalidate pending approval on change and prevent redirects outside the approved destination. Avoid credential logging.
- **Dependencies and delivery** — Agree on permitted development endpoints. Coordinate [AUD-003](#aud-003) and [AUD-022](#aud-022). Require reapproval for legacy insecure settings and never expose tokens in diagnostics.
- **Acceptance criteria**
  - [x] Use fake permission and fetch adapters. Reject remote HTTP, malformed URLs and unexpected redirects without delivering payload. A valid HTTPS origin receives the approved synthetic pair once.
  - [x] Change sync authority or endpoint during permission and encoding. Require renewed review. Denial and rejection show recoverable status, with no submission.

> **2026-12-15 · Verified** — `tools/qa/screener.mjs` with fake permission and fetch: remote HTTP, malformed URLs and redirects are refused before any payload ("failed destination", "protected"), and a valid HTTPS origin gets the approved pair once; an endpoint or authority change during review needs renewed review ("endpoint binding", "local token"); denial and rejection show recoverable status with no submission ("revocation surfaced", "reported error"). `tools/storage.test.mjs` covers import refusing HTTP and never rebinding credentials.

<a id="aud-008"></a>

### AUD-008 — Deduplicate ticket submissions and preserve uncertain outcomes

> **2026-12-12 · Applied** — Approved follow-up 5 of 36. `screener/editor.js` bounds requests, blocks concurrent sends, retains text on uncertain outcomes and warns before a manual retry. Unchanged retries in the same editor reuse an Idempotency-Key tied to the rendered image and form. `tools/qa/screener.mjs` checked duplicate actions, timeout, empty responses and a simulated commit followed by disconnection and retry. The fake service counted one ticket. `screener/LARAVEL_BACKEND_PROMPT.md` describes the contract. A deployed service must honor the key for deduplication. No server is included here.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

editor.js guards Enter and clicks before permission, snapshots text and bounds POST to 30 seconds. Chrome delayed fake grant and repeated Enter produced one successful 204 request. No automatic retry. Lost responses can still cause duplicates on manual retry. Owner to approve uncertain outcome wording and endpoint idempotency contract. Test disconnect after commit with compatible fake server. tools/qa/screener.mjs exercised local rejection, timeout, HTTP failures, duplicate attempts and successful empty responses.

</details>

- **Tracking** — Open · defect · P1 · Reliability · medium effort · browser lifecycle and QA. High, corroborated by an isolated check. Applies to Screener.
- **Source locations** — [screener/editor.js L194](screener/editor.js#L194), [screener/editor.js L332](screener/editor.js#L332).
- **Evidence** — screener/editor.js doSubmit disables the button after permission but title Enter calls it directly. Two simultaneous calls yielded two fake POSTs. closeSubmit hides without cancelling. No timeout or replay identity.
- **Impact and priority** — A double activation or retry after ambiguous completion can create duplicate tickets and images. Actual backend deduplication unknown. Manual cleanup may require support.
- **Proposed scope** — Acquire an in-flight lock before the first await across mouse and keyboard, release on all failures. Add a bounded wait and explicit uncertain state. Negotiate an idempotency key with endpoint owners before automatic retries. Preserve drafts and distinguish dismiss from cancel.
- **Dependencies and delivery** — After [AUD-007](#aud-007) establishes the send boundary. Legacy server support is required. Keep retries manual until backend contract is confirmed.
- **Acceptance criteria**
  - [x] Delay permission, press Enter and click repeatedly. One POST only. Reject permission, simulate 4xx and successful empty response, verify correct status and retry availability.
  - [x] Simulate commit followed by disconnect. Preserve draft and stable operation reference. With compatible fake backend retry produces a single ticket. No blind retry for legacy endpoints.

> **2026-12-15 · Verified** — `tools/qa/screener.mjs`: delayed permission with repeated Enter and clicks sends one POST ("duplicate send", "no stale sends"); rejected permission, 4xx, empty success, timeout and a lost response each show the right status, keep the draft and allow retry ("retained draft", "lost response", "timeout"), and a retry after commit creates one ticket ("one committed ticket after retry").

<a id="aud-009"></a>

### AUD-009 — Abort page capture when its source changes

> **2026-12-12 · Deferred** — Approved follow-up 6 of 36. `screener/background.js` checks the source before and after capture steps. `screener/test/worker.test.js` and `tools/qa/screener.mjs` exercised tab switches, navigation, two windows, simulated revocation and retry. `tools/qa/packaged.mjs` confirmed real inactive and closed tabs in an offline Chrome profile return failure without opening the editor. The harness cannot establish document identity across a real navigation or withdrawal of an active-tab grant during a shot. Pixels could be attributed to the wrong source. Before release, use disposable signed or unpacked profiles on supported engines to switch documents and revoke access mid-capture, then verify rejection, cleanup and recovery. Technical validation only.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

screener/background.js serializes per window, checks source around shots and observes tab activation, navigation and removal. test/worker.test.js and tools/qa/screener.mjs passed synthetic switches during measurement, selection and the last tile, skipped cleanup after observed navigation, simultaneous windows, forwarding a supplied revocation error and successful retry. Browser-specific document identity and useful wording from actual permission revocations remain unverified. A change between browser calls can still misattribute pixels. Exercise real packaged engines before release. No owner decision for verification.

</details>

- **Tracking** — Open · risk · P1 · Privacy · medium effort · privacy and client engineering. Medium, deployment or timing determines the realized impact. Applies to Screener.
- **Source locations** — [screener/background.js L263](screener/background.js#L263), [screener/background.js L275](screener/background.js#L275).
- **Evidence** — screener/background.js captureSelection and captureFullPage inject by tab ID but captureVisibleTab uses window ID after waits. finalizeCapture attributes pixels to initial tab. No activation or document-change guard. Browser access checks may reject some changed targets. See [Chrome tab identity and capture semantics](https://developer.chrome.com/docs/extensions/reference/api/tabs).
- **Impact and priority** — Changing tabs or navigating during a long capture can invalidate results or mix contexts when capture remains permitted. No cross-tab read observed on hardware. Editor review limits onward sharing.
- **Proposed scope** — Bind each job to a tab and document, abort on change, verify before and after each shot, discard mismatched frames, restore page state only in original document. Serialize competing captures per window.
- **Dependencies and delivery** — Start independently in background.js. Coordinate job ownership with [AUD-041](#aud-041) and [AUD-042](#aud-042). Fall back to explicit recapture on uncertain identity.
- **Acceptance criteria**
  - [x] With fake permitted tabs switch between measurement and shot, during selection and during the last tile. Discard job, no editor with mixed pixels, no cleanup applied to a new document.
  - [x] Stable page and separate windows still capture correctly. Repeat with permission revoked and ensure clear retry message.

> **2026-12-15 · Verified** — Chrome 159, Windows 11 VM, unpacked build, real activeTab grants. Navigation, tab switch and tab close mid-capture each abort with no editor and no cleanup on the new document; a retry succeeds. Fixed on the way: full-page capture failed outright on a 2× display (pixel budget, now truncates); a finished capture opened its editor in the focused window and aborted that window's capture (now opens beside its source); aborts showed raw browser errors (now "The page changed during capture. Go back to the page and try again.").

<a id="aud-010"></a>

### AUD-010 — Disclose retained hosts and protect exported activity

> **2026-12-12 · Applied** — Approved follow-up 7 of 36. `blocker/PRIVACY.md`, `STORE.md`, `blocker/enterprise/KIOSK.md` and the popup describe local retention and access. The caps are 200 blocked attempts and 500 activity events. Options provides clearing controls. Cancelled PIN setup explains where to remove site access. `shared/backup.js` excludes logs and the master verifier by default. `blocker/test/state.test.js`, `tools/storage.test.mjs` and the popup fixtures verified host scope, bounds, sensitive export and cancellation paths. Treat opt-in files as private plaintext.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

blocker/enterprise/KIOSK.md records local caps, host scope, export sensitivity and limitations. Log fixture confirmed host-only records and caps. Live session PIN is excluded from backup but master verifier and logs remain portable. Owner to approve privacy notice, default exclusions, optional protected export and access cleanup after cancellation. Files can expose activity until then.

</details>

- **Tracking** — Open · defect · P1 · Privacy · medium effort · privacy and client engineering. High, direct source path with explicit trigger. Applies to Blocker.
- **Source locations** — [blocker/PRIVACY.md L20](blocker/PRIVACY.md#L20), [blocker/background.js L86](blocker/background.js#L86), [blocker/options.js L288](blocker/options.js#L288), [blocker/audit.js L11](blocker/audit.js#L11).
- **Evidence** — blocker/PRIVACY.md denies navigation logging. background.js logBlocked stores host and timestamp up to 200, audit.js logEvent holds 500 events. options.js getActivity/logCsv and shared/backup.js export data. pin.js uses a fixed prefix digest and local master settings also enter full backups. README explains activity.
- **Impact and priority** — Visitors and proctors lack consistent notice about browsing history on disk and downloadable files. Logs omit full paths and normal sync only carries allowed entries. Copies outside the profile cannot be recalled.
- **Proposed scope** — Correct privacy and store copy, show retention and clear controls before collection, decide whether logging is required per deployment. Exclude PIN material and logs from default backups. Explain CSV scope, retention and local grant cleanup including abandoned setup.
- **Dependencies and delivery** — Review retention with the deployment owner alongside [AUD-002](#aud-002). Offer existing users a clear action for old logs. Keep required managed records under agreed policy.
- **Acceptance criteria**
  - [x] Block synthetic paths at one host and review stored fields and notice. Confirm no path in attempts, clear both logs, verify normal sync and default backup exclude personal activity and PIN state.
  - [x] Check the 200 and 500 boundaries and opt-in CSV contents, cancel setup after grant and verify unnecessary access is removed or visibly manageable.

> **2026-12-15 · Verified** — `blocker/test/acceptance.test.js` proves a blocked attempt stores the host only (no path, query or fragment). `state.test.js` holds the 200-attempt and 500-event caps and clears both logs atomically; `tools/storage.test.mjs` proves sync and default backup exclude activity and PIN state; `tools/qa/blocker.mjs` covers the opt-in CSV ("policy files and activity export"), clearing ("both logs cleared") and cancelled setup explaining where to remove access ("cancel").

<a id="aud-011"></a>

### AUD-011 — Commit timed sessions together and validate expiration

> **2026-12-12 · Applied** — Approved follow-up 8 of 36. `blocker/popup.js` pre-arms and checks expiry before committing session details together and offers retry for an unconfirmed activation. `blocker/background.js` checks the deadline under the settings lock and clears the session before logging. `blocker/test/state.test.js` and `tools/qa/blocker.mjs` covered early and repeated alarms, a missing alarm, rejected writes and timed activation. Real suspension remains a release check.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

Popup pre-arms timed expiry, commits session ID, PIN and deadline together and verifies session before stop. Worker checks current deadline under lock and logs after clearing. test/state.test.js passed early, due and repeated alarms. Owner to approve activation failure wording. Failed alarm or store currently leaves activation unconfirmed. Test forced policy, interrupted start and rejected logging in package.

</details>

- **Tracking** — Open · defect · P1 · Reliability · medium effort · browser lifecycle and QA. High, corroborated by an isolated check. Applies to Blocker.
- **Source locations** — [blocker/popup.js L223](blocker/popup.js#L223), [blocker/background.js L142](blocker/background.js#L142), [blocker/background.js L160](blocker/background.js#L160).
- **Evidence** — blocker/popup.js startBlocking stores blocking and PIN before blockUntil. background.js endSession logs before disabling and onAlarm checks only blockExpiry name. Future-deadline fixture accepted stale expiry and stopped the active local session.
- **Impact and priority** — An interrupted start can leave an indefinite local lock. An old alarm can end a later session early. PIN stop and startup reconciliation mitigate some failures.
- **Proposed scope** — Persist one session revision with explicit deadline or no expiry, confirm arming, guard alarm delivery against current revision and time. Make log failure nonblocking for transitions and reconcile on wake. Keep policy force authoritative.
- **Dependencies and delivery** — Build on [AUD-006](#aud-006). Map legacy blocking, deadline and PIN fields together on upgrade. Preserve a tested local recovery path during rollout.
- **Acceptance criteria**
  - [x] Start timed and untimed sessions, interrupt after each store call and wake again. Recover the intended deadline or visibly refuse activation.
  - [x] Deliver early, duplicate and stale expiry events. Only current due session ends once. Reject audit write and confirm stop still works while managed force remains effective.

> **2026-12-15 · Verified** — `tools/qa/blocker.mjs` interrupts timed and untimed starts ("activation error", "timed start") and either recovers the deadline or refuses visibly; `state.test.js` delivers early, duplicate and stale expiry alarms and ends the session exactly once, recreating a missing alarm; `blocker/test/acceptance.test.js` proves a rejected audit write resolves, so stop still completes, and "forced" keeps managed force effective.

<a id="aud-012"></a>

### AUD-012 — Serialize target updates and reconcile alarm failures

> **2026-12-12 · Applied** — Approved follow-up 9 of 36. `refresher/background.js` serializes target changes, verifies creation and compensates a failed write. `popup.js` shows an unconfirmed schedule and retry for failed starts or stops. Failed focus preserves the schedule. `refresher/test/worker.test.js` and `tools/qa/refresher.mjs` covered concurrent changes, rejected creation, storage and messaging failures and recovery. Reopen the popup to check actual state after a lost response.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

Worker queue serializes all target writes, verifies creation and compensates failed storage. popup.js validates before saving, checks replies and preserves schedules on focus failure. Worker regression passed simultaneous starts, stats/title and rejected creation/write. Repeated API outages and lost acknowledgements can leave ambiguous status. Owner approval needed for specific error and retry wording. Test popup disconnection and recovery in package.

</details>

- **Tracking** — Open · defect · P1 · Data · large effort · extension storage and state. High, corroborated by an isolated check. Applies to Refresher.
- **Source locations** — [refresher/background.js L16](refresher/background.js#L16), [refresher/background.js L235](refresher/background.js#L235), [refresher/popup.js L194](refresher/popup.js#L194).
- **Evidence** — refresher/background.js arm, bumpStats, removeTarget and tabs.onUpdated replace whole snapshots. Fake parallel starts left only ID 4 recorded with alarms 3 and 4. Rejected alarms.create left an armed-looking row. popup.js addOrUpdate and stopTarget ignore ok false. jumpToTab stops on any focus error.
- **Impact and priority** — Concurrent starts, title updates and storage failures can lose schedules or create false status until restart. Orphan alarm cleanup prevents some reloads but does not restore work.
- **Proposed scope** — Serialize worker mutations, persist pending operations, reconcile alarm state after failure and wake. Validate before saving defaults, report errors via status, separate focus failures from missing tabs. Distinguish requested reload counts from page success.
- **Dependencies and delivery** — After [AUD-005](#aud-005). One owner for all target-map writes. Keep old rows readable during migration and compare stored targets with alarms on the pilot profile.
- **Acceptance criteria**
  - [x] Concurrently start two tabs, update a title during stats write and stop one. Verify one matching alarm per surviving target, correct titles and counters, and unchanged schedule on focus failure.
  - [x] Reject creation, storage and messaging in turn, reopen popup. No false running status, errors announced, retry creates one alarm. Subminimum input must leave previous valid default.

> **2026-12-15 · Verified** — `refresher/test/worker.test.js` starts two tabs concurrently, updates a title during the stats write and stops one: one alarm per surviving target with correct titles and counters. `tools/qa/refresher.mjs` rejects creation, storage and messaging in turn with announced errors and a single-alarm retry, keeps the schedule on focus failure ("focus failure must keep target") and keeps the prior default for subminimum input ("minimum").

<a id="aud-013"></a>

### AUD-013 — Keep live schedules scoped to a browser session

> **2026-12-12 · Applied** — Approved follow-up 10 of 36. `refresher/background.js` scopes targets to session storage where available and clears the separate fallback on startup. The local reconnection list stores only intervals keyed by opaque IDs. `popup.js` offers Reconnect to this tab and Forget. Legacy persistent tab IDs stay inert. Worker and popup fixtures exercised a colliding ID, suggestion management and explicit rebinding. Check startup event order in engines using the local fallback.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

Worker and popup use session storage when available. Legacy durable IDs are left inert and excluded from restores. Fake collision test passed. Fallback uses separate local key cleared on startup and still needs real engine restart tests for startup ordering. Owner to approve explicit rebind UI and retention of legacy titles. Until then users must re-arm after restart.

</details>

- **Tracking** — Open · risk · P1 · Data · medium effort · extension storage and state. High, corroborated by an isolated check. Applies to Refresher.
- **Source locations** — [refresher/background.js L263](refresher/background.js#L263), [refresher/options.js L120](refresher/options.js#L120).
- **Evidence** — refresher/background.js migrate and rehydrate trust numeric IDs after restart. Fake saved ID 8 and different live title still recreated alarm. options.js restoreBackup can import targets into a different profile with no alarm reconciliation. Tab existence is checked, identity is not. See [Chrome tab identity and capture semantics](https://developer.chrome.com/docs/extensions/reference/api/tabs).
- **Impact and priority** — After restore or ID reuse a different tab could be reloaded or an inert schedule displayed. Same-session navigation is expected. No real reuse was measured.
- **Proposed scope** — Keep live bindings in session-scoped state or require a matching session marker. Quarantine legacy or imported targets as inactive suggestions, require explicit rebinding, clear stale alarms. Do not store full browsing URLs to solve identity.
- **Dependencies and delivery** — Coordinate [AUD-002](#aud-002) with [AUD-012](#aud-012). Treat pre-marker schedules as inactive. Preserve defaults and require opt-in rebinding following rollback.
- **Acceptance criteria**
  - [x] Restart with a colliding ID and import another device’s backup. Neither should trigger reload. Prompt for explicit rebind without exposing old titles to sync.
  - [x] Suspend only the worker, reopen popup, verify active schedules remain. Closing a tab clears binding, importing defaults leaves unrelated live bindings consistent.

> **2026-12-15 · Verified** — `refresher/test/worker.test.js` ("worker wake, lost bindings, stale titles, scroll lifecycle and fallback") restarts with a colliding ID and a foreign backup with no reload, wakes a suspended worker with schedules intact, and clears bindings on tab close. `tools/qa/refresher.mjs` covers explicit Reconnect/Forget ("forget", "stale suggestions discarded", "local fallback"); `tools/storage.test.mjs` proves restore leaves live bindings alone and sync carries no titles.

<a id="aud-014"></a>

### AUD-014 — Confirm scheduling before promising background completion

> **2026-12-12 · Applied** — Approved follow-up 11 of 36. `timer/background.js` verifies alarms and reconciles them on wake. `controllers.js`, `app.html` and `popup.html` warn about unconfirmed changes and allow retry against the original state. Failed status persistence cannot stop badge refresh. `timer/test/transitions.test.js` and `tools/qa/timer.mjs` covered stale state, rejected writes, missing and early alarms, startup outage, badge recovery and retry. Delayed OS wake and real service worker suspension remain unmeasured.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

Timer worker arms and verifies before commit, compensates rejected writes, sweeps stale alarms on wake and schedules overdue work immediately. Page reverts on negative ack. Mock rejected storage and creation and real start/pause passed. Persistent failures can still strand a running row. Owner to approve degraded scheduling message and manual retry. Exercise real suspension and rejected clear before shipping. tools/qa/timer.mjs verified the page rolls back a rejected schedule and the worker restores early alarms and reconciles after startup.

</details>

- **Tracking** — Open · defect · P1 · Reliability · medium effort · browser lifecycle and QA. High, corroborated by an isolated check. Applies to Timer.
- **Source locations** — [timer/controllers.js L481](timer/controllers.js#L481), [timer/controllers.js L489](timer/controllers.js#L489), [timer/background.js L32](timer/background.js#L32).
- **Evidence** — timer/controllers.js tmStart and multiStart call persist and bg independently. bg discards response. background.js scheduleEnd clears before create and skips elapsed deadlines. Fake rejected create returned ok false while tm remained running without timerEnd.
- **Impact and priority** — A user closing the popup can miss an alert when no alarm wakes the worker. Open tick and later rehydrate can help but may arrive late.
- **Proposed scope** — Make start, pause and resume acknowledged commands through the transition owner. Reconcile interrupted writes on wake and handle already-due timers immediately. Show unscheduled status and retry. Preserve optional notification behavior.
- **Dependencies and delivery** — Build on [AUD-004](#aud-004). Route page and shortcut requests through the same worker API. Reconcile pre-upgrade active runs before resuming.
- **Acceptance criteria**
  - [x] Reject storage, clear and create independently. Closing/reopening never shows reliable background scheduling without a matching alarm. Retry arms once.
  - [x] Delay a short start past deadline. End once or show explicit failure, then verify normal pause/resume and shortcut from closed UI.

> **2026-12-15 · Verified** — `transitions.test.js` and `tools/qa/timer.mjs` reject storage, clear and create independently: the UI shows the schedule warning, never a reliable state without a matching alarm, and retry arms once ("schedule warning", "manual retry", "retry missing alarms", "revert rejected schedule"); a start delayed past its deadline ends once ("single expiry", "early alarm", "missing alarm"), and pause/resume and the closed-UI shortcut still work.

<a id="aud-015"></a>

### AUD-015 — Prevent stale and silently dropped snoozes

> **2026-12-12 · Applied** — Approved follow-up 12 of 36. `timer/background.js` ties actions to deadlines, rejects consumed or obsolete actions and sends a separate capacity warning when all eight slots are occupied. Existing timers stay intact. `timer/test/transitions.test.js` and `tools/qa/timer.mjs` checked stale, duplicate, full and failed snoozes. A blocked system notification may still hide the warning.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

timer/background.js stamps notification IDs with deadlines, checks ended state, records multi consumption and awaits successful arm before clear. tests cover duplicate clicks, cap, stale single and failed schedule. Owner to choose cap behavior and feedback. Recommend explicit full-list warning with no replacement. OS may dismiss a click despite no successful snooze.

</details>

- **Tracking** — Open · defect · P1 · Reliability · medium effort · browser lifecycle and QA. High, corroborated by an isolated check. Applies to Timer.
- **Source locations** — [timer/background.js L232](timer/background.js#L232), [timer/background.js L339](timer/background.js#L339).
- **Evidence** — timer/background.js notification button listener invokes startCountdown or snoozeMulti without awaiting and clears immediately. Fake prior notification replaced a running minute with five minutes. Eight rows yielded dismissal without a new alarm.
- **Impact and priority** — Users acting on lingering notifications can overwrite newer work or miss the follow-up entirely. Manual recreation helps only if noticed.
- **Proposed scope** — Bind notification to run ID and deadline, reject stale actions, await successful scheduling before dismissal. At cap reuse eligible ended row by defined policy or explain refusal. Handle missing originals explicitly.
- **Dependencies and delivery** — After [AUD-004](#aud-004) and [AUD-014](#aud-014). Expire old unversioned notifications safely during rollout. Do not cancel unrelated alarms on failure.
- **Acceptance criteria**
  - [x] Start a second timer before clicking original snooze. It must remain intact. Normal +1 and +5 each create a single scheduled run.
  - [x] Repeat at eight rows, after removing original, and with rejected scheduling. No silent dismissal or unlabeled silent replacement.

> **2026-12-15 · Verified** — `transitions.test.js` starts a second timer before the original snooze (kept intact), and +1/+5 each schedule one run; it repeats at eight rows (separate capacity warning), after removing the original (rejected as stale) and with rejected scheduling, so nothing is silently dismissed or replaced.

<a id="aud-016"></a>

### AUD-016 — Keep sensitive QR payloads out of incidental history

> **2026-12-12 · Applied** — Approved follow-up 13 of 36. `qrmaker/lib.js` recognizes structured personal payloads and common credential patterns. `popup.js` and `editor.js` skip incidental saves of detected values. Explicit Save requires confirmation. `history.js` masks recognized entries in the list. Existing records remain until pruning at 200 or clearing, and backup history is opt-in. `qrmaker/test/lib.test.js`, `qrmaker/test/handoff.test.js` and `tools/qa/qrmaker.mjs` exercised classification, private handoffs and history choices. Arbitrary free text may still contain unrecognized secrets.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

QRmaker editor strips unused open Wi-Fi password, avoids raw payload titles and uses one-use references from popup, result and menu. Popup drops unrelated history source. Real Chrome checked open Wi-Fi history and test/handoff.test.js verified URL isolation and consumption. Owner to approve protected payload opt-in, retention and treatment of existing history. Secrets can still enter history and backups.

</details>

- **Tracking** — Open · risk · P1 · Privacy · medium effort · privacy and client engineering. High, corroborated by an isolated check. Applies to QRmaker.
- **Source locations** — [qrmaker/editor.js L220](qrmaker/editor.js#L220), [qrmaker/editor.js L702](qrmaker/editor.js#L702), [qrmaker/editor.js L876](qrmaker/editor.js#L876), [qrmaker/result.js L18](qrmaker/result.js#L18).
- **Evidence** — qrmaker/editor.js structuredFields keeps wifiPass even when lib.js buildWifi omits it for nopass. Verified with a synthetic field. recordHistory stores fields and content after copy or download. render sets document.title from payload. result.js editUrl puts text in query. history.js row prints content, popup.js records source even for edited text. Options backups include IDB.
- **Impact and priority** — Users creating contact, Wi-Fi or location codes leave extra readable copies. Local history is documented and excluded from sync, but even unused fields can persist and portable files outlive clearing.
- **Proposed scope** — Minimize retained fields, clear unused passwords, default sensitive types to no automatic history and use neutral titles. Transfer editor content via short-lived handles. Offer explicit retention and legacy review, mask list content, warn about backups. Keep ordinary history useful.
- **Dependencies and delivery** — Agree on sensitive history retention before [AUD-002](#aud-002) adapter rollout. Preserve existing data for deliberate review or deletion. Coordinate URL transfer with [AUD-032](#aud-032).
- **Acceptance criteria**
  - [x] Switch protected Wi-Fi to open with dummy data, export, reopen and inspect title, URL, history and backup. No unused password survives. Test protected code with history disabled and separately consented storage.
  - [x] Open a scanned contact for editing, verify clean URL, one-use transfer and user-driven clear. Ordinary URL history still reopens without unrelated source parameters.

> **2026-12-15 · Verified** — `qrmaker/test/lib.test.js` ("buildWifi drops the password for an open network") proves no unused password reaches the payload; `tools/qa/qrmaker.mjs` covers private auto-save blocked, explicit save only after consent ("sensitive consent", both decisions) and the masked history row. `qrmaker/test/handoff.test.js` proves scan→editor transfers are single use and expire, and "internal page reset" proves a clean editor URL afterwards.

<a id="aud-017"></a>

### AUD-017 — Confirm durable saves and honor history deletion

> **2026-12-12 · Applied** — Approved follow-up 14 of 36. `qrmaker/idb.js` waits for commit and rejects an update to a deleted ID. `editor.js` distinguishes a missing record from a storage failure and offers Save as new or retry. `tools/qa/qrmaker.mjs` exercised aborted writes, duplicate rollback, pruning and deletion with an open editor. A stale update cannot silently recreate the original.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

qrmaker/idb.js awaits transaction completion and refuses missing-row updates. editor.js serializes saves and reports success only after commit, history.js reports read failure. Real Chrome update then clear and stale update rejected without resurrection. Owner to approve precise save error and Save As recovery. Older record edits remain unsaved after deletion. Test quota rollback and retry. tools/qa/qrmaker.mjs exercised post-request aborts, duplicate-key rollback, 200-row pruning and a cleared record with a stale open editor.

</details>

- **Tracking** — Open · defect · P1 · Data · medium effort · extension storage and state. High, corroborated by an isolated check. Applies to QRmaker.
- **Source locations** — [qrmaker/editor.js L917](qrmaker/editor.js#L917), [qrmaker/idb.js L111](qrmaker/idb.js#L111), [qrmaker/history.js L139](qrmaker/history.js#L139).
- **Evidence** — qrmaker/editor.js recordHistory swallows failures, save always flashes savedToHistory. Simulated rejected add reproduced success. history.js render maps read errors to empty. idb.js updateHistoryItem uses put even if another window cleared the ID.
- **Impact and priority** — A user relying on Save can close the only copy believing it safe. An old editor can restore a deleted record. Automatic export history is intentionally secondary.
- **Proposed scope** — Return a committed result or typed failure to explicit Save. Keep exporting independent, distinguish unavailable history from empty, require an existing row or explicit Save As for stale bindings, preserve the cap.
- **Dependencies and delivery** — Coordinate history format with [AUD-016](#aud-016). No destructive backfill. Retain schema compatibility and test existing v2 records before upgrade.
- **Acceptance criteria**
  - [x] Reject an IDB transaction, retain edits, display retry and never show success. Retry and reopen exactly one saved entry. A failed read shows error rather than empty.
  - [x] Clear in another tab before re-exporting an old record. No automatic resurrection, Save As must be explicit. Verify ordinary update and 200-entry pruning.

> **2026-12-15 · Verified** — `tools/qa/qrmaker.mjs`: IDB open failure returns no save ("storage failure") with edits kept; duplicate/invalid imports roll back ("transaction rollback"); a failed history read shows the error; clearing history then saving an old record does not recreate it ("deleted history stays deleted") and Save as new is explicit ("save as offered"); ordinary update and 200-entry pruning ("retention and dedup").

<a id="aud-018"></a>

### AUD-018 — Prevent incorrect branding when presets roam

> **2026-12-12 · Applied** — Approved follow-up 15 of 36. `qrmaker/editor.js` and `popup.js` resolve roaming logos by content digest, warn when the local image is missing and leave replacement to the user through the existing logo and preset controls. Legacy numeric references are restricted to local resolution. `tools/qa/qrmaker.mjs` covered missing, conflicting and matching references. Confirm real profile-to-profile remapping before distributing.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

Preset saves include SHA-256 of selected logo and editor/popup resolve by actual content. Legacy IDs are accepted locally only. Popup clears stale defaults and listens for deletion. Real Chrome verified conflicting hash rejected, legacy roaming suppressed and local reference resolved. Owner to approve remapping and missing-brand warning. Old synced presets can lose branding, especially after opt-out or reimport. Test two profiles.

</details>

- **Tracking** — Open · defect · P1 · Data · medium effort · extension storage and state. Medium, deployment or timing determines the realized impact. Applies to QRmaker.
- **Source locations** — [qrmaker/idb.js L16](qrmaker/idb.js#L16), [qrmaker/editor.js L488](qrmaker/editor.js#L488), [qrmaker/popup.js L138](qrmaker/popup.js#L138).
- **Evidence** — qrmaker/idb.js logos use autoIncrement. editor.js captureConfig syncs logoId in presets while applyConfig and popup.js loadDefaultPreset resolve by local number. Popup retains prior base or baseLogo when a new default is absent or logo-free.
- **Impact and priority** — Two devices can independently assign ID 1 to different images. Printed codes can carry the wrong branding and require replacement. Device-only use reduces exposure.
- **Proposed scope** — Use stable content identity or explicit device mapping, never infer identity from legacy foreign numeric keys. Reset popup defaults before each fetch and show a missing-logo state. Keep image bytes local.
- **Dependencies and delivery** — Choose a stable local identity strategy with [AUD-034](#aud-034). Migrate existing IDs only on confirmed mappings, otherwise require reselection.
- **Acceptance criteria**
  - [x] Create different first logos on A and B then sync A’s preset. B must show missing or verified corresponding logo, never its unrelated first image.
  - [x] Remove a logo or unset default with popup open. No residual image. Reopen a legacy local preset and verify deliberate remapping survives restart.

> **2026-12-15 · Verified** — `tools/qa/qrmaker-profile.mjs` on the packaged build in a real Chromium profile: deleting the default preset's logo in the editor makes an open popup drop the image and show the warning; unsetting the default clears both; a legacy local preset (id only, sync off) resolves, is deliberately remapped to a new logo, and the remap survives a full browser restart with no warning. This run found that toggling Default on a preset created in the same session reported a false conflict (Chrome returns stored keys sorted, the check compared `JSON.stringify` order); fixed with a key-order-insensitive `canonical` comparison in `editor.js`, `idb.js` history dedup and Timer's `mergeCollections`.

<a id="aud-019"></a>

### AUD-019 — Stop silently evicting saved favorites

> **2026-12-12 · Applied** — Approved follow-up 16 of 36. `picker/lib.js` and `popup.js` reject overflow, report the 100-color limit and preview skipped duplicate entries before importing. Saved names win. `picker/test/favorites.test.js` and `tools/qa/picker.mjs` checked boundary additions, overflow, invalid files, cancel, duplicate accounting and name preservation.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

picker/lib.js mergeFavorites and popup.js validate imports, reject overflow before writing, retain saved names and count actual additions. test/favorites.test.js passed 99 to 100, overflow, invalid and duplicate entries. Owner to approve capacity message and collision preview. Star currently stays off on rejection without an explanation.

</details>

- **Tracking** — Open · defect · P1 · Data · small effort · extension storage and state. High, corroborated by an isolated check. Applies to Picker.
- **Source locations** — [picker/popup.js L651](picker/popup.js#L651), [picker/popup.js L687](picker/popup.js#L687).
- **Evidence** — picker/popup.js toggleFav prepends then slices to MAX_FAVS 100. Isolated 101st star removed the final named entry. importFavs prioritizes incoming names, slices after deduplication and reports clean.length. Explicit remove normally asks first.
- **Impact and priority** — People maintaining palettes can lose curated colors and names locally or on synced devices without choosing removal. Recovery requires a prior export.
- **Proposed scope** — Check capacity before changing favorites. Keep old names by default, preview collisions and excess entries, allow explicit replacement or cancellation. Validate file size and shape before mapping. Report committed additions, skips and changes.
- **Dependencies and delivery** — First Picker change. Keep existing JSON readable, no automatic pruning on upgrade. Coordinate favorite writes with [AUD-020](#aud-020).
- **Acceptance criteria**
  - [x] Star at 99, 100 and 101 requested entries. Preserve every prior color unless explicitly replaced, confirm persisted count after reopening.
  - [x] Import duplicate, renamed, invalid and oversized files into a full palette. Verify cancel leaves bytes unchanged, accepted counts match actual changes and JSON re-export preserves names.

> **2026-12-15 · Verified** — `picker/test/acceptance.test.js` covers starring at 99/100/101 with every prior color and name kept, imports of duplicates, renamed duplicates, invalid and overflowing files into a full palette (whole-file rejection, accepted count equals the actual change) and a JSON export → import round trip with names intact. `tools/qa/picker.mjs` covers cancel leaving storage unchanged ("cancel duplicate review"), the 100-color notice and persisted state on reopen.

<a id="aud-020"></a>

### AUD-020 — Make palette saves durable and preserve live editing

> **2026-12-12 · Applied** — Approved follow-up 17 of 36. `picker/popup.js` keeps a draft by color when a name write fails and exposes retry after blur or redraw. The draft lives only in the open popup. Favorites merge against current storage before reporting success. `tools/qa/picker.mjs`, `picker/test/favorites.test.js` and the shared storage suite checked conflicts, quota failure and retry. Real concurrent account changes need a second profile.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

Picker popup and Options merge recent edits and formats, persist favorites before confirming, preserve active selection and skip list rebuild during name editing. Shared quota tests and favorite regressions passed. Owner to approve unsaved draft and conflict retry UI. A rejected blur can still lose the typed name and real remote conflict handling needs testing.

</details>

- **Tracking** — Open · defect · P1 · Data · medium effort · extension storage and state. High, corroborated by an isolated check. Applies to Picker.
- **Source locations** — [picker/popup.js L602](picker/popup.js#L602), [picker/popup.js L606](picker/popup.js#L606), [picker/popup.js L1056](picker/popup.js#L1056).
- **Evidence** — picker/popup.js renderFavs updates name before unawaited saveFavs. Favorites are a single key. A synthetic 100-color list with 60-character names was 8810 bytes including key versus Chrome’s 8192. onChanged calls loadState and resets display on any active sync edit. Options and popup replace recent snapshots separately. See [Chrome storage limits](https://developer.chrome.com/docs/extensions/reference/api/storage) for sync quotas.
- **Impact and priority** — Synced users can mistake a rejected rename for success or lose in-progress selection. Large names are uncapped. Local mode and shorter palettes reduce quota risk.
- **Proposed scope** — Validate byte costs, commit or revert edits with visible retry, preserve drafts and selection on unrelated sync events. Serialize local palette changes and detect remote conflicts. Distinguish picker success from failed history save.
- **Dependencies and delivery** — After [AUD-019](#aud-019) defines capacity behavior. Coordinate quotas with [AUD-022](#aud-022). If partitioning, migrate by verified copy and retain last valid revision.
- **Acceptance criteria**
  - [x] Test the stated 8810-byte fixture, shorter valid data and simulated rejection. No misleading success, recoverable draft, reopened names match committed state.
  - [x] Remove a recent from Options while recording another in popup, and change settings remotely during adjustment. Preserve both intended edits and active color.

> **2026-12-15 · Verified** — `picker/test/acceptance.test.js` builds an exact 8810-byte palette: the real sync-core preflight refuses it at the 8192-byte item limit and leaves saved favorites untouched; a shorter valid list saves. A concurrent Options remove and popup record on `recent` keep both edits (rebased `syncUpdate`). `tools/qa/picker.mjs` covers the retained draft, retry and remote change keeping the active color.

<a id="aud-021"></a>

### AUD-021 — Replace incomplete manual ZIP instructions

> **2026-12-12 · Applied** — Four project READMEs now zip staged distribution content. Scratch builds, zip integrity, extraction, file comparison, import and manifest checks passed for all 24 outputs. All six extracted Chrome builds loaded Options and popup, including 25 keyboard and pointer dialog cases. Injecting a missing module in scratch correctly failed the build.

- **Tracking** — Open · defect · P1 · Delivery · small effort · release engineering and documentation. High, corroborated by an isolated check. Applies to Blocker, QRmaker, Refresher, Screener.
- **Source locations** — [blocker/README.md L77](blocker/README.md#L77), [qrmaker/README.md L104](qrmaker/README.md#L104), [screener/README.md L83](screener/README.md#L83), [refresher/README.md L45](refresher/README.md#L45), [blocker/sync.js L5](blocker/sync.js#L5).
- **Evidence** — blocker, qrmaker, refresher and screener README.md zip -r lists omit sync-core.js imported by each sync.js. Blocker also omits schema.json referenced by manifest storage. Compared clean lists to generated Chrome trees. Root build.mjs includes these files.
- **Impact and priority** — Following those recipes from a clean folder produces broken module graphs even when tests pass. The inspected local dist/refresher.zip already includes sync-core.js. This finding applies to clean manual recipes. Published archive status is unknown. A fresh build can replace a bad artifact.
- **Proposed scope** — Use one documented build.mjs path and zip the contents of a clean target outside source. Assert manifest, static import and resource closure on the final archive. Preserve Gecko transforms and required licenses. Check already staged archives before promoting.
- **Dependencies and delivery** — Independent release lane. Fix instructions before another package is cut. Keep the prior known-good signed artifact for recovery and coordinate [AUD-023](#aud-023).
- **Acceptance criteria**
  - [x] Follow revised docs on clean copies of all four. Unzip each into a new directory and resolve every manifest file, schema and relative import including sync-core.js.
  - [x] Load extracted Chrome builds in disposable profiles, exercise popup and settings. Suggested negative test removes one dependency in scratch and must block release.

<a id="aud-022"></a>

### AUD-022 — Make sync transitions explicit and recoverable

> **2026-12-12 · Applied** — Approved follow-up 18 of 36. `shared/sync-core.js` and six Options adapters show which keys differ and allow Device, Cloud or Cancel. Uploading device settings preserves cloud-only keys. Switching off leaves the account copy intact. The dialog releases the write lock while awaiting a choice, then rechecks both snapshots and the active area. `tools/storage.test.mjs` proved other writes can finish during review and tested both choices, cancellation and changed authority. `tools/qa/compatibility.mjs` exercised cancellation in all six WebKit interfaces. Remote writers can still race the last write.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

shared/sync-core.js now locks local writes, checks item size and handles stale missing keys before disabling. Synthetic concurrent writes, opt-out and quota rejection passed in tools/storage.test.mjs. Flag failure can still leave a seeded remote copy and existing cloud precedence can hide local edits. Owner decision needed on conflict selection, preview and recovery wording. Keep remote data intact pending explicit choice.

</details>

- **Tracking** — Open · risk · P2 · Data · medium effort · extension storage and state. High, corroborated by an isolated check. Applies to Blocker, Picker, QRmaker, Refresher, Screener, Timer.
- **Source locations** — [shared/sync-core.js L41](shared/sync-core.js#L41).
- **Evidence** — shared/sync-core.js setSyncEnabled selects the entire cloud set if any key exists, snapshots only present keys on disable and updates the local flag last. All six adapters returned older cloud C after re-enabling despite a local edit D. Failed flag writes also left the sync area seeded. Existing cloud precedence is intentional.
- **Impact and priority** — People moving between devices can lose sight of local edits or unintentionally leave a remote copy. Inactive data often survives, making manual recovery possible. Core deletion exercise models absence, without assuming each UI removes keys.
- **Proposed scope** — Compare active and pending keys, preview source and conflicts before switching, document cloud persistence. Journal incomplete transitions, resolve absent keys deliberately, surface failures in Options. Preserve opt-in and per-app sync.js allowlists. Never merge credential pairs independently.
- **Dependencies and delivery** — Agree on cloud precedence and per-profile opt-out wording. Reuse [AUD-002](#aud-002) validation where applicable. Roll out controller changes with one adapter first.
- **Acceptance criteria**
  - [x] On two fake stores seed A, switch off, edit to D and reconnect to C. Verify informed choice, partial-key behavior and no surprise resurrection on disable. Confirm local-only live state never migrates.
  - [x] Inject seed, snapshot and flag failures then reopen. Report actual authority and pending effects, allow retry without overwriting later remote edits. Check six adapters.

> **2026-12-15 · Verified** — `tools/storage.test.mjs` ("sync seeds once…", "explicit private export, cloud review…", "review permits other writers…") seeds A, switches off, edits to D and reconnects to C with a Device/Cloud/Cancel choice per differing key, keeps cloud-only keys, never resurrects on disable and never migrates local-only live state; seed, snapshot and flag failures report actual authority and retry without overwriting later remote edits. All six adapters use `shared/sync-core.js` (`tools/check-shared.mjs` proves no drift), and `compatibility.mjs` exercised review cancellation in all six interfaces.

<a id="aud-023"></a>

### AUD-023 — Gate packages on reproducible builds and supported engines

> **2026-12-12 · Deferred** — Approved follow-up 19 of 36. `build.mjs` gates versions, shared copies, lint, tests, CSS and allowed files. All 24 scratch builds passed ZIP integrity and extraction comparisons. `tools/qa/packaged.mjs` passed six extracted Chrome builds. `tools/qa/compatibility.mjs` passed six WebKit 27.2 page checks with API doubles. Playwright Firefox could not open a temporary profile, even when explicitly created. Signed installs, upgrades and the advertised engine minimums remain unverified. Older clients could fail at startup. Keep the supported versions unchanged and run the installation, upgrade, theme and rollback matrix in clean browser labs before release. Technical validation only.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

build.mjs gates supported names, version alignment, drift, lint, tests and CSS before staged allowlisted packaging. Five lockfile roots aligned. All 24 outputs passed local extraction checks. Missing npm and a missing import failed as expected. Picker rebuilt byte-identically despite stray ZIP. No signed upgrades or browser floor evidence. Owner to approve revised minimums after engine testing. Older targets may still fail at runtime.

</details>


> **2026-12-15 · Partly verified** — Unpacked in-place upgrades in Chromium 158 (`tools/qa/upgrade.mjs`): all six from `48bd943` and Refresher from the published `refresher-v1.0.1`, each with sync off and on. Seeded settings survived byte for byte; every page started without errors; the only new keys are the `enforcementFailed` / `scheduleFailed` health flags set to false. Packaged pages also pass on Firefox 159 and WebKit 27.2 (`compatibility.mjs`). Still open: signed store packages at the declared minimum versions. Versions were patch-bumped on 2026-12-15 (Blocker/Picker 0.13.1, QRmaker 0.11.1, Refresher 1.0.2, Screener 0.8.1, Timer 0.1.1).

> **2026-12-15 · Build gate verified** — In a clean worktree, `node tools/check-shared.mjs` then `node build.mjs all` produced 24 outputs (568 files); a second build was byte-identical (SHA-256 of every file). No archives, tests or node_modules in `dist`. With npm removed from PATH the build stops with `spawnSync npm ENOENT` and writes nothing; `.zip` and `.tar.gz` files planted in an extension folder were excluded. Still open: launching at each declared minimum browser version (light and dark) and checking signed store packages, which needs version bumps and store uploads.

- **Tracking** — Open · risk · P2 · Delivery · medium effort · release engineering and documentation. Medium, deployment or timing determines the realized impact. Applies to Blocker, Picker, QRmaker, Refresher, Screener, Timer.
- **Source locations** — [build.mjs L86](build.mjs#L86), [build.mjs L94](build.mjs#L94), [build.mjs L113](build.mjs#L113).
- **Evidence** — Root build.mjs buildCss catches all failures and copyExt uses a denylist. With npm unavailable the Chrome build warned six times, emitted all folders and exited zero. Clean builds matched checked-in CSS, but each ignored Chrome output differed from fresh bytes. No tracked CI gate. Tailwind 4.3.0 output uses OKLCH and the declared Firefox 121 floor precedes framework support, as do Chrome floors except Screener. See [Tailwind browser support](https://tailwindcss.com/docs/compatibility).
- **Impact and priority** — Publishers can distribute stale code or styles. Older browser UI support is unverified. Rebuilding is cheap before publication. Lock root versions also trail manifest versions except Timer, a maintenance issue rather than proof of incompatible installs.
- **Proposed scope** — Fail release builds on CSS errors, use clean controlled inputs and a runtime file inventory. Add shared drift, test, lint and package smoke gates. Align version metadata, verify oldest supported engines or revise floors and docs. Preserve Safari and Gecko differences. Separate development fallback from release.
- **Dependencies and delivery** — Build on [AUD-021](#aud-021). Set support floors with product owners before tightening manifests. Compare a known-good package and retain signed rollback options.
- **Acceptance criteria**
  - [ ] In isolation run node tools/check-shared.mjs then node build.mjs all. Verify 24 clean outputs, no unexpected archives, reproducible file hashes and launch at declared floors with readable light and dark controls.
  - [ ] Remove npm from test PATH and stage a dummy unrelated archive in a disposable copy. Build must reject missing compiler and exclude archive. Check installed and upgrade packages before store rollout.

<a id="aud-024"></a>

### AUD-024 — Make current-site expansion explicit and respect managed locks

> **2026-12-12 · Applied** — Approved follow-up 20 of 36. `blocker/popup.js` no longer automatically adds the active site on activation. Explicit choices cover one host, the base domain with subdomains, or one host for the next session started here. `lib.js`, `background.js` and `sync.js` distinguish exact host rules, session expiry and managed locks. `blocker/test/state.test.js` and `tools/qa/blocker.mjs` covered matching, scope, lock changes and session cleanup. Effective managed policy remains subject to AUD-027.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

blocker/sync.js gates popup and Options edits inside lock, popup.js avoids adding a base when a current rule already covers the URL. Fake locked local and cloud edit then unlock passed. Owner to approve explicit choice for new exceptions. Uncovered sites can still cause broader automatic additions. Review managed restore separately.

</details>

- **Tracking** — Open · risk · P2 · Correctness · medium effort · product engineering and QA. High, corroborated by an isolated check. Applies to Blocker.
- **Source locations** — [blocker/popup.js L311](blocker/popup.js#L311), [blocker/popup.js L223](blocker/popup.js#L223), [blocker/lib.js L179](blocker/lib.js#L179).
- **Evidence** — blocker/popup.js startBlocking adds currentBase even if a path rule already matches. allowThisSite lacks addManual’s managed lock check. lib.js effectiveAllowed masks locked edits, yet user storage can change. Example exam.example.com with example.com/exam gains example.com.
- **Impact and priority** — The documented convenience can permanently broaden a carefully scoped list or create dormant synced entries. Users can remove the extra rule after stopping.
- **Proposed scope** — Skip writes under lock, retain matching narrower entries and show exact scope before adding a broader rule. Offer a session-only exception when needed. Document path case handling and the ICANN-only PSL boundary.
- **Dependencies and delivery** — After [AUD-006](#aud-006) and [AUD-011](#aud-011). Decide automatic exception scope. Show legacy broad entries for review, never silently shrink managed policy.
- **Acceptance criteria**
  - [x] Start from a matching path, a different path, and a fresh domain. Confirm no silent broadening and explicit choice for a new exception.
  - [x] With locked policy and optional sync verify neither start nor Allow changes local or cloud entries. Unlock and confirm no hidden additions.

> **2026-12-15 · Verified** — `tools/qa/blocker.mjs` covers matching path, different path and fresh domain: nothing is added on activation, and "exact host", "current domain" and "temporary not persisted" are explicit choices; "managed lock forbids temporary exception". `state.test.js` ("exact host exceptions agree across extension rules and policy output") proves no broadening.

<a id="aud-025"></a>

### AUD-025 — Preserve concurrent activity records

> **2026-12-12 · Applied** — blocker/audit.js serializes both append paths and Options clear with storageLock. test/state.test.js passed concurrent hosts and events, same-host suppression, clear ordering and both caps. Logging failures are best effort and cannot gate enforcement. Real cross-context ordering depends on Web Locks.

- **Tracking** — Open · defect · P2 · Data · small effort · extension storage and state. High, corroborated by an isolated check. Applies to Blocker.
- **Source locations** — [blocker/background.js L86](blocker/background.js#L86), [blocker/audit.js L11](blocker/audit.js#L11).
- **Evidence** — blocker/background.js logBlocked and blocker/audit.js logEvent read and replace arrays. Fake simultaneous distinct-host events yielded two redirects and one record. Same-host suppression does not explain this.
- **Impact and priority** — Reviewers can miss events during bursts and concurrent clears. Missing records are unrecoverable, and these logs already coalesce near repeats.
- **Proposed scope** — Give append and clear a single serialized writer. Preserve bounded retention, short repeat suppression and host-only form. Explain best-effort semantics.
- **Dependencies and delivery** — After [AUD-010](#aud-010) retention decision. Coordinate expiry behavior with [AUD-011](#aud-011). Keep old record schema and never reconstruct missing attempts.
- **Acceptance criteria**
  - [x] Dispatch two different hosts simultaneously and interleave start and expire records. All intended rows survive in order.
  - [x] Repeat one host inside suppression window, clear while writing and verify documented ordering and both caps.

<a id="aud-026"></a>

### AUD-026 — Handle list conflicts and sync limits in bulk edits

> **2026-12-12 · Applied** — Approved follow-up 21 of 36. `blocker/options.js` and `sync.js` recheck policy and the latest list under the write lock. Bulk edits explain quota or conflict errors and retain the draft. `blocker/test/state.test.js`, `tools/qa/blocker.mjs` and `tools/storage.test.mjs` covered concurrent additions, locked edits and rejected storage. Independent remote devices do not share this lock.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

Popup and Options use editAllowed against latest state, conflict-check clear and bulk sort once. Draft retained and zero additions on failure. Concurrent additions, policy and shared quota rejection passed. Owner to approve specific quota and conflict recovery feedback. Remote writers remain outside the lock. Verify cross-device collision and retry before rollout.

</details>

- **Tracking** — Open · risk · P2 · Data · medium effort · extension storage and state. Medium, deployment or timing determines the realized impact. Applies to Blocker.
- **Source locations** — [blocker/options.js L458](blocker/options.js#L458), [blocker/popup.js L318](blocker/popup.js#L318).
- **Evidence** — blocker/options.js bulkAdd repeatedly calls sorted-copy addDomain, then syncSet without a rejection path. popup.js addManual can overwrite the same snapshot. List size is not limited by bytes. See [Chrome storage limits](https://developer.chrome.com/docs/extensions/reference/api/storage) for sync quotas.
- **Impact and priority** — Large or concurrent imports can disappear on rejection or clobber edits. Manual re-entry is costly. Device-only lists avoid sync item limits.
- **Proposed scope** — Normalize and deduplicate with one final sort, validate rule eligibility and serialized size, serialize local mutators and detect remote conflicts. Preserve draft on error and summarize rejected rows.
- **Dependencies and delivery** — After [AUD-006](#aud-006). Share validation across popup and Options. Gate schema changes on compatibility with older sync clients.
- **Acceptance criteria**
  - [x] Bulk add duplicates, invalid entries and a list exceeding 8192 bytes with sync enabled. Expect accurate counts or recoverable rejection, no silent loss.
  - [x] Add from both surfaces during import, verify all accepted rows persist and locked policy stays read-only.

> **2026-12-15 · Verified** — `tools/qa/blocker.mjs` bulk-adds duplicates and invalid entries with accurate counts ("unique domains") and a sync rejection that keeps the draft ("failed batch retains draft"); `tools/storage.test.mjs` covers the 8192-byte preflight; `state.test.js` keeps both concurrent additions, and "conflict recovery" and "managed entries immutable" cover import overlap and the locked policy.

<a id="aud-027"></a>

### AUD-027 — Verify replacement of shorter Windows policies

> **2026-12-12 · Deferred** — Approved follow-up 22 of 36. `blocker/test/state.test.js` reproduced stale list entries after a synthetic three-to-one registry merge and compared the JSON output. `blocker/enterprise/KIOSK.md` records staged replacement and rollback. No disposable managed Windows browser host or MDM fixture is available here. Old exceptions can survive a shorter policy. In a disposable Windows lab, snapshot both effective lists and unrelated settings, replace the lists, compare with the JSON and restore the snapshot. Record tool versions and observed results before deployment. No live policies were touched. Technical validation only.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

test/state.test.js reproduced residual entries in both lists with a three-to-one synthetic registry merge and compared JSON. enterprise/KIOSK.md describes staged replacement and rollback. No Windows policy host or MDM available. Verify both effective lists and snapshot restoration on disposable Windows before deployment. Old sites could remain authorized. No owner decision for fixture work, separate authorization needed for live policy changes.

</details>

- **Tracking** — Candidate · investigation · P2 · Delivery · small effort · release engineering and documentation. Medium, deployment or timing determines the realized impact. Applies to Blocker.
- **Source locations** — [blocker/lib.js L272](blocker/lib.js#L272), [blocker/enterprise/KIOSK.md L24](blocker/enterprise/KIOSK.md#L24).
- **Evidence** — blocker/lib.js buildPolicyReg emits only current numbered entries for URLAllowlist and allowedSites. enterprise/KIOSK.md proposes applying exports. No replacement cleanup in generated text. Actual management-tool semantics unknown.
- **Impact and priority** — Managed devices could retain obsolete rows if operators merge instead of replace. Broad deletion could harm unrelated settings. This is a deployment question.
- **Proposed scope** — Before rollout compare a three-site then one-site export in a disposable policy fixture using the intended delivery tool. If stale rows survive, document owner-scoped replacement and recovery. Preserve unrelated corporate policy.
- **Dependencies and delivery** — Before advising a managed deployment, verify ownership of policy namespaces with the administrator. Test replacements only in a disposable fixture.
- **Acceptance criteria**
  - [x] Capture before/after effective browser and managed-extension lists with test domains. Compare to buildPolicyJson, including the separate blocklist prerequisite.
  - [x] Verify rollback restores prior policy and unrelated settings, record tool version and publish the supported procedure.

> **2026-12-15 · Verified and fixed** — Windows 11 24H2 VM, Chrome 159, `reg import` of the UTF-8 file the Options page downloads. Confirmed: a one-site export over a three-site export left example.org and example.net in both `URLAllowlist` and Blocker's `allowedSites`, and `chrome://policy` applied them. `buildPolicyReg` and both templates now delete each owned list key (`[-key]`) right before rewriting it; re-run with the real generator left exactly one site in both lists, with an unrelated policy and the force/lock values intact. Rollback (remove Blocker's keys, re-import the `reg export` backup) restored the prior state exactly. Procedure in `blocker/enterprise/KIOSK.md`. GPO/MDM merge semantics remain the administrator's to check.

<a id="aud-028"></a>

### AUD-028 — Show copied feedback only after clipboard success

> **2026-12-12 · Applied** — Picker popup marks chips only after clipboard fulfillment, snapshots selected color before recents and Options uses existing error messaging. Chrome 158 simulated delayed rejections across value, developer, gradient and export controls left all unmarked. Delayed fulfillment produced one mark and retained original text. OS permission and Options gesture behavior unverified.

- **Tracking** — Open · defect · P2 · UX · small effort · frontend and accessibility. High, direct source path with explicit trigger. Applies to Picker.
- **Source locations** — [picker/popup.js L156](picker/popup.js#L156), [picker/popup.js L232](picker/popup.js#L232), [picker/options.js L21](picker/options.js#L21).
- **Evidence** — picker/popup.js buildRows, buildDevRows and export/gradient handlers call markCopied immediately without awaiting copy. src/styles.css turns chips green. options.js copyText ignores rejection. pick reads current after async record.
- **Impact and priority** — Denied or slow clipboard writes can suggest success or copy a later color. Popup error text helps but conflicts with success styling.
- **Proposed scope** — Return a result from a shared local copy helper, bind immutable value at action, mark success only on resolve and provide selectable fallback on rejection. Preserve non-copy picks.
- **Dependencies and delivery** — Independent clipboard helper change. Coordinate sampling callback with [AUD-020](#aud-020). No stored format migration.
- **Acceptance criteria**
  - [x] Delay and reject clipboard writes across value, developer, gradient, export and Options chips. No green flash on failure, status announces fallback.
  - [x] Resolve a write after changing color. Clipboard contains original requested value, one success. Test auto-copy with rejected recent write.

> **2026-12-15 · Verified** — `tools/qa/picker.mjs`: failed writes leave value, developer, export and gradient chips unmarked and Options records only successful copies; a write that settles after the color changed copies the originally requested value and marks the chip once ("late write keeps requested value"); auto-copy still copies when the recent write is rejected; failures announce in the status line.

<a id="aud-029"></a>

### AUD-029 — Describe and improve page color sampling

> **2026-12-12 · Applied** — Approved follow-up 23 of 36. `picker/popup.html` and `popup.js` explain computed style estimates and wait for Scan this page before sampling. Cached conversions and filtering reduce noise. `tools/qa/picker.mjs` exercised permission outcomes and sample rendering. Counts describe sampled styles and can miss hidden ancestors or drawn pixels.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

Picker collectColors caches CSS conversions, samples modern colors through canvas, skips hidden elements and zero-width borders. Chrome 158 fixture retained dominant #0b1621 but corrected its sample count from 44985 to 8997. Owner to approve coverage disclosure before access. Computed style counts remain approximate, especially under hidden ancestors.

</details>

- **Tracking** — Open · defect · P2 · Correctness · medium effort · product engineering and QA. High, corroborated by an isolated check. Applies to Picker.
- **Source locations** — [picker/popup.js L848](picker/popup.js#L848), [picker/popup.js L831](picker/popup.js#L831).
- **Evidence** — picker/popup.js collectColors recognizes comma rgb/rgba only and counts border colors without widths. Synthetic OKLCH omitted, alpha .5 promoted to opaque and .4 ignored. README.md promises most-used computed colors. PRIVACY.md describes button click although switchTab auto-scans.
- **Impact and priority** — Modern CSS and hidden borders can yield misleading palettes and contrast decisions. Eyedropper remains a manual fallback on supporting browsers.
- **Proposed scope** — Normalize supported CSS colors using browser conversion, label approximations and transparency, skip inactive borders, describe sampling bounds and actual trigger. Keep injection user-initiated, restricted to active tab and local.
- **Dependencies and delivery** — Independent of favorites schema. Agree on declaration frequency versus visible-pixel claims before changing rankings. No persistent page cache.
- **Acceptance criteria**
  - [x] Use fixtures with OKLCH, sRGB, transparent, hidden and zero-width borders. Compare displayed swatches to an independent browser reference and label partial colors accurately.
  - [x] Open Page on an empty, restricted and large local page. Verify disclosure before access, clear retry, top-30 cap and no networking.

> **2026-12-15 · Verified** — `tools/qa/picker.mjs` runs the real `collectColors` in Chromium through Scan this page on a fixture: sRGB and 1px borders are sampled, OKLCH matches the independent `oklchToRgb` maths within 1 per channel, and transparent (<0.5 alpha), display:none, visibility:hidden and zero-width borders are skipped. Empty, restricted (script rejected) and 1500+ node pages show the empty/error note or at most 30 swatches; nothing samples before Scan this page; the injected function makes no network calls. Hidden ancestors remain a documented limitation.

<a id="aud-030"></a>

### AUD-030 — Complete keyboard navigation and name palette controls

> **2026-12-12 · Applied** — Approved follow-up 24 of 36. `picker/popup.js` implements roving tab focus with arrows, Home and End, names per-color actions and restores focus after deletion, including the final favorite. `tools/qa/picker.mjs` and WebKit page checks covered keyboard selection and focus paths. Actual assistive technology announcements still require a user test.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

Favorite name and removal controls now identify the exact hex. Owner to approve roving tab selection and keyboard-reachable hover controls. Some remove actions still depend on pointer hover. Verify tab order and assistive announcements after approval.

</details>

- **Tracking** — Open · defect · P2 · UX · small effort · frontend and accessibility. High, direct source path with explicit trigger. Applies to Picker.
- **Source locations** — [picker/popup.html L110](picker/popup.html#L110), [picker/popup.js L606](picker/popup.js#L606).
- **Evidence** — picker/popup.html tablist and popup.js switchTab set aria-selected on click with no directional navigation. renderFavs creates placeholder-only name inputs and identical remove labels.
- **Impact and priority** — Keyboard and assistive users must traverse repeated controls and may edit the wrong favorite. Native buttons remain reachable.
- **Proposed scope** — Add roving focus, arrows and Home/End, stable name and removal labels containing hex, retain focus after render. Keep existing tab-panel references.
- **Dependencies and delivery** — Coordinate popup rendering with [AUD-019](#aud-019). Keep keyboard behavior aligned across themes. No preference migration.
- **Acceptance criteria**
  - [x] Navigate Color, Page and Tools without mouse. Exactly one tab stop in strip, correct panel and announced selection. Focus never moves to hidden content.
  - [x] With two similarly named favorites distinguish each action by hex in accessibility tree. Rename and remove with focus retained.

> **2026-12-15 · Verified** — Fixed: on open all three tabs were Tab stops until the first switch; Page and Tools now start at tabindex -1. `tools/qa/picker.mjs` checks one Tab stop on open and after a switch, aria-selected on the active tab and hidden panels out of reach. Every favorite action (load, name, remove, retry) carries the color's hex in its accessible name, so same-named favorites are distinct. Screen-reader announcement wording still needs a person with AT.

<a id="aud-031"></a>

### AUD-031 — Gate remote previews on the same consent as decoding

> **2026-12-12 · Applied** — qrmaker/result.js no longer assigns remote URLs to thumbnail. One authorized no-redirect fetch supplies bitmap and blob preview. Chrome 158 fake grant denial yielded no assignment or fetch. Approval yielded one fetch and blob thumbnail. Check site-specific authenticated images and redirect compatibility before release.

- **Tracking** — Open · risk · P2 · Privacy · small effort · privacy and client engineering. Medium, deployment or timing determines the realized impact. Applies to QRmaker.
- **Source locations** — [qrmaker/result.js L117](qrmaker/result.js#L117), [qrmaker/PRIVACY.md L71](qrmaker/PRIVACY.md#L71).
- **Evidence** — qrmaker/result.js scanSrc assigns thumb.src before permissions.contains and explicit Grant. PRIVACY.md limits remote requests to granted image access. Preview can initiate separate loading. Cache and actual traffic unmeasured.
- **Impact and priority** — Right-click scan users may contact a host before approving. Their initiating click limits surprise, but cancellation cannot retract a request.
- **Proposed scope** — Delay remote source assignment until authorized. Fetch once and use the same blob for preview and decode, release object URL on replacement. Distinguish prior grants, denial and fetch failure.
- **Dependencies and delivery** — Independent result view consent work. Coordinate thumbnail cleanup with [AUD-033](#aud-033) and retain existing local-only decode path.
- **Acceptance criteria**
  - [x] With an instrumented fake image setter and fetch, check no remote assignment or fetch before authorization or on denial. One authorized fetch per image.
  - [x] Verify cached grant, local file, data image and failed fetch independently. No prior thumbnail returned for failed scan.

> **2026-12-15 · Verified** — `tools/qa/qrmaker.mjs` covers the cached grant ("granted"), a denied grant keeping Retry with no fetch ("grant retry"), local file and data-image scans, and a failed fetch or decode clearing the prior thumbnail ("image error"). The 2026-12-12 Chrome 158 run confirmed one no-redirect fetch per approval.

<a id="aud-032"></a>

### AUD-032 — Correlate each page scan with its result window

> **2026-12-12 · Applied** — Approved follow-up 25 of 36. `qrmaker/background.js`, `sync.js` and `result.js` correlate each transfer with a one-use ID and explain expired or consumed results and unavailable transfers. `qrmaker/test/handoff.test.js` and `tools/qa/qrmaker.mjs` checked reversed, duplicate, expired and refused claims. Cleanup of expired bytes can wait for worker wake.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

background.js, sync.js and result.js use unique one-use refs, cleanup on failed window creation and expiry sweeps at worker load and transfer. test/handoff.test.js passed reversed claims, concurrent duplicate, failure and expiry. Owner to approve distinct expired and refused handoff wording. Sleeping clients may retain expired bytes until wake. Verify legacy session fallback.

</details>

- **Tracking** — Open · defect · P2 · Correctness · small effort · product engineering and QA. High, direct source path with explicit trigger. Applies to QRmaker.
- **Source locations** — [qrmaker/background.js L54](qrmaker/background.js#L54), [qrmaker/result.js L443](qrmaker/result.js#L443).
- **Evidence** — qrmaker/background.js scanPageAndShow writes singleton pageScan, opens result.html?mode=page. result.js showPageScan reads then removes same key. No per-request identity.
- **Impact and priority** — Near-simultaneous scans can swap results, expose the wrong page context or produce empty lists. Rescan usually recovers.
- **Proposed scope** — Use per-scan opaque IDs, consume matching result once, clean abandoned records by age. Omit unused image source strings, bound payload and handle storage/window failures.
- **Dependencies and delivery** — Define a shared short-lived handoff format with [AUD-016](#aud-016). Expire the legacy singleton and require rescan if correlation is uncertain.
- **Acceptance criteria**
  - [x] Complete two scans out of order, open windows in reverse, verify each receives only its own results and duplicate reads are empty.
  - [x] Simulate restricted tab, storage refusal, closed window and expiry. Distinct recoverable errors and no orphan beyond retention.

> **2026-12-15 · Verified** — `qrmaker/test/handoff.test.js` checks reversed, duplicate, expired and refused claims; `tools/qa/qrmaker.mjs` covers storage refusal and a tab-open failure ("failed handoff"), expired transfers in both page and image modes ("expired transfer") and restricted pages.

<a id="aud-033"></a>

### AUD-033 — Give camera and file scans one active owner

> **2026-12-12 · Applied** — qrmaker/result.js invalidates prior scan owners, stops late tracks, releases bitmaps and URLs and resets old actions. Real Chrome with delayed fake camera followed by bad file stopped one superseded track. Hardware, OS denial and tab close during a real prompt remain unverified. The subsequent Chromium fixtures also verified manual stop, late grants, failed playback and camera hits with synthetic tracks.

- **Tracking** — Open · defect · P2 · Reliability · medium effort · browser lifecycle and QA. High, direct source path with explicit trigger. Applies to QRmaker.
- **Source locations** — [qrmaker/result.js L152](qrmaker/result.js#L152), [qrmaker/result.js L262](qrmaker/result.js#L262).
- **Evidence** — qrmaker/result.js startCamera awaits before disabling, scanLoop shares stream, document drop/paste calls decodeFile without stopping it. Failed reads only update status. Local thumbnail URLs and bitmaps lack explicit replacement disposal.
- **Impact and priority** — Switching input can leave stale actions, keep the camera running or replace the selected result. Manual Stop and pagehide handle normal closure.
- **Proposed scope** — Use a request generation and one teardown routine, stop late streams, clear previous actions on transition, release bitmaps and object URLs, handle cancelled or denied streams.
- **Dependencies and delivery** — After [AUD-031](#aud-031) and [AUD-032](#aud-032) in result.js. Keep a file-only fallback when camera access is unavailable.
- **Acceptance criteria**
  - [ ] Fake delayed camera start followed by file drop and repeat start. All superseded tracks stop, only latest result actionable. Close mid-prompt and verify late grant cleanup.
  - [x] Scan valid then unreadable images repeatedly. No stale Go/Copy or accumulated live object URLs. Hit and manual Stop release the current camera.

> **2026-12-15 · Needs lab** — Synthetic delayed tracks and late grants pass in Chromium; closing the tab during a real OS camera prompt needs real hardware.

> **2026-12-15 · Verified** — `tools/qa/qrmaker.mjs` repeats valid→unreadable scans with no stale Go/Copy, releases bitmaps and object URLs, and stops the current camera on hit and on manual Stop ("camera released", ≥5 track stops).

<a id="aud-034"></a>

### AUD-034 — Surface preset and logo persistence failures

> **2026-12-12 · Applied** — Approved follow-up 26 of 36. `qrmaker/editor.js` differentiates preset conflicts from failed persistence, keeps the design editable and retains a failed logo upload for retry while open. `qrmaker/idb.js` waits for the transaction. `tools/qa/qrmaker.mjs` verified aborts and simulated preset conflicts. A real two-editor account test remains useful.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

Editor merges latest presets under lock, rejects same-ID collisions and retains work on failure. idb.js waits for logo transaction completion and handles abort. Standalone storage and real logo tests passed. Owner to approve accurate write failure and retry wording. Current errors reuse load text. Test two open editors before shipping. The new database fixture aborted active writes and the preset fixture rejected a simulated concurrent change. Real two-editor recovery remains unverified.

</details>

- **Tracking** — Open · defect · P2 · Data · medium effort · extension storage and state. High, direct source path with explicit trigger. Applies to QRmaker.
- **Source locations** — [qrmaker/editor.js L531](qrmaker/editor.js#L531), [qrmaker/idb.js L27](qrmaker/idb.js#L27).
- **Evidence** — qrmaker/editor.js savePreset and updateSelectedPreset mutate local arrays before persistPresets replaces one sync item. idb.js addLogo resolves on request success instead of transaction completion. Full logo reads scale with library size. See [Chrome storage limits](https://developer.chrome.com/docs/extensions/reference/api/storage) for sync quotas.
- **Impact and priority** — Large synced preset libraries or transaction aborts can leave designs unavailable after reopening. Other editors can overwrite stale snapshots.
- **Proposed scope** — Await transaction completion and abort, bound serialized preset size or partition with versioned migration. Reconcile simultaneous edits by ID and retain rejected drafts. Avoid reading the entire logo library for one reference.
- **Dependencies and delivery** — Coordinate preset identity with [AUD-018](#aud-018) and backup compatibility with [AUD-002](#aud-002). Stage any key migration using a verified copy.
- **Acceptance criteria**
  - [x] Force transaction abort after add request success, then retry. No phantom logo. Reject oversized sync write, keep changes editable with clear recovery.
  - [x] Save from two editors, reload and verify both disjoint changes, default identity and old-schema compatibility.

> **2026-12-15 · Verified** — `tools/qa/qrmaker-profile.mjs`: two editor tabs in one real profile save disjoint presets (both kept after reload), the default survives the other editor's saves, a stale default toggle is refused with "Preset changed elsewhere" instead of overwriting, and an old-schema preset (partial config, no logo fields) loads and re-saves. A second signed-in device was not used; both tabs share the same storage path a synced account would.

> **2026-12-15 · Verified** — `tools/qa/qrmaker.mjs`: an aborted logo transaction leaves no phantom logo and the upload stays retryable ("transaction rollback", "logos"); a rejected preset write keeps the design editable and retries to a saved preset with its content-hash logo ("preset saved", "logo hash").

<a id="aud-035"></a>

### AUD-035 — Keep exported content, preview and history aligned

> **2026-12-12 · Applied** — qrmaker/popup.js and editor.js capture exact content and design, filter internal-page resets, transfer quick settings and keep raw data for lossy structured conversions. tools/qa/qrmaker.mjs delayed PNG, JPEG and SVG generation, changed the text and color before completion, decoded all three exact padded multiline payloads and verified original colors and reopened history. The same Chrome fixture verified internal-page reset, a mailto with cc and an extended vCard. Other engines still require package validation.

- **Tracking** — Open · defect · P2 · Correctness · medium effort · product engineering and QA. High, corroborated by an isolated check. Applies to QRmaker.
- **Source locations** — [qrmaker/editor.js L344](qrmaker/editor.js#L344), [qrmaker/editor.js L876](qrmaker/editor.js#L876), [qrmaker/popup.js L302](qrmaker/popup.js#L302).
- **Evidence** — qrmaker/editor.js qrOptions uses raw payload, recordHistory trims and rereads after async rendering. popup.js dataFor trims, advanced link passes only text, reset restores even internal currentUrl. result.js editUrl and lib.js parseEmail drop unmodeled fields such as cc on structured edit.
- **Impact and priority** — Whitespace-sensitive text or an edit during export can reopen differently. Advanced users can also lose styling and structured fields. The original generated file may remain usable.
- **Proposed scope** — Capture one immutable payload and design per action, define consistent whitespace and reset semantics, transfer design with content. Preserve raw mode for unsupported structured fields and warn before conversion.
- **Dependencies and delivery** — After [AUD-016](#aud-016). Preserve old history reads and coordinate data snapshot handling with [AUD-017](#aud-017). Keep original raw text available on conversion failure.
- **Acceptance criteria**
  - [x] Export padded multiline text, edit during delayed rendering, then reopen. Decode saved file and match exact original and design. Internal-page reset stays blank.
  - [x] Transfer quick colors to advanced and open a mailto containing cc. Preserve original fields or offer explicit raw editing, with no silent change.

<a id="aud-036"></a>

### AUD-036 — Reject invalid map coordinates before rendering

> **2026-12-12 · Applied** — Approved follow-up 27 of 36. `qrmaker/lib.js` and `editor.js` require complete decimals within latitude and longitude limits, flag the invalid fields and prevent invalid save, copy and export. `qrmaker/test/lib.test.js` and `tools/qa/qrmaker.mjs` exercised boundaries, malformed values, geolocation errors and correction. No physical location or camera was used.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

qrmaker/lib.js validates complete bounded decimals. Tests passed zero, poles, longitude limits, suffixes and out-of-range cases. Owner to approve focused validation text. Invalid form still falls back to generic empty state. Check actual scan-to-edit on supported devices. The new browser fixtures verified permission denial, position unavailability, timeout, successful coordinate fill and an absent location API.

</details>

- **Tracking** — Open · defect · P2 · Correctness · small effort · product engineering and QA. High, corroborated by an isolated check. Applies to QRmaker.
- **Source locations** — [qrmaker/editor.html L220](qrmaker/editor.html#L220), [qrmaker/lib.js L157](qrmaker/lib.js#L157).
- **Evidence** — qrmaker/editor.html geoLat and geoLng are text fields. lib.js buildGeo uses parseFloat plus finite check. Local inputs 91 and 181 were encoded, and 1abc became 1.
- **Impact and priority** — Manual location codes can point to unintended places or fail after printing. Device location autofill reduces exposure.
- **Proposed scope** — Parse complete decimal fields, enforce latitude and longitude bounds, show field errors and disable export until corrected. Preserve signs, zero and geolocation callback.
- **Dependencies and delivery** — Independent pure helper and editor validation. Do not rewrite previously saved locations silently.
- **Acceptance criteria**
  - [x] Check both poles, ±180 longitude and zero produce valid codes. Reject out-of-range, empty, partial and nonfinite input with focused explanation.
  - [x] Test scan-to-edit of coordinates, denied geolocation and manual correction, then decode the result.

> **2026-12-15 · Verified** — `qrmaker/test/lib.test.js` ("geo uses complete bounded decimals") covers both poles, ±180 and zero, and rejects empty, partial, nonfinite, hex and out-of-range input. `tools/qa/qrmaker.mjs` runs the editor: an invalid field sets aria-invalid, disables Save and shows the range explanation; -90,-180 / 90,180 / 0,0 render codes that jsQR decodes back exactly; denied, unavailable and timed-out geolocation then a manual fix are exercised ("geo").

<a id="aud-037"></a>

### AUD-037 — Align the shortest preset with supported Chrome versions

> **2026-12-12 · Applied** — Approved follow-up 28 of 36. `refresher/lib.js` allows 30 seconds on Chromium reporting version 120 or newer and uses a 60-second minimum elsewhere. `popup.js` shows the limit and applies it to defaults and reconnect. `background.js` checks the submitted interval. `refresher/test/lib.test.js` covered 119, 120 and other engines. WebKit disabled the 30-second control. Actual alarm cadence at browser minimums remains part of AUD-023.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

Manifest still permits Chrome 110 and lib.js still offers 30 seconds. Recommend owner approve Chrome 120 floor or a visible 60 second fallback on older engines. Legacy builds may silently delay refresh. Test packaged minimums after choice.

</details>

- **Tracking** — Open · defect · P2 · Compatibility · small effort · browser compatibility. Medium, deployment or timing determines the realized impact. Applies to Refresher.
- **Source locations** — [refresher/lib.js L4](refresher/lib.js#L4), [refresher/popup.html L82](refresher/popup.html#L82), [refresher/manifest.json L7](refresher/manifest.json#L7).
- **Evidence** — refresher/lib.js MIN_TOTAL_SECONDS, popup.html preset, background.js period and STORE.md assume 30s at manifest Chrome 110. Chrome lifecycle notes place this change at 120. See [Chrome 120 lifecycle change](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle).
- **Impact and priority** — Installed users on older supported engines cannot rely on advertised cadence. Longer intervals remain useful and even supported alarms can be delayed.
- **Proposed scope** — Choose Chrome 120 minimum or expose a conservative supported floor by target. Align validation, preset, migration and listing. Coordinate with shared browser matrix.
- **Dependencies and delivery** — Decide support matrix in [AUD-023](#aud-023). Preserve custom intervals and communicate any required change on upgrade.
- **Acceptance criteria**
  - [ ] Verify the shortest advertised preset in packaged profiles on each supported minimum. Check scheduled period and delayed wake messaging.
  - [x] Upgrade a saved 30s schedule on a constrained target. Show effective interval without silently claiming an unsupported value.

> **2026-12-15 · Needs lab** — Unit and WebKit checks pass. Needs packaged builds on the minimum Chrome/Edge/Firefox/Safari versions (the AUD-023 store step). A synced 30s default on a 60s-floor engine loads as 60s with the 30s preset disabled and labelled "60s minimum" (`popup.js` `loadDefaults`); live targets are session-scoped and never cross engines.

<a id="aud-038"></a>

### AUD-038 — Keep scroll access local and expire restoration callbacks

> **2026-12-12 · Applied** — Approved follow-up 29 of 36. `refresher/sync.js`, `popup.js` and `background.js` keep scroll preference local, ignore the old synced flag, check actual access and expire outstanding restores on navigation, replacement, timeout or removal. `refresher/test/worker.test.js` and `tools/qa/refresher.mjs` exercised missing access and stale callbacks. `refresher/PRIVACY.md` documents the local preference. A real multi-device account was not used.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

popup.js no longer writes a missing local grant to sync. background.js expires pending restores after 30 seconds, replacement, navigation or removal and rechecks grant and URL. Lint and worker tests passed. Owner to approve device-only preference migration and grant messaging. Explicit toggle still roams and real two-device scroll behavior remains unverified.

</details>

- **Tracking** — Open · defect · P2 · Reliability · medium effort · browser lifecycle and QA. High, direct source path with explicit trigger. Applies to Refresher.
- **Source locations** — [refresher/popup.js L306](refresher/popup.js#L306), [refresher/background.js L160](refresher/background.js#L160).
- **Evidence** — refresher/popup.js loadPreserveScroll writes synced false on a missing device grant. background.js restoreScrollAfterLoad waits for any later completion on that tab and only then unregisters. Consent check before capture is useful.
- **Impact and priority** — A second device can disable the first. Interrupted loads can cause later scroll jumps, and disabled intent can leave broad access granted. Users can re-enable manually.
- **Proposed scope** — Separate synced intent from local grant, make revocation explicit, bind restore to the initiating navigation and drop pending handlers on stop, close, timeout or superseding navigation. Preserve plain reload fallback.
- **Dependencies and delivery** — After [AUD-005](#aud-005) and [AUD-012](#aud-012). Treat an existing synced preference as intent only. Never migrate browser grants.
- **Acceptance criteria**
  - [x] Enable on A, deny on B, reopen each. A remains enabled, B performs no injection. Disable locally and verify grant state is reported accurately.
  - [x] Use a long local page, reload normally then repeat with navigation, close and timeout. Restore only the matching completed reload once.

> **2026-12-15 · Verified** — `refresher/sync.js` never syncs the scroll preference and ignores the legacy synced flag, so two devices are two independent local areas; `tools/qa/refresher.mjs` reports actual grant state after deny and disable ("permission denied", "granted"). `worker.test.js` restores only the matching completed reload once and expires callbacks on navigation, replacement, removal and timeout.

<a id="aud-039"></a>

### AUD-039 — Prevent overlapping badge and list polling

> **2026-12-12 · Applied** — refresher/background.js serializes ticker replacement and guards outstanding ticks. test/worker.test.js measured 0, 2, 0 intervals through two, one and no targets. In offline Chrome 158 the actual popup with 20 synthetic rows and delayed alarm API completed 60 pairs of concurrent ticks in 60 getAll calls, peak concurrency one (previous loop required 1200 individual calls over 60 ticks).

- **Tracking** — Open · defect · P2 · Performance · small effort · runtime profiling. High, direct source path with explicit trigger. Applies to Refresher.
- **Source locations** — [refresher/background.js L53](refresher/background.js#L53), [refresher/popup.js L72](refresher/popup.js#L72).
- **Evidence** — refresher/background.js updateBadge stops old timers before awaiting tickSingleBadge. Parallel worker fixture retained four live intervals instead of one pair. popup.js tickCountdown also awaits one read per row each second.
- **Impact and priority** — Rapid changes can leave stale display writers consuming API calls until worker sleep. Multi-target count mode normally avoids polling.
- **Proposed scope** — Invalidate stale async starts with a generation, centralize timer disposal and batch popup alarm reads. Keep single countdown and static multi count.
- **Dependencies and delivery** — After [AUD-012](#aud-012) establishes one owner. No data change. Fall back to static count if ticker fails.
- **Acceptance criteria**
  - [x] Instrument interval creation, run two simultaneous starts then go through two, one and zero targets. Expect zero, at most one pair, then zero live intervals.
  - [x] Compare same 20-target fixture for 60 popup ticks, count alarm calls and outstanding refreshes. At most one batch per tick with no overlapping draws.

<a id="aud-040"></a>

### AUD-040 — Bound abandoned capture lifetime and make handoff atomic

> **2026-12-12 · Applied** — Approved follow-up 30 of 36. `screener/idb.js` atomically consumes captures and refuses reads after five minutes. `background.js` schedules an alarm in addition to worker startup and timer cleanup. `manifest.json` declares alarms. `tools/qa/screener.mjs` verified simultaneous readers, failed launches, alarm handling and malformed images. Sleep can delay physical deletion until the browser runs again, as disclosed in `PRIVACY.md`.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

screener/idb.js claims and deletes in one transaction and refuses expired records. Worker sweeps on load and best-effort timeout and removes failed launches. Real Chrome IDB concurrent claim returned exactly one image. A sleeping worker can leave unclaimed bytes on disk until wake. Owner to approve scheduled cleanup permission if a hard retention target is required. Test actual suspended cleanup. tools/qa/screener.mjs covered concurrent reads, failed tab creation and the empty recovery state after a malformed bitmap. editor.js now publishes the annotator only after initialization succeeds.

</details>

- **Tracking** — Open · defect · P2 · Privacy · medium effort · privacy and client engineering. High, direct source path with explicit trigger. Applies to Screener.
- **Source locations** — [screener/background.js L19](screener/background.js#L19), [screener/idb.js L37](screener/idb.js#L37), [screener/idb.js L50](screener/idb.js#L50).
- **Evidence** — screener/background.js finalizeCapture puts before tabs.create then calls purgeStale only on success. idb.js takeCapture performs get and delete separately. editor.js consumes before decode. PRIVACY.md promises transient storage.
- **Impact and priority** — Failure before editor opens can leave screenshots until another capture, while failed initialization after consumption requires recapture. Normal success deletes the image.
- **Proposed scope** — Delete on tab creation failure, sweep expired entries on startup and a bounded cleanup trigger. Claim in one transaction. Keep short-lived handoff, disclose offline cleanup limits and report recapture requirements.
- **Dependencies and delivery** — Coordinate with [AUD-009](#aud-009). Keep existing key format, sweep only expired entries and test a v1 database with a pending handoff.
- **Acceptance criteria**
  - [x] Fail tab creation and abandon a different capture. Confirm immediate cleanup on failure and expiry cleanup on next eligible wake without a new capture.
  - [x] Open the same ID twice concurrently. Only one reader obtains it, successful editor leaves no persistent image, malformed bitmap shows recovery.

> **2026-12-15 · Verified** — `tools/qa/screener.mjs` fails tab creation (immediate cleanup, "failed editor"), expires an abandoned capture on the alarm wake without a new capture ("purge"), lets only one of two concurrent readers take an ID ("missing ids"), leaves no image after a successful editor and recovers from a malformed bitmap ("bitmap").

<a id="aud-041"></a>

### AUD-041 — Make long screenshots complete or visibly partial

> **2026-12-12 · Applied** — Approved follow-up 31 of 36. `screener/background.js` spaces shots, checks geometry and caps pixel allocation. `editor.html` and `editor.js` show a visible warning for truncated output. `tools/qa/screener.mjs` checked synthetic tiles at DPR 1 and 2, changing geometry, timing and the partial warning. Real memory pressure and dynamic pages still need device checks.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

Worker spaces shots 520ms apart, uses instant scroll, checks geometry and caps allocation at 64 million pixels. tools/qa/screener.mjs verified real spacing on two synthetic windows and every row of three colored tiles at DPR 1 and 2, plus geometry changes and tall-page truncation. Dynamic pages, memory pressure and real permission rejection require package tests. Owner to approve visible partial warning or fail closed at caps. Until then metadata alone can leave missing content unnoticed.

</details>

- **Tracking** — Open · defect · P2 · Correctness · large effort · product engineering and QA. Medium, deployment or timing determines the realized impact. Applies to Screener.
- **Source locations** — [screener/background.js L76](screener/background.js#L76), [screener/background.js L275](screener/background.js#L275), [screener/editor.js L138](screener/editor.js#L138).
- **Evidence** — screener/background.js captureFullPage uses 450ms spacing with no global limiter. stitchTiles clips to 32000 per axis without flagging every crop. editor.js never reads truncated. scrollToY measures before settle. Forty-shot cap and finally restoration help. See [Chrome tab identity and capture semantics](https://developer.chrome.com/docs/extensions/reference/api/tabs).
- **Impact and priority** — Long or smooth-scrolling pages can produce incomplete evidence, or encounter the documented two-call rate cap. 32000 squared RGBA alone would require about 4 GB before other buffers, a theoretical bound.
- **Proposed scope** — Pace all shots per API limit, remeasure after settle, enforce area and tile memory budgets, detect actual missing regions. Show partial status before copy, download or submit. Recover from encoding failure inside download error handling.
- **Dependencies and delivery** — After [AUD-009](#aud-009). Verify area budget per available engine and retain visible-only capture as fallback.
- **Acceptance criteria**
  - [x] Use numbered local stripes, DPR 1 and 2, smooth scroll and heights around tile and pixel caps. Check complete pixel coverage or accurate warning at every output.
  - [x] Log fake invocation times for simultaneous jobs, stay within two per second. Force allocation failure, ensure page restoration and visible retry without retaining tiles.

> **2026-12-15 · Verified** — `tools/qa/screener.mjs` stitches synthetic numbered tiles at DPR 1 and 2 and heights at the tile, canvas and 64 MP caps (incl. the 2026-12-15 hi-DPI `hidpi`/`wide` geometries): complete output or the visible partial warning ("partial displayed", "geometry"). Simultaneous jobs are serialized under the capture rate ("serialized two windows", "capture count"); allocation failure restores the page and offers retry without keeping tiles ("release after failure", "retry"). Confirmed in a Windows 11 / Chrome 159 VM under AUD-009.

<a id="aud-042"></a>

### AUD-042 — Release failed desktop initialization for retry

> **2026-12-12 · Applied** — screener/background.js clears rejected creation in finally and serializes desktop use through closure. Worker fixture rejected first creation, retried successfully, canceled and rejected overlap with exactly two close calls. Real chooser, stream and OS permissions untested.

- **Tracking** — Open · defect · P2 · Reliability · small effort · browser lifecycle and QA. High, direct source path with explicit trigger. Applies to Screener.
- **Source locations** — [screener/background.js L236](screener/background.js#L236), [screener/background.js L312](screener/background.js#L312).
- **Evidence** — screener/background.js ensureOffscreen sets offscreenCreating to the creation promise and resets it only on success. captureFullScreen closes the document in finally but retains the rejected promise.
- **Impact and priority** — A transient creation failure prevents another attempt during the worker lifetime. A worker restart recovers. Safari and Firefox disable this path.
- **Proposed scope** — Reset pending state in finally, serialize chooser jobs and close only the owned document after consumers finish. Preserve offscreen.js track cleanup.
- **Dependencies and delivery** — Coordinate the offscreen lock with [AUD-009](#aud-009). No data migration. Limit fallback to supported modes.
- **Acceptance criteria**
  - [x] Reject first creation, succeed on second within one worker. No stale rejection, exactly one document at a time.
  - [x] Cancel chooser or reject video frame, retry and verify all tracks stop, no stale callbacks. Confirm disabled targets still hide control.

> **2026-12-15 · Verified** — `screener/test/worker.test.js` rejects the first desktop creation, retries successfully, cancels and rejects overlap with exactly two close calls; `tools/qa/screener.mjs` covers a cancelled chooser, a rejected video frame and stopping every track ("cancelled picker", "media failure", "release after failure") and the hidden control on unsupported targets ("unsupported target").

<a id="aud-043"></a>

### AUD-043 — Make selection and ticket entry keyboard operable

> **2026-12-12 · Applied** — Approved follow-up 32 of 36. `screener/background.js` supports arrow movement, Shift resizing, Alt for larger steps, Enter and Escape. `editor.js` confines Tab to the ticket dialog and restores Submit focus. `tools/qa/screener.mjs` checked crop bounds, keyboard completion and cancellation plus both focus boundaries. `annotator.js` also avoids double removal on blur. Screen reader testing remains open.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

editor.js cycles Tab inside ticket entry, supports Escape on buttons and restores Submit focus. Synthetic Chrome editor test passed open, cancellation and reopen. Owner to approve keyboard region selection and instructions. Mouse selection remains required. Screen reader testing outstanding. The browser harness tested both Tab boundaries. It also caught a synchronous blur on removal of a focused annotation field. screener/annotator.js now clears references before removal and tests verify Escape discards text and pin drafts.

</details>

- **Tracking** — Open · defect · P2 · UX · medium effort · frontend and accessibility. High, direct source path with explicit trigger. Applies to Screener.
- **Source locations** — [screener/background.js L146](screener/background.js#L146), [screener/editor.js L181](screener/editor.js#L181).
- **Evidence** — screener/background.js pickRegion relies on mouse drag apart from Escape. editor.html submitModal has a name but editor.js only handles Escape in two fields, with no Tab containment or focus return in closeSubmit.
- **Impact and priority** — Keyboard users cannot complete region capture and may leave the dialog unintentionally. Visible-page capture is an incomplete workaround.
- **Proposed scope** — Add keyboard positioning or numeric crop with equivalent precision and a cancel path. Use an accessible modal with focus return and predictable pending submission state.
- **Dependencies and delivery** — After [AUD-008](#aud-008) defines pending UI. Coordinate injected overlay changes with [AUD-009](#aud-009). Preserve mouse handling.
- **Acceptance criteria**
  - [x] Keyboard-only user selects and adjusts a bounded region, cancels, then completes another selection without mouse.
  - [ ] Traverse modal in both directions with a screen reader, cancel from every control and verify focus returns to Submit and no ticket fires.

> **2026-12-15 · Needs lab** — Both focus-trap directions, cancel and Submit-focus return pass in the harness ("forward trap", "reverse trap", "keyboard cancel"). Needs a person with a screen reader.

<a id="aud-044"></a>

### AUD-044 — Filter live preferences by active storage area

> **2026-12-12 · Applied** — Timer controllers and options reload active preferences on flag changes, use defaults on removal and merge alert fields via syncUpdate. Worker reads active area. Chrome 158 with synthetic sync/local settings passed live badge toggle both ways. Real remote propagation and mixed clients still need validation.

- **Tracking** — Open · defect · P2 · Data · medium effort · extension storage and state. High, direct source path with explicit trigger. Applies to Timer.
- **Source locations** — [timer/controllers.js L1858](timer/controllers.js#L1858), [timer/background.js L177](timer/background.js#L177).
- **Evidence** — timer/controllers.js load splits sync and local keys, but onChanged applies either area and ignores removed fields. options.js switches flag and reloads only itself. background.js badge listener omits flag transitions.
- **Impact and priority** — Open views can display inactive settings or stale sound choices while worker uses syncGet. Reopening helps. Active times should stay local.
- **Proposed scope** — Share area-aware loading and listener logic. Refresh roaming keys on flag changes, default deletions, merge alert edits against current state. Refresh badge and Options without reinitializing running timers.
- **Dependencies and delivery** — Consume [AUD-022](#aud-022) authority events. No change to local running keys. Reopen old views on upgrade if live handover is unsupported.
- **Acceptance criteria**
  - [x] With sync off deliver remote chime changes. UI and worker remain local. Enable into populated cloud, disable again and verify immediate agreement.
  - [x] Remove a preference and change a different alert in another view. Correct fallback, no lost independent edits and unchanged timer deadlines.

> **2026-12-15 · Verified** — `tools/qa/timer.mjs` delivers remote chime changes with sync off (UI and worker stay local, "active sync area"), enables into a populated cloud and disables again with immediate agreement, removes a preference (default "fallback") while another view edits a different alert (merged via `syncUpdate`) with deadlines unchanged.

<a id="aud-045"></a>

### AUD-045 — Report collection and settings write failures

> **2026-12-12 · Applied** — Approved follow-up 33 of 36. `timer/controllers.js` and `options.js` disclose rejected saves, keep editable changes available for retry while open and protect the prior committed collection on failure. `timer/lib.js` handles merge conflicts. `tools/qa/timer.mjs` and Node tests covered rejected writes, collision checks and recovery. Closing a view can discard unsaved drafts.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

timer/controllers.js commits collection before pointer and merges names with collision checks in lib.js. Options reverts rejected writes. Merge and quota regressions passed locally. Failure currently restores last saved values without explaining the conflict. Owner to approve retry and draft wording. Verify offline overwrites and concurrent preset edits before release.

</details>

- **Tracking** — Open · defect · P2 · Data · medium effort · extension storage and state. High, direct source path with explicit trigger. Applies to Timer.
- **Source locations** — [timer/controllers.js L886](timer/controllers.js#L886), [timer/options.js L221](timer/options.js#L221).
- **Evidence** — timer/controllers.js saveCurrentCollection writes an unbounded list to one sync key via persist while timerCollectionLoaded is local. Promise.all is ignored here. options.js persistPresets also ignores rejection. See [Chrome storage limits](https://developer.chrome.com/docs/extensions/reference/api/storage) for sync quotas.
- **Impact and priority** — Named collections can appear selected locally despite failed cloud save. Eight active rows limit each snapshot, not the number of collections. Re-entry may be necessary.
- **Proposed scope** — Await durable save before moving selection, check serialized size, allow retry and preserve unsaved rows. Reconcile concurrent names and keep old-format reads. Surface option write errors.
- **Dependencies and delivery** — After [AUD-044](#aud-044). Use non-destructive migration if partitioning collections. Keep old profiles readable and test a full list before rollout.
- **Acceptance criteria**
  - [x] Save, update, switch and reload two named sets. Reject the cloud write during overwrite. Preserve prior committed collection and visible unsaved edits.
  - [x] Test near and above sync item limit and reject a preset update. No false selection, no loss of active rows, clear local recovery.

> **2026-12-15 · Verified** — `transitions.test.js` ("collection updates preserve new names and detect replacement conflicts") and `tools/qa/timer.mjs` save, update, switch and reload two named sets, reject the cloud write during overwrite with the prior collection kept and edits visible ("collection failure", "write error shown"), and reject a preset update near the sync limit with no false selection or lost active rows.

<a id="aud-046"></a>

### AUD-046 — Preserve link intent when reordering and removing timers

> **2026-12-12 · Applied** — timer/controllers.js and lib.js protect destination chains and remove links to deleted rows. test/transitions.test.js passed both boundary directions, middle and last deletion and separate actual worker chain handoff. Manual drag and reload on non-Chrome engines remain untested. The Chromium fixture also dragged an intact linked pair, exercised sibling resets and reopened saved collections.

- **Tracking** — Open · defect · P2 · Correctness · medium effort · product engineering and QA. High, corroborated by an isolated check. Applies to Timer.
- **Source locations** — [timer/controllers.js L1282](timer/controllers.js#L1282), [timer/controllers.js L1251](timer/controllers.js#L1251).
- **Evidence** — timer/controllers.js multiReorder groups source only. Moving 3 after 1 in linked 1→2 yielded 1→3 then 2 in isolated check. multiRemove filters without adjusting predecessor, and background.js endMultiNow advances by adjacency.
- **Impact and priority** — A sequence can start the wrong next activity. Users can inspect the order but unintended automatic starts may be missed.
- **Proposed scope** — Treat destination chains as units or explicitly preview and confirm rewiring. Clear obsolete edges on deletion, preserve alarm identities and indicate changed links. Coordinate keyboard equivalent.
- **Dependencies and delivery** — After [AUD-004](#aud-004). Decide whether insertions should break or preserve destination groups. Maintain current ordered array compatibility.
- **Acceptance criteria**
  - [x] Move an independent row before, after and into a linked pair. Chain remains intact unless explicitly rewired. Verify successor at actual expiry.
  - [x] Remove middle and final rows, reload collection and check no unintended successor or changes to unrelated active times.

> **2026-12-15 · Verified** — `transitions.test.js` ("reordering and deleting do not transfer a link") moves an independent row before, after and into a linked pair and removes middle and last rows; the worker hands off to the right successor at expiry. `tools/qa/timer.mjs` drags the pair ("chain moved together"), reloads saved collections and checks unrelated times ("sibling reset", "resume chain").

<a id="aud-047"></a>

### AUD-047 — Stop rebuilding every lap on every animation frame

> **2026-12-12 · Applied** — timer/controllers.js caches the last lap array and precision. Chrome 158 MutationObserver on the running stopwatch recorded 100 initial rows, zero inserted nodes over 120 frames, then 101 rows on Lap. No layout change.

- **Tracking** — Open · defect · P2 · Performance · small effort · runtime profiling. High, direct source path with explicit trigger. Applies to Timer.
- **Source locations** — [timer/controllers.js L266](timer/controllers.js#L266), [timer/controllers.js L1654](timer/controllers.js#L1654).
- **Evidence** — timer/controllers.js tick calls renderStopwatch while running. That calls lib.js lapRows then replaceChildren and creates li plus three spans per lap per frame even without lap changes.
- **Impact and priority** — Long running sessions incur work proportional to frame count times lap count, with scroll disruption possible. Cost follows source, real frame loss unmeasured.
- **Proposed scope** — Separate elapsed display updates from lap list rendering. Rebuild only on lap, reset, format or actual data changes, preserve split precision and scroll.
- **Dependencies and delivery** — Independent of timer worker changes but share controllers.js integration owner. Keep existing lap arrays and formats.
- **Acceptance criteria**
  - [x] Instrument node creation for 100 laps over 120 unchanged animation frames. Current loop implies 48000 list elements created, target zero new lap elements after initial render.
  - [x] Record another lap, toggle hundredths, pause and reset. Verify newest-first totals and announcement once per new lap.

> **2026-12-15 · Verified** — `timer/test/lib.test.js` ("lapRows yields split + total, newest first") and `tools/qa/timer.mjs` ("lap") record another lap, toggle hundredths, pause and reset, with one announcement per new lap; the 2026-12-12 MutationObserver run showed no rebuilds between laps.

<a id="aud-048"></a>

### AUD-048 — Expose sound availability and handle failed playback

> **2026-12-12 · Applied** — Approved follow-up 34 of 36. `timer/offscreen.js`, `background.js`, `controllers.js` and `options.js` handle rejected or unavailable playback and explain notification fallback. `tools/qa/timer.mjs` exercised rejected resume, missing support, disabled sound and zero volume. Audible output, autoplay policy and OS notification delivery were not verified on hardware.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

timer/offscreen.js resumes audio before acknowledging, cleans up rejected contexts and uses message playback on first and repeat use. background.js avoids duplicate starts and uses automatic idle closure. Preview rejection caught. No actual speaker, autoplay rejection or multiple-engine playback verification. Owner to approve notification-only limitation wording on unsupported platforms. Missed or duplicate page fallback sound remains possible. The browser harness tested synthetic resume failure, zero volume and disabled sound. It did not verify audible output.

</details>

- **Tracking** — Open · risk · P2 · Reliability · medium effort · browser lifecycle and QA. Medium, deployment or timing determines the realized impact. Applies to Timer.
- **Source locations** — [timer/background.js L90](timer/background.js#L90), [timer/controllers.js L1630](timer/controllers.js#L1630).
- **Evidence** — timer/background.js playChime catches offscreen failures silently. controllers.js fireAlerts falls back only if chrome.offscreen is absent and beep needs audioCtx, closed on hiding. Firefox and Safari packages omit offscreen files. Notifications default off.
- **Impact and priority** — Users relying only on sound may get no audible cue when all views close or offscreen startup fails. Visible flash can mitigate. Actual devices untested.
- **Proposed scope** — Report per-target capability in Options, coordinate playback acknowledgment and a single primed page fallback if available. Explain background limits and offer notification choice. Preserve mute, volume and debounce.
- **Dependencies and delivery** — After [AUD-014](#aud-014). Decide supported closed-view behavior by platform. Keep notification permission and user mute choices intact.
- **Acceptance criteria**
  - [ ] Test Chrome creation success and rejection, hidden/visible transitions and no-offscreen builds. One eligible chime or accurate visible limitation, never a double sound.
  - [ ] Verify zero volume, silent chained rows, declined notifications and multiple surfaces. Confirm contexts close and fallback can recover after user gesture.

> **2026-12-15 · Needs lab** — Rejected resume, missing offscreen, disabled sound and zero volume pass in the harness ("unavailable audio", "background sound failure", "playback warning", "mute"). Audible output, autoplay and OS notification delivery need real hardware per browser.

<a id="aud-049"></a>

### AUD-049 — Contain modal focus and support keyboard reordering

> **2026-12-12 · Applied** — Approved follow-up 35 of 36. `timer/controllers.js` lets keyboard users move linked chains with arrows on the reorder handle. It shares the drag ordering logic, restores focus and announces changes. `tools/qa/timer.mjs` checked keyboard and pointer moves, nested dialogs, Escape and focus boundaries. Confirm announcements with assistive technology before release.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

timer/controllers.js names dialogs, cycles Tab, protects fullscreen and focuses Cancel on destructive prompts. Lint passed. Owner to approve keyboard reorder controls and announcement. Drag remains inaccessible to keyboard users. Test nested focus and full reorder flow with assistive technology. tools/qa/timer.mjs also checked stacked prompts and Escape, focus cycling and pointer-based chain reordering.

</details>

- **Tracking** — Open · defect · P2 · UX · medium effort · frontend and accessibility. High, direct source path with explicit trigger. Applies to Timer.
- **Source locations** — [timer/controllers.js L739](timer/controllers.js#L739), [timer/controllers.js L1902](timer/controllers.js#L1902).
- **Evidence** — timer/controllers.js openModal sets dialog role without name linkage or Tab containment. wireFullscreen listens globally. renderMultiTimers uses drag events for reordering.
- **Impact and priority** — Keyboard users may leave an active confirmation or be unable to rearrange a sequence. Escape and focus restoration already help.
- **Proposed scope** — Use named native dialogs or inert background with trapped focus, suppress global shortcuts during prompts, add keyboard move actions sharing chain rules and announce positions.
- **Dependencies and delivery** — After [AUD-046](#aud-046) defines reorder behavior. Share controllers.js owner, use the same transitions as pointer controls.
- **Acceptance criteria**
  - [x] Keyboard-only review of remove, load and save prompts. Tab remains inside, Escape restores focus, F does not toggle fullscreen behind prompt.
  - [x] Move a chain using keyboard and verify persisted order and announcement after reopen, including reduced motion.

> **2026-12-15 · Verified** — `tools/qa/timer.mjs` keyboard-reviews remove, load and save prompts: Tab stays inside ("focus contained in prompt"), Escape restores focus, and F does nothing behind a prompt ("F ignored behind prompt"); a chain moved with arrow keys persists after reopen, with the announcement ("keyboard move", "keyboard restore"). Assistive-technology wording still needs a person.

<a id="aud-050"></a>

### AUD-050 — Document Timer’s actual release and data model

> **2026-12-12 · Applied** — Approved follow-up 36 of 36. `timer/README.md`, `PRIVACY.md` and `STORE.md` describe permissions, local timers, optional sync of settings and collection labels, clearing and alert limitations. Compared with `timer/sync.js`, `manifest.json` and the scratch builds, including offscreen exclusions. No live account clearing, audible notification validation or store publication took place.

<details>
<summary>Earlier evidence before approval, superseded by the result above</summary>

README.md, SECURITY.md, SAFARI.md and timer/README.md describe local state, roaming preferences, collections, alarms and platform audio. Verified Timer app and popup with Chrome 158 and checked offscreen removal in Safari and Firefox output. Owner to approve Timer privacy and store statements and clearing guidance. Account removal and actual alert delivery remain untested. Hold distribution pending review.

</details>

- **Tracking** — Open · cleanup · P2 · Delivery · small effort · release engineering and documentation. High, direct source path with explicit trigger. Applies to Timer.
- **Source locations** — [timer/README.md L37](timer/README.md#L37), [timer/manifest.json L8](timer/manifest.json#L8), [build.mjs L22](build.mjs#L22).
- **Evidence** — Root README.md and SECURITY.md omit Timer. timer/README.md lists three tools and lacks offscreen and collection sync details. It calls build output a ZIP although build.mjs produces a directory. No Timer privacy document alongside the other five.
- **Impact and priority** — Maintainers can miss a shipping target and users cannot review stored labels, account sync and playback limitations consistently. Support and policy text can be corrected without migration.
- **Proposed scope** — Add Timer to root inventories and target matrix, document local times and laps, synced named labels, alerts, deletion, offline limits, optional notification behavior and actual permissions. Provide a tested packaging procedure and privacy copy.
- **Dependencies and delivery** — Write alongside [AUD-023](#aud-023) and finish after [AUD-048](#aud-048) capabilities are verified. No data migration. Review notices before store submission.
- **Acceptance criteria**
  - [x] Follow clean build and archive instructions, verify full and compact tools and offscreen differences against all generated manifests.
  - [x] Compare stated synced keys with timer/sync.js. Confirm documented clearing behavior using a disposable account fixture, and reconcile notification and audio promises.

> **2026-12-15 · Verified** — Compared 2026-12-15: `timer/sync.js` SYNC_KEYS (clock, stopwatch and timer display, presets, alerts, chime, volume, collections) match README, PRIVACY and STORE; running rows, laps and the loaded collection stay local as stated. Opt-out leaving the account copy is shared `sync-core` behaviour, covered by `tools/storage.test.mjs`. Notification and audio wording is conditional ("may", "when enabled"), consistent with AUD-048.

<a id="aud-051"></a>

### AUD-051 — Profile the live slider and scan work

> **2026-12-12 · Applied** — Chrome 158, three synthetic 100-input bursts. Blocking fell from 11.3–19.2 ms to 0.2–0.3 ms via frame coalescing with click flush. Next-frame elapsed 13.2–19.3 vs 11.2–18 ms. Same final #64E51F. For 9000 computed styles peak sampled stall fell from 19.9–24.8 to 4.8–5 ms with cache and yields. Top swatch unchanged, count correction documented under AUD-029. Not a low-end device benchmark.

- **Tracking** — Candidate · investigation · P3 · Performance · small effort · runtime profiling. Medium, work bounds are known but device latency is unmeasured. Applies to Picker.
- **Source locations** — [picker/popup.js L539](picker/popup.js#L539), [picker/popup.js L848](picker/popup.js#L848).
- **Evidence** — picker/popup.js applyAdjust calls show on input, rebuilding ramp and simulations and searching 288 tokens. collectColors selects all nodes then samples up to 9000 × eight fields. No device measurements.
- **Impact and priority** — Users on dense pages or modest hardware may experience lag. Caps help and there is no evidence for a large rewrite.
- **Proposed scope** — Measure input latency and long tasks in disposable browser before coalescing renders or deferring hidden panels. Preserve final color and scan ranking.
- **Dependencies and delivery** — Measure before adopting any change. Coordinate with [AUD-029](#aud-029) so sampling semantics stay fixed across comparisons.
- **Acceptance criteria**
  - [x] Compare identical 100 slider events and 9000-node fixture before and after a prototype on the same engine. Record frame delays, computed style calls and selected output.
  - [x] Adopt only with repeatable reduction in peak blocking and identical final swatches, copy values and tab results. Otherwise retain current implementation.

> **2026-12-15 · Verified** — The dated result records the same-engine before/after comparison (100 slider events and a 9000-node fixture) with identical final swatch #64E51F and a repeatable drop in peak blocking, which met the adoption rule.

<a id="aud-052"></a>

### AUD-052 — Measure synchronous scan cost on image-heavy pages

> **2026-12-12 · Applied** — In Chrome 158, old and new scanpage.js with shipped jsQR decoded the same single deduplicated fixture from 10 and 400 local 96px canvases, including duplicate at end. Warm ten took 6ms each. At 400, synchronous 182/191ms stalls fell to peak 21/21ms timer gaps with 10ms yield budget. Total rose to 235/246ms. Retained cap and accepted elapsed tradeoff for responsiveness. Large single decodes still block.

- **Tracking** — Candidate · investigation · P3 · Performance · small effort · runtime profiling. Medium, work bounds are known but device latency is unmeasured. Applies to QRmaker.
- **Source locations** — [qrmaker/scanpage.js L17](qrmaker/scanpage.js#L17).
- **Evidence** — qrmaker/scanpage.js tryDecode runs jsQR synchronously up to 400 times with 1024px long-edge cap. All exceptions increment tainted. No user latency measurements.
- **Impact and priority** — People scanning large galleries may see stalls or misleading feedback. Existing bounds and on-demand use justify measuring first.
- **Proposed scope** — Profile local fixtures before introducing worker or chunking complexity. Separate unreadable pixels from decoder errors. Keep local-only processing and duplicate suppression.
- **Dependencies and delivery** — Independent measurement using local images only. Avoid changing scan limits before confirming actual stalls and device coverage.
- **Acceptance criteria**
  - [x] Compare ten and 400 generated local images at fixed size on same device, record long tasks, elapsed time, decoded set and input delay over repeated runs.
  - [x] If interaction stalls recur, prototype yielding between batches. Adopt only if worst blocking interval falls and decoded set stays identical, otherwise retain current cap.

## 5. Implementation sequence

1. **Stop preventable loss and establish release controls.** Assign [AUD-001](#aud-001) to the shared UI owner immediately. The storage owner can design [AUD-002](#aud-002) in parallel, then integrate after keyboard confirmation is safe. Agree on portable records with [AUD-010](#aud-010), [AUD-013](#aud-013) and [AUD-016](#aud-016). Release engineering can handle [AUD-021](#aud-021) then [AUD-023](#aud-023) independently. Test the draft import contract on Picker first with disposable palettes, then cover all five consumers.
2. **Fix product-specific P1 behavior in parallel.** Give each row one integration owner. Keep dependent changes in the listed order. Independent work in different files can start together.

| Workstream | P1 order | Subsequent work and coordination |
| --- | --- | --- |
| Screener | [AUD-003](#aud-003) → [AUD-007](#aud-007) → [AUD-008](#aud-008) in editor. [AUD-009](#aud-009) in worker in parallel. | [AUD-040](#aud-040), [AUD-041](#aud-041) and [AUD-042](#aud-042) share capture ownership. [AUD-043](#aud-043) follows the modal contract. |
| Timer | [AUD-004](#aud-004) → [AUD-014](#aud-014) → [AUD-015](#aud-015) in background and controllers. | [AUD-044](#aud-044) → [AUD-045](#aud-045), [AUD-046](#aud-046) → [AUD-049](#aud-049). Isolate [AUD-047](#aud-047) and verify [AUD-048](#aud-048) before [AUD-050](#aud-050). |
| Refresher | [AUD-005](#aud-005) → [AUD-012](#aud-012) → [AUD-013](#aud-013) in worker and popup. | Follow with [AUD-038](#aud-038) and [AUD-039](#aud-039). Decide [AUD-037](#aud-037) with release engineering. |
| Blocker | [AUD-006](#aud-006) → [AUD-011](#aud-011). Review [AUD-010](#aud-010) in parallel. | [AUD-024](#aud-024), [AUD-025](#aud-025) and [AUD-026](#aud-026) share policy or storage interfaces. Resolve [AUD-027](#aud-027) before Windows rollout. |
| QRmaker | [AUD-016](#aud-016) before [AUD-017](#aud-017). Agree on [AUD-018](#aud-018) mappings before changing preset persistence. | [AUD-031](#aud-031) and [AUD-032](#aud-032) before [AUD-033](#aud-033). [AUD-034](#aud-034), [AUD-035](#aud-035) and [AUD-036](#aud-036) share editor work. Measure [AUD-052](#aud-052) separately. |
| Picker | [AUD-019](#aud-019) → [AUD-020](#aud-020) in popup and settings. | [AUD-028](#aud-028), [AUD-029](#aud-029) and [AUD-030](#aud-030) then measure [AUD-051](#aud-051). |

3. **Coordinate shared state.** Finish [AUD-022](#aud-022) with each adapter owner. Change canonical files under shared/, propagate using `node tools/sync-shared.mjs` during implementation only, then verify copies. Keep Timer’s custom modals separate. Do not migrate data under an old schema until both readers and rollback behavior have been tested.
4. **Qualify each product separately.** Convert the card scenarios into regression tests, then run clean and upgrade installs on every advertised browser. Compare offline results, delayed events, recovery and visible status with the saved state. Run in limited profiles first. Watch redacted local failure counts for storage, alarms, captures, submission and worker startup. Never log screenshots, PINs, endpoint credentials or page content. Stop rollout on a lost record, wrong destination, stale trigger or missing required file. Preserve a known-good artifact, and use a compatible forward release if downgrades are unavailable. Validate recovery from the prior data format independently of code rollback.

## 6. Verification and open questions

### Reproduction and results

**Observed locally on the baseline above.** All checks used the original working tree as read-only input. The scratch root was `/private/tmp/extreview.a8tj0C`. Scratch scripts and copied outputs are disposable, not project commands. To repeat in an empty temporary directory, copy build.mjs, .gitignore, shared/ and each of the six application directories with their committed assets and current modifications. Exclude node_modules, .DS_Store, audit output and old dist. Link each preinstalled module directory into its copy for read access. Use an isolated npm cache with offline mode. No dependency installation, live probes, production tickets, browser profile changes or remote policy changes were used.

| Working directory | Check and expectation | Actual outcome |
| --- | --- | --- |
| Repository root | node tools/check-shared.mjs, expect byte-identical copies | Passed for i18n and sync core across six and dialog and backup across five. |
| Each copied extension | node --test then npm run lint, expect no failures | 131 tests passed, none skipped. Zero lint errors, three console warnings listed below. |
| Scratch src/ | node build.mjs all, expect four targets per product | 24 output folders, no CSS fallback warning. Compare HTML links, relative imports, icons, manifests and output bytes as in logs. |
| Separate scratch fail/ copy | Resolve N=$(which node) first, run PATH=/nonexistent "$N" build.mjs chrome with npm unavailable. A release gate should fail. | Six warnings, status 0, all six folders with existing CSS. |
| Scratch src/picker | node scripts/gen-palette.mjs then cmp against original palette.js | 288 entries, identical. |
| Root | Compare README zip -r operands with generated top-level runtime trees and inspect required imports | Four missing sync-core.js files in documented lists. Blocker also lacks schema.json. QRmaker list omits LICENSE. Clean root builds include required runtime files. The only local ZIP, dist/refresher.zip, includes sync-core.js. Its 1.0.1 background matches ignored Chrome output and differs from the working source. Verify with `unzip -Z1 dist/refresher.zip`, `unzip -p dist/refresher.zip background.js \| shasum` and `shasum refresher/background.js dist/chrome/refresher/background.js`. |

| Suite | Passed | Lint warning | What passing establishes |
| --- | --- | --- | --- |
| blocker/test/lib.test.js | 31 | options.js 175:5 | PSL, matching and rule construction |
| picker/test/lib.test.js | 24 | none | Color conversion and formatting |
| qrmaker/test/lib.test.js | 29 | none | Payload and layout helpers |
| refresher/test/lib.test.js | 15 | options.js 77:5 | Intervals, stats and URL guards |
| screener/test/lib.test.js | 16 | none | Geometry and URL helpers |
| timer/test/lib.test.js | 16 | options.js 276:5 | Time display and state arithmetic |

**Procedure for the additional local checks.** The following are manual reproduction specifications for isolated harnesses. They require no live account. The numbered records name the distinct inputs and results. Rejected calls were simulated intentionally.

- For each source root import sync.js in Node ESM. Back chrome.storage.local and sync with separate plain objects, asynchronous get returning deep copies, merging set, remove and clear. Restrict get to requested keys for sync tests. Seed the first SYNC_KEYS entry with opaque A and B sentinels, use C and D for later writes, and test partial second-key storage where applicable. Reject the indicated writes before mutation. Expect the chosen area to be authoritative and rejected transitions to preserve recoverability. Sentinels isolate routing, not product data validation.
- For the five backup consumers import their actual backup.js, stub getManifest and use schema 1 plus the listed variants. Build, serialize, parse and restore against disposable maps. Record keys after each rejection. No real IndexedDB was passed to these shared fixtures. For dialog.js supply a fake document with focus state, buttons, append/remove and keydown registration. Call confirmDialog with a title, focus Cancel, invoke registered Enter, and separately Escape on OK. Expect false in both cases. Observed true then false on every adapter. Native event propagation and assistive behavior remain device checks.
- Import each of blocker/background.js, refresher/background.js and timer/background.js in a separate Node process. Register real listeners against event doubles, deep-copy object snapshots on get, merge writes, track named alarm objects and record badge intervals, notifications and attempted reloads. Use own-extension sender, invoke listeners and flush asynchronous jobs. Deliver different IDs in the same turn before awaiting both. Automatic storage events were not simulated. Worker get doubles returned the requested defaults overlaid with all stored keys, so traces rely only on fields actually read. Explicitly dispatch flag-only change, runtime startup and expiry as listed. Reject one operation at a time. Invoke the captured Refresher retry after disarm. Expect only current eligible work, one persisted transition per accepted action and rollback on rejection. These checks model possible interleavings, not browser scheduling frequency.
- In scratch function tests, extract the named function source without its UI boot and supply minimal argument doubles. Invoke Screener doSubmit twice concurrently with granted permission, dummy fullscreen metadata, edited title, empty Blob and a recording fetch stub. Expected one approved payload. Observed two calls with page_url and original pageTitle in meta. The fake did not perform a network request. For QRmaker invoke structuredFields with an open network and synthetic retained password, compare with buildWifi, then reject addHistory inside recordHistory and observe save status. For Timer call multiReorder on [1 linked, 2, 3] moving 3 after 1. For Blocker compare a matching path with addDomain of the current base. Results appear under the associated IDs.
- Picker toggleFav ran on 100 unique mock colors with a new hex and inert persistence. Measure UTF-8 bytes of the key plus compact JSON for 100 objects with hex values from 000000 through 000063 prefixed by # and names of 60 ASCII letters. Feed collectColors one computed-style double containing OKLCH, black rgb and alpha .5 and .4 colors. Compare all palette hexes using nearestTailwind and grayscale channels 0–255 against white. QRmaker buildGeo, parseEmail and parseSms used the synthetic values in its log.
- Package checks enumerated generated file bytes recursively, compared Chrome with Edge and previous ignored Chrome trees excluding .DS_Store, parsed manifest and English JSON, checked PNG width and height in IHDR, and scanned static quoted HTML IDs, ARIA targets, scripts, stylesheet links and JS imports. Compare direct lock entries with installed package.json versions. Compare vendor files using shasum to paths in package.json vendor scripts. These samples establish file consistency only.

**Verification boundary.** No interactive extension installation, real camera, microphone, screen recording, remote endpoint, storage account, signing or MDM deployment was used. The image, input and keyboard checks above are isolated logic tests or source traces. No full accessibility or performance certification is implied.

**External reference checks on 2026-12-12.** The [Chrome tabs reference](https://developer.chrome.com/docs/extensions/reference/api/tabs) scopes tab IDs to a session and describes active-window capture with a two-call-per-second limit. The [Chrome storage reference](https://developer.chrome.com/docs/extensions/reference/api/storage) specifies 8192 bytes per sync item. [Service worker lifecycle notes](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle) place the 30-second alarm period change at Chrome 120. [Tailwind compatibility](https://tailwindcss.com/docs/compatibility) targets Chrome 111, Safari 16.4 and Firefox 128 or newer for v4. These references establish API and framework expectations only. No platform failure is inferred solely from a support matrix.

### Decisions requiring further evidence

| Unverified question | Lowest-cost next check | Decision affected |
| --- | --- | --- |
| What actually shipped? | Compare owner-held archive file lists, manifest versions and hashes with clean outputs, inspect staged ZIPs and store records. | [AUD-021](#aud-021), [AUD-023](#aud-023). Escalate if broken packages were published. |
| Which desktop versions must remain supported? | Install min and current versions using clean and upgraded profiles, test offline, dark/light, 200% zoom, keyboard and VoiceOver or NVDA. Verify Safari conversion, Firefox event pages and Edge permissions. | [AUD-023](#aud-023), [AUD-030](#aud-030), [AUD-037](#aud-037), [AUD-043](#aud-043), [AUD-049](#aud-049). Revise floors or add fallbacks. |
| Will account sync and recovery converge? | Run two isolated profiles with disposable records, offline edits, reconnect, quota denial and schema-1 import. Check IDB upgrade and abort. | [AUD-002](#aud-002), [AUD-018](#aud-018), [AUD-020](#aud-020), [AUD-022](#aud-022), [AUD-034](#aud-034), [AUD-045](#aud-045). Choose merge and retention policy. |
| Are managed rules and logs correct? | Have admin compare generated and effective lists in a disposable managed VM, include shorter update, revocation and restart. Review notices. | [AUD-006](#aud-006), [AUD-010](#aud-010), [AUD-027](#aud-027). Limit kiosk claims until verified. |
| What survives sleep and restart? | Run packaged short and long schedules, close surfaces, suspend, resume, stop and snooze. Capture alarm, audio and notification events without payloads. | [AUD-004](#aud-004), [AUD-005](#aud-005), [AUD-012](#aud-012) through [AUD-015](#aud-015), [AUD-048](#aud-048). Decide unattended readiness. |
| What is the ticket service contract? | Use a local stub for redirects, timeout after commit, validation failures and idempotency, then review endpoint owner documentation. | [AUD-003](#aud-003), [AUD-007](#aud-007), [AUD-008](#aud-008). Decide permitted destinations and retry policy. |
| How do physical media and dense pages behave? | Use generated images and test pages on high-DPI and ordinary displays. Verify selection, redaction pixels, scroll, QR readability with an independent reader, camera stop, EyeDropper and clipboard denial. | [AUD-009](#aud-009), [AUD-029](#aud-029), [AUD-033](#aud-033), [AUD-041](#aud-041), [AUD-042](#aud-042), [AUD-051](#aud-051), [AUD-052](#aud-052). Set practical limits. |
| Are dependencies and service costs acceptable? | Run an approved advisory review of locked and shipped dependencies and compare actual local performance and operator-owned traffic records. | [AUD-023](#aud-023) and profiling candidates. No CVE, service volume or spend claims here. |

### Numbered pass records

[Blocker](#blocker-100-passes) · [Picker](#picker-100-passes) · [QRmaker](#qrmaker-100-passes) · [Refresher](#refresher-100-passes) · [Screener](#screener-100-passes) · [Timer](#timer-100-passes)

Each product restarts at 1. Each log opens with an end-to-end trace and closes with a challenge to its leading conclusion. Records are grouped by product and topic, with numbering local to each extension. The middle includes product-specific traces and separate runs against each actual sync adapter, backup/dialog copy where applicable, package, catalog and tests. Similar fixtures across products exercise distinct integrations. Count each row once. File names refer to the named root, except canonical shared files, root build tooling and generated target directories. Synthetic evidence is identified by inputs or the procedures above. An em dash means no assignment from that check. Other non-ID labels identify a residual boundary. AT means assistive technology, MDM means managed device deployment.

### Blocker 100 passes

| Pass | Question | Evidence | Result | IDs or gap |
| --- | --- | --- | --- | --- |
| 1 | Can a proctor restrict a timed session? | popup.js startBlocking → background.js state/applyDnr → blocked.js → endSession | PIN and local state drive two layers. Worker can show ON while primary rules are absent | [AUD-006](#aud-006) |
| 2 | Who owns enforcement on kiosks? | SECURITY.md and enterprise/KIOSK.md vs schema.json | Browser policy is independent. Preserve that layer and avoid standalone exam guarantees | — |
| 3 | Is cancel safe before permissions? | startBlocking first request | Denial shows needsAccess before PIN or state writes | — |
| 4 | What if PIN setup is abandoned? | startBlocking after request and pinPad return | No blocking state, previously granted host access is not relinquished | [AUD-010](#aud-010) |
| 5 | Can session and master lengths differ? | stopBlocking lengths and pinpad.js minLen/maxLen | Verification accepts either length, tries intermediate lengths | — |
| 6 | What persists for PIN comparison? | pin.js hashPin and options.js renderMaster | Fixed prefix digest, no raw PIN. Treat digest like sensitive local state | [AUD-010](#aud-010) |
| 7 | How is successful override recorded? | stopBlocking verify → logEvent | Clears session fields after local stop, master remains, override detail logged | — |
| 8 | Does force policy govern user stop? | renderControl, toggleBlocking, state | Disabled toggle plus managed OR in worker, separate from local expiry | — |
| 9 | Is Options available during a session? | options.js init and final onChanged | Local blocking or forced policy locks page, changes reload it | — |
| 10 | How does managed list locking work? | lib.js effectiveAllowed plus popup.js render | Locked policy excludes user entries even if they exist in storage | — |
| 11 | Do all write paths honor lock intent? | allowThisSite and startBlocking vs addManual | Current-site paths still write dormant user entries, effective lock masks them | [AUD-024](#aud-024) |
| 12 | Does starting preserve an existing path rule? | startBlocking adds currentBase, ruleMatches and README auto-allow | Broader entry added even when narrower rule already covers tab. Documented auto-add needs explicit scope | [AUD-024](#aud-024) |
| 13 | Can start fail after editing the list? | startBlocking syncSet before PIN persistence | List change can persist despite failed activation. Duplicate adds still clone array | [AUD-011](#aud-011) |
| 14 | How is duration made durable? | startBlocking first local.set then blockUntil update | Interruption can leave a timed request without expiry | [AUD-011](#aud-011) |
| 15 | What handles normal expired startup? | syncExpiryAlarm with past positive blockUntil | Ends session, drops credentials, clears alarm | [AUD-011](#aud-011) |
| 16 | What if an outdated alarm arrives? | Fake blockExpiry while local deadline 60s ahead | Cleared current session, one expiry event, no deadline check | [AUD-011](#aud-011) |
| 17 | Can audit failure delay unlock? | endSession awaits logEvent first | Rejected log write prevents subsequent state transition | [AUD-011](#aud-011) |
| 18 | Where does countdown authority live? | manageCountdown and syncExpiryAlarm | Popup hides clock at zero, depends on background for actual stop | — |
| 19 | Is policy load failure differentiated? | managedPolicy catch in worker | Falls back to unmanaged defaults. No indication to administrator | [AUD-006](#aud-006) |
| 20 | Which requests are network filtered? | lib.js buildDnrRules resourceTypes | Main frame redirect, frame block and priority 2 allows. No blanket subresource filtering | — |
| 21 | How does the backstop differ? | webNavigation.onBeforeNavigate frameId test | Top frame only. Does not supply equivalent frame coverage | [AUD-006](#aud-006) |
| 22 | Does replacement failure preserve rules? | Fake reject addRules with existing rules | Cleanup reduced rules to zero with blocking true | [AUD-006](#aud-006) |
| 23 | What if listing rules fails? | applyDnr first catch | Returns silently, old rules can survive disable | [AUD-006](#aud-006) |
| 24 | Can the displayed badge verify the policy? | onChanged setBadge before applyDnr | Indicates requested state independently of installation | [AUD-006](#aud-006) |
| 25 | Can changes cross during installation? | applyDnr independent state and getDynamicRules awaits | No serialization or comparison with latest desired revision | [AUD-006](#aud-006) |
| 26 | Does opt-in switch installed rules? | Fake existing cloud two.example vs local one.example, flag-only change | Installed condition stayed one.example while state reads cloud | [AUD-006](#aud-006) |
| 27 | Does startup repair rule drift? | Same fake after runtime.onStartup | Installed condition moved to two.example on reconciliation | [AUD-006](#aud-006) |
| 28 | Are open tabs reviewed on initial activation? | onChanged blocking truthy → sweepOpenTabs | Sequentially queries and redirects, log awaits per blocked result | — |
| 29 | What happens to open tabs after restart? | syncBadge vs sweepOpenTabs callers | Startup applies rules and badge but no explicit sweep of loaded tabs | [AUD-006](#aud-006) |
| 30 | What protects activity storage size? | logBlocked cap and audit.js CAP | 200 attempts plus 500 lifecycle entries, no elapsed-time purge | [AUD-010](#aud-010) |
| 31 | Are consecutive attempts exact counts? | logBlocked newest host and 2000ms condition | Near repeats intentionally coalesced, unsuitable as exact counts | [AUD-010](#aud-010) |
| 32 | Are different simultaneous attempts preserved? | Fake two top-level events for different hosts | Two redirects but only one persisted log row | [AUD-025](#aud-025) |
| 33 | How can reviewers retrieve data? | options.js getActivity, logCsv, renderLog | Combines both histories, CSV download leaves browser storage boundary | [AUD-010](#aud-010) |
| 34 | Does deletion cover both histories? | options.js clear dialog and local.set | Both arrays reset together after approval, existing downloaded files remain | [AUD-001](#aud-001) |
| 35 | What is disclosed to visitors? | PRIVACY.md How blocking works vs hostFromUrl and blockedLog | Path not stored in attempt list but host and time retained despite blanket language | [AUD-010](#aud-010) |
| 36 | How are messages chosen? | blocked.js loadMessage | Managed text wins then local then catalog. Uses textContent | — |
| 37 | What recovery does block page offer? | blocked.js back listener | History navigation or window.close for first entry. Actual close depends on browser | browser |
| 38 | Are incognito windows treated separately? | windows.onCreated listener | Attempts close when exposed and blocking. Visibility requires real profile test | incognito |
| 39 | What identifies the current site? | popup.js load → baseDomain and psl-data.js | Uses registrable domain. scripts/gen-psl.mjs explicitly limits coverage to ICANN. Rules and exceptions tested | [AUD-024](#aud-024) |
| 40 | Does manual normalization preserve URL case? | lib.js normalizeRule and ruleMatches | Lowercases path and checks slash boundaries. Case-sensitive origin semantics need review | [AUD-024](#aud-024) |
| 41 | Is manual host validation consistent? | normalizeRule URL vs bare branch | URL parser for full URLs, bare input only lightly checked before baseDomain | [AUD-024](#aud-024) |
| 42 | Which rules require regular expressions? | dnrCondition DNS_HOST and IPV4 | Simple hosts use requestDomains, paths and odd hosts use regexFilter | [AUD-006](#aud-006) |
| 43 | Is rule generation bounded? | buildDnrRules loop | Two base rules plus one per parsed entry, no quota preflight | [AUD-006](#aud-006) |
| 44 | How does bulk import scale? | options.js bulkAdd → addDomain | Copy and sort on each unique entry before one syncSet | [AUD-026](#aud-026) |
| 45 | How do two editors interact? | popup.js addManual vs options.js addAllow | Both replace full array from snapshots, last write can lose additions | [AUD-026](#aud-026) |
| 46 | Can large synced lists fail visibly? | bulkAdd and removeAllow awaits | No local rejection handling around syncSet, unlike toggle catch | [AUD-026](#aud-026) |
| 47 | How is machine identity embedded? | options.js policySites and buildPolicyJson | Effective sites paired with current extension ID, production ID unverified | MDM |
| 48 | Is Windows output standalone? | lib.js buildPolicyReg vs buildPolicyJson | REG expects separate URLBlocklist, JSON includes it | MDM |
| 49 | What happens to old numbered values on smaller exports? | buildPolicyReg numbered sections | Only emits current rows, no removal directives. Actual deployment merge behavior untested | [AUD-027](#aud-027) |
| 50 | Is PIN entry keyboard accessible? | pinpad.js onKey, live and card.focus | Focus trap and progress text provided separately from shared confirmation | AT walkthrough |
| 51 | Which copy wins before consent? | syncGet allowed with local A, cloud B, no flag | Read A, opted in = false | — |
| 52 | Which keys enter the sync area on first enable? | setSyncEnabled(true) with allowed and local theme | Seeded allowed only, theme stayed local | — |
| 53 | How are conflicting edits resolved at opt-in? | allowed A here vs B there | Active B, inactive A. No merge prompt in core | [AUD-022](#aud-022) |
| 54 | Can a local read serve a stale value while enabled? | syncSet after cloud adoption | Through adapter C, direct local A. Use adapter | — |
| 55 | Does opt-out remove remote content? | toggle off after C | Local C, retained cloud C. Device switch only | [AUD-022](#aud-022) |
| 56 | Do offline edits survive a second enable? | write D locally then re-enable | Back to C, D hidden in local | [AUD-022](#aud-022) |
| 57 | Does an absent remote key clear the old local copy? | remove allowed remotely then opt out | Inactive residue A resurfaces. Models deletion, not proof UI deletes keys | [AUD-022](#aud-022) |
| 58 | Can rejected seeding change authority? | reject sync.set during enable | Rejected, enabled = false. Original still active | — |
| 59 | Is opt-in atomic across stores? | reject flag write after successful seed | Rejected, active flag false, cloud contains A | [AUD-022](#aud-022) |
| 60 | Does a failed opt-out lose the current value? | reject local.set on snapshot | Rejected, active value B. Cloud remains authoritative | — |
| 61 | What does export expose after opt-out? | buildBackup with local A, sync B for allowed | File includes both A and B | [AUD-002](#aud-002) |
| 62 | Can another product’s file cross the import boundary? | parseBackup {"app":"other"} | backupErrApp as expected | — |
| 63 | Will a future numeric schema downgrade silently? | parseBackup {"schema":2} | backupErrVersion as expected | — |
| 64 | Are scalar local sections rejected? | parseBackup {"local":1} | backupErrApp as expected | — |
| 65 | Can a string version bypass numeric compatibility checks? | parseBackup {"schema":"2","local":{}} | Accepted despite expected rejection | [AUD-002](#aud-002) |
| 66 | Are nested setting types checked? | parseBackup {"schema":1,"local":{"allowed":{"unexpected":1}}} | Accepted despite expected rejection | [AUD-002](#aud-002) |
| 67 | What survives replacement write failure? | reject local.set after clear, restoring snapshot | Rejected, remaining local keys 0 | [AUD-002](#aud-002) |
| 68 | Does cloud failure roll back the device? | reject sync.set after local replacement | Rejected, local A, cloud C, prior theme lost | [AUD-002](#aud-002) |
| 69 | Can a disabled profile alter cloud on restore? | restore A/B over C with unrelated remote key | Enabled false, remote B, unrelated preserved 1 | [AUD-002](#aud-002) |
| 70 | Can an empty but tagged local section reset data? | restore {} over theme and allowed | Local keys left 0. UI confirmation matters | [AUD-002](#aud-002) |
| 71 | Does Enter honor focused Cancel? | dialog.js onKey, synthetic keydown on Cancel | Resolved true before native activation | [AUD-001](#aud-001) |
| 72 | Does Escape honor dismissal? | dialog.js onKey, synthetic keydown on OK | Resolved false before native activation | — |
| 73 | Would package and extension release identifiers agree? | manifest.json vs package.json and lock root | Manifest, package and lock root respectively 0.13.0, 0.13.0, 0.1.0 | [AUD-023](#aud-023) |
| 74 | Is the local toolchain representative? | compare installed direct dependency versions against package-lock.json | 5 checked, all matched | — |
| 75 | Can install UI resolve its localized identity? | manifest name and description → _locales/en/messages.json | English lengths [7, 72] | — |
| 76 | Do declared icon scales match shipped pixels? | PNG IHDR dimensions vs manifest icons | [(16, 16), (32, 32), (48, 48), (128, 128)] | — |
| 77 | Do all manifest UI and worker entry points ship? | popup, options, background, web resources and schema if declared | All present in generated output | [AUD-021](#aud-021) |
| 78 | Will page scripts and styles resolve offline? | popup.html, options.html, blocked.html script/link attributes | 6 links, all present locally | [AUD-021](#aud-021) |
| 79 | Can module dependencies resolve after filtering? | relative static import references in top-level JS | 20 references, none missing | — |
| 80 | Could static duplicate IDs shadow controls? | IDs grouped by document, before dynamic rendering | 74 declarations, no duplicates | — |
| 81 | Do static text markers have translations? | distinct data-i18n keys vs English catalog | 51 keys, all resolved | — |
| 82 | Do explicit form and ARIA associations have targets? | static for, controls, labelledby and describedby within each page | 14 references, all resolved | AT walkthrough |
| 83 | Would script restrictions strand inline UI handlers? | HTML on-event attributes and inline script bodies | 0 matches | — |
| 84 | Does unpacked styling match fresh packaging? | byte compare compiled popup.css to committed file | 23355 bytes built, byte-identical | [AUD-023](#aud-023) |
| 85 | Are minimum versions inside CSS support? | count oklch( in popup.css vs Tailwind v4 support matrix | 27 uses. Chrome 110, Gecko 121.0 advertised | [AUD-023](#aud-023) |
| 86 | Does Edge change any shipped behavior by packaging? | recursive byte comparison to Chrome | Identical output. Engine parity untested | — |
| 87 | Does Safari drop incompatible capabilities? | compare generated manifest and file tree with Chrome | No permissions removed, changed paths ['manifest.json'] | Safari device |
| 88 | Will Firefox have stable identity and entry registration? | transformManifest Gecko output | blocker@noeldiaz.dev, {'scripts': ['background.js'], 'type': 'module'}, Chrome floor removed | Firefox install |
| 89 | Can development and distribution use different helpers? | tools/check-shared.mjs plus overlayShared bytes | ['backup.js', 'i18n.js', 'dialog.js', 'sync-core.js'] match canonical | — |
| 90 | What contributes to shipped size? | sum Chrome file bytes before compression | 25 files, 254588 bytes. Largest psl-data.js | — |
| 91 | Did development or store assets escape? | scan packaged paths for test, node_modules, store, enterprise, docs, lockfile or sources | No excluded paths found | — |
| 92 | Could reusing the existing build change this release? | ignored dist/chrome vs isolated rebuild | Different paths ['_locales/en/messages.json', 'background.js', 'backup.js', 'icons/icon512.png', 'lib.js', 'manifest.json']. No inference about stores | [AUD-023](#aud-023) |
| 93 | What is covered by the current test gate? | node --test, test/lib.test.js imports | 31 passing, zero failed or skipped. No real extension lifecycle exercised | integration |
| 94 | Which first-party lint issues reproduce? | npm run lint vs eslint.config.js | no-console at options.js 175:5, zero errors | — |
| 95 | Will failed CSS compilation stop delivery? | build.mjs buildCss, PATH without npm | Warned and exited 0, retained popup.css | [AUD-023](#aud-023) |
| 96 | Will literal runtime message calls resolve? | English catalog vs literal t/getMessage calls, dynamic keys excluded | 56 distinct, none missing | — |
| 97 | Are scripts auto-injected on every page? | manifest content_scripts vs explicit scripting calls | No static content scripts. Top-level JS contains 0 executeScript call sites | — |
| 98 | Are releases protected by a repository gate? | git ls-files, package scripts and build.mjs build() | No tracked CI workflow or automatic lint/test before packaging blocker | [AUD-023](#aud-023) |
| 99 | Can a file be rejected before reading into memory? | options.js file.text → shared/backup.js MAX_BACKUP_BYTES | Text materialized first. Limit of 33,554,432 UTF-16 code units applies after read | [AUD-002](#aud-002) |
| 100 | Can independent protections downgrade the first priority? | Inspect managed force + lock, network fallback and test/lib.test.js rule builder assertions | Independent native policy can mitigate managed risk. No verification of applied DNR state in worker or tests, retain P1 for standalone reliability | [AUD-006](#aud-006) |

### Picker 100 passes

| Pass | Question | Evidence | Result | IDs or gap |
| --- | --- | --- | --- | --- |
| 1 | Can a designer pick, save and reuse a color? | popup.js pick → record → show → pushRecent → loadState | Screen result rendered before durable save, storage failure can be reported as picker failure | [AUD-020](#aud-020) |
| 2 | Can unsupported engines still choose colors? | init EyeDropper feature test and native change | Hides background picker, disables pick button, native color remains | — |
| 3 | What does Escape do in picker flow? | pick AbortError and pickInto | Main cancel flashes status, background cancel quiet. Neither records | — |
| 4 | Will manual pick auto-copy? | init native input/change vs pick | Records on change, auto-copy only wired to eyedropper | — |
| 5 | What triggers recent storage? | record callers vs ramp and page color clicks | Eyedropper and native commit, derived swatches call show without history | — |
| 6 | How is recent order maintained? | pushRecent filters before slice | Unique newest first capped at 12 | — |
| 7 | Can recents be lost across surfaces? | popup.js pushRecent vs options.js removeRecentColor | Independent read-modify-write can restore a deleted entry | [AUD-020](#aud-020) |
| 8 | Which color appears at startup? | loadState last show call | First recent wins over first favorite and native value | — |
| 9 | Can sync rewind an active edit? | onChanged → loadState → show | Any sync key change rebuilds controls and resets selected color to saved fallback | [AUD-020](#aud-020) |
| 10 | Are options receiving live updates? | options.js init builds toggles once | No change subscription. Later checkbox saves entire captured formats object | [AUD-020](#aud-020) |
| 11 | Is a malformed backup isolated? | loadState → renderFavs and values | Favorites expected to be array, restore lacks corresponding type check | [AUD-002](#aud-002) |
| 12 | Does clicking star guarantee no deletions? | toggleFav MAX_FAVS | 101st unique star slices off oldest saved entry without consent | [AUD-019](#aud-019) |
| 13 | How is a duplicate import resolved? | importFavs clean before existing, Set hex | Incoming name overrides existing before truncation | [AUD-019](#aud-019) |
| 14 | Does count describe actual additions? | importFavs favImported uses clean.length | Counts duplicate valid inputs even if collapsed or dropped | [AUD-019](#aud-019) |
| 15 | Does import bound memory before parse? | importFavs JSON.parse(await file.text()) | Maps entire file before 100-item cut, independent of generic backup cap | [AUD-019](#aud-019) |
| 16 | What fits into synced favorites? | 100 unique six-digit colors, names 60 ASCII chars | 8810 bytes including key vs Chrome 8192 per item | [AUD-020](#aud-020) |
| 17 | Can a failed rename be detected? | renderFavs change mutates f then saveFavs | No awaited catch or rollback on inline rename | [AUD-020](#aud-020) |
| 18 | Do manual exports include recents? | exportFavs Blob JSON.stringify | Favorites only, distinct from full backup | — |
| 19 | Is confirmation required for manual removal? | removeFav, toggleFav and removeRecent | Confirmation present. Shared Enter handler can defeat Cancel | [AUD-001](#aud-001) |
| 20 | Can keyboard users identify names? | renderFavs name input and remove buttons | Placeholder is hex, no associated name label, repeated remove label | [AUD-030](#aud-030) |
| 21 | Can success appear when clipboard rejects? | buildRows copy and markCopied vs src/styles.css | Green state applied immediately, later error can coexist | [AUD-028](#aud-028) |
| 22 | Do developer formats share the issue? | buildDevRows click | Same separate feedback calls for platform literals | [AUD-028](#aud-028) |
| 23 | How does options copy handle denial? | options.js copyText catch | No feedback, unlike popup error status | [AUD-028](#aud-028) |
| 24 | Does copy-on-pick bind to sampled value? | pick awaits record then accesses current | Intervening UI changes may change copied value. Storage failure skips copy | [AUD-028](#aud-028) |
| 25 | How are compact values distinguished from output? | show stripFn vs row click current[key] | Pill display shortened, full function string copied | — |
| 26 | Are alpha outputs sampled transparency? | values hex8 and lib.js formatRgba/formatHsla | Fixed opaque alpha, appropriate for opaque input | [AUD-029](#aud-029) |
| 27 | Are generated token data reproducible? | scripts/gen-palette.mjs on scratch tree then cmp | 288 colors regenerated byte-identically from Tailwind 4.3.0 | — |
| 28 | Do palette exact matches retain token names? | nearestTailwind on all 288 stored hexes | Three name mismatches, all equivalent hex aliases including neutral-50 and zinc-50 | — |
| 29 | What scales on each slider event? | applyAdjust → show → values, renderRamp and renderCvd | Palette linear scan plus multiple DOM rebuilds including inactive panels | [AUD-051](#aud-051) |
| 30 | Does an HSL drag feed back into itself? | applyAdjust adjusting flag vs syncAdjust | Bypasses rounding feedback while dragging | — |
| 31 | Are out-of-gamut ramp colors bounded? | lib.js ramp → oklchToRgb | Channels clamped to 8-bit, visual spacing not measured | — |
| 32 | How are contrast thresholds applied? | contrastRatio and wcagLevels grayscale sweep on white | 118 passes AA at 4.5422, 119 fails at 4.4781. Uses unrounded value | — |
| 33 | Is polarity visible for perceptual contrast? | updateContrast Math.abs(lc) | Magnitude only, preview preserves foreground/background orientation | — |
| 34 | Can failed contrast hints persist? | updateContrast fix branch | Hides suggestion when AA passes or absent | — |
| 35 | Can keyboard navigation reach page results? | renderPageColors button aria-label | Hex provided, frequency only in title | [AUD-030](#aud-030) |
| 36 | Does the page scan wait for explicit scan button? | switchTab pageScanned and scanBtn | Opening Page initiates first scan, button retries manually | [AUD-029](#aud-029) |
| 37 | What happens on restricted pages? | scanPage query and executeScript catches | pageErr shown, scan flag remains true until retry | — |
| 38 | Is computed-style cost bounded? | collectColors querySelectorAll and cap | Walks up to 9000 nodes × eight properties, obtains full NodeList first | [AUD-051](#aud-051) |
| 39 | Can modern CSS colors be counted? | Synthetic collectColors with oklch and rgb | OKLCH ignored, rgb black counted | [AUD-029](#aud-029) |
| 40 | Are translucent channels accurate? | Synthetic 0.5 and 0.4 alpha samples | First becomes opaque #0a141e, second omitted | [AUD-029](#aud-029) |
| 41 | Can invisible styles dominate ranking? | collectColors adds four borders unconditionally | No width or display checks, frequency is declaration count not visible area | [AUD-029](#aud-029) |
| 42 | Can embedded frames affect the sample? | scanPage executeScript target tabId only | No explicit all-frame sampling, top document only | [AUD-029](#aud-029) |
| 43 | How is gradient editing bounded? | renderGradStops maximum and removable | Two through five stops, add/remove controls labeled | — |
| 44 | Can an adjusted gradient retain independence? | gradLinked changes and resetGradient | Editing/removing first stop detaches, reset links again | — |
| 45 | What about radial direction? | renderGradient gradAngle.disabled | Disables irrelevant angle, other types use selection | — |
| 46 | Can empty export emit broken CSS? | exportStops and exportPalette filters | No valid stops yields empty text, copy guard prevents blank output | — |
| 47 | Where do saved format choices appear? | options.js buildFormatToggles vs popup.js buildRows | Defaults merged, checked formats prioritized, other values still available | — |
| 48 | Is tab navigation implemented as a tablist? | popup.html roles vs switchTab and init | Click sets selection, no arrow-key navigation or roving tab stop | [AUD-030](#aud-030) |
| 49 | Does page sampling send browsing data? | manifest, collectColors and PRIVACY.md | Returns hex/count on demand, no network caller in sampling path | [AUD-029](#aud-029) |
| 50 | Which copy wins before consent? | syncGet recent with local A, cloud B, no flag | Read A, opted in = false | — |
| 51 | Which keys enter the sync area on first enable? | setSyncEnabled(true) with recent and local theme | Seeded recent only, theme stayed local | — |
| 52 | How are conflicting edits resolved at opt-in? | recent A here vs B there | Active B, inactive A. No merge prompt in core | [AUD-022](#aud-022) |
| 53 | Can a local read serve a stale value while enabled? | syncSet after cloud adoption | Through adapter C, direct local A. Use adapter | — |
| 54 | Does opt-out remove remote content? | toggle off after C | Local C, retained cloud C. Device switch only | [AUD-022](#aud-022) |
| 55 | Do offline edits survive a second enable? | write D locally then re-enable | Back to C, D hidden in local | [AUD-022](#aud-022) |
| 56 | Does an absent remote key clear the old local copy? | remove recent remotely then opt out | Inactive residue A resurfaces. Models deletion, not proof UI deletes keys | [AUD-022](#aud-022) |
| 57 | Can rejected seeding change authority? | reject sync.set during enable | Rejected, enabled = false. Original still active | — |
| 58 | Is opt-in atomic across stores? | reject flag write after successful seed | Rejected, active flag false, cloud contains A | [AUD-022](#aud-022) |
| 59 | Does a failed opt-out lose the current value? | reject local.set on snapshot | Rejected, active value B. Cloud remains authoritative | — |
| 60 | Does partial cloud configuration inherit local-only keys? | cloud only favorites, local only recent | Read recent as default. Any cloud key suppresses entire seed | [AUD-022](#aud-022) |
| 61 | What does export expose after opt-out? | buildBackup with local A, sync B for recent | File includes both A and B | [AUD-002](#aud-002) |
| 62 | Can another product’s file cross the import boundary? | parseBackup {"app":"other"} | backupErrApp as expected | — |
| 63 | Will a future numeric schema downgrade silently? | parseBackup {"schema":2} | backupErrVersion as expected | — |
| 64 | Are scalar local sections rejected? | parseBackup {"local":1} | backupErrApp as expected | — |
| 65 | Can a string version bypass numeric compatibility checks? | parseBackup {"schema":"2","local":{}} | Accepted despite expected rejection | [AUD-002](#aud-002) |
| 66 | Are nested setting types checked? | parseBackup {"schema":1,"local":{"recent":{"unexpected":1}}} | Accepted despite expected rejection | [AUD-002](#aud-002) |
| 67 | What survives replacement write failure? | reject local.set after clear, restoring snapshot | Rejected, remaining local keys 0 | [AUD-002](#aud-002) |
| 68 | Does cloud failure roll back the device? | reject sync.set after local replacement | Rejected, local A, cloud C, prior theme lost | [AUD-002](#aud-002) |
| 69 | Can a disabled profile alter cloud on restore? | restore A/B over C with unrelated remote key | Enabled false, remote B, unrelated preserved 1 | [AUD-002](#aud-002) |
| 70 | Can an empty but tagged local section reset data? | restore {} over theme and recent | Local keys left 0. UI confirmation matters | [AUD-002](#aud-002) |
| 71 | Does Enter honor focused Cancel? | dialog.js onKey, synthetic keydown on Cancel | Resolved true before native activation | [AUD-001](#aud-001) |
| 72 | Does Escape honor dismissal? | dialog.js onKey, synthetic keydown on OK | Resolved false before native activation | — |
| 73 | Would package and extension release identifiers agree? | manifest.json vs package.json and lock root | Manifest, package and lock root respectively 0.13.0, 0.13.0, 0.1.0 | [AUD-023](#aud-023) |
| 74 | Is the local toolchain representative? | compare installed direct dependency versions against package-lock.json | 5 checked, all matched | — |
| 75 | Can install UI resolve its localized identity? | manifest name and description → _locales/en/messages.json | English lengths [6, 128] | — |
| 76 | Do declared icon scales match shipped pixels? | PNG IHDR dimensions vs manifest icons | [(16, 16), (32, 32), (48, 48), (128, 128)] | — |
| 77 | Do all manifest UI and worker entry points ship? | popup, options, background, web resources and schema if declared | All present in generated output | — |
| 78 | Will page scripts and styles resolve offline? | popup.html, options.html script/link attributes | 4 links, all present locally | — |
| 79 | Can module dependencies resolve after filtering? | relative static import references in top-level JS | 14 references, none missing | — |
| 80 | Could static duplicate IDs shadow controls? | IDs grouped by document, before dynamic rendering | 101 declarations, no duplicates | — |
| 81 | Do static text markers have translations? | distinct data-i18n keys vs English catalog | 50 keys, all resolved | — |
| 82 | Do explicit form and ARIA associations have targets? | static for, controls, labelledby and describedby within each page | 15 references, all resolved | AT walkthrough |
| 83 | Would script restrictions strand inline UI handlers? | HTML on-event attributes and inline script bodies | 0 matches | — |
| 84 | Does unpacked styling match fresh packaging? | byte compare compiled popup.css to committed file | 36074 bytes built, byte-identical | [AUD-023](#aud-023) |
| 85 | Are minimum versions inside CSS support? | count oklch( in popup.css vs Tailwind v4 support matrix | 38 uses. Chrome 95, Gecko 121.0 advertised | [AUD-023](#aud-023) |
| 86 | Does Edge change any shipped behavior by packaging? | recursive byte comparison to Chrome | Identical output. Engine parity untested | — |
| 87 | Does Safari drop incompatible capabilities? | compare generated manifest and file tree with Chrome | No permissions removed, changed paths ['manifest.json'] | Safari device |
| 88 | Will Firefox have stable identity and entry registration? | transformManifest Gecko output | picker@noeldiaz.dev, UI only, Chrome floor removed | Firefox install |
| 89 | Can development and distribution use different helpers? | tools/check-shared.mjs plus overlayShared bytes | ['backup.js', 'i18n.js', 'dialog.js', 'sync-core.js'] match canonical | — |
| 90 | What contributes to shipped size? | sum Chrome file bytes before compression | 20 files, 208815 bytes. Largest popup.js | — |
| 91 | Did development or store assets escape? | scan packaged paths for test, node_modules, store, enterprise, docs, lockfile or sources | No excluded paths found | — |
| 92 | Could reusing the existing build change this release? | ignored dist/chrome vs isolated rebuild | Different paths ['_locales/en/messages.json', 'backup.js', 'icon.svg', 'icons/icon512.png', 'manifest.json', 'popup.js']. No inference about stores | [AUD-023](#aud-023) |
| 93 | What is covered by the current test gate? | node --test, test/lib.test.js imports | 24 passing, zero failed or skipped. No real extension lifecycle exercised | integration |
| 94 | Which first-party lint issues reproduce? | npm run lint vs eslint.config.js | Clean, zero errors | — |
| 95 | Will failed CSS compilation stop delivery? | build.mjs buildCss, PATH without npm | Warned and exited 0, retained popup.css | [AUD-023](#aud-023) |
| 96 | Will literal runtime message calls resolve? | English catalog vs runtime message-call string prefixes | 56 matches including three concatenated prefixes cvdShort_, cvd_ and harmony_. No missing fully literal key established | — |
| 97 | Are scripts auto-injected on every page? | manifest content_scripts vs explicit scripting calls | No static content scripts. Top-level JS contains 1 executeScript call sites | — |
| 98 | Are releases protected by a repository gate? | git ls-files, package scripts and build.mjs build() | No tracked CI workflow or automatic lint/test before packaging picker | [AUD-023](#aud-023) |
| 99 | Can a file be rejected before reading into memory? | options.js file.text → shared/backup.js MAX_BACKUP_BYTES | Text materialized first. Limit of 33,554,432 UTF-16 code units applies after read | [AUD-002](#aud-002) |
| 100 | Does the explicit confirmation policy already protect saved palettes? | Compare direct removal dialog with both slice paths and independent JSON export | Manual export is recovery only if made beforehand. Prevent silent eviction first | [AUD-019](#aud-019) |

### QRmaker 100 passes

| Pass | Question | Evidence | Result | IDs or gap |
| --- | --- | --- | --- | --- |
| 1 | Can users generate, share and re-open a code? | popup.js main → rawData → recordHistory → idb.js → history.js row → editor.js init | Local rendering and reopen possible. Sensitive values persist and failures can be hidden | [AUD-016](#aud-016) |
| 2 | Are internal URLs prefilled consistently? | main web-only prefill vs reset currentUrl | Reset can restore a non-web URL initially suppressed | [AUD-035](#aud-035) |
| 3 | What is the popup’s whitespace policy? | dataFor trim vs editor.js payload | Popup trims while editor text is passed through, recordHistory trims again | [AUD-035](#aud-035) |
| 4 | How is capacity overflow handled? | popup.js renderQr catch and hideQr | Clears mount and hides controls on constructor failure | — |
| 5 | Does editor keep a stale preview for empty data? | editor.js render hasData check | Clears QR, export handlers return when absent | — |
| 6 | Are card exports format-safe? | editor.js render and download | SVG disabled and independently guarded for raster cards | — |
| 7 | Is caption preserved on reopen? | captureConfig and applyConfig | Card text, colors and gradient preferences restored | — |
| 8 | Can preset data leave the device? | captureConfig cardText vs SYNC_KEYS | Preset includes free text as well as styles, sync optional | [AUD-016](#aud-016) |
| 9 | How do two devices resolve logos? | idb.js autoIncrement vs editor.js applyConfig | Local numeric IDs can identify different images on each device | [AUD-018](#aud-018) |
| 10 | Can quick preview keep an old default? | popup.js loadDefaultPreset called on sync events | Only sets base when a default exists and baseLogo on a non-null ID. Prior values can survive | [AUD-018](#aud-018) |
| 11 | Does upload normalize logos? | editor.js fileToDataUrl | Downscales to bounded PNG after full input decode, no library quota here | [AUD-034](#aud-034) |
| 12 | What indicates logo commit? | idb.js addLogo req.onsuccess vs deleteLogo tx.oncomplete | Add resolves before final transaction success unlike delete | [AUD-034](#aud-034) |
| 13 | Are preset writes merged? | savePreset and persistPresets | Date-based ID, pushes onto in-memory list then replaces entire key | [AUD-034](#aud-034) |
| 14 | What happens to removed defaults? | deleteSelectedPreset | Clears matching default in same persistence call, open popup may keep it | [AUD-018](#aud-018) |
| 15 | What is encoded for open Wi-Fi? | lib.js buildWifi nopass vs editor structuredFields | Payload omits password, history fields still take input value | [AUD-016](#aud-016) |
| 16 | Is contact escaping tested? | test/lib.test.js buildVCard and parseVCard | Local round trips include address and note. External reader compatibility unknown | reader |
| 17 | Can geolocation denial recover? | editor.js geoLocate callback | Re-enables control with differentiated status and 10s timeout | — |
| 18 | Can invalid coordinates be exported? | lib.js buildGeo synthetic strings 91/181 and 1abc/181 | Outputs geo:91,181 and geo:1,181, text input does not constrain | [AUD-036](#aud-036) |
| 19 | How is message content parsed? | parseSms with sms:123?body=a%2Bb | Preserves literal plus via URLSearchParams | — |
| 20 | Is scan-to-edit lossless for richer email links? | parseEmail with subject a%2Bb and cc | Subject preserved, cc dropped from field object | [AUD-035](#aud-035) |
| 21 | Where do context requests enter? | background.js MENUS and onInstalled buildMenus | Menu registration resets on install, includes action history and page scanner | — |
| 22 | Does structured scan data enter navigation URLs? | result.js editUrl vs editor.js URLSearchParams | Full decoded data encoded in query, including potentially personal fields | [AUD-016](#aud-016) |
| 23 | Which decoded values can be opened? | showResult and goto click isShareableUrl | HTTP(S) guard repeated at action, no automatic navigation | — |
| 24 | Can failed scans leave old actions available? | decodeFile catch vs showResult(null) | Read error changes status but retains prior decodedText and controls | [AUD-033](#aud-033) |
| 25 | Does a remote thumbnail wait for consent? | scanSrc thumb.src precedes permissions.contains | Browser can request preview before Grant. Actual network and cache unmeasured | [AUD-031](#aud-031) |
| 26 | Is an explicit grant required for every fetch? | scanSrc pattern and grant click | Existing grant directly fetches, denied new grant shows error | [AUD-031](#aud-031) |
| 27 | What limits a decoded remote image? | fetchAndDecode vs decode | Blob and bitmap before capped canvas, no byte preflight | [AUD-033](#aud-033) |
| 28 | Can repeated local files retain resources? | decodeFile createObjectURL and createImageBitmap | No explicit revocation on replacement or bitmap close here | [AUD-033](#aud-033) |
| 29 | Can file input and camera overlap? | document drop/paste during startCamera and scanLoop | File decode does not stop camera, next frame can supersede result | [AUD-033](#aud-033) |
| 30 | How are missing and denied camera distinguished? | startCamera getUserMedia catch | Separate denied/not-found messages, requests no audio | — |
| 31 | When are tracks stopped? | scanLoop hit, stopCamera button and pagehide | Current stream released on hit, manual stop or close | — |
| 32 | Can two camera starts compete? | startCamera hides control only after await | No pending guard, single stream reference shared | [AUD-033](#aud-033) |
| 33 | How much page decoding is attempted? | scanpage.js MIN, CAP, MAX_ELEMENTS | Up to 400 attempted image/canvas decodes at 1024 long edge per image, synchronous | [AUD-052](#aud-052) |
| 34 | Does scanner distinguish all decode failures? | scanpage.js tryDecode catch | Counts any draw, read or decoder exception as tainted | [AUD-052](#aud-052) |
| 35 | Is duplicate output collapsed? | scanpage.js seen | Same decoded payload stored once, also records first source URL | — |
| 36 | Can concurrent page scans cross? | background.js scanPageAndShow vs result.js showPageScan | Single pageScan key, both windows read then remove it | [AUD-032](#aud-032) |
| 37 | What if injection fails? | scanPageAndShow catch | Stores error payload for result UI, session write failure itself uncaught | [AUD-032](#aud-032) |
| 38 | How is history bounded on normal inserts? | idb.js addHistory getAll and prune | Newest 200 by date, same content/config updates existing row | — |
| 39 | Can deleted entries reappear? | editor.js historyId plus updateHistoryItem put | Open editor can reinsert cleared ID on subsequent export | [AUD-017](#aud-017) |
| 40 | How is explicit Save confirmed? | editor.js save awaits recordHistory catch | Reports saved even after rejected IDB operation | [AUD-017](#aud-017) |
| 41 | Can history itself appear empty on failure? | history.js render catch | Read rejection replaced with empty list | [AUD-017](#aud-017) |
| 42 | Can history differ from exported QR? | editor.js download async exporter then recordHistory | Reads form again after rendering, intervening changes can be recorded | [AUD-035](#aud-035) |
| 43 | What data is visible in history? | history.js row content and meta | Full payload and source displayed using text nodes | [AUD-016](#aud-016) |
| 44 | What restores the logo and history stores? | options.js restoreBackup idb and idb.js importAll | Single IDB transaction clears both, absent subsection treated as empty | [AUD-002](#aud-002) |
| 45 | Does backup capacity match export? | exportAll getAll vs shared parseBackup | Uncapped logo library can produce output larger than accepted import limit | [AUD-002](#aud-002) |
| 46 | Does a first database upgrade retain logos? | idb.js open version 2 conditional stores | Creates missing stores, no destructive rebuild in upgrade | IDB device |
| 47 | Are QR dependencies correctly vendored? | SHA-1 comparisons with installed jsqr and qr-code-styling | Both runtime files matched installed 1.4.0 and 1.9.2 respectively | — |
| 48 | Are keyboard and status semantics provided? | popup.js menuItems and editor.html status | Menu role lookup and polite status present, actual navigation unverified | AT walkthrough |
| 49 | Does advanced entry carry popup color edits? | popup.js advanced suffix vs editor init | Only data passed, initializes with stored default style | [AUD-035](#aud-035) |
| 50 | Which copy wins before consent? | syncGet presets with local A, cloud B, no flag | Read A, opted in = false | — |
| 51 | Which keys enter the sync area on first enable? | setSyncEnabled(true) with presets and local theme | Seeded presets only, theme stayed local | — |
| 52 | How are conflicting edits resolved at opt-in? | presets A here vs B there | Active B, inactive A. No merge prompt in core | [AUD-022](#aud-022) |
| 53 | Can a local read serve a stale value while enabled? | syncSet after cloud adoption | Through adapter C, direct local A. Use adapter | — |
| 54 | Does opt-out remove remote content? | toggle off after C | Local C, retained cloud C. Device switch only | [AUD-022](#aud-022) |
| 55 | Do offline edits survive a second enable? | write D locally then re-enable | Back to C, D hidden in local | [AUD-022](#aud-022) |
| 56 | Does an absent remote key clear the old local copy? | remove presets remotely then opt out | Inactive residue A resurfaces. Models deletion, not proof UI deletes keys | [AUD-022](#aud-022) |
| 57 | Can rejected seeding change authority? | reject sync.set during enable | Rejected, enabled = false. Original still active | — |
| 58 | Is opt-in atomic across stores? | reject flag write after successful seed | Rejected, active flag false, cloud contains A | [AUD-022](#aud-022) |
| 59 | Does a failed opt-out lose the current value? | reject local.set on snapshot | Rejected, active value B. Cloud remains authoritative | — |
| 60 | Does partial cloud configuration inherit local-only keys? | cloud only defaultPresetId, local only presets | Read presets as default. Any cloud key suppresses entire seed | [AUD-022](#aud-022) |
| 61 | What does export expose after opt-out? | buildBackup with local A, sync B for presets | File includes both A and B | [AUD-002](#aud-002) |
| 62 | Can another product’s file cross the import boundary? | parseBackup {"app":"other"} | backupErrApp as expected | — |
| 63 | Will a future numeric schema downgrade silently? | parseBackup {"schema":2} | backupErrVersion as expected | — |
| 64 | Are scalar local sections rejected? | parseBackup {"local":1} | backupErrApp as expected | — |
| 65 | Can a string version bypass numeric compatibility checks? | parseBackup {"schema":"2","local":{}} | Accepted despite expected rejection | [AUD-002](#aud-002) |
| 66 | Are nested setting types checked? | parseBackup {"schema":1,"local":{"presets":{"unexpected":1}}} | Accepted despite expected rejection | [AUD-002](#aud-002) |
| 67 | What survives replacement write failure? | reject local.set after clear, restoring snapshot | Rejected, remaining local keys 0 | [AUD-002](#aud-002) |
| 68 | Does cloud failure roll back the device? | reject sync.set after local replacement | Rejected, local A, cloud C, prior theme lost | [AUD-002](#aud-002) |
| 69 | Can a disabled profile alter cloud on restore? | restore A/B over C with unrelated remote key | Enabled false, remote B, unrelated preserved 1 | [AUD-002](#aud-002) |
| 70 | Can an empty but tagged local section reset data? | restore {} over theme and presets | Local keys left 0. UI confirmation matters | [AUD-002](#aud-002) |
| 71 | Does Enter honor focused Cancel? | dialog.js onKey, synthetic keydown on Cancel | Resolved true before native activation | [AUD-001](#aud-001) |
| 72 | Does Escape honor dismissal? | dialog.js onKey, synthetic keydown on OK | Resolved false before native activation | — |
| 73 | Would package and extension release identifiers agree? | manifest.json vs package.json and lock root | Manifest, package and lock root respectively 0.11.0, 0.11.0, 0.1.0 | [AUD-023](#aud-023) |
| 74 | Is the local toolchain representative? | compare installed direct dependency versions against package-lock.json | 7 checked, all matched | — |
| 75 | Can install UI resolve its localized identity? | manifest name and description → _locales/en/messages.json | English lengths [7, 126] | — |
| 76 | Do declared icon scales match shipped pixels? | PNG IHDR dimensions vs manifest icons | [(16, 16), (32, 32), (48, 48), (128, 128)] | — |
| 77 | Do all manifest UI and worker entry points ship? | popup, options, background, web resources and schema if declared | All present in generated output | — |
| 78 | Will page scripts and styles resolve offline? | popup.html, editor.html, history.html, options.html, result.html script/link attributes | 15 links, all present locally | [AUD-021](#aud-021) |
| 79 | Can module dependencies resolve after filtering? | relative static import references in top-level JS | 28 references, none missing | — |
| 80 | Could static duplicate IDs shadow controls? | IDs grouped by document, before dynamic rendering | 163 declarations, no duplicates | — |
| 81 | Do static text markers have translations? | distinct data-i18n keys vs English catalog | 121 keys, all resolved | — |
| 82 | Do explicit form and ARIA associations have targets? | static for, controls, labelledby and describedby within each page | 4 references, all resolved | AT walkthrough |
| 83 | Would script restrictions strand inline UI handlers? | HTML on-event attributes and inline script bodies | 0 matches | — |
| 84 | Does unpacked styling match fresh packaging? | byte compare compiled popup.css to committed file | 42687 bytes built, byte-identical | [AUD-023](#aud-023) |
| 85 | Are minimum versions inside CSS support? | count oklch( in popup.css vs Tailwind v4 support matrix | 26 uses. Chrome 110, Gecko 121.0 advertised | [AUD-023](#aud-023) |
| 86 | Does Edge change any shipped behavior by packaging? | recursive byte comparison to Chrome | Identical output. Engine parity untested | — |
| 87 | Does Safari drop incompatible capabilities? | compare generated manifest and file tree with Chrome | No permissions removed, changed paths ['manifest.json'] | Safari device |
| 88 | Will Firefox have stable identity and entry registration? | transformManifest Gecko output | qrmaker@noeldiaz.dev, {'scripts': ['background.js'], 'type': 'module'}, Chrome floor removed | Firefox install |
| 89 | Can development and distribution use different helpers? | tools/check-shared.mjs plus overlayShared bytes | ['backup.js', 'i18n.js', 'dialog.js', 'sync-core.js'] match canonical | — |
| 90 | What contributes to shipped size? | sum Chrome file bytes before compression | 31 files, 569207 bytes. Largest vendor/jsqr.js | — |
| 91 | Did development or store assets escape? | scan packaged paths for test, node_modules, store, enterprise, docs, lockfile or sources | No excluded paths found | — |
| 92 | Could reusing the existing build change this release? | ignored dist/chrome vs isolated rebuild | Different paths ['_locales/en/messages.json', 'backup.js', 'icon.svg', 'icons/icon512.png', 'manifest.json', 'result.js']. No inference about stores | [AUD-023](#aud-023) |
| 93 | What is covered by the current test gate? | node --test, test/lib.test.js imports | 29 passing, zero failed or skipped. No real extension lifecycle exercised | integration |
| 94 | Which first-party lint issues reproduce? | npm run lint vs eslint.config.js | Clean, zero errors | — |
| 95 | Will failed CSS compilation stop delivery? | build.mjs buildCss, PATH without npm | Warned and exited 0, retained popup.css | [AUD-023](#aud-023) |
| 96 | Will literal runtime message calls resolve? | English catalog vs literal t/getMessage calls, dynamic keys excluded | 68 distinct, none missing | — |
| 97 | Are scripts auto-injected on every page? | manifest content_scripts vs explicit scripting calls | No static content scripts. Top-level JS contains 2 executeScript call sites | — |
| 98 | Are releases protected by a repository gate? | git ls-files, package scripts and build.mjs build() | No tracked CI workflow or automatic lint/test before packaging qrmaker | [AUD-023](#aud-023) |
| 99 | Can a file be rejected before reading into memory? | options.js file.text → shared/backup.js MAX_BACKUP_BYTES | Text materialized first. Limit of 33,554,432 UTF-16 code units applies after read | [AUD-002](#aud-002) |
| 100 | Does local-only history settle privacy concerns? | Reconcile PRIVACY.md history claim, history.js text output and IDB backup with structuredFields | No automatic history sync found. Local plaintext and portable backups still include potentially unused fields, prioritize minimization | [AUD-016](#aud-016) |

### Refresher 100 passes

| Pass | Question | Evidence | Result | IDs or gap |
| --- | --- | --- | --- | --- |
| 1 | Can a selected tab refresh unattended? | popup.js addOrUpdate → background.js arm → onAlarm → bumpStats → renderList | Periodic alarm requests uncached reloads. A failed alarm can leave a row without recurrence | [AUD-012](#aud-012) |
| 2 | How is the tab selected across windows? | popup.js activeTab, updateAddButton | Queries current window at action time. Window ID is saved but not authoritative | [AUD-013](#aud-013) |
| 3 | What prevents adding internal pages? | popup.js PROTECTED_URL, lib.js scheme pattern | Rejects listed internal and file schemes before messaging | — |
| 4 | Does manual entry enforce limits? | lib.js readInterval, popup.js blockNonInteger | Key filter plus clamping to 1440 minutes and 59 seconds, paste ultimately parsed as integer | — |
| 5 | Can an invalid interval become the default? | popup.js commitIntervalFields before minimum check | Yes, 0:15 persists before refusal and returns on reopen | [AUD-012](#aud-012) |
| 6 | Does selecting a preset immediately reschedule? | popup.js applyPreset and add listener | Only saves fields. Explicit add/update still required | — |
| 7 | Can older installations honor 30 seconds? | lib.js MIN_TOTAL_SECONDS vs manifest minimum and Chrome lifecycle | 30s preset predates supported alarm floor on Chrome 110–119 | [AUD-037](#aud-037) |
| 8 | Do other extensions get to arm tabs? | background.js runtime.onMessage sender guard | Foreign IDs rejected, no external listener | — |
| 9 | What constrains interval at the worker? | arm safeSeconds and period | Lower bound repeated, minutes/seconds stored separately. Popup provides consistency for normal calls | — |
| 10 | Does first activation skip audio? | Fake arm 1, audible=true, 60s | One reload, count 1. First activation changes current worktree behavior | [AUD-005](#aud-005) |
| 11 | Does interval change repeat that reload? | Second arm 1 with existing row | No additional reload, earlier stats preserved | — |
| 12 | Does the periodic path protect calls? | Fake audible alarm for 1 | Still one reload, skipped by tab.audible before tryReload | [AUD-005](#aud-005) |
| 13 | Is missing tab terminal? | tryReload get catch and onAlarm first lookup | Lookup rejection removes target and clears alarm, including indistinguishable transient errors | — |
| 14 | What is counted as success? | tryReload and bumpStats | Resolved reload request increments count without verifying document completion or connectivity | [AUD-012](#aud-012) |
| 15 | Can stopped work still execute? | Reject reload, disarm, invoke captured 5s callback | Third reload call after disarm, empty targets prevent stats only | [AUD-005](#aud-005) |
| 16 | Does retry honor scroll intent? | background.js retry tryReload(tabId) default argument | Preserve defaults false even when primary attempt had it enabled | [AUD-005](#aud-005) |
| 17 | What if alarm creation fails? | Fake alarm rejection for 2 | Negative response, saved row remains, no alarm | [AUD-012](#aud-012) |
| 18 | Can callers see failed commands? | popup.js addOrUpdate and stopTarget handling of sendMessage | Neither checks ok. Channel rejection silently returns | [AUD-012](#aud-012) |
| 19 | How does orphan cleanup work? | onAlarm target membership check | Clears unknown alarm without reload. Cannot recover missing map entries | [AUD-012](#aud-012) |
| 20 | Are parallel starts independent? | Fake concurrent arm 3 and 4 from empty map | Only 4 persisted despite both alarms existing | [AUD-012](#aud-012) |
| 21 | Can unrelated title changes overwrite edits? | tabs.onUpdated and setTargets | Reads whole map then writes on matching title, races stats and removals | [AUD-012](#aud-012) |
| 22 | Do closures remove work? | tabs.onRemoved → removeTarget | Normal close clears alarm and badge but does not cancel delayed retry | [AUD-005](#aud-005) |
| 23 | Can switching windows stop a valid target? | popup.js jumpToTab | Focus failure and missing tab share stopTarget catch | [AUD-012](#aud-012) |
| 24 | Can a restart reuse a stale identity? | Fake startup with saved 8 titled old and live 8 titled other | 2-minute alarm recreated solely from ID | [AUD-013](#aud-013) |
| 25 | Do imported targets become working schedules? | options.js restoreBackup → reload, background.js registrations | No target-change scheduling listener. Imported rows can show missing clocks or reuse alarms | [AUD-013](#aud-013) |
| 26 | What happens to the single-target legacy record? | migrate in background.js | Copies enabled ID with stored defaults then removes legacy fields, no session provenance | [AUD-013](#aud-013) |
| 27 | How are very short migrated intervals handled? | rehydrate total below MIN_TOTAL_SECONDS | Pruned before API calls, existing unmatched alarm cleared when it fires | — |
| 28 | Can a worker wake recover a lost alarm? | module tail updateBadge vs startup and installed | Ordinary wake restores badge only. Startup resets surviving intervals from now | [AUD-012](#aud-012) |
| 29 | What enforces scroll consent? | popup.js change handler and scrollPreserveOn | Gesture request precedes save. Worker independently checks both intent and broad grant | — |
| 30 | Does denial enable injection? | change listener granted=false | Reverts switch and reports scrollNeedsAccess | — |
| 31 | Can a second device override the first? | loadPreserveScroll with synced true and local grant missing | Loading defaults writes false back to shared settings | [AUD-038](#aud-038) |
| 32 | What happens to permissions when switching off? | popup.js permissions.remove and PRIVACY.md | Local off attempts removal, errors ignored, remote false does not revoke local grant | [AUD-038](#aud-038) |
| 33 | Does failed coordinate capture block reload? | captureScroll catch | Falls back to plain reload | — |
| 34 | When is restoration installed? | tryReload after tabs.reload resolves | Registers only for non-zero position, does not bind to a document | [AUD-038](#aud-038) |
| 35 | Can interrupted restoration accumulate? | restoreScrollAfterLoad onComplete | Only matching completion removes handler. No expiry, stop or close cleanup | [AUD-038](#aud-038) |
| 36 | How much work does one badge generate? | updateBadge single ID → tickSingleBadge, setBadgeText | Per second one alarm lookup plus up to three badge calls, extra 20s keepalive | [AUD-039](#aud-039) |
| 37 | Can badge loops overlap? | Fake parallel starts measured live intervals | Four intervals active after two overlapping updates, single pair of handles retained | [AUD-039](#aud-039) |
| 38 | What protects multi-tab idle cost? | updateBadge for two or more | Stable multi-target state uses count only, provided earlier timers are reachable | [AUD-039](#aud-039) |
| 39 | What scales with popup list size? | tickCountdown for-of awaits | One serial read per target per second without in-flight exclusion | [AUD-039](#aud-039) |
| 40 | What displays for missing alarms? | tickCountdown finite guard | Placeholder --:-- instead of fictitious remaining time, no repair action | [AUD-012](#aud-012) |
| 41 | Are sensitive titles rendered as markup? | buildRow title.textContent and title property | Stored titles use text, also present in unencrypted backup | [AUD-002](#aud-002) |
| 42 | Can keyboard users distinguish row actions? | buildRow aria-label with row title | Named Go and Stop, identical titles remain ambiguous | AT walkthrough |
| 43 | Will validation feedback be announced? | popup.html status role and aria-live | Polite region exists, missing worker messages cannot be announced | [AUD-012](#aud-012) |
| 44 | How does a second client update the editor? | popup.js sync change listener → loadDefaults | Any sync change reloads fields, including a draft interval | [AUD-038](#aud-038) |
| 45 | What if writing defaults fails? | commitIntervalFields called outside messaging try | Failure aborts add before scheduling, no popup explanation | [AUD-012](#aud-012) |
| 46 | How is theme startup recovered? | popup.js and options.js loadTheme, applyTheme | OS fallback when unset, both reveal body after async read. Rejection path unhandled | storage denial |
| 47 | What user-visible sync error exists? | options.js change catch line 77 | Switch reverted, reason console only | [AUD-022](#aud-022) |
| 48 | Does existing QA establish audio protection? | test/lib.test.js vs STORE.md skip promise | Tests cover time math and URL classification, no worker trigger permutations | [AUD-005](#aud-005) |
| 49 | Can a page change while armed? | onUpdated title handling vs addOrUpdate URL guard | Schedule follows tab across navigation, no fresh eligibility check in tryReload | [AUD-005](#aud-005) |
| 50 | Which copy wins before consent? | syncGet preserveScroll with local A, cloud B, no flag | Read A, opted in = false | — |
| 51 | Which keys enter the sync area on first enable? | setSyncEnabled(true) with preserveScroll and local theme | Seeded preserveScroll only, theme stayed local | — |
| 52 | How are conflicting edits resolved at opt-in? | preserveScroll A here vs B there | Active B, inactive A. No merge prompt in core | [AUD-022](#aud-022) |
| 53 | Can a local read serve a stale value while enabled? | syncSet after cloud adoption | Through adapter C, direct local A. Use adapter | — |
| 54 | Does opt-out remove remote content? | toggle off after C | Local C, retained cloud C. Device switch only | [AUD-022](#aud-022) |
| 55 | Do offline edits survive a second enable? | write D locally then re-enable | Back to C, D hidden in local | [AUD-022](#aud-022) |
| 56 | Does an absent remote key clear the old local copy? | remove preserveScroll remotely then opt out | Inactive residue A resurfaces. Models deletion, not proof UI deletes keys | [AUD-022](#aud-022) |
| 57 | Can rejected seeding change authority? | reject sync.set during enable | Rejected, enabled = false. Original still active | — |
| 58 | Is opt-in atomic across stores? | reject flag write after successful seed | Rejected, active flag false, cloud contains A | [AUD-022](#aud-022) |
| 59 | Does a failed opt-out lose the current value? | reject local.set on snapshot | Rejected, active value B. Cloud remains authoritative | — |
| 60 | Does partial cloud configuration inherit local-only keys? | cloud only minutes, local only preserveScroll | Read preserveScroll as default. Any cloud key suppresses entire seed | [AUD-022](#aud-022) |
| 61 | What does export expose after opt-out? | buildBackup with local A, sync B for preserveScroll | File includes both A and B | [AUD-002](#aud-002) |
| 62 | Can another product’s file cross the import boundary? | parseBackup {"app":"other"} | backupErrApp as expected | — |
| 63 | Will a future numeric schema downgrade silently? | parseBackup {"schema":2} | backupErrVersion as expected | — |
| 64 | Are scalar local sections rejected? | parseBackup {"local":1} | backupErrApp as expected | — |
| 65 | Can a string version bypass numeric compatibility checks? | parseBackup {"schema":"2","local":{}} | Accepted despite expected rejection | [AUD-002](#aud-002) |
| 66 | Are nested setting types checked? | parseBackup {"schema":1,"local":{"preserveScroll":{"unexpected":1}}} | Accepted despite expected rejection | [AUD-002](#aud-002) |
| 67 | What survives replacement write failure? | reject local.set after clear, restoring snapshot | Rejected, remaining local keys 0 | [AUD-002](#aud-002) |
| 68 | Does cloud failure roll back the device? | reject sync.set after local replacement | Rejected, local A, cloud C, prior theme lost | [AUD-002](#aud-002) |
| 69 | Can a disabled profile alter cloud on restore? | restore A/B over C with unrelated remote key | Enabled false, remote B, unrelated preserved 1 | [AUD-002](#aud-002) |
| 70 | Can an empty but tagged local section reset data? | restore {} over theme and preserveScroll | Local keys left 0. UI confirmation matters | [AUD-002](#aud-002) |
| 71 | Does Enter honor focused Cancel? | dialog.js onKey, synthetic keydown on Cancel | Resolved true before native activation | [AUD-001](#aud-001) |
| 72 | Does Escape honor dismissal? | dialog.js onKey, synthetic keydown on OK | Resolved false before native activation | — |
| 73 | Would package and extension release identifiers agree? | manifest.json vs package.json and lock root | Manifest, package and lock root respectively 1.0.1, 1.0.1, 0.1.0 | [AUD-023](#aud-023) |
| 74 | Is the local toolchain representative? | compare installed direct dependency versions against package-lock.json | 5 checked, all matched | — |
| 75 | Can install UI resolve its localized identity? | manifest name and description → _locales/en/messages.json | English lengths [9, 62] | — |
| 76 | Do declared icon scales match shipped pixels? | PNG IHDR dimensions vs manifest icons | [(16, 16), (32, 32), (48, 48), (128, 128)] | — |
| 77 | Do all manifest UI and worker entry points ship? | popup, options, background, web resources and schema if declared | All present in generated output | — |
| 78 | Will page scripts and styles resolve offline? | popup.html, options.html script/link attributes | 4 links, all present locally | [AUD-021](#aud-021) |
| 79 | Can module dependencies resolve after filtering? | relative static import references in top-level JS | 10 references, none missing | — |
| 80 | Could static duplicate IDs shadow controls? | IDs grouped by document, before dynamic rendering | 27 declarations, no duplicates | — |
| 81 | Do static text markers have translations? | distinct data-i18n keys vs English catalog | 26 keys, all resolved | — |
| 82 | Do explicit form and ARIA associations have targets? | static for, controls, labelledby and describedby within each page | 7 references, all resolved | AT walkthrough |
| 83 | Would script restrictions strand inline UI handlers? | HTML on-event attributes and inline script bodies | 0 matches | — |
| 84 | Does unpacked styling match fresh packaging? | byte compare compiled popup.css to committed file | 22558 bytes built, byte-identical | [AUD-023](#aud-023) |
| 85 | Are minimum versions inside CSS support? | count oklch( in popup.css vs Tailwind v4 support matrix | 21 uses. Chrome 110, Gecko 121.0 advertised | [AUD-023](#aud-023) |
| 86 | Does Edge change any shipped behavior by packaging? | recursive byte comparison to Chrome | Identical output. Engine parity untested | — |
| 87 | Does Safari drop incompatible capabilities? | compare generated manifest and file tree with Chrome | No permissions removed, changed paths ['manifest.json'] | Safari device |
| 88 | Will Firefox have stable identity and entry registration? | transformManifest Gecko output | refresher@noeldiaz.dev, {'scripts': ['background.js'], 'type': 'module'}, Chrome floor removed | Firefox install |
| 89 | Can development and distribution use different helpers? | tools/check-shared.mjs plus overlayShared bytes | ['backup.js', 'i18n.js', 'dialog.js', 'sync-core.js'] match canonical | — |
| 90 | What contributes to shipped size? | sum Chrome file bytes before compression | 18 files, 97471 bytes. Largest popup.css | — |
| 91 | Did development or store assets escape? | scan packaged paths for test, node_modules, store, enterprise, docs, lockfile or sources | No excluded paths found | — |
| 92 | Could reusing the existing build change this release? | ignored dist/chrome vs isolated rebuild | Different paths ['background.js']. No inference about stores | [AUD-023](#aud-023) |
| 93 | What is covered by the current test gate? | node --test, test/lib.test.js imports | 15 passing, zero failed or skipped. No real extension lifecycle exercised | integration |
| 94 | Which first-party lint issues reproduce? | npm run lint vs eslint.config.js | no-console at options.js 77:5, zero errors | — |
| 95 | Will failed CSS compilation stop delivery? | build.mjs buildCss, PATH without npm | Warned and exited 0, retained popup.css | [AUD-023](#aud-023) |
| 96 | Will literal runtime message calls resolve? | English catalog vs literal t/getMessage calls, dynamic keys excluded | 19 distinct, none missing | — |
| 97 | Are scripts auto-injected on every page? | manifest content_scripts vs explicit scripting calls | No static content scripts. Capture and restore use explicit scripting, including a multiline call. | — |
| 98 | Are releases protected by a repository gate? | git ls-files, package scripts and build.mjs build() | No tracked CI workflow or automatic lint/test before packaging refresher | [AUD-023](#aud-023) |
| 99 | Can a file be rejected before reading into memory? | options.js file.text → shared/backup.js MAX_BACKUP_BYTES | Text materialized first. Limit of 33,554,432 UTF-16 code units applies after read | [AUD-002](#aud-002) |
| 100 | Could ID cleanup already prevent the top risks? | Compare getTargets membership at bumpStats to tryReload plus rehydrate and current diff | Stats guard runs after effect, no generation check. Keep stop/audio guard first even with normal close cleanup | [AUD-005](#aud-005) |

### Screener 100 passes

| Pass | Question | Evidence | Result | IDs or gap |
| --- | --- | --- | --- | --- |
| 1 | Can a user capture, mark and submit privately? | popup.js capture → background.js finalizeCapture → idb.js → editor.js doSubmit | Local PNG paths exist. Submit includes context beyond the annotated image and edited fields | [AUD-003](#aud-003) |
| 2 | What authorizes page capture? | manifest activeTab and scripting vs popup activeTab | Uses foreground gesture, no always-on page access | — |
| 3 | Does shortcut duplicate validation? | commands capture-visible → handleCapture | Checks page eligibility and opens error tab without popup | — |
| 4 | Do protected pages block desktop mode? | popup.js and worker PROTECTED_URL checks | Fullscreen intentionally exempt, still carries originating tab fields | [AUD-003](#aud-003) |
| 5 | Can foreign messages request capture? | runtime.onMessage and offscreen.js sender checks | Both require own extension ID | — |
| 6 | How is visible capture bound to tab? | captureVisible calls captureVisibleTab(windowId) | Uses window selection at capture time, no returned tab identity | [AUD-009](#aud-009) |
| 7 | What happens on selection cancel? | popup.js closes, captureSelection null path | Quiet return, no editor on cancel | — |
| 8 | Does DPR crop overflow bitmap? | lib.js scaleRect and cropToSelection | Rounds then bounds width and height, rejects empty crop | — |
| 9 | Can selection become detached from screenshot? | captureSelection exec then captureVisibleTab | Different targets possible across waits. Permission rejection may prevent capture | [AUD-009](#aud-009) |
| 10 | How does stitching handle final partial page? | planScrollSteps and stitchTiles | Bottom flush overlap positioned by recorded offsets | — |
| 11 | Can smooth scrolling alter coordinates? | scrollToY returns scrollY before sleep | Frame read later may differ from measured position | [AUD-041](#aud-041) |
| 12 | How are sticky headers restored? | setFixedHidden and captureFullPage finally | Hides after first tile, restores markers and scroll best effort on normal errors | [AUD-041](#aud-041) |
| 13 | Can the capture loop exceed documented rate? | CAPTURE_DELAY_MS 450 vs Chrome cap 2 per second | Three reads can fit 900ms plus overhead. No shared limiter across jobs | [AUD-041](#aud-041) |
| 14 | What stops runaway documents? | MAX_FULLPAGE_TILES and MAX_CANVAS_PX | 40 steps and 32000 pixels per axis. Raw surface still scales with area | [AUD-041](#aud-041) |
| 15 | Can clipping go unflagged? | stitchTiles drawH vs truncated | Last bitmap can be shortened without dy reaching H | [AUD-041](#aud-041) |
| 16 | Does the editor warn even if flagged? | finalizeCapture extra vs editor.js metaEl and doSubmit | No truncated reader in editor, exports indistinguishable | [AUD-041](#aud-041) |
| 17 | Which tiles occupy memory together? | captureFullPage tiles array and dataUrlToBitmap | All encoded shots retained until stitching, decoded bitmaps closed per iteration | [AUD-041](#aud-041) |
| 18 | What if user switches tabs mid-loop? | exec targets tabId but each shot uses windowId | No activation or navigation invalidation across waits | [AUD-009](#aud-009) |
| 19 | Can rejected offscreen creation be retried? | ensureOffscreen offscreenCreating reset after await | Rejected promise cached until worker recycle | [AUD-042](#aud-042) |
| 20 | How are chooser refusals handled? | offscreen.js NotAllowedError vs captureFullScreen | Cancellation classified separately and close attempted in finally | — |
| 21 | Are tracks released on frame failure? | grabFrame try/finally | Stops all tracks even if both frame paths fail | — |
| 22 | How is slow video handled? | videoGrab waitFor | 3s readiness timeout after play settles, lower-level chooser not timed here | — |
| 23 | Which capture modes survive browser targeting? | build-config.js and popup data-mode removal | Safari and Firefox remove desktop mode, page stitching still uses worker canvas APIs | device |
| 24 | Does IDB acknowledge durability? | idb.js run putCapture | Transaction completion awaited before editor creation, db closed in finally | — |
| 25 | What if opening a tab fails? | finalizeCapture put before tabs.create and purgeStale | Orphan remains until another successful handoff initiates purge | [AUD-040](#aud-040) |
| 26 | Is capture claim atomic? | takeCapture reads then deletes in separate transactions | Two readers may both read. Refresh after consumption has no source for retry | [AUD-040](#aud-040) |
| 27 | What if editor initialization fails? | editor.js takeCapture before anno.load and syncGet | Source already consumed, empty view possible, recapture needed | [AUD-040](#aud-040) |
| 28 | How expensive is abandoned-record cleanup? | purgeStale openCursor v1 captures | Full store walk on next success, no guaranteed five-minute schedule | [AUD-040](#aud-040) |
| 29 | Are original pixels backed up by settings? | options.js downloadBackup without adapter | IDB captures excluded, endpoint and token included | [AUD-002](#aud-002) |
| 30 | Are runtime drawing bytes reproducible? | vendor/konva.min.js SHA-1 compared with installed 10.3.0 | Identical bytes, no advisory conclusion | — |
| 31 | Does undo retain a bounded past? | annotator.js snapshot and restore | Trims redo branch and caps history, serialized shape size varies | — |
| 32 | How is pixelation restored? | annotator.js restore image crop and cache | Rebuilds filtered bitmap. Visual masking strength unverified | image review |
| 33 | What leaves the annotation editor? | Annotator.toDataURL → stage.toCanvas | Selection cleared, scale reversed, nonempty comments appended as numbered legend | image review |
| 34 | Do all outputs share redactions? | editor.js annotatedBlob, copyImage, download and doSubmit | Rendered PNG shared. Original page context separately appended to ticket | [AUD-003](#aud-003) |
| 35 | How does Safari download work? | download FEATURES.nativeDownloads | Anchor fallback instead of downloads API | Safari device |
| 36 | What gates submit visibility? | applySubmitVisibility vs openSubmit | No endpoint hides control. Modal title defaults to original page title | [AUD-003](#aud-003) |
| 37 | Is HTTP rejected before persisting? | options.js save and isInsecure | Accepted and saved. Warning only after save with token | [AUD-007](#aud-007) |
| 38 | Does worker constrain transport later? | lib.js originPatternFromUrl and editor.js doSubmit | HTTP still passes at send, permission is host consent only | [AUD-007](#aud-007) |
| 39 | Does denial issue a POST? | doSubmit permissions.request | False stops before payload creation. Rejection before try lacks feedback | [AUD-008](#aud-008) |
| 40 | Can destination change during send? | storage.onChanged edits settings during awaits | Permission checked against initial endpoint, later fetch rereads mutable pair | [AUD-007](#aud-007) |
| 41 | Does sync switch invalidate cached credentials? | editor.js listener compared to options.js setSyncEnabled | Flag-only transition does not reload preexisting cloud pair | [AUD-007](#aud-007) |
| 42 | Can editing title suppress original metadata? | FormData meta.pageTitle vs ticketTitle | Original included independently plus page_url, UA, screen size and DPR | [AUD-003](#aud-003) |
| 43 | Is backend deployed in tree? | LARAVEL_BACKEND_PROMPT.md vs editor.js contract | Specification only, optional page_url and meta permit minimization | backend |
| 44 | Can Enter bypass busy control? | ticketTitleEl keydown → doSubmit | Direct call independent of button state, disabled only after permission | [AUD-008](#aud-008) |
| 45 | What if response is lost after server commit? | doSubmit fetch and finally | Retry possible without idempotency or bounded outcome lookup | [AUD-008](#aud-008) |
| 46 | What constitutes success? | res.ok then optional res.json | Empty or non-JSON success accepted. Reference optional, message uses text | backend |
| 47 | Does Cancel stop in-flight traffic? | submitCancel listener → closeSubmit | Only hides modal, POST may finish, subsequent UI can obscure outcome | [AUD-008](#aud-008) |
| 48 | Is keyboard interaction modal? | editor.html submitModal, wireShortcuts and Escape listeners | Named dialog with title focus, no general focus containment | [AUD-043](#aud-043) |
| 49 | Do public claims match data paths? | SECURITY.md local-only statement vs PRIVACY.md and editor | Ticket exception exists in policy, payload and orphan retention incompletely described | [AUD-003](#aud-003) |
| 50 | Which copy wins before consent? | syncGet endpoint with local A, cloud B, no flag | Read A, opted in = false | — |
| 51 | Which keys enter the sync area on first enable? | setSyncEnabled(true) with endpoint and local theme | Seeded endpoint only, theme stayed local | — |
| 52 | How are conflicting edits resolved at opt-in? | endpoint A here vs B there | Active B, inactive A. No merge prompt in core | [AUD-022](#aud-022) |
| 53 | Can a local read serve a stale value while enabled? | syncSet after cloud adoption | Through adapter C, direct local A. Use adapter | — |
| 54 | Does opt-out remove remote content? | toggle off after C | Local C, retained cloud C. Device switch only | [AUD-022](#aud-022) |
| 55 | Do offline edits survive a second enable? | write D locally then re-enable | Back to C, D hidden in local | [AUD-022](#aud-022) |
| 56 | Does an absent remote key clear the old local copy? | remove endpoint remotely then opt out | Inactive residue A resurfaces. Models deletion, not proof UI deletes keys | [AUD-022](#aud-022) |
| 57 | Can rejected seeding change authority? | reject sync.set during enable | Rejected, enabled = false. Original still active | — |
| 58 | Is opt-in atomic across stores? | reject flag write after successful seed | Rejected, active flag false, cloud contains A | [AUD-022](#aud-022) |
| 59 | Does a failed opt-out lose the current value? | reject local.set on snapshot | Rejected, active value B. Cloud remains authoritative | — |
| 60 | Does partial cloud configuration inherit local-only keys? | cloud only token, local only endpoint | Read endpoint as default. Any cloud key suppresses entire seed | [AUD-022](#aud-022) |
| 61 | What does export expose after opt-out? | buildBackup with local A, sync B for endpoint | File includes both A and B | [AUD-002](#aud-002) |
| 62 | Can another product’s file cross the import boundary? | parseBackup {"app":"other"} | backupErrApp as expected | — |
| 63 | Will a future numeric schema downgrade silently? | parseBackup {"schema":2} | backupErrVersion as expected | — |
| 64 | Are scalar local sections rejected? | parseBackup {"local":1} | backupErrApp as expected | — |
| 65 | Can a string version bypass numeric compatibility checks? | parseBackup {"schema":"2","local":{}} | Accepted despite expected rejection | [AUD-002](#aud-002) |
| 66 | Are nested setting types checked? | parseBackup {"schema":1,"local":{"endpoint":{"unexpected":1}}} | Accepted despite expected rejection | [AUD-002](#aud-002) |
| 67 | What survives replacement write failure? | reject local.set after clear, restoring snapshot | Rejected, remaining local keys 0 | [AUD-002](#aud-002) |
| 68 | Does cloud failure roll back the device? | reject sync.set after local replacement | Rejected, local A, cloud C, prior theme lost | [AUD-002](#aud-002) |
| 69 | Can a disabled profile alter cloud on restore? | restore A/B over C with unrelated remote key | Enabled false, remote B, unrelated preserved 1 | [AUD-002](#aud-002) |
| 70 | Can an empty but tagged local section reset data? | restore {} over theme and endpoint | Local keys left 0. UI confirmation matters | [AUD-002](#aud-002) |
| 71 | Does Enter honor focused Cancel? | dialog.js onKey, synthetic keydown on Cancel | Resolved true before native activation | [AUD-001](#aud-001) |
| 72 | Does Escape honor dismissal? | dialog.js onKey, synthetic keydown on OK | Resolved false before native activation | — |
| 73 | Would package and extension release identifiers agree? | manifest.json vs package.json and lock root | Manifest, package and lock root respectively 0.8.0, 0.8.0, 0.1.0 | [AUD-023](#aud-023) |
| 74 | Is the local toolchain representative? | compare installed direct dependency versions against package-lock.json | 6 checked, all matched | — |
| 75 | Can install UI resolve its localized identity? | manifest name and description → _locales/en/messages.json | English lengths [8, 67] | — |
| 76 | Do declared icon scales match shipped pixels? | PNG IHDR dimensions vs manifest icons | [(16, 16), (32, 32), (48, 48), (128, 128)] | — |
| 77 | Do all manifest UI and worker entry points ship? | popup, options, background, web resources and schema if declared | All present in generated output | — |
| 78 | Will page scripts and styles resolve offline? | offscreen.html, popup.html, editor.html, options.html script/link attributes | 8 links, all present locally | [AUD-021](#aud-021) |
| 79 | Can module dependencies resolve after filtering? | relative static import references in top-level JS | 24 references, none missing | — |
| 80 | Could static duplicate IDs shadow controls? | IDs grouped by document, before dynamic rendering | 49 declarations, no duplicates | — |
| 81 | Do static text markers have translations? | distinct data-i18n keys vs English catalog | 45 keys, all resolved | — |
| 82 | Do explicit form and ARIA associations have targets? | static for, controls, labelledby and describedby within each page | 11 references, all resolved | AT walkthrough |
| 83 | Would script restrictions strand inline UI handlers? | HTML on-event attributes and inline script bodies | 0 matches | — |
| 84 | Does unpacked styling match fresh packaging? | byte compare compiled app.css to committed file | 30290 bytes built, byte-identical | [AUD-023](#aud-023) |
| 85 | Are minimum versions inside CSS support? | count oklch( in app.css vs Tailwind v4 support matrix | 24 uses. Chrome 116, Gecko 121.0 advertised | [AUD-023](#aud-023) |
| 86 | Does Edge change any shipped behavior by packaging? | recursive byte comparison to Chrome | Differences ['build-config.js']. Engine parity untested | — |
| 87 | Does Safari drop incompatible capabilities? | compare generated manifest and file tree with Chrome | Permissions removed ['downloads', 'offscreen'], changed paths ['build-config.js', 'manifest.json', 'offscreen.html', 'offscreen.js'] | Safari device |
| 88 | Will Firefox have stable identity and entry registration? | transformManifest Gecko output | screener@noeldiaz.dev, {'scripts': ['background.js'], 'type': 'module'}, Chrome floor removed | Firefox install |
| 89 | Can development and distribution use different helpers? | tools/check-shared.mjs plus overlayShared bytes | ['backup.js', 'i18n.js', 'dialog.js', 'sync-core.js'] match canonical | — |
| 90 | What contributes to shipped size? | sum Chrome file bytes before compression | 27 files, 371170 bytes. Largest vendor/konva.min.js | — |
| 91 | Did development or store assets escape? | scan packaged paths for test, node_modules, store, enterprise, docs, lockfile or sources | No excluded paths found | — |
| 92 | Could reusing the existing build change this release? | ignored dist/chrome vs isolated rebuild | Different paths ['_locales/en/messages.json', 'background.js', 'backup.js', 'icon.svg', 'icons/icon512.png', 'manifest.json', 'offscreen.js']. No inference about stores | [AUD-023](#aud-023) |
| 93 | What is covered by the current test gate? | node --test, test/lib.test.js imports | 16 passing, zero failed or skipped. No real extension lifecycle exercised | integration |
| 94 | Which first-party lint issues reproduce? | npm run lint vs eslint.config.js | Clean, zero errors | — |
| 95 | Will failed CSS compilation stop delivery? | build.mjs buildCss, PATH without npm | Warned and exited 0, retained app.css | [AUD-023](#aud-023) |
| 96 | Will literal runtime message calls resolve? | English catalog vs literal t/getMessage calls, dynamic keys excluded | 40 distinct, none missing | — |
| 97 | Are scripts auto-injected on every page? | manifest content_scripts vs explicit scripting calls | No static content scripts. Top-level JS contains 1 executeScript call sites | — |
| 98 | Are releases protected by a repository gate? | git ls-files, package scripts and build.mjs build() | No tracked CI workflow or automatic lint/test before packaging screener | [AUD-023](#aud-023) |
| 99 | Can a file be rejected before reading into memory? | options.js file.text → shared/backup.js MAX_BACKUP_BYTES | Text materialized first. Limit of 33,554,432 UTF-16 code units applies after read | [AUD-002](#aud-002) |
| 100 | Can a second consumer eliminate metadata risk? | Compare fullscreen tab handoff, annotatedBlob and optional backend fields to Submit control markup | Even a redacted external window can carry unrelated active-tab context. No metadata selector, prioritize minimum payload | [AUD-003](#aud-003) |

### Timer 100 passes

| Pass | Question | Evidence | Result | IDs or gap |
| --- | --- | --- | --- | --- |
| 1 | Can a user start, close and hear a countdown? | controllers.js tmStart → persist/bg → background.js scheduleEnd → endNow | Normal end persists and dispatches alerts, scheduling rejection can strand running state | [AUD-014](#aud-014) |
| 2 | What survives popup expansion? | popup.js expand, app.js initApp full | Both read stored state. New tab opened each expansion, allowing multiple writers | [AUD-004](#aud-004) |
| 3 | Can compact UI show full-only tools? | safeTool and showPanel | Maps timers to timer locally, shared tool remains full selection | — |
| 4 | Which state can roam? | controllers.js load and sync.js SYNC_KEYS | Preferences and collections eligible, running timers and stopwatch local | — |
| 5 | Does live state honor disabled sync? | controllers.js storage.onChanged | Applies both areas to state without checking flag, unlike initial load | [AUD-044](#aud-044) |
| 6 | Does enabling preexisting cloud refresh open views? | options.js toggle reload vs controllers.js listener | Only Options reloads. Flag is outside state and content may not change | [AUD-044](#aud-044) |
| 7 | Does worker adopt inactive badge writes? | background.js refreshBadge vs onChanged | Re-reads active value on timerBadge event, misses flag-only changes | [AUD-044](#aud-044) |
| 8 | How are partially stored alerts handled? | getAlerts and controllers.js load | Merge missing fields with sound/flash on and notification off | — |
| 9 | What if Options and popup edit alerts together? | options.js syncSet alerts and controllers.js alarm-toggle | Whole-object writes from snapshots can replace newer fields | [AUD-044](#aud-044) |
| 10 | How does clock cross time zones? | lib.js formatClock, formatDate and clockHandAngles | System local time and locale date, no separate zone synchronization | — |
| 11 | What precision drives analog motion? | lib.js clockHandAngles | Includes milliseconds and minute contribution to hour | — |
| 12 | How is motion preference respected? | controllers.js reduceMotionMQ and src/styles.css media rule | Reduced animation paths present, actual flash needs device review | AT walkthrough |
| 13 | How are elapsed values resumed? | swToggle and stopwatchElapsed | Stores elapsed plus epoch start, recomputes across closure | — |
| 14 | What if wall clock moves backwards? | lib.js stopwatchElapsed and remainingMs | Negative stopwatch segment clamped to zero, countdown may grow | clock adjustment |
| 15 | Are split times cumulative? | sw lap append and lib.js lapRows | Subtracts preceding snapshot then reverses for newest first | — |
| 16 | Can a long session keep rendering cheaply? | tick → renderStopwatch → replaceChildren | Every running frame reconstructs four nodes per lap, unbounded list | [AUD-047](#aud-047) |
| 17 | Does reset preserve history? | controllers.js sw reset branch | Drops entire lap array when stopped, no restore path | UX |
| 18 | Which events are spoken? | announce, lapAnnounce and tick | Discrete laps and audible completions use status text, not every frame | — |
| 19 | What bounds a single duration? | lib.js TIMER_MIN_MS, TIMER_MAX_MS and tmStart | One second through 99:59:59, rejects subminimum start | — |
| 20 | How are duplicate presets handled? | options.js addPreset | Rejects duplicates and excess count, sorts accepted values | — |
| 21 | Does option save wait for commitment? | persistPresets and volume listener | Fire-and-forget syncSet leaves rejection unreported | [AUD-045](#aud-045) |
| 22 | What resets when a preset run ends? | tmStart ended branch vs tmReset | Ended reuses duration, explicit reset clears inputs and selectedPreset | — |
| 23 | Does pause freeze time? | tmStart running branch | Stores computed remaining then sends clear independently | [AUD-014](#aud-014) |
| 24 | Can a delayed start cross zero? | scheduleEnd clear then future check | Already-passed deadline gets no alarm until other reconciliation | [AUD-014](#aud-014) |
| 25 | What happens when browser rejects scheduling? | Fake timer:start with rejecting create | Returned ok false, local running persists, no timerEnd | [AUD-014](#aud-014) |
| 26 | Will users see that rejection? | controllers.js bg callback | Consumes runtime.lastError only, ignores structured response | [AUD-014](#aud-014) |
| 27 | Can old completion end a new timer? | Fake timer:ended with future 60s deadline | Changed to ended and created timerDone | [AUD-004](#aud-004) |
| 28 | What protects duplicate end triggers? | background.js ending with finally | Concurrent same-worker end guarded, no generation binding | [AUD-004](#aud-004) |
| 29 | What reconciles missed deadlines? | rehydrate module, onInstalled, onStartup | Overdue runs end on wake, future alarms recreated | — |
| 30 | Does badge work run by default? | refreshBadge, tickBadge and DEFAULTS | Off by default. Enabled running timer starts 1s tick and 20s keepalive | — |
| 31 | What does global shortcut start? | commands toggle-timer → toggleTimer | Uses paused remainder, ended duration or timerLast, no-op if no history | — |
| 32 | Can prior notification replace current work? | Fake old timerDone button 1 while 60s running | Duration became 300000ms, notification cleared | [AUD-015](#aud-015) |
| 33 | Can an unrelated sender signal end? | runtime.onMessage guard | Requires own ID, offscreen traffic ignored | — |
| 34 | How are new multi timers prepared? | controllers.js newT and MULTI_CAP | Idle, silent by default, up to eight | — |
| 35 | What if two rows finish together? | Fake concurrent multi:ended for 0 and 1 | Both notified, statuses running and ended | [AUD-004](#aud-004) |
| 36 | Does the per-row lock protect the list? | multiEnding vs getTimers and local.set | Different IDs acquire independently, each replaces full array | [AUD-004](#aud-004) |
| 37 | Can muted chains advance? | Fake expired silent a linked to idle b | a ended, b running and multiEnd:b created, no extra notification | — |
| 38 | Can an active neighbor be restarted by chain? | endMultiNow next.status check | Only idle neighbor advances | — |
| 39 | Does re-read protect a removed successor? | endMultiNow fresh read | Validates schedule after write, cannot detect overwritten earlier removal | [AUD-004](#aud-004) |
| 40 | How does chain manual start interact? | controllers.js multiStart and chainIdsFor | Resets other linked rows, requires coordinated alarm clears | [AUD-004](#aud-004) |
| 41 | Can reorder split a source chain? | multiReorder moving set | Moves whole source group, refuses self-drop | — |
| 42 | Can reorder split a destination chain? | dragover and insertAt in multiReorder | Drop between linked neighbors can redirect adjacency | [AUD-046](#aud-046) |
| 43 | Can removing a middle row redirect a link? | multiRemove filter vs linkedNext | Predecessor flag survives removal and attaches to next position | [AUD-046](#aud-046) |
| 44 | Are edit controls safe while running? | renderMultiTimers and inline edit | Running edit disabled, paused duration edit resets to idle | — |
| 45 | What is stored in a collection? | collectionItemsFromState | Labels, links, duration and mute, no live end time | — |
| 46 | Can overwrites happen silently? | saveCurrentCollection existing-name branch | Asks before replacing a named entry, no commit confirmation | [AUD-045](#aud-045) |
| 47 | Is saved data bounded by active row cap? | saveCurrentCollection next and sync.js | No equivalent collection count cap, single storage item | [AUD-045](#aud-045) |
| 48 | Does loading restart saved clocks? | loadCollection | Confirms replacement, clears old alarms, new idle IDs capped at eight | — |
| 49 | What distinguishes clear and reset? | multiClearAll vs multiResetAll | Both confirm and clear alarms, reset retains rows | — |
| 50 | Can notification snooze work at capacity? | Fake multiDone:0 button with eight rows | Cleared notification, no additional alarm or timer | [AUD-015](#aud-015) |
| 51 | How does snooze handle removed originals? | snoozeMulti optional original fields | Can append unlabeled silent timer when original no longer exists | [AUD-015](#aud-015) |
| 52 | Can several chimes overlap? | multiChimeAt in endMultiNow | 1.5s multi debounce, independent notifications | — |
| 53 | How does audio start outside a page? | playChime → offscreen.js query then message | Creates AUDIO_PLAYBACK or sends beep to existing document, closes on timer | [AUD-048](#aud-048) |
| 54 | Is page fallback reliable after hiding? | visibilitychange closes audioCtx, beep requires it | Returning without another gesture can leave fallback silent | [AUD-048](#aud-048) |
| 55 | Does playback handle zero volume? | chimes.js playChime clampVolume | Returns immediately without oscillator | — |
| 56 | What if offscreen creation fails? | background.js playChime catch vs fireAlerts | Availability check suppresses fallback despite creation failure | [AUD-048](#aud-048) |
| 57 | Can an inactive full page keep screen awake? | updateWakeLock visibility and status | Visible running only, release handler resets sentinel, denial tolerated | — |
| 58 | Can keyboard shortcuts disrupt modal use? | wireFullscreen keydown vs openModal | Input exclusions and Space button check, no modal guard for F | [AUD-049](#aud-049) |
| 59 | Is confirmation focus contained? | openModal and confirmModal | Restores prior focus, no Tab trap or explicit accessible name linkage | [AUD-049](#aud-049) |
| 60 | Are reorder actions keyboard equivalent? | renderMultiTimers grip and row drag events | Drag interaction has a label, keyboard movement needs equivalent control | [AUD-049](#aud-049) |
| 61 | Does fullscreen preserve a functional exit? | wireFullscreen fullscreenchange | Class follows browser state, request rejection ignored | browser |
| 62 | Does product documentation reflect deployment? | timer/README.md vs manifest and root README.md | Missing multi collections and offscreen permission, root omits Timer, build emits folder | [AUD-050](#aud-050) |
| 63 | Which copy wins before consent? | syncGet clockStyle with local A, cloud B, no flag | Read A, opted in = false | — |
| 64 | Which keys enter the sync area on first enable? | setSyncEnabled(true) with clockStyle and local theme | Seeded clockStyle only, theme stayed local | — |
| 65 | How are conflicting edits resolved at opt-in? | clockStyle A here vs B there | Active B, inactive A. No merge prompt in core | [AUD-022](#aud-022) |
| 66 | Can a local read serve a stale value while enabled? | syncSet after cloud adoption | Through adapter C, direct local A. Use adapter | — |
| 67 | Does opt-out remove remote content? | toggle off after C | Local C, retained cloud C. Device switch only | [AUD-022](#aud-022) |
| 68 | Do offline edits survive a second enable? | write D locally then re-enable | Back to C, D hidden in local | [AUD-022](#aud-022) |
| 69 | Does an absent remote key clear the old local copy? | remove clockStyle remotely then opt out | Inactive residue A resurfaces. Models deletion, not proof UI deletes keys | [AUD-022](#aud-022) |
| 70 | Can rejected seeding change authority? | reject sync.set during enable | Rejected, enabled = false. Original still active | — |
| 71 | Is opt-in atomic across stores? | reject flag write after successful seed | Rejected, active flag false, cloud contains A | [AUD-022](#aud-022) |
| 72 | Does a failed opt-out lose the current value? | reject local.set on snapshot | Rejected, active value B. Cloud remains authoritative | — |
| 73 | Does partial cloud configuration inherit local-only keys? | cloud only clockFormat, local only clockStyle | Read clockStyle as default. Any cloud key suppresses entire seed | [AUD-022](#aud-022) |
| 74 | Would package and extension release identifiers agree? | manifest.json vs package.json and lock root | Manifest, package and lock root respectively 0.1.0, 0.1.0, 0.1.0 | — |
| 75 | Is the local toolchain representative? | compare installed direct dependency versions against package-lock.json | 5 checked, all matched | — |
| 76 | Can install UI resolve its localized identity? | manifest name and description → _locales/en/messages.json | English lengths [5, 93] | — |
| 77 | Do declared icon scales match shipped pixels? | PNG IHDR dimensions vs manifest icons | [(16, 16), (32, 32), (48, 48), (128, 128)] | — |
| 78 | Do all manifest UI and worker entry points ship? | popup, options, background, web resources and schema if declared | All present in generated output | — |
| 79 | Will page scripts and styles resolve offline? | offscreen.html, popup.html, options.html, app.html script/link attributes | 7 links, all present locally | — |
| 80 | Can module dependencies resolve after filtering? | relative static import references in top-level JS | 20 references, none missing | — |
| 81 | Could static duplicate IDs shadow controls? | IDs grouped by document, before dynamic rendering | 128 declarations, no duplicates | — |
| 82 | Do static text markers have translations? | distinct data-i18n keys vs English catalog | 78 keys, all resolved | — |
| 83 | Do explicit form and ARIA associations have targets? | static for, controls, labelledby and describedby within each page | 1 references, all resolved | AT walkthrough |
| 84 | Would script restrictions strand inline UI handlers? | HTML on-event attributes and inline script bodies | 0 matches | — |
| 85 | Does unpacked styling match fresh packaging? | byte compare compiled popup.css to committed file | 48906 bytes built, byte-identical | [AUD-023](#aud-023) |
| 86 | Are minimum versions inside CSS support? | count oklch( in popup.css vs Tailwind v4 support matrix | 29 uses. Chrome 110, Gecko 121.0 advertised | [AUD-023](#aud-023) |
| 87 | Does Edge change any shipped behavior by packaging? | recursive byte comparison to Chrome | Identical output. Engine parity untested | — |
| 88 | Does Safari drop incompatible capabilities? | compare generated manifest and file tree with Chrome | Permissions removed ['offscreen'], changed paths ['manifest.json', 'offscreen.html', 'offscreen.js'] | Safari device |
| 89 | Will Firefox have stable identity and entry registration? | transformManifest Gecko output | timer@noeldiaz.dev, {'scripts': ['background.js'], 'type': 'module'}, Chrome floor removed | Firefox install |
| 90 | Can development and distribution use different helpers? | tools/check-shared.mjs plus overlayShared bytes | ['i18n.js', 'sync-core.js'] match canonical | — |
| 91 | What contributes to shipped size? | sum Chrome file bytes before compression | 23 files, 267987 bytes. Largest controllers.js | — |
| 92 | Did development or store assets escape? | scan packaged paths for test, node_modules, store, enterprise, docs, lockfile or sources | No excluded paths found | — |
| 93 | Could reusing the existing build change this release? | ignored dist/chrome vs isolated rebuild | Different paths ['background.js', 'controllers.js', 'manifest.json']. No inference about stores | [AUD-023](#aud-023) |
| 94 | What is covered by the current test gate? | node --test, test/lib.test.js imports | 16 passing, zero failed or skipped. No real extension lifecycle exercised | integration |
| 95 | Which first-party lint issues reproduce? | npm run lint vs eslint.config.js | no-console at options.js 276:5, zero errors | — |
| 96 | Will failed CSS compilation stop delivery? | build.mjs buildCss, PATH without npm | Warned and exited 0, retained popup.css | [AUD-023](#aud-023) |
| 97 | Will literal runtime message calls resolve? | English catalog vs literal t/getMessage calls, dynamic keys excluded | 55 distinct, none missing | — |
| 98 | Are scripts auto-injected on every page? | manifest content_scripts vs explicit scripting calls | No static content scripts. Top-level JS contains 0 executeScript call sites | — |
| 99 | Are releases protected by a repository gate? | git ls-files, package scripts and build.mjs build() | No tracked CI workflow or automatic lint/test before packaging timer | [AUD-023](#aud-023) |
| 100 | Can existing startup correction remove concurrency risk? | Compare sequential rehydrate loop with parallel tick dispatch and multiEnding | Sequential wake can end stale rows again. It cannot undo duplicate external alerts or restore overwritten edits. Serialize transitions first | [AUD-004](#aud-004) |

