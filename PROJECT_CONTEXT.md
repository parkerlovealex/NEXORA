# NEXORA --- Project Context & Handoff

**Purpose:** Persistent project memory for ChatGPT, coding agents,
researchers and developers.\
**Last updated:** 2026-12-05 (v3 release + phone layout bugfix deployed)\
**Status:** Living document --- update after every meaningful milestone.

> **Milestone 2026-12-05 — v3 website release LIVE (verified).** The
> v3 generator package (built change-by-change in the ChatGPT
> "User-Agent" project under owner-gated review, every step
> independently verified by Muse from the downloaded packages) was
> deployed to https://nexorauser.vercel.app/ as commit `74a084e`:
> `web/index.html` + `web/app.js` replaced; `web/engine.js`,
> `web/browser-version-catalog.json`, `web/workbench-v3.css`,
> `web/workbench-v3.js`, `web/admin.html` added. Live data files were
> NOT touched (devices 2026.11.28.1, templates 2026.11.28.2, desktop
> 2026.11.28.2). What v3 brings: verified-only generation enforced in
> both generators (candidate fallback removed); a standalone
> `engine.js` at byte parity with the in-page generator (510-test
> harness, zero unexplained differences); Yandex builders for Windows,
> macOS, Android and iPhone plus iPhone Opera, all from
> owner-supplied captures, with versions held as manual-only
> `unverified` records in `browser-version-catalog.json` (no UI
> selectors until an official version source exists); Linux
> HeadlessChrome; iPhone Firefox/Edge Safari-token parity
> (frozen `Safari/604.1`, EdgiOS `Version/` token). Recorded
> exceptions (5): 3 frozen-catalog gaps (package catalogs predate the
> live ones — moot in production), B09 pending evidence (Opera 89
> engine mapping), B21-1 explained (one candidate Firefox capture
> ends `Safari/605.1.15`; the general 604.1 rule stands on 5 of 6
> captures). Post-deploy live verification by Muse: served
> index/app.js byte-identical to the audited deploy set; generation
> exercised live in Android/iOS/Windows modes with zero errors.
> **Bugfix 2026-12-05 — phone layout clipping fixed (verified, commit
> `e78f356`).** The owner reported the generator page cut off below the
> Android Version field on his phone and generated User-Agents never
> became visible. Reproduced locally at phone size in headless Chromium
> and root-caused: the v3 workbench phone block in
> `web/workbench-v3.css` converts the shell to a single scrolling page,
> but its `height`/`overflow` overrides for `body` / `.app-shell` /
> `.main-column` / `.content` / `#view-generator` carried no
> `!important` and lost to older higher-specificity rules — notably
> `styles.css` `body:not(.is-admin) .content{flex:1;min-height:0;
> overflow:hidden}` — leaving `.content` a viewport-height box with
> `overflow:hidden` (measured 740px tall holding 4,201px of content;
> everything below the fold unreachable, results included). Fix: the
> phone block's structural overrides now carry `!important` (plus
> `flex:none` on shell/content), and `index.html` bumps the stylesheet
> query to `?v=20261205-2` so phones fetch the fixed file instead of a
> cached one. Verified in the harness after the fix (`.content`
> overflow visible, full page scrolls, every step card + the iOS select
> + generated results reachable) and live (served `index.html` and
> `workbench-v3.css` byte-identical to the tested files). Desktop
> shell (internally scrolling columns) unchanged. Lesson recorded:
> engine-parity tests do not test layout — phone-size rendering must
> be checked visually after any shell/CSS change.
>
> Also 2026-12-05: the staged 97,366-device fingerprint pool was
> organized into a standard database structure
> (`nexora-fingerprint-data/database/devices.standard.json` +
> `SCHEMA.md`, 259 brand groups) — STAGING only, not published;
> publication needs the catalog gate + owner approval.

> Read this file before planning or changing NEXORA. Distinguish
> confirmed repository facts from user/agent-reported status. Never
> claim that a build, test, deployment or device check passed unless you
> actually ran or inspected it.

## 1. Project mission

NEXORA is intended to become a fast, secure, genuinely usable mobile
browser with profile management, database-driven User-Agent generation,
proxy management, privacy diagnostics and eventually deeper
browser-engine-level controls.

The product should be practical and honest: - A usable browser comes
before cosmetic feature expansion. - Every visible control must work or
clearly state that it is unavailable/planned. - Never show fake success
messages or pretend a capability exists. - JavaScript User-Agent changes
are not hardware or engine-level fingerprint modification. - Do not
claim hardware-level anti-detect capabilities unless they are
implemented and independently verified.

NEXORA is intended to be free and usable without mandatory customer
registration or a paid customer cloud-profile service.

## 2. Repository boundaries and source of truth

There are separate project concerns. Do not confuse them:

1.  **Database repository:** GitHub is the source of truth for public
    technical catalogs consumed by the app.
2.  **Android application source:** The active Alpha application
    source/build line is separate from the old Android source that may
    exist in the database repository or older archives.
3.  **Project documentation:** This file and `AGENTS.md` preserve
    context and working rules.

Do not assume the database repository contains the current Android
application source. An old app module or old version number in the
database repository does not establish the version installed on the
user's phone.

The database is not a customer cloud backend. Do not introduce Supabase,
Firebase, PostgreSQL hosting or a customer profile service unless the
owner explicitly changes the product direction. Browser profiles and
saved generation batches are intended to be stored locally.

## 3. Current project status

The following is the latest status reported by the project owner/agent
as of 2026-11-25. Verify against the actual repository or device before
treating it as independently confirmed.

### Workstream A --- Device and application database

**Status: COMPLETE --- do not reopen.**

Reported state: - Database version: `2026.11.25.6` - 59 devices and 18
applications. - Published to GitHub `main`. - Both `devices.json` copies
updated. - Live website checked. - Validator: 0 errors, 0 warnings. -
Evidence retained.

Do not re-plan or re-recommend Workstream A. Do not modify the published
device/build/app-version data as part of Workstream B or C. Only revisit
A if the owner explicitly requests it or a concrete regression is
demonstrated.

### Workstream B --- In-app User-Agent template collection

**Status: Specification reported written; collection waits for owner
approval.**

Reported specification path: `docs/UA_TEMPLATES_SPEC.md`.

Important: The specification file's existence has been verified in the
actual GitHub repository: `docs/UA_TEMPLATES_SPEC.md` on branch `main`
(commit b2805ad, raw content inspected 2026-11-25). In any other working
copy or archive, still inspect before assuming — if missing there,
report that rather than pretending it exists.

The intended specification includes: - Separate `ua_templates.json`
catalog. - Resolvable slots only. - Statuses such as candidate, pending,
verified and outdated. - Two independent sources required for verified
status. - Evidence attached to every verified template. - Collector and
validator pipeline. - AI may extract/normalize/flag conflicts but must
never invent tokens or missing values. - Existing Facebook and Instagram
Python scripts are candidate starting material, not verified truth.

Collection must not begin until the owner has reviewed and explicitly
approved the specification. If approval is unclear, pause production
collection and ask.

The 18 application records in the current database are: Facebook,
Facebook Lite, Instagram, TikTok, X, Threads, LinkedIn, Pinterest,
Reddit, Snapchat, Weibo, Telegram, Messenger, WeChat, LINE, Kik, Discord
and Viber.

The current database's app version/build records are NOT app-specific
User-Agent templates. A known app version/build does not prove what its
embedded browser emits.

### Workstream C --- Android application integration

**Status: Planned app-build work, separate from database collection.**

Integrate the verified `ua_templates.json` catalog into the active Alpha
application line after B has usable verified data.

Expected work: - Connect app version/build data and verified UA
templates without conflating them. - Show all 18 app choices with honest
availability states. - `Ready` only when a compatible verified template
exists. - `Pending` when app version/build data exists but a verified UA
template does not. - `Outdated` when the template no longer matches
supported app versions. - Do not generate or apply invented app
tokens. - Fix country/language suggestion behavior: selecting United
States should suggest `en-US`; country and language should remain
independently customizable. - Test database refresh and
stale-cache/version reporting. - Test both standalone UA generation and
transfer into Profile Studio.

The older Python scripts for Facebook/Instagram are only candidates
until independently verified.

## 4. Product architecture and user experience

### Main product areas

-   Browser / Browser Workspace
-   Profile Studio / Profile Manager
-   Standalone User-Agent Generator
-   Proxy Center
-   Privacy & Diagnostics
-   Automation Center (future/partial)
-   Extension Center (engine-dependent/future)
-   Settings & System
-   Database/catalog status

Avoid dead navigation items. Every menu/button needs a working
destination, or an honest disabled/planned state.

### Profile Studio --- approved direction

Use a clear, premium, restrained interface and a three-step creation
flow.

**Step 1 --- Quantity and OS** - Android and iOS can be selected in the
same batch. - Android and iOS quantities are configured independently. -
Total quantity is calculated automatically. - Profile naming/prefix may
be offered. - Performance limits must be measured on real devices.

**Step 2 --- Device and browser configuration** - Device selection:
random from eligible catalog, specific device selection, balanced
distribution, or custom per-device quantities. - Searchable device
picker. - OS version, browser family/version, locale and compatibility
filters. - In-app browser selection is optional and empty by default. -
Selecting Chrome/Safari/etc. must NOT automatically include
Facebook/Instagram or other embedded-app User-Agents.

**Step 3 --- User-Agent source** - Automatic compatible generation
(default). - Reuse a saved batch from the standalone User-Agent
Generator. - Paste/import UA records, followed by validation. - Show
compatibility and source/database revision before creation.

Important platform truth: - NEXORA's Android app cannot create a genuine
iOS runtime/profile merely by selecting iOS. - iOS selections on Android
are UA/configuration templates for testing or export, unless a separate
native iOS app/runtime exists. - Do not label iOS UA templates as
genuine iOS device execution.

### Standalone User-Agent Generator --- approved direction

It is a separate tool, not buried inside Profile Studio.

Required behavior: - Android and iOS can be generated together. -
Independent quantity per OS. - Device pool can be random or restricted
to specifically selected models. - Distribution modes: random, balanced,
custom per-device quantity. - Browser family selection is separate from
in-app browser selection. - In-app browser list is optional and none are
selected by default. - If no in-app browser is selected, generate only
standalone browser UA templates; do not include app-specific tokens. -
App choices should be driven by the verified template catalog, not
hardcoded assumptions. - Locale/country selection with sensible defaults
and independent language customization. - Copy individual, copy all,
export and save reusable batches. - Direct transfer of saved batches
into Profile Studio. - Proposed UA batch maximum: 500 records; enforce
tested limits and avoid memory/performance issues.

App-specific UAs are only included when explicitly selected and
supported by verified evidence. Do not treat a generic WebView UA as a
verified Facebook, Instagram or other app UA.

### Shared generation engine

Profile Studio and the standalone generator should share: - Database
client/catalog loader. - Compatibility rules. - UA template resolver. -
Validation. - Batch model and local saved-batch store.

Do not duplicate generation logic across two screens.

## 5. Browser and network reliability --- top product priority

The owner has previously reported serious browser issues: -
Search/navigation pages stuck loading, including DuckDuckGo. - Other
websites also stuck loading. - Direct browsing without proxy taking
roughly 6--10 seconds in one test. - Proxy assignment not behaving as
expected in bulk and single-profile scenarios. - No obvious Home
navigation control, making it difficult to return home and test
direct/proxy behavior. - Difficulty determining whether a profile is
actually using its assigned proxy.

Treat these as unresolved user-reported defects unless the active source
and real-device tests demonstrate they are fixed.

Browser reliability work must include: - Direct browsing without
proxy. - HTTPS and redirects. - DNS resolution and timeouts. - Search
engine navigation. - Loading indicator and cancellation. - Clear
recoverable error states. - Home button and predictable navigation. -
Back/forward behavior. - Proxy on/off state visible to user. - Actual
exit-IP verification. - No silent direct fallback when a proxy is
required. - Network failure recovery.

Do not claim browsing is fixed based only on compilation or unit tests.
Verify on a real Android device.

## 6. Proxy architecture and profile isolation

The owner expects per-profile proxy assignment and isolation.

Important technical risk: Android System WebView proxy configuration can
be app-wide rather than independently scoped to each WebView/profile.
Verify the exact APIs and implementation in the active source. Do not
claim simultaneous independent proxy contexts until proven.

Test: - Authenticated HTTP and SOCKS5 transport as supported by the
chosen architecture. - Profile-to-proxy assignment. - Bulk sequential
assignment and deduplication. - Proxy connectivity and actual exit IP. -
Failure behavior and no-direct-fallback policy. - DNS/WebRTC leak
behavior. - Profile switching and network state. - Cross-profile
cookie/storage isolation.

If the current engine cannot provide the promised isolation, document
the limitation and present an architectural decision: constrained single
active proxied profile versus migration to an engine/network
architecture that can support independent contexts.

Do not fabricate MAC changes. Do not label generated identifiers as
actual Android hardware MAC modifications.

## 7. Fingerprint and engine strategy

The current architecture has been described as Android System WebView.
Verify the active app source before relying on this statement.

WebView-level JavaScript overrides cannot provide complete
hardware-level fingerprint control.

Long-term objective: - Investigate a customized Chromium-based engine if
true engine-level fingerprint and independent network-context control
are essential. - Keep WebView capabilities and limitations accurately
documented. - Advertise only protections that have been implemented and
independently tested. - Do not claim that changing a UA changes the real
device, OS, GPU, hardware or browser engine.

## 8. Beta 0.1 release gates

NEXORA is not Beta 0.1-ready until the release gates are demonstrated on
supported real Android devices.

Required gates: 1. Reliable direct browsing, HTTPS, search, redirects
and error recovery. 2. Proxy routing verified by actual exit IP and
failure/leak tests. 3. Profile cookie, storage and session isolation
demonstrated. 4. Bulk profile creation, persistence and restart behavior
verified. 5. UA generation and saved-batch transfer verified. 6.
Fingerprint/privacy claims tested and accurately scoped. 7. DNS/WebRTC
and network leak tests completed. 8. Backup/restore verified. 9.
Performance and long-session stability tested. 10. Full Gradle build,
APK assembly and lint checks pass. 11. Signing continuity and upgrade
installation verified. 12. Regression suite and release notes completed.

Do not use arbitrary completion percentages as proof of readiness.
Maintain a gate-by-gate status with evidence.

## 9. Working rules for every AI agent

At the start of every new chat/task: 1. Read `AGENTS.md`. 2. Read this
`PROJECT_CONTEXT.md`. 3. Inspect the actual repository, branch and
current files. 4. Check recent commits and open PRs if GitHub access is
available. 5. Identify the active Android source versus the database
repository. 6. Summarize the current state and next task before making
changes.

During work: - Separate facts into `verified`, `reported`, `planned` and
`unknown`. - Do not infer that a file exists from a prior chat or agent
claim; inspect it. - Do not claim tests/builds/device checks passed
unless executed. - Do not invent commits, hashes, PR links, APKs or
download artifacts. - Preserve existing working behavior and test
before/after. - Make focused changes on a branch. - Keep evidence and
reports for data collection. - Never expose signing keys, API keys,
proxy credentials or other secrets. - Do not change Workstream A or
merge data without explicit owner authorization. - Ask one concise
question only when a genuinely blocking decision is missing. - Prefer
implementation and verified deliverables over repeated planning. - No
fake buttons, fake success states or misleading feature labels.

After every milestone: - Update this file's status and date. - Record
files changed and commit/PR references. - Record tests actually run and
their results. - Record remaining defects and next milestone. - Keep
completed work closed unless a regression is proven.

## 10. Website status — User-Agent Studio redesign

**Status: Implemented in the uploaded website source package; deployment not verified.**

The website root (`web/index.html`) now opens directly to a premium, mobile-first User-Agent Studio rather than the old device-intelligence overview.

Implemented in this source package:
- Mixed Android/iOS quantities with a combined 500-record limit.
- Random, selected-pool, balanced and custom per-device distribution.
- Searchable device catalog and per-platform OS version selection.
- Platform-specific browser family selection.
- Chrome Android version sourced from the current database; other browser versions require explicit user input until a verified browser-version catalog exists.
- Optional in-app browser catalog showing all 18 apps. Because this repository does not contain `web/ua_templates.json`, all app templates remain Pending and disabled. No app-specific tokens are fabricated.
- Country filters the catalog by supported market; language/Accept-Language metadata, duplicate removal, copy, TXT/CSV/JSON export and browser-local saved batches.
- Optional interface sounds (off by default) and reduced-motion support.
- Admin System Overview with API/catalog/device/app/template/source/review status, plus existing device, app, compatibility, automation, review, AI, audit and settings pages.

Important boundaries:
- Browser UA outputs are compatibility templates, not hardware-level fingerprint modification.
- iOS output is a reference UA template, not native iOS runtime emulation. Standard iPhone UA strings do not identify exact iPhone models.
- Country/language metadata is not inserted into standard UA strings.
- No Android APK changes are included.
- Deployment is not verified. Static Vercel hosting needs `NEXORA_CONFIG.apiBase` pointed at the FastAPI service for admin APIs; bundled catalog fallback remains read-only.

Full details: `docs/WEBSITE_GENERATOR_REDESIGN.md`.

## 11. Immediate next steps

1.  Inspect the actual database repository and confirm whether
    `docs/UA_TEMPLATES_SPEC.md` exists on the intended branch.
    Workstream A remains closed.
2.  Obtain/confirm the owner's explicit approval of the UA template
    specification.
3.  Execute Workstream B: implement collectors, parser, AI
    normalization, validator and evidence reports; investigate all 18
    apps; keep unsupported templates pending; prepare a PR without
    merging.
4.  Execute Workstream C in the active Android app source: integrate
    verified templates, fix the `en-US` locale suggestion and test
    standalone/bulk generation.
5.  Continue browser reliability, proxy verification and
    profile-isolation work toward Beta 0.1.

------------------------------------------------------------------------

**Canonical project direction:** NEXORA should be a fast, secure,
honest, database-driven browser. GitHub stores the shared technical
catalog; the Android app consumes it; user profiles and saved generation
batches remain local. Workstream A is complete. B is verified app-UA
data collection. C is app integration. Browser reliability and
real-device verification remain essential to Beta 0.1.


## Current handoff — Website UX v2 (2026-11-25)

The website source was redesigned from the supplied UserAgentGen saved page and the supplied `User-Agent.zip` Python scripts. The public entry point is now a focused generator, not a general data dashboard.

- Platform: Android / iOS / Both.
- Batch: 10/25/50/100/250/500 presets; combined max 500.
- Device modes: Random / Selected / Balanced / Custom; searchable brand/model list.
- Browser families: Android Chrome/Firefox/Edge/Opera/WebView; iOS Safari/Chrome/Firefox/Edge.
- App mode: explicit opt-in. All 18 apps are listed; only verified `ua_templates.json` entries are selectable.
- The supplied Facebook/Instagram scripts are shown as candidate format previews only. They do not become verified templates and randomized app IDs/build suffixes are not treated as official data.
- Output: full UA preview, copy-one/copy-all, TXT one UA per line, JSON/CSV and local saved batches.
- Locale: 148 reference language options; country filters catalog markets.
- Public nav is generator-only; device/app catalogs and all admin tools are behind sign-in.
- Single graphite/mint design; no theme picker or unrelated public tools.

Verification: JS syntax passed; HTML has no duplicate IDs/missing direct DOM IDs; generator VM tests passed for Android, mixed Android+iOS, selected, balanced, custom, WebView and dedupe; 20 backend API/collector tests passed; device validator reports 59 devices / 0 errors / 0 warnings.

Browser visual test is not claimed: Chromium navigation to local HTTP/file URLs was blocked with `ERR_BLOCKED_BY_ADMINISTRATOR`. Production deployment is not verified.

No changes were made to `web/devices.json`, Android source/APK or `docs/UA_TEMPLATES_SPEC.md`. Workstream B still owns in-app template collection and verification.

## Update — 2026-11-25 (website fix rounds, owner-directed, live-verified)

After the UX v2 deployment, the owner reported the live generator broken and directed four fix rounds. All were built locally, tested, pushed to `main` and verified on https://nexorauser.vercel.app/ the same day:

1. **Init bug (commit d05e011):** `web/app.js` defined `init()` but never called it, so the catalog, app list and Generate never started. Added the invocation; catalog loads (DATA version + device counts) and generation works.
2. **Generator layout + candidates (b62ff30):** result cards restructured (brand logo + model header, full-width UA, source label); stacked-layout CSS fixes; per owner order, the Facebook/Instagram **script-candidate** formats became selectable on the website and are labelled "Script candidate · unverified" on every output. This is an owner-ordered website exception for his own supplied scripts only — it does not change Workstream B, does not make any template `verified`, and `web/ua_templates.json` still does not exist. Other apps remain TEMPLATE PENDING/disabled.
3. **Heading, logo, sign-in (9c68128, 57677a7):** duplicate generator heading block removed (catalog status moved into the topbar); brand marks replaced with the original NEXORA ghost logo (inline SVG from the app's `ic_launcher_ghost` drawable); the Sign in chip is hidden on public pages and shown only on `/admin` (or with an active admin session), where the login dialog auto-opens. `/admin` is served by a `vercel.json` rewrite — note the destination must be `/`, not `/index.html`: with `cleanUrls: true` the `/index.html` destination 404'd (fixed after live verification caught it).
4. **Safari trap + DATABASE panel (70af334):** a checked browser with no version set (e.g. Safari iOS) no longer kills the whole batch — it is skipped with a clear note ("Safari iOS version is required. Open Advanced options.") while other platforms still generate. The DATABASE status panel was removed from the results column per owner order.
5. **Browser versions (f087692, 8307653, 41427be):** database advanced to **2026.11.25.7** (validator: 59 devices, 0 errors, 0 warnings). `meta.browserVersions` now holds the last 5 stable versions for Chrome Android/iOS, Firefox Android/iOS, Edge Android/iOS, Opera Android and Safari iOS, collected 2026-11-25 from vendor sources (Google Version History API, Mozilla product-details + iOS release notes, Microsoft Edge release notes, APKMirror Opera uploads, Apple Safari release notes); sources recorded in `data/evidence/browser-versions-2026-11-25.json`. Each Advanced-options version field offers the 5 as a pick-list; values remain explicit user picks, never auto-inserted. `meta.versions.chrome` updated to 159.0.8154.33.

Live verification 2026-11-25 (real browser): ghost logo present, no public Sign in, no duplicate heading, DATA 2026.11.25.7, no DATABASE panel; mixed 5 Android + 5 iOS batch returns the 5 Android results with the Safari note; picking Safari 27.2 generates iOS strings containing `Version/27.2`. Owner phone confirmation of the final state is still pending.

Addendum (2026-11-25, owner-directed): browser version fields now **default to the latest catalog version** for every browser (previously only Chrome Android was prefilled; the rest waited for manual entry, which the owner flagged as unrealistic for normal users). A **Version mode** control in Advanced options offers "Latest version (default)" or "Random · last 3 versions" — in Random mode each generated result independently rolls one of the newest 3 entries from `meta.browserVersions`. Manual pick/type in any field still overrides in Latest mode.

Addendum (2026-11-25, icon repairs): audited all 38 Simple Icons slugs the site references — 5 return 404 on cdn.simpleicons.org (`microsoftedge`, `linkedin`, `facebookmessenger`, `nothing`, `realme`). Fixes: Edge and LinkedIn logos are self-hosted in `web/icons/` (from the simple-icons package, brand-color fills) and wired via a `LOCAL_ICONS` map in `brandLogo()` plus the two static Edge images; Messenger's slug corrected to `messenger` (the old slug no longer exists); Samsung, Nothing and Realme use the designed letter tile instead — Samsung's only available mark is the full wordmark, illegible at the 24px tile size.

Addendum (2026-11-25, Workstream B function update): the UA template collection pipeline is installed (tools/collect_ua_templates.py, fetch_useragent_in.py, normalize_ua_templates_ai.py, validate_ua_templates.py; tests/test_ua_templates_pipeline.py; quarterly + manual workflow `.github/workflows/ua-templates-collect.yml`, draft PRs only, never auto-publishes). Spec is now v1.1 (approved for collection; publication separately gated). The candidate catalog is published at `web/ua_templates.json` (dataVersion 2026.11.25.4, built against device catalog 2026.11.25.7): 11 records, ALL candidate (Facebook Android/iOS, Instagram Android/iOS, Messenger Android), 0 verified, validator 0 errors / 0 warnings. Website UI unchanged — the generator's existing catalog plumbing reads the file; only `verified` records can become selectable, so generation behaviour is unchanged until verification promotes a record. The useragent.in corpus fetch is still unresolved (HTTP 429 / DNS on the collection side; the workflow retries from GitHub runners and must discover the category filename from index.json — the "108" figure is source-reported, not collected rows).


## Addendum — Workstream B research continuation (2026-11-25)

Research coverage now spans all 18 app keys across Android and iOS (36 platform cells). Three new pending findings were staged: Facebook Android FB_IAB/FB4A no-wv, Facebook iOS FBAN/FBIOS, and Instagram iOS app-token format. The full coverage matrix and blockers are in `reports/workstream-b-research-2026-11-25.md` and `data/ua_templates.research-2026-11-25.json`.

The 11 original candidates remain intact. `data/ua_templates.proposed.json` remains unchanged. `web/ua_templates.json` is not included in this handoff pack; the last reported runtime state in PROJECT_CONTEXT remains 11 candidate / 0 verified, but this pass did not revalidate it. The official collector/validator was not run because those scripts, tests and workflow are absent from this uploaded handoff pack. The useragent.in index remains blocked by HTTP 429; no dataset filename was guessed. Resolve the `.6` versus `.7` device-catalog baseline discrepancy before promotion.


## Desktop UA generator extension — 2026-11-25

**Status: implemented in the supplied `web-current/` source snapshot; production integration not verified.**

The supplied website User-Agent generator snapshot supports four output platforms: Android, iOS, Windows and macOS. `vercel.json` still points to the `web/` output directory, which is not included in this handoff pack. The full repository's `web/` source must be merged with these changes; do not replace it wholesale because it contains newer icon repairs. Desktop support is deliberately separate from Workstream A's device catalog and Workstream B's app-specific in-app UA template catalog.

- Added Windows OS release selection: latest five Windows 11 release trains (26H2, 26H1, 25H2, 24H2, 23H2) and last three Windows 10 feature releases (22H2, 21H2, 21H1).
- Added ten macOS major releases: 27 Golden Gate, 26 Tahoe, 15 Sequoia, 14 Sonoma, 13 Ventura, 12 Monterey, 11 Big Sur, 10.15 Catalina, 10.14 Mojave and 10.13 High Sierra.
- Added five stable browser release entries per supported desktop browser: Chrome, Firefox, Edge and Opera on Windows/macOS; Safari on macOS only.
- Desktop UA builder emits reduced, browser-appropriate platform tokens. It does not claim to expose the selected Windows/macOS release inside the UA string; those selections are output metadata.
- Desktop generation uses virtual desktop records, not physical device rows. Android/iOS device distribution and device catalog are unchanged.
- In-app app-specific UA selection remains mobile-only and governed by `UA_TEMPLATES_SPEC.md`.
- New data: `data/desktop-platforms-2026-11-25.json`; staged website asset: `web-current/desktop-catalog.json` (must be copied/merged into `web/desktop-catalog.json` in the full repository).
- New tests: `tests/desktop-ua-smoke.js`.
- Workstream A `data/devices-2026.11.25.7.json`, Workstream B findings/proposal/catalog, `AGENTS.md`, and Android app source are unchanged.

**Validation performed:** `node --check web-current/app.js` passed. Desktop catalog structural checks passed (5 Windows 11 + 3 Windows 10, 10 macOS, five versions for every supported desktop browser). Desktop UA smoke tests passed for Windows Chrome/Firefox/Edge and macOS Chrome/Firefox/Opera/Safari, plus Desktop/All/Both quantity distribution. HTML ID uniqueness and required desktop control IDs are checked by the smoke test. Visual/browser interaction testing and live deployment remain unverified.

**Next:** merge the changes into the full repository's `web/index.html`, `web/app.js` and `web/styles.css`, preserving the existing `web/icons/` assets and `LOCAL_ICONS` repairs; add `web/desktop-catalog.json`; then test mixed batches and the 500-record cap in preview. Do not modify the Workstream A device catalog to store desktop OS data.



Addendum (2026-11-25, research round applied in the full repository): the official collector and validator were run against the extended findings. First validation FAILED with 2 errors — the Facebook iOS and Instagram iOS pending records carry no normalized template (FBRV, locale and the Instagram runtime ID cannot be slotted from any catalog field), and the validator requires a template for pending records. Resolution, following the collector's existing rejection design: the collector now holds any pending/verified/outdated finding without a normalized template in findings (rejected with reason recorded in the collection report) instead of passing it into the proposal; the two iOS records remain fully preserved in data/ua_templates.findings.json and data/ua_templates.research-2026-11-25.json. Regenerated proposal: ua_templates dataVersion 2026.11.25.5 — 12 records (11 candidate + 1 pending: the observed Facebook Android FB_IAB/FB4A no-wv variant), 0 verified, validator 0 errors / 0 warnings, pipeline tests still green; republished to web/ua_templates.json (no behaviour change: only verified records can become selectable). The .6 vs .7 baseline question is RESOLVED: .7 is the authoritative published device catalog (live-verified 2026-11-25); the spec's baseline line was corrected to .7 — app version/build histories are identical between .6 and .7. The Facebook Android pending pair (588.0.0.42.55 / 707615019) was independently confirmed present in the .7 history; the Facebook iOS pair and Instagram iOS version were confirmed absent, which is why those records cannot advance yet.

Addendum (2026-11-25, desktop extension applied): the Desktop UA extension was audited and merged into the repository's current web/ files (their base was the current live snapshot — all icon repairs, LOCAL_ICONS, ghost logo, /admin gating and version-mode code preserved; NOT a wholesale copy). Spot-verified against independent sources: Windows 11 26H2 build 26300, Nov 10 security build 26300.9974 and Nov 19 preview 26300.10075 all match Microsoft reporting; macOS 27 Golden Gate and its 27.2.1 latest version match Apple's. Live changes: web/app.js, web/index.html, web/styles.css (desktop modes Windows/macOS/Desktop/All, OS selectors, desktop browser lists, desktop counters/filters), NEW web/desktop-catalog.json, cache-bust token bumped to ?v=20261125-9 (the package had left it at -8, which would have mixed stale cached JS with the new HTML on the owner's phone). data/desktop-platforms-2026-11-25.json added as the evidence record; tests/desktop-ua-smoke.js added with its two source paths adapted from the handoff layout (web-current/) to the repo layout (web/). The pack's stale ua_templates.json copy (2026.11.25.4) was NOT applied — the live catalog stays 2026.11.25.5. Desktop Chrome tops at 158 by documented design (159 was Early Stable on desktop as of 2026-11-24); desktop UA platform tokens are frozen/reduced per modern browser behaviour, with the selected OS release carried as output metadata — no compatibility matrix is claimed.

## Addendum — Kotlin UA Studio application (2026-11-25, Muse)

The ChatGPT handoff pack "NEXORA Kotlin UA Studio Update 2026-11-25" was audited and applied on the owner's approval ("Apply it with your fixes"). What went live:

- **New dedicated page `web/ua-studio/`** — a second, separate generator written in Kotlin/JS (`src/Main.kt`, compiled bundle `ua-studio.js` checked in; no build needed to deploy; `build.sh` + README document rebuilding). Own `index.html`/`styles.css` (cache token `20261125-kotlin1`), sidebar layout, all four platforms in one workspace, browser-version strategies incl. random-last-5 and manual entry, Android Chromium engine override, locale/Accept-Language metadata, dedup, result search/filter. Facebook/Instagram Android remain opt-in script candidates, labelled unverified.
- **Main site changed only by:** one sidebar link "Advanced UA Studio" → `./ua-studio/` (plus one CSS rule for it) and the cache-bust token raised to `20261125-10`. `app.js` untouched.
- **Fixes applied vs the pack:** (1) the pack's main `index.html` carried the regressed token `-8` — not taken; (2) the pack's `ua_templates.json` copies were the STALE `.4` (11 candidates) — the Studio's data copy is the live `.5` (12 records incl. 1 pending); (3) the pack's docs were NOT taken (its spec copy still had the superseded `.6` baseline line).
- **UPKEEP RULE:** `web/ua-studio/data/` holds its OWN copies of `devices.json`, `desktop-catalog.json` and `ua_templates.json`. Whenever any main catalog updates, refresh all three Studio copies in the same round or the Studio silently drifts stale.
- Report: `reports/kotlin-ua-studio-2026-11-25.md`; smoke test: `tests/ua-studio-smoke.js` (paths adapted `web-current/` → `web/`; passes, and reports the 12-record .5 inventory).

## Addendum — first VERIFIED template published (2026-11-26, Muse)

On the owner's explicit approval, `facebook-android-fb4a-observed-2026-v1` was promoted **pending → verified** and the template catalog published as **dataVersion 2026.11.25.6** (12 records: 11 candidate + 1 verified; validator 0 errors / 0 warnings; 15/15 pipeline tests pass).

- Verification gate met: TWO independent observed-UA sources agree token-for-token (byte-identical, 165 chars) — avidtrak request log 2026-11-24 and a Goodbox Symfony profiler log 2026-11-24 — plus a HackerNoon technical reference (dated by its publication date, 2026-11-25) confirming the current FB_IAB/FB4A no-`wv` format. The undated user-agents.net item was dropped from this record's evidence (preserved in findings/research files; no date invented). Pair 588.0.0.42.55 / 707615019 stands in catalog .7 history.
- The template is the reduced-UA variant: `Android 10; K` and `Chrome/158.0.0.0` are LITERAL observed tokens (only `{appVersion}` is dynamic) — do not "modernize" them to catalog Chrome 159 without a matching observation.
- The record's stale baseline-discrepancy review note was resolved in the published copy (spec baseline is .7, authoritative).
- Published to BOTH `web/ua_templates.json` and `web/ua-studio/data/ua_templates.json` (upkeep rule). Effect: the generator may now offer Facebook Android as a real **Verified template** in-app option; the other 11 records stay candidate/pending and locked. Website UI unchanged.

## Addendum — Kotlin UA Studio REMOVED (2026-11-26, owner order)

The owner reviewed the live Advanced UA Studio and ordered it removed ("look not good"). Removed: the whole `web/ua-studio/` directory, the "Advanced UA Studio" sidebar link, its one CSS rule, and `tests/ua-studio-smoke.js`. Main cache-bust token → `20261126-11`. The main generator and the template catalog (2026.11.25.6, incl. the verified Facebook Android record in `web/ua_templates.json`) are untouched. The Studio files remain in git history (added in commits 8db1e8a..111, 2026-11-25) and can be restored from there if the owner ever wants them back. The ua-studio data-copy upkeep rule is retired with the page.

## Addendum — website REDESIGN applied (2026-12-04, Muse)

The ChatGPT "NEXORA User-Agent Studio — Redesigned" package was audited and applied on the owner's order ("Update This with previous website"). Only the three presentation files changed — `web/index.html`, `web/styles.css`, `web/app.js`. All data files were byte-identical to live (devices .7, templates .6 with the verified Facebook record, desktop catalog) and were NOT replaced.

- New: compact app-style workspace (config left, output right), persistent light/dark theme toggle, direct editing of generated UA strings, expanded brand-icon mapping.
- New platform: **Linux desktop** (Chrome/Firefox/Edge/Opera). Honest construction per the pack's notes: generic `X11; Linux x86_64` tokens (Ubuntu token for Firefox/Ubuntu), the distro kept as result metadata, and browser versions REUSED from the Windows desktop trains — there is no Linux-specific browser feed in the catalog; do not present Linux versions as independently sourced.
- **Fix applied vs the pack:** the redesign replaced the ghost brand mark with a plain "N" letter — the original ghost SVG was restored into both brand marks (sidebar + topbar) before publishing. (The favicon "N" tile was already the live favicon and is unchanged.)
- Behaviour note: platform-mode quantity distribution was simplified by the redesign (e.g. Both always splits the total evenly; Desktop splits across Windows/macOS/Linux). Accepted as part of the redesign.
- Test maintenance: `tests/desktop-ua-smoke.js` was updated for the redesign: it loads the `LINUX_OS_PRESETS` const into its vm context (the redesigned `buildBrowserUa` references it; in the browser the full file loads first, so this was a harness-only gap), stubs the Linux quantity elements, and its distribution assertions now encode the new 3-platform Desktop / 5-platform All splits. Suite passes.
- Pack notes preserved as `reports/website-redesign-2026-12-04.md`. Cache token is the pack's fresh `20261204-ux1`. Verified functionally pre-publish in a local jsdom run: all five platform modes generate, Linux UAs carry the X11 token, in-app Facebook generates with the "Verified template" label and FBAV/588.0.0.42.55, zero JS errors.

## Addendum — website v2.0 redesign applied (2026-12-05, Muse)

The ChatGPT "User-Agent Studio v2.0" package was audited and applied on the owner's order ("Update with this"). Changed files ONLY: `web/index.html`, `web/app.js`, NEW `web/v2.css`, NEW `web/DESIGN.md`. **`styles.css` unchanged** (v2.css layers on top of it).

- v2.0 = responsive-flow redesign ("Polar Signal" theme): desktop workbench (≥1200px, stepper + live summary), tablet split workspace (768–1199px), phone wizard (<768px, one step per screen). Loads IBM Plex Sans + JetBrains Mono from Google Fonts (new external dependency; graceful fallback).
- **Data files were NOT touched.** The pack's bundled catalogs were STALE (devices .7 / templates .6 / older desktop catalog) versus live (devices 2026.11.28.1 / templates 2026.11.28.2 / newer desktop catalog) — excluded from the push. WARNING: this staging tree's `web/` data files are behind live; never push data files from staging without re-syncing from live first.
- **Fix applied vs the pack:** the ghost brand mark was again replaced by an "N" letter — restored in both brand spots before publishing (third time; ChatGPT packs keep doing this — always check).
- Test maintenance: `tests/desktop-ua-smoke.js` gained an `updateUaFlowSummary` stub for its vm quantity context (v2.0's extracted functions call it). Suite passes.
- Verified pre-publish in jsdom against the LIVE catalogs (.28.1/.28.2): all five platform modes generate correctly, in-app Facebook = "Verified template" FBAV/588.0.0.42.55, theme toggle flips, phone-width (375px) load clean, zero JS errors.
- Pack docs preserved: `reports/website-v2-changelog-2026-12-05.md`, `reports/website-v2-notes-2026-12-05.md`. Cache tokens: styles.css stays `20261204-ux1` (unchanged file), app.js + v2.css use `20261204-v2`.

## Addendum — API-unavailable notice hidden (2026-12-05, Muse, owner decision)

The owner asked to hide the "The live API is unavailable. NEXORA is using the bundled device catalog." notice. In `web/app.js`, `updateCatalogNotice()` no longer adds that message — the bundled-catalog fallback is the normal state of the static site, not an error. The two genuine error notices (desktop catalog / template catalog failed to load) are UNCHANGED and still show if those files fail. Behaviour is otherwise identical; the header data badge still shows the active catalog. app.js cache token bumped to `20261205-v2b`. Verified in a local run: notice hidden and empty in the bundled state, generation unaffected, smoke suite passes.

## Addendum — Atelier theme applied (2026-12-05, Muse)

The ChatGPT "NEXORA Atelier" pack was audited and applied on the owner's order ("Update website using this one"). It is a THEME layer over the v2.0 flow, not a rebuild: `web/index.html` + `web/app.js` updated, NEW `web/premium.css` + `web/atelier.css`, legacy generator restyled via NEW `web/legacy-atelier.css` + updated `web/generator-legacy.html`. `styles.css`/`v2.css` unchanged.

- Design: deep ink `#101C27` canvas, copper `#D98B65` as the only interaction accent, teal reserved for status; Manrope UI type + IBM Plex Mono for UA strings. **Default theme for first-time visitors is now DARK** (the pack changed the fallback; a saved visitor preference still wins).
- app.js changes are only: expanded brand-icon aliases (macOS/iOS + Ubuntu/Debian/Fedora/Arch — icons only, no new templates), the dark default, and palette theme-color values.
- **Fixes applied vs the pack (both recurring):** (1) ghost brand mark restored over the pack's "N" letter in both brand spots — FOURTH pack in a row; (2) the API-unavailable notice line was back in the pack's app.js (built from pre-fix code) — re-removed per the owner's 2026-12-05 decision; the two genuine catalog-error notices remain.
- Pack data files were stale again (.7/.6) and were NOT pushed; live catalogs (.28.1/.28.2) untouched.
- Verified pre-publish in jsdom against live catalogs: all five modes generate 10 cards with correct UA families, in-app Facebook = "Verified template" FBAV/588.0.0.42.55, no API notice text, zero JS errors; smoke suite passes. (Probe note: after a platform-mode click, allow ~0.5s before Generate — the step transition delays rendering.)
- Pack notes preserved as `reports/website-atelier-notes-2026-12-05.md`. Tokens: premium.css `20261205-atelier`, atelier.css + legacy-atelier.css `20261205-precision`, app.js `20261205-atelier`.

## Addendum — TestMu AI added as checker-only source (2026-12-05, Muse, owner approved)

New tool `tools/check_testmu_versions.py` (+ `tests/test_testmu_checker.py`, fixture `tests/fixtures/testmu-latest-version.html`): fetches https://www.testmuai.com/latest-version/, reads its headline latest-stable versions for Chrome/Firefox/Safari/Edge/Opera, and compares majors against the top of each train in `web/desktop-catalog.json`. **It never writes data** — it only flags: AHEAD (possible missed release, exit 1), MATCH, BEHIND (expected: their page is a dated snapshot — the captured one is dated 2026-11-12 — and we track early-stable desktop rollouts). First live run against the live catalog: Chrome/Firefox/Edge BEHIND, Safari/Opera MATCH, no flags. This makes TestMu collection source #11 overall and the only checker-only one; the 10 data sources are unchanged (GSMArena, PhoneDB, DeviceSpecifications, source.android.com, ipsw.me, APKMirror, Google Version History API, Mozilla, Microsoft, Apple).

## Addendum — All icons local; original Nexora icon restored (2026-12-05 evening, Muse, owner-reported)

Owner reported three icon problems from his phone; all fixed and live-verified byte-for-byte the same evening:
1. **Phone layout clip (fixed earlier, commit e78f356):** results were generated but unreachable on phones — workbench-v3.css phone overrides lost specificity to `styles.css` `body:not(.is-admin) .content{overflow:hidden}`. Fixed with `!important` structural overrides + CSS cache-bust. Lesson recorded: after any shell/CSS change, render at phone size and look before declaring done.
2. **OS + brand logos (commits 625872b, e609612, ece3f4f, f389c9e, 3a47600, f1bdb9a, d61d26d, ddd5687):** every logo on the site is now a local file under `web/icons/` (48 SVGs) — the Simple Icons CDN failed intermittently on the owner's connection and result cards fell back to letter tiles. Windows results/sections use a local Windows 11 icon; macOS uses a drawn Finder two-face icon; result tiles for Windows/macOS rows use the platform icon. Browser icons are the latest official marks: Chrome (2022, Wikimedia Commons), Firefox (2019, Commons), Edge (2019 gradient, Commons), Safari (drawn current compass — no official SVG on Commons), Opera (current O). `app.js` `LOCAL_ICONS` maps 47 brand keys to local files; the CDN remains only as fallback for 5 brands with no obtainable icon file (microsoft, realme, nothing, infinix, tecno). `index.html` has zero external icon references.
3. **Original NEXORA icon (ece3f4f, f389c9e):** heading brand marks and the favicon now use the original app icon — white ghost on brand blue `#535EFD` rounded square (`web/icons/nexora.svg`), matching the PC/Android app icons — replacing the copper ghost glyph and the "N" letter favicon.
4. **PR #1 closed** (owner: "do what is best"): stale bot "Device data refresh" PR closed unmerged with an explanatory comment; its data had already landed via later commits.

Owner decisions recorded the same evening: grouped device index (97,366) to be brought to the original catalog standard and moved toward publication via the ChatGPT gate + owner approval; Cloudflare mirror deferred ("we do but not now"); admin backend deprioritized (existing features first); in-app UA cross-check of Karn's `In_App_User_agent.txt` (146 examples, 15 apps, supplied 2026-12-05) against independent sources started, first promotion target Messenger → Android → Native per the earlier ChatGPT ruling.

## Milestone — Candidate app generation LIVE (2026-12-06)
Karn's decisions (2026-12-05): his 15 collected in-app formats show as labelled candidates AND candidates generate with a clear unverified warning. Built and deployed (commit ae4e3e1): UA_CANDIDATE_FORMATS extended with the 56 collected forms from In_App_User_agent.txt (facebook's under androidCollected/iosCollected); candidate checkboxes enabled (previously verified-only — the reason only Facebook could be selected); buildCandidateAppUa fills slots ONLY from real catalog values (device/OS/Chrome/app pair + manufacturer/iOS extras), tries forms in preference order, skips zero-slot verbatim forms; unresolvable forms skip with a named warning (deduplicated). Every candidate result carries an UNVERIFIED CANDIDATE chip, a "Candidate template — unverified" source label, and a batch count in the subtitle; copied UA strings stay clean. ua_templates.json: +56 candidate records (owner-examples-*), dataVersion 2026.12.06.1. Card layout fix: status label on its own line in workbench-v3.css (COLLECTED CANDIDATE was overlapping). Verified by jsdom harness + phone-size Chromium screenshots before deploy; live files byte-identical after deploy. Proven generating — Android: Messenger, TikTok, LinkedIn, LINE, Kik, Instagram, WeChat; iOS: Messenger, TikTok, Facebook (collected), LINE. Display-only (missing catalog values): Threads, X, Snapchat, Telegram, FB Lite, Reddit, Discord, Viber, Instagram iOS. Pinterest/Weibo remain TEMPLATE PENDING (not in the owner's file).

## Milestone — UI polish P0–P5 complete and LIVE (2026-12-06)
Owner goal: "UI polish and production ready perfect… symmetrical perfection" — audit first, then the ChatGPT plan gate, stages auto-advanced under the owner's 2026-12-06 stage rule. All stages accepted by ChatGPT (Mujza) and deployed in commit c03c957 (web/index.html, web/workbench-v3.css, NEW web/slider-fill.js; app.js and all data files untouched; generation parity identical at every stage: 96 generated · 34 unverified candidate).
- P0 symmetry: orphan cards centred at column width (browser grid, quantity grid); single-platform quantity card full width (label left / stepper right / slider under); environment tiles one glyph each (layers/monitor/grid); QUICK BATCH + TOTAL one alignment system.
- P1 slider: proportional copper fill via a presentation-only slider-fill.js setting --p on .qty-range (max stays 500; low values stay honest — GPT explicitly approved not exaggerating); 20px thumb; sync proven by scripted interaction test.
- P2 readability: light-theme dark-card defect fixed by pinning card surfaces to theme variables (root cause: five-sheet cascade with hardcoded dark surfaces); legacy green checked states replaced by the copper system; Select visible/Clear readable (was 7px on a dark-green chip); brand wordmarks on light neutral chips; typography floors (nothing under 10px); toast clears the sticky bar + safe-area.
- P3 selectors/spacing: version selects stack full width ("Latest supported per device" never truncates); one 12px card-padding rhythm; unified field labels; single 12px section gap; 360px overflow check passed.
- P4 output: decorative .results-spark span removed (inert, aria-hidden — GPT ruling); UA strings 12px/1.6 mono; summary tiles 10px labels / 16px numerals; filter pills copper active state; export controls one 42px height; mobile output verified in both themes.
- P5 hygiene audit (audit only, nothing changed): GPT's first audit was REJECTED — it described a different application (invented files). The corrected audit re-extracted the package and reconciles with the real 69-file inventory; GPT was right on two points Muse's correction got wrong (legacy page IS linked from index.html too — 2 links per entry page; config.js + slider-fill.js are unversioned). Findings: package production-deployable; five-sheet CSS cascade is the main maintenance debt; engine.js retained unloaded by design; legacy page deliberately linked; cleanup remains a separate owner decision. Audit + annex: ~/workspace/nexora-fingerprint-data/website-p5-audit-gpt-corrected-2026-12-06.md, website-p5-audit-annex-2026-12-06.md.

## Milestone 2026-12-06 — P6 app drawer + per-OS selection (LIVE, commit bcbb068)

- The in-app section is now a phone-style app drawer: 4-column grid, icon + name only per cell, status dot on the icon corner (verified slate / candidate copper / pending grey) + legend; a details strip under the grid shows the focused app (status, version/build, per-OS format availability, format previews). Toggling "Include in-app User-Agents" ON collapses the browser platform blocks with a 260 ms animation and opens the drawer; OFF restores them. Stylesheet ref ?v=20261206-11.
- Selection is PER-OS (owner decision 2026-12-06, supersedes the shared-selection design): two sets {android, ios}; the Android/iOS segmented control is the editing-context switch; each cell also carries two mini selection dots under the name (left Android, right iOS); header counts read "Android X selected · iOS Y selected · Total X+Y".
- Version settings are fully per-OS: each OS has its own mode — Latest (default) / Random (one real collected pair per app per batch, pair kept together) / Select (per-app pair picked from the collected history in the details strip). Catalog audit (Case A): meta.apps holds ONE shared history per app — all 18 apps have exactly 10 pairs, current pair in history, no duplicates; per-OS settings are independent preferences over that shared history. Random/Select never change a record's status.
- Generation accounting: app outputs are generated FIRST — one per selected generatable app per OS — and browsers fill the remaining platform quantity (Q_OS = app outputs + browser outputs; owner example 10 Android apps + 9 iOS apps = 19 app outputs). Capacity rule: when 0 < platform quantity < generatable selected apps, generation is blocked with a warning naming the platform and both numbers; quantity 0 keeps its existing meaning (platform off, selections preserved).
- Candidate-generation policy (owner decision 2026-12-05 22:38, confirmed to the ChatGPT work line 2026-12-06 and recorded by it): candidates generate only from real collected formats whose slots the catalog can complete, every candidate output is marked UNVERIFIED CANDIDATE, uncompletable forms stay display-only and are skipped with a named warning, and the verified path (only status "verified" records) is unchanged. ChatGPT P6 verdict: ACCEPTED after this policy confirmation; deployment approved and live-verified byte-identical (app.js 49626b96…, index.html 10d6cb91…, workbench-v3.css 6c13f5dc…).
- Owner-reported fixes 2026-12-06 (both live-verified): (1) sideways page scroll with the in-app section open — an old card-era rule set the details-strip status chip to a full-width flex row (flex: 1 0 100%), stretching the page ~83px past phone screens; scoped fix sizes the chip to its text (commit c2d4fb0, stylesheet ?v=20261206-12). (2) Preview-only apps (Discord, Telegram, X, Threads, Snapchat, Reddit, Viber, Facebook Lite) were silently skipped at generation, leaving browser-only batches; now the drawer details strip states "Preview only" with the reason, and skipped apps get a persistent warning block above the results (commit c5383a9, app.js ?v=20261206-2, stylesheet ?v=20261206-13). A matchMedia guard was added to the apps-mode toggle in the same round.
- P7 Browser / Social Media modes (owner-directed redesign 2026-12-06, ChatGPT plan + final acceptance, LIVE commit 2cb1b55, live-verified byte-identical: app.js 7573d670…, index.html 051fc14a…, workbench-v3.css 545f4746…): the generator now has a top-level mode switch. BROWSER mode = the previous workbench with the in-app system fully hidden. SOCIAL MEDIA mode = a separate pipeline: only Android/iOS quantities and devices, the app drawer, and NO browser User-Agents in output at all (browser fill abolished by owner order). Selection model changed again (supersedes the P6 editing-switch + dots): one grid, each app cell carries two explicit labelled toggles (Android / iOS, stacked vertically — GPT approved the stack after the measured 78px-cell / 53px-word evidence); version modes are two always-visible per-OS panels (Latest/Random/Select) over the shared Case A history; details strip shows per-OS blocks. Social accounting: per OS, generatable = verified + completable candidates (completability probed across up to 8 devices/brands); every generatable selected app gets at least one output and the remainder spreads evenly (max difference 1) round-robin over the device schedule; the P6 capacity block is retained against the completable count; preview-only selections warn by name and generate nothing. App logos now sit on a universal dark canvas (#16222E) in both themes (white/yellow glyphs — Snapchat, TikTok, Threads, X — were invisible on the old light tiles); pending apps (Pinterest, Weibo) show full-visibility icons with a Pending label and disabled toggles. Result filters are mode-specific. Browser-mode generation is byte-for-byte the P6 behaviour (parity-verified against the recorded baseline). ChatGPT's candidate-generation policy from P6 stands unchanged.
- P7 live-test fix (ChatGPT-approved, LIVE commit 8038b37, live-verified byte-identical: app.js 2a26ce88…, index.html 37dffe07…): the production spot-check found the drawer selection-counts line invisible. Root cause: duplicate id "uaSelectedCount" in the original markup — the device picker's <small> (line 216) and the drawer span (line 287) shared it, so both counters wrote to the first element. Fix: drawer span renamed to "uaAppSelectedCount" (renderUaApps writes there; device counter untouched and now reliable), counts line always renders including the zero state, and app selections persist in localStorage ("nexora-app-selection") alongside the persisted mode, per ChatGPT's verification list. Verified: exactly one of each id in the DOM; 0 / 4 / 4+4 counts exact; counts span renders at real size; device counter shows its own count; selections + counts restored after reload.

## Milestone 2026-12-06 — P8 full visual/UX redesign COMPLETE (LIVE)
Owner order (2026-12-06 11:45): the P7 design was "not even user friendly" (Copy button undiscoverable). New workflow, recorded in MEMORY.md: ChatGPT researches, plans and writes ALL website code; Muse briefs, commands the stages and JUDGES (renders, fixtures, parity) — Muse writes no website code. GPT's plan (its own audit of the owner's screenshot + research): results-first workspace, progressive disclosure, persistent action hierarchy, single-scroll workflow; principles "Configure without distraction. Generate without uncertainty. Copy without searching." All stages GPT-built, Claude-judged, deployed stage-by-stage, every deploy live-verified byte-identical:
- P8.0 source audit + baseline lock (69→70 files; cascade 2,880 rules / 379 conflicting selectors inventoried).
- P8.1 design foundation (7486b64, with P8.2): NEW web/design-tokens.css — canonical --nexora-* tokens + --nx-* aliases, copper sole accent, type/spacing/radius/elevation/motion scales, focus-visible rule.
- P8.2 structural layout (7486b64): desktop two columns (config ~35% / results ~65%), document owns scrolling at all widths, phone single column with one sticky Generate/Copy-all pair, details strip behind a closed-by-default disclosure, social summary tiles = Total/Android/iOS only, "Edit setup" returns to config keeping results.
- P8.3 configuration UX (418d83d; 3 judging rounds): mode-pure configuration (browser OS-version selects hidden in Social mode); the app drawer spans the FULL section width (root cause of the squeeze: a P8.2 rule pinned the section to grid-column 2) — all 18 names readable, word-boundary wrapping only, header/counts on separate lines, version panels stacked full-width.
- P8.4 results experience (74f8cae): cards lead with a dominant identity heading, clean metadata, unmistakable status chip (BROWSER PROFILE / VERIFIED TEMPLATE / UNVERIFIED CANDIDATE with app+OS provenance), UA in a fully-wrapped mono block, template internals behind a closed disclosure, 92×44 copper Copy on every card; the results header is the action area (count, catalog version, mode context, Copy all (n) / Copy filtered (n), format select, Download — all filter-aware); copy feedback names the item; toast sits above the phone sticky bar.
- P8.5 action hierarchy (b4052c6; 1 correction round): one dominant primary per context; generation status region beside Generate (Ready / Generating / "N results generated successfully." / "Not generated: <reason>"); phone bar mirrors labels + filtered counts and never duplicates a visible Generate; 44px touch minimums (drawer toggles + steppers measured 44px). Correction round restored the load-time default batch, which v1 had silently removed (undeclared change — rejected on that ground too).
- P8.6 warnings/empty states/feedback (ed8efca): three-tier warnings — BLOCKING only in the status region (duplicates removed), SKIPPED as compact labelled one-liners with the count in the subtitle ("… · 1 skipped"), INFO toast-only; filter-empty state with a working "Show all results"; download feedback names file + count; clipboard-failure fallback selects the first UA for manual copy; scroll ownership recorded in DESIGN.md with a contradiction inventory (all superseded legacy overflow rules) handed to P8.7.
- P8.7 CSS consolidation (bad8512): exactly the 10 ledgered dead overflow declarations removed from workbench-v3.css; computed-style + layout equivalence vs baseline proven identical; .results-spark correctly RETAINED (still used by admin.html).
- P8.8 final acceptance: GPT closing audit — every original finding RESOLVED, no OPEN items; final tree byte-identical to the deployed tree; final live verification passed (load batch, counts line, Messenger 4+4 = 8 candidate fixture, browser fixture). Left as separate owner decisions: five-stylesheet cascade restructuring, engine.js ownership, generator-legacy.html retirement, P5 cleanup items, admin CSS separation. Post-P8 finding (pre-existing P7 candidate model, not a P8 regression): candidate app cards show the drawn device's OS in the metadata line while the UA string carries the template's own Android/iOS version — the card face can contradict the string; fix direction awaits an owner decision.

## Milestone 2026-12-06 — P9 theme alignment: logo brand-blue theme (LIVE, commit 2d109cc)
Owner request (2026-12-06, with his phone screenshot of the live site): base the theme on the NEXORA logo and its background colour. GPT-built under the P8 workflow (Muse briefed + judged), two rounds. The Atelier copper accent (#D98B65) is retired from the workbench: the logo's brand blue #535EFD (the ghost tile colour) is now the sole interaction accent — primary buttons (white text, measured 4.79:1 pairing), mode switch, slider, toggles, focus, active pills. Dark theme = deep blue-ink family derived from the logo blue (canvas #0B1224, surface #111D35, raised #172747, border #35496E, text #EEF2FF / muted #B8C5E2). Light theme = the same blue family tinted light (canvas #F3F6FF, raised #E8EDFC, text #17213B). Status chips: UNVERIFIED CANDIDATE is now warm amber (#E8B04B family) so it can never read as a primary action; VERIFIED / BROWSER PROFILE stay neutral slate. Judging round 1 FAILED the first package on three measured defects (primary-button text still hardcoded copper-ink #211B18 in atelier.css; light-theme surfaces unmigrated because atelier's light variable block outranked the tokens; admin favicon still the copper-stroked "N" data-URI — now the ghost icons/nexora.svg, same as index). Corrected package accepted after re-measurement: computed-style copper sweep 0 hits across workbench + admin in both themes and modes, button text white on blue, light body exactly #F3F6FF, dark surfaces exact, generation untouched (app.js and all data byte-identical; browser fixture 10 + subtitle exact). Changed files (6): web/DESIGN.md, web/admin.html, web/atelier.css, web/design-tokens.css, web/index.html, web/workbench-v3.css. Live-verified byte-identical (note: /index.html is a cleanUrls redirect stub — the page verifies at /). legacy-atelier.css still contains the old palette by design (legacy generator page only, untouched).

## Milestone 2026-12-06 — P9 contrast corrections: full WCAG audit pass (LIVE, commit 32de635)
The owner caught a judging gap in P9 ("You forgot to color contrast check"): acceptance had relied on the builder's stated pairs plus spot measurements. A full computed audit was built (every visible text element vs its effective background, both themes × both modes) and found real failures in the shipped theme: selected mode-switch tile dark text on the blue fill 3.37:1; light-theme READY status 1.49:1 and ready-summary 1.58:1 (pale dark-theme greens leaking into light); brand blue used as text 3.09–4.22:1 across the TOTAL numeral, drawer counts, results mode line and pills; CATALOG teal 4.22:1. Three GPT correction rounds followed, each re-audited by measurement: brand-text tokens (dark #8FA6FF, light #414BD6) for blue-as-text; light success green #247A43; caption teal #246F63; the mode tile fixed at its actual winning rule (.gen-mode-btn.active sat outside the scoped selector the first fix targeted) to white on blue; results-filter active pill and the "NX" fallback mark moved to the brand-text tokens; and a regression the broad fallback fix caused on light brand tiles (letter fallbacks washed to 1.98:1) scoped back to #414BD6 inside .brand-logo. Final audit: zero text elements below 4.5:1 in both themes × both modes; the only sub-4.5 items are two non-text glyphs at 3.51–4.09:1 (graphics criterion ≥3:1). Changed files (3): web/design-tokens.css, web/workbench-v3.css, web/index.html (incl. a deploy-side cache-version bump). Live-verified byte-identical. Standing lesson recorded: the full contrast audit is now a standard judging gate for every future package, alongside the copper sweep and parity fixtures.

## Milestone 2026-12-06 — P10 hierarchy pass: colour roles, unified selection, semantic status (LIVE, commit 26e618c)
Trigger: an external design review the owner brought (everything the same navy/blue, nothing has priority). Muse verified each claim by measurement before briefing GPT; stale claims were rejected (UA code block already uses the page canvas; the candidate chip was already amber since P9). Adopted system: blue = action/selection ONLY (info text — counts, summaries, captions — is muted gray, never blue-tint); ONE selected style everywhere (soft blue tint + blue border + readable text) for the mode switch, platform tiles, distribution, quick-batch, version pills, toggles and filter pills; solid #535EFD reserved for primary actions (Generate in config; Copy all accepted as the results-region primary). Warnings are now a real amber note box (dark #3B2C16/#FFD166; light #FFF3D6/#805000) covering the batch-warnings box and the "Preview only…" strip note. Status semantics: VERIFIED TEMPLATE is green (dark #4ADE80; light #14532D) and green is reserved for verified — CATALOG label and the Android glyphs (quantity header + result-card metadata) are neutral gray; UNVERIFIED CANDIDATE stays amber; BROWSER PROFILE stays neutral slate. Depth: our three shades kept; borders now very faint (dark white 8%; light #DCE3F4); the environment selector flattened one nesting level; inner radii 7px. Layout nits fixed: CATALOG separated from the stepper; social environment grid is 3-across so "Both" no longer wraps alone; social TOTAL line lists Android/iOS only (app.js updateUaTotals + mode-switch summary refresh — display-only hunks). Also fixed en route: result status CSS classes now match their labels (browser profiles previously carried the "verified" class). Judging: package 1 failed on the light-theme status family (verified text 1.29:1; warning family rendering the dark scheme in light) — root cause: the light block in design-tokens.css never rebound the Atelier aliases (--nx-warn*, --nx-success-text), fixed at the token source in the correction package. Final rendered judging: full computed contrast audit zero text <4.5:1 both themes × both modes; a dedicated status probe (verified/candidate/browser chips + warning box + preview note, both themes) passes — the standard audit's social state never surfaces a verified card, which is how the light defect hid; parity exact. {placeholder} tint in Template details is implemented in code but inert: result objects never populate templateFormat/formatPreview (recorded; separate display item if ever wanted). Micro-leftover recorded: the Android brand glyph inside the environment scope tile still renders green. Changed files (5): web/DESIGN.md, web/app.js, web/design-tokens.css, web/index.html, web/workbench-v3.css. Live-verified byte-identical.

## Milestone 2026-12-06 — P10 owner corrections: CATALOG phone clearance + neutral gray dark theme (LIVE, commit d10e76c)
Two owner catches after P10 shipped. (1) The CATALOG label still touched the − stepper at phone widths (measured gap 0px at 360/393; the desktop check had passed it and a phone probe returning 0 was wrongly rationalized — judging failure, owned to the owner). Fix: at 320–640px the quantity-row header groups platform name + CATALOG on the left (label stacked under the name) with the stepper right; measured clearance 30px @320, 70px @360, 103px @393; desktop unchanged. (2) Owner rule: the dark background must be GRAY-dark, not blue-dark. The dark surface family is now exact neutral grays — canvas #0E0E0E, surface #161616, raised #1F1F1F, high #292929; text #F2F2F2, muted #C2C2C2, subtle #A6A6A6; borders white 8% (strong 14%). Rendered probe: every dark surface measures R=G=B (spread 0). Blue survives only as the accent system (solid #535EFD primaries, selection tint + border, focus, ghost tile); semantic colours unchanged; the light theme is untouched; the P9 blue-ink dark family is superseded. Judging: full contrast audit zero text <4.5:1 both themes × both modes; status probe passes on the gray surfaces; parity exact; app.js and all data byte-identical. Changed files (6): web/DESIGN.md, web/admin.html, web/atelier.css, web/design-tokens.css, web/index.html, web/workbench-v3.css. Live-verified byte-identical (admin.html verified at the commit — its public path is a cleanUrls redirect stub, same as /index.html).

## Milestone 2026-12-06 — P11 results section: per-mode results + app-clean phone layout (LIVE, commit 4261cd1)
Owner direction (2026-12-06): "build close app design, not text junk — clean interface." The results area was rebuilt app-clean under the P8 workflow (GPT-built, Claude-judged): (1) PER-MODE RESULT OWNERSHIP — Browser and Social each keep their own batch (results, warnings, filter state) for the page session; switching modes shows that mode's own batch or its own empty state ("No Browser/Social Media batch yet"), never the other mode's cards under the wrong header (the pre-P11 behaviour the owner photographed); the results context line always names the batch being shown. (2) Phone actions: Copy all takes its own full-width row, format select + Download share the row below, button text never wraps. (3) The UA string box auto-fits its content (no clipped last line, no resize handle; editing preserved). (4) Phone totals compress to one row of compact cells (six in Browser, three in Social). (5) "Edit setup" carries the standard tint button treatment (no blue text). (6) The sticky bar's Copy all hides while the results header is on screen (visibility observer in workbench-v3.js) and returns when it scrolls away. (7) Card metadata values wrap as whole units. Load-time auto-generation unchanged (persisted mode + selections). Judging took three rounds: round 1 failed the empty-target case (the previous mode's batch stayed on screen — DOM-count judging initially masked the mechanism); the state correction (resultsDisplayMode authoritative on save; explicit missing-batch branch on restore clearing dataset/warnings/filter) fixed the state, but the cards still rendered because two containers' display:grid rules beat the .hidden utility — closed by two scoped rules (#uaGenerator #uaResultsList.hidden and #resultsBatchActions.hidden → display:none !important) plus a sibling hidden-state sweep. Final judging used VISIBILITY semantics (ancestor display chain + rendered height), both switch directions: empty target = 0 visible cards, list and batch actions display:none/height 0, empty state visible; existing batches restore byte-identical both ways. Generation functions byte-identical throughout; parity subtitles exact; full contrast audit zero text <4.5:1 both themes × modes (sole flag: the advanced "+" chevron glyph, non-text, 3.78:1, standing exemption). Changed files (6): web/DESIGN.md, web/admin.html, web/app.js, web/index.html, web/workbench-v3.css, web/workbench-v3.js. Live-verified byte-identical. Standing judging addition: result/card checks must assert VISIBILITY, not DOM presence.

## Owner correction 2026-12-06 — P11.1: load-time auto-generation REMOVED (LIVE)
The owner ruled the automatic batch of 10 on page load a fault ("don't stay auto 10 and i never say") — he never requested it; it was inherited from the original generator and had been restored during P8.5 judging as an "undeclared removal", which the owner now overrides directly. Fix (GPT-built, Claude-judged): init() no longer calls generateUaBatch() at load; state initialises empty (dataset [], warnings [], duplicates 0, resultsDisplayMode = persisted mode). Fresh loads in both modes — including a persisted Social mode with saved selections — open on that mode's empty state ("Your batch will appear here.", totals 0, status "Ready — Generate is available"). Generation happens only on the Generate tap; generated output, subtitles and the P11 per-mode ownership/restore behaviour are unchanged (verified: explicit-Generate parity exact both modes; generated batches restore across mode switches; never-generated modes show their empty state). Changed files (4): web/app.js, web/index.html, web/admin.html, web/DESIGN.md. Live-verified byte-identical.

## Milestone 2026-12-06 — P12 production finish + owner-ordered full-sweep loop (LIVE, commits 6f91359 + 3c24849 + 3ffe73f)
Owner trigger (2026-12-06, three desktop screenshots, light theme, Social mode): "how this call good ux? after so many try ui also not production ready premium design". Reproduced exactly and measured: (1) a blocked generation dumped a 361-character concatenation of all skip reasons into the status region; (2) the status element overflowed the config column (right edge 719px vs results column at 523px), painting red text over the first result card; (3) the four distribution tiles squeezed 4-in-a-row with labels clipping mid-word ("Balancec"); (4) an empty Saved sets panel led the results column. Root process cause: judging fixtures always generated successfully and were phone-heavy — a blocked generation on desktop was never fixtured; it is now a standing gate. P12 package (GPT-built, Claude-judged): status region carries ONE short human line for the blocked case; per-app skips are compact one-liners in the SKIPPED warnings block; partial generations generate + list skips; status layout-contained at every width; distribution tiles reflow 2×2 with zero clipping; results lead the column and Saved sets sits below as a slim collapsed bar when empty; config column given one consistent card treatment. The owner then ordered a FULL ACCEPTANCE SWEEP with a fix loop ("test all things… if unsatisfied of anything then start loop until we reach the final production ready website, 10000 of user can use easily, comfortably"). The sweep grew to 81 automated checks (load matrix 5 widths × 2 themes; browser/social generation; filters; copy/download feedback; edited-UA persistence; capacity block; blocked + partial fixtures desktop and phone; per-OS independence; Latest/Random/Select version modes incl. exact pair pick; quantity edges 1/100 + show-all; Windows-only batch; Selected-device distribution; drawer search; template details; P11 mode-switch round-trips; persistence after reload; saved sets save→reload→load→delete; touch targets; clip sweep 3×30 draws per mode; admin + legacy loads; zero page errors) + the computed contrast audit (zero text <4.5:1, both themes × modes) + clip probes. The loop ran 5 correction rounds: (1) blocked-case routing — the blocked branch threw all warnings into the status text via the click handler's catch; rerouted to the warnings block with the short status line and a skip-count subtitle; (2) result-card metadata wrapping (that area measured clean; kept); (3) picker-caption wrapping — legacy truncation rules (.browser-choice small/b, .device-option-copy small/b in styles.css) squeezing captions to ~27px on desktop; wrapping allowed scoped to #uaConfigColumn. The first deploy (6f91359) passed the local battery but the LIVE spot-check caught what the clip probe could not: wrapping inside a ~27px span fragments text into letter columns ('Ch/ro/me') — the defect was WIDTH, not overflow. (4) Browser picker rebuilt as full-width single-column rows (text span 221px @1920 / 136px @1440; names + captions on one line; screenshots clean). (5) Device picker made container-responsive (auto-fit minmax 205px): the 120px min-width copy inside 90px cards at 1440 had overflowed and clipped ('Samsun', 'SM-S9'); cards now always fit their copy (188px @1440, 273px @1920, 324px @393). A repeat live spot-check then found one last cosmetic cut — the device search placeholder 'Search Samsung, Pixel, iPhone…' clipped to 'Search Sar' — fixed text-only to 'Find devices…' in index + admin (round 6). Final battery on the accepted tree: Sweep 56/56 + 25/25 (81 checks, incl. picker-width checks at 1366/1440/1920 and device-picker fit checks at 1366/1440/1920/393), contrast clean, zero clipped text at 1440 and 393, fixtures exact; repeat live spot-checks passed (browser picker, device picker, generation; site loaded first attempt). Changed files across P12 (7): web/app.js, web/index.html, web/admin.html, web/DESIGN.md, web/workbench-v3.css (+ cache-version bumps). Live-verified byte-identical at each deploy. Standing judging additions: the blocked-generation desktop fixture; sweep sections must isolate localStorage state (shared-browser persistence caused 6 false failures during the loop — all traced to the harness, not the product); clip checks must scan the whole page, not only result cards; picker checks must assert WIDTH and single-line names, not only overflow (wrapped fragments pass an overflow check); a live spot-check in a real browser is mandatory after deploy — local headless metrics missed the width defect twice.

## Milestone 2026-12-07 — P13 JellyKit rebuild: sidebar shell + JellyKit theme (LIVE, commits c3bad38 + c3017d0 + 88dcf80)
Owner decision (2026-12-06): full clone of jellykit.dev's design language — "same UI, interface, theme, everything" — chosen over theme-only. Built by ChatGPT under the P8 workflow (Muse briefed, commanded, judged), in the NEW designated ChatGPT chat "Rebuild Nexora Workbench" (the original User-Agent chat hit its length limit mid-line and was retired; the new chat was seeded with the full P13 state and locked the P13.1 tree as base). Design system: warm paper light (#F7F5F0) / warm charcoal dark (#161513), Inter + JetBrains Mono, mono uppercase eyebrows, ink near-black primaries (#1C1917) with the #FACC15 yellow bottom strip (blue demoted to links/focus/accents; the ghost stays on its #535EFD tile), pastel category tints (mint/coral/yellow/periwinkle), near-flat cards with hairline edges. Shell: the existing app shell revived — sidebar 248px (brand block, Browser/Social Media as nav items reusing data-gen-mode, Saved sets nav entry to the panel below the results, catalog status) + topbar 56px with exactly ONE theme toggle; config column ~360px + results; single document scroll. Phone: fixed 72px five-item dock (Browser, Social, raised circular Generate, Saved, Theme — the single theme toggle relocates into the dock; no duplicate Generate). Stages P13.1 tokens → P13.2 shell → P13.3 dock → P13.4 config → P13.5 results → P13.6 admin theme (tokens only, no shell) → P13.7 acceptance. Judging conditions (a)–(e) held throughout: one toggle; saved-sets panel never duplicated or moved; full contrast audit every stage (zero text <4.5:1 — the only flags ever seen are two drawer elements in LIGHT·BROWSER, proven a sampling artifact by ancestor-chain probe: the drawer name renders #2A2723 on white in its real state); P12 picker victories intact; UA strings in JetBrains Mono. P13.5 took two correction rounds on the phone 36px touch-target gate (steppers lost a specificity war to a legacy height:34px !important rule; then quick-batch chips + filter pills at 32px, initially masked by the stepper failures). Final battery on the accepted tree: sweeps 56/56 + 25/25, contrast clean, blocked/partial fixtures clean, per-mode ownership exact. Cumulative change vs P12-final: exactly 7 files (DESIGN.md, design-tokens.css, index.html, app.js, workbench-v3.css, workbench-v3.js, admin.html); all data, SVGs, engine.js, config.js byte-identical. Deployed c3bad38, live byte-identical. POST-DEPLOY: the mandatory real-browser live spot-check at 1920px caught three visual defects the local battery missed — (1) platform quantity cards squeezed two-per-row (~157px) with names stacking letter-by-letter (name width 0) and the − stepper overlapping the icon; (2) the topbar theme-toggle label overlapped by the DATA pill; (3) the result-card platform logo img at intrinsic 1008×1008px across cards. All reproduced locally at 1920 first. Correction round 1 (c3017d0): cards single-column full-width (322px, names 137px one line), toggle reserved a 36px icon-only slot, logo img constrained — judged clean at 1920, battery re-green, redeployed byte-identical, repeat live check PASS on all three. The repeat check's fresh eyes then flagged the logo WRAPPER spans (.brand-logo.result-platform-logo 1008px wide, .result-sub-logo 1158px wide) still stretching as empty pale bars around their now-small icons; correction round 2 (88dcf80) compacted both wrappers (13×13 / 20×20), battery re-green (56/56 + 25/25 + contrast), redeployed byte-identical, final live spot-check PASS. Standing judging additions: wide-desktop (1920px) screenshot review, platform-card name-width assertions, and result-card logo/wrapper size assertions are now part of the battery — the sweep width sections never covered the quantity cards or the card logos.

## Owner decision 2026-12-07 — administrator sign-in REMOVED completely (LIVE, commit 90d1825)
The owner asked how admin sign-in works; the truthful answer was that it never worked in production — the FastAPI backend was never hosted (parked by his own 2026-12-05 decision), no NEXORA_ADMIN_PASSWORD was ever set, and the live site runs on bundled read-only data. His ruling: remove the feature with no footprint. Removed (GPT-built, Claude-judged, 8 files: index.html, admin.html, app.js, styles.css, v2.css, premium.css, atelier.css, workbench-v3.css): the topbar Sign in/Sign out button, the Guest access/Administrator label and avatar chip, the #loginModal and its form, the /api/v1/admin/login call, token/isAdmin state, the Authorization header injection, setAdmin/clearAdmin, session-token persistence, the auto-modal on admin paths, the auth gating on the seven SYSTEM ADMIN views (they now open directly), and the SERVER CONFIGURATION panel's AUTH / NEXORA_ADMIN_PASSWORD row (other rows stay). Judging: full-tree grep for sign-in/login/guest/password text = 0 (sole false positive: the substring inside "Bundled catalog in use"); modal and auth button absent from the DOM; System Overview opens directly, no toast, zero page errors; battery 56/56 + 25/25. The CSS cleanup briefly regressed one element — the sidebar-help <kbd>INFO</kbd> fell to #708297 (4.27:1 dark / 3.94:1 light) when a shared rule was removed; fixed at the token source (workbench: --nx-soft dark / --nx-muted light; admin page: --admin-ink-3), re-audited clean (artifact-only). Live-verified byte-identical; live page HTML greps clean; live spot-check passed. The backend itself remains unhosted and is now fully decoupled from the site's UI — if it is ever hosted later, it is a fresh build, not a re-enable.

## Phone round 2026-12-07 — quantity cards + app logos fixed (LIVE, commit 1557560)
The owner reported two defects from his phone with screenshots, both confirmed by measurement at 390×844 before fixing: (1) the platform quantity cards squeezed side-by-side on phone widths and their names collapsed to width 0, stacking letter-by-letter (WINDOWS DESKTOP 0×195px ≈14 lines; ANDROID 0×98px in Social/Both) — the P13.7 fix had only covered desktop; (2) every social app logo rendered small on the uniform violet icon tile (#535EFD), making Discord's blurple glyph nearly invisible and the rest look like stickers — the SVG files themselves were always correct brand glyphs in true brand colours. Fix (GPT-built, Claude-judged, ONE file: workbench-v3.css): at phone widths the quantity cards stack single-column full-width in both modes and all scope states, names single-line, steppers inside the cards; brand logos now render in their own SVG colours at 26px on neutral theme tiles wherever .app-logo appears (white-fill brands TikTok/Threads/X get a subtle dark edge in light theme; letter-fallback brands unchanged). Judged by rendered phone screenshots (config in both modes + drawer in both themes) + battery 56/56, 25/25, contrast artifact-only; live byte-identical. Standing lesson recorded: phone-width geometry must be screenshot-checked on the live site after every deploy, not only measured locally — the desktop-only verification is what let defect (1) ship.
Micro-correction (same morning, commit follows): the neutral tile made apple.svg's WHITE glyph invisible on the light-theme surface in the APPLE / IOS quantity card (dark theme unaffected; the other four platform glyphs carry their own colours). Fixed with one light-theme rule giving only the iOS quantity-card symbol a dark charcoal tile — the same treatment the iOS scope tile already used. All five platform symbols now verified visible in both themes by rendered screenshots.

## Scope-filter round 2026-12-07 (LIVE, commit follows)
Owner's rule, from his phone: the quantity list must show ONLY the selected scope's platforms — zero-value cards of other platforms looked bad. Now: Browser — Android → [Android], iOS → [Apple/iOS], Both → [Android, Apple/iOS], Windows/macOS/Linux → that single desktop card, Desktop → [Windows, macOS, Linux], All → all five; Social — Android/iOS/Both map the same way. Split math, steppers, sliders, Quick Batch and persistence unchanged; the TOTAL breakdown lists only the visible scope's platforms and hidden platforms contribute 0 to generation. Root cause of the old behaviour: `.ua-platform-card { display:grid !important }` was defeating the `.hidden` utility. Judged with an 11-state scope matrix at 390px (all PASS, breakdowns verified) + battery 56/56, 25/25, contrast artifact-only; live byte-verified.

## Removal + minimal-card rounds 2026-12-07 (LIVE, commit 5db8762)
Owner order (from screenshots): every non-workbench section is unwanted and non-functional — remove all. Removed (GPT-built, Claude-judged): Saved sets (sidebar entry, view, phone-dock item, save actions), Device Catalog, App Versions, the whole SYSTEM ADMIN block (System Overview, Compatibility, Sources & Automation, Review Queue, AI Assistant, Audit Log, System Settings, ADMIN SESSION badge), the sidebar Catalog status card, the Offline fallback / bundled-data sidebar card, and Platform information (INFO). Sidebar now carries only Browser + Social Media under WORKBENCH; the phone dock is four items (Browser, Social, Generate, Theme). Topbar (incl. the DATA pill) and all generation behaviour unchanged. The removal pack's devices.json / desktop-catalog.json differed only by Unicode key encoding (parsed data identical) and were NOT deployed.
Same day, owner-approved result-card redesign (three example revisions approved in chat first): generated cards are now minimal. Social: one icon line (brand icon, OS icon, app icon), then the UA box, nothing else. Browser: brand icon (OS icon for desktop profiles) + model name + browser icon, then the UA box. The Copy button sits INSIDE the UA box floating over the text at the top-right — the text keeps the full box width underneath it (owner's explicit call). Removed from cards: verified/unverified badges, OS/build meta lines, app/browser version + build lines, Template details, the model-code footer. Card height 159px phone / 164px desktop (was ~440px). New file web/card-minimal.css, loaded last. One judging-found defect took a correction round: card-minimal.css's display:block !important on card imgs defeated the onerror hidden swap for the five CDN brands (microsoft, realme, nothing, infinix, tecno), showing a broken-image glyph instead of the letter fallback; an img[hidden] display:none rule in the same file restored the letter tile — verified on live generated Nothing/Infinix cards. Judging: removal footprint grep clean; sidebar/dock contents exact; parity exact (Browser 10, Social Messenger 8, subtitles exact); scope matrix 11/11; contrast artifact-only; zero page errors. The only sweep failures were retired checks asserting the removed features (badge presence, saved-sets flow, template details, meta-line platform classification) — platform correctness was re-verified from the UA strings themselves. Changed files (11): web/DESIGN.md, web/admin.html, web/app.js, web/atelier.css, web/card-minimal.css (new), web/index.html, web/premium.css, web/styles.css, web/v2.css, web/workbench-v3.css, web/workbench-v3.js. Live-verified byte-identical; live spot-check passed.

## Logo fix 2026-12-07 (LIVE, commit 0eba413)
Owner screenshot: the results empty state ("No Browser batch yet") showed an "NX" letter tile. The .empty-orbit span in index.html + admin.html now carries the ghost logo (./icons/nexora.svg) on its violet tile, matching the sidebar brand-mark; workbench-v3.css sizes it. Verified locally in both modes and themes (ghost renders, no NX text, zero page errors) and live byte-identical. The other two "NX" marks in the markup (step-rail, config summary) are display:none in the workbench and were left untouched.

## Phone dock polish + dynamic UA boxes 2026-12-07 (LIVE, commit 48cc192)
Owner orders from phone screenshots. (1) Phone dock rebuilt even: four equal tiles, icon above label, all labels on one baseline (measured 816px at 390x844, both themes); Generate is a raised 28px circle with its label BELOW the circle, nothing inside the ring. Judging caught the Theme tile showing both sun+moon icons stacked (dock CSS beat the theme-icon show/hide rules); correction (workbench-v3.css only) restored one icon per theme. (2) UA boxes are now dynamic: the fixed ~104px min-height is gone; each box fits its own UA exactly — measured browser boxes 64-78px, social boxes 78-107px at 390px, scrollHeight == clientHeight everywhere (no clipping, no empty tail). Owner's rule: social UAs are long so their boxes are tall; browser UAs short so theirs stay short. Parity unchanged (Browser 10 / Social Messenger 8), zero page errors, live byte-identical.

## Results toolbar symmetry 2026-12-07 (LIVE, commit 4887a36)
Owner screenshot: the results toolbar row (Copy all / Export format select / Download) was visibly asymmetrical on phone — measured Copy all 129x36 vs Download 76x46, offset edges, and the "Export format" label floating above the select only. Now: three equal controls, 102x40px each at 390px, tops/bottoms aligned, 8px gaps, equal panel margins, Download fully visible; the visible label is removed (aria-label kept on the select). Verified in the running app in both themes with measurements + screenshots; parity unchanged, zero page errors, live byte-identical.

## Stage 2D.2 — website unified catalog consumption 2026-12-07 (NOT DEPLOYED — branch stage2d2-catalog-consumer, local commits only)
Stage 2D.2 of the v2.3.0 package (ChatGPT-authorized after the accepted 2D.1 audit; 2D.3 generation behaviour is a separate gate and was NOT touched). The dormant web/catalog-remote.js is rebuilt into the website's unified catalog consumer, mirroring the accepted Windows semantics: GitHub Pages pointer discovery PRIMARY (raw mirror only on genuine transport failure; GitHub API at most one bounded attempt after both static endpoints fail on transport; invalid pointer data fails closed); the signed manifest is the sole trust root (production-key Ed25519, exact sizes, SHA-256, three-way checksum agreement, cross-artifact consistency); the manifest-driven role registry accepts all roles a signed manifest references — including sequence 6's seven assets and devices.standard.json via the groupedIndex role (256 MiB cap, exact-size enforced, streamed SHA-256) — and rejects unknown roles/unsupported schemas; catalog_version === manifest releaseId is enforced while uaCatalog.dataVersion is format-validated only, never equated (sequence 6 legitimately differs: 2026.12.05.2 vs 2026.12.05.1). Catch-up runs 4 → 5 → 6 verified in order; removal-bearing releases stop at an authenticated confirmation gate and are never bundled into the normal flow. Snapshots are stored in IndexedDB (never localStorage), become visible only after the ENTIRE snapshot verifies, and are exposed through one session facade (the website CatalogRead equivalent) — the page session stays pinned to its original snapshot, activation happens only via the explicit "Download and activate" action in the existing topbar catalog status block (which now also shows the active release, sequence, last-checked time, update-available and Roll back), and explicit rollback to the previous verified snapshot is preserved. The bundled sequence-3 catalog remains the compatibility fallback, identified as bundled legacy-only and UNSIGNED; it cannot provide a unified catalog. The dormant file's crypto core (strict JSON, canonical JSON, Ed25519 both paths, production key slot) is reused unchanged; its API-first discovery, 5/6-asset restriction, dataVersion equality and localStorage storage were replaced. Generator behaviour is byte-identical (app.js, engine.js, generator files untouched; desktop-ua-smoke passes) and the Social candidate policy is untouched. Verification: repo suite 22/22 groups; real-artifact run against the published seq 4/5/6 releases ALL PASSED (incl. the real 68,926,996-byte grouped index hashing to 96ad0529…4519); headless-Chromium E2E 39/39 — Part A on the live network (Pages discovery, update-available, status surface, generator smoke) and Part B with the real artifacts (full 4→5→6 activation in-browser, IndexedDB Blob storage byte-exact, reload persistence, rollback to seq 5, zero uncaught exceptions). FINDING (blocks live activation, needs an owner/ChatGPT decision): GitHub serves NO CORS headers on release assets — neither the github.com download 302 chain nor the API asset redirect ends in a CORS-readable response (header-level proof recorded in the stage evidence) — so a browser cannot download release artifacts from the current publication model; the consumer fails closed honestly ("manifest download failed", active catalog untouched, nothing stored). Part B therefore substituted only the byte transport (local proxy streaming the byte-identical published artifacts at the same derived URLs); all verification ran in-page against the production key. A publication-side mirror of release assets to a CORS-readable host (e.g. the Pages branch pattern the pointer already uses) would unblock live activation without any consumer change. NOT deployed (no Vercel deployment authorized); the branch is local-only unless push access is granted. Full evidence: ~/workspace/nexora-browser/v2.3.0-stage2/STAGE2D2-IMPLEMENTATION-EVIDENCE.md.

## Stage 2D.3 — website unified generation engine 2026-12-07 (NOT DEPLOYED — branch stage2d3-unified-engine, local commits only)
Stage 2D.3 of the v2.3.0 package (ChatGPT-authorized after the accepted 2D.2 consumer; the shared golden-vector corpus is 2D.4 and was NOT touched). The website's browser-UA generation now consumes the verified session snapshot from 2D.2 and generates through a unified token-driven engine with the accepted Windows (Stage 2B/2C) semantics. New file web/unified-engine.js is a faithful port of the Windows engine: ordered token sequences as the source of truth, browser/engine versions resolved independently, declared formats applied mechanically (including the reduced-major transformation), frozen literals and shared version groups respected, dataset exclusions enforced inside the engine, verified-only eligibility, and materialization pairing resolved only from each template's recorded fixture pair — never inferred, never borrowed, never substituted. In web/app.js, loadData now consumes the pinned session facade: a stored verified snapshot supplies ALL generation inputs from that one snapshot (its legacy artifacts replace the bundled files; its unified dataset drives generation), so no generation can mix artifacts across sequences; the bundled facade keeps the bundled files and the legacy generation behaviour for that legacy-only snapshot, exactly as the Windows ruling D preserves it. The mandatory corrections are implemented in the unified path: the Opera major-based engine inference table, engine-defaults-to-browser-version, Android Edge/Opera WebView borrowing, Yandex engine borrowing, macOS actual-OS token substitution, Linux borrowing Windows catalog entries, the universal iOS 15E148 fallback (15E148 now appears only where an iPhone template declares the literal), silent Android build omission (a missing build fails closed), and the headless global string replacement (the HeadlessChrome token comes from the template record) are all absent from the unified path; browser candidates (all 7) and the deferred iPad templates (both) are rejected inside the engine. Android follows the two-layer contract: the unified Android Chrome/Firefox templates reconstruct their device-less fixture strings byte-exactly in the engine, and the website's device-driven Android generation is preserved on top (device/OS/build from the selected snapshot, versions resolved independently, declared formats read from the template records, missing builds failing closed); WebView, which has no unified template, keeps its device-driven form with its own explicit Chromium input. SOCIAL MODE IS UNCHANGED: the in-app candidate policy, formats, labels and warnings are byte-identical to the 2D.2 baseline (source-identity over every Social code region plus 352 functional outcomes compared byte-for-byte). engine.js and generator-legacy.js are untouched (their removal is post-parity). Verification: new repo suite tests/unified-engine.test.js 27/27 groups (incl. 15/15 byte-exact reconstruction against the signed sequence-6 fixture, committed as tests/fixtures/unified-catalog-2026.12.05.2.json); existing suites unmodified and passing (catalog-remote 22/22, desktop-ua-smoke); real-artifact run against the published sequence-5 AND sequence-6 datasets 26/26 (reconstruction + rejections + live-path adapter on both, sequence-4 legacy-only fails closed); headless-Chromium E2E 21/21 — bundled session keeps legacy behaviour, sequence-6 session generates through the unified engine in the real page (macOS Opera renders the recorded 10_12_6 token; a UI batch at the recorded pair produces exactly the fixture UA), rollback to sequence 5 repeats the same checks against sequence 5's own dataset, zero uncaught page exceptions. NOT deployed (no Vercel deployment authorized); the branch is local-only unless push access is granted. Full evidence: ~/workspace/nexora-browser/v2.3.0-stage2/STAGE2D3-IMPLEMENTATION-EVIDENCE.md.

## Stage 2D.4 — shared golden-vector corpus 2026-12-07 (NOT DEPLOYED — branch stage2d4-golden-vectors, local commits only)
Stage 2D.4 of the v2.3.0 package (ChatGPT-authorized after the accepted 2D.3; 2D.5 requires its formal acceptance of the corpus and was NOT started). One canonical golden-vector corpus now exists: tests/fixtures/golden-vectors.json (145 vectors, SHA-256 b30627a749637336775b3552bb21d7a025a5ce309a22242bd12a5baa66e2d6a3), with a byte-identical copy in parkerlovealex/NEXORA-Browser (src/entities/catalog/model/goldenVectors.fixtures.json); both suites pin that SHA-256 and consume the actual file. Expected values were established independently of both implementations — from the signed catalog fixtures, from the recorded classifications/exclusions of the signed datasets, or by hand mechanical substitution over the declared token sequences (derivation notes recorded per derived vector in the corpus) — never by running either engine. Coverage spans both sequence 5 and sequence 6: all 15 verified templates (fixture reconstruction, the two Android templates as Layer-1 device-less), all 7 candidate rejections (direct id and pair level), both deferred iPad rejections, the excluded record and all 16 excluded combinations, unknown template id, missing version mapping, paired and unpaired materialization (Opera/Yandex), derived non-fixture version cases (independent browser/engine resolution, Firefox shared groups, frozen literals, full/major-minor/reduced-major formats, NT/underscore/dotted/plain platform tokens), missing version inputs, and Android Layer 2 device-driven generation (a real galaxy-s24 record with its recorded OS/build) plus the clearly-labelled website-only WebView case. Website results (tests/golden-vectors.test.js, new): 145/145 vectors matched, 0 mismatches — including Layer-2 Chrome applying tpl.android.chrome's declared reduced-major transformation and Layer-2 Edge rejected as a candidate. Windows results (goldenVectors.test.ts, app commit b18851c6): 140/145 matched with the website-only vector reported as an explicit unsupported entry, and exactly TWO registered divergences, both in the Windows Android Layer-2 legacy device path (Stage 2C preservation): (1) Chrome renders the catalog version verbatim (Chrome/158.0.8127.93) instead of the declared reduced-major token (Chrome/158.0.0.0); (2) Edge generates the legacy EdgA form instead of failing closed as a candidate. Both are recorded in the Windows suite's KNOWN_DIVERGENCES registry (a new or resolved divergence fails that suite) and in the Stage 2D.4 evidence as OPEN items for ChatGPT's acceptance gate — no engine behaviour was changed to force a pass. New fixtures committed for the website runner: tests/fixtures/unified-catalog-2026.12.05.1.json and devices-2026.12.05.1/2026.12.05.2.json (byte-identical to the published release artifacts; the sequence-6 unified fixture already existed). Existing suites unmodified and passing (unified-engine 27/27, catalog-remote 22/22, desktop-ua-smoke). This repository's GitHub workflows are data-pipeline workflows (catalog validation/publication, Android build); none of them runs the JS test suites — the JS suites are run locally with node, as here. NOT deployed; no Vercel deployment, no CORS mirror publication, no legacy-file deletion. Full evidence: ~/workspace/nexora-browser/v2.3.0-stage2/STAGE2D4-GOLDEN-VECTOR-EVIDENCE.md.

## Stage 2D.5 Step 1 — web/engine.js retired 2026-12-08 (NOT DEPLOYED — branch stage2d4-golden-vectors)
Step 1 of the Stage 2D.5 legacy retirement (ChatGPT-authorized after the accepted 2D.5 audit, which classified web/engine.js as the only true orphan in either codebase; generator-legacy.* remains on HOLD pending the owner and was NOT touched). web/engine.js — the self-contained duplicate generator (466 lines; exported module.exports / root.NexoraEngine) — is deleted in one isolated commit. Immediately before the deletion, the repository-wide zero-consumer search was repeated on this branch tree: no HTML script tag loads engine.js (index.html loads config.js, unified-engine.js, app.js, slider-fill.js, catalog-remote.js, workbench-v3.js); the only NexoraEngine occurrence in the tree was inside engine.js itself; no test, battery, deploy or doc wiring loads it (vercel.json names no scripts; the only CI "engine" hit is the unrelated Python catalog validator tools/validate_engine_compatibility.py); the corpus runners load web/unified-engine.js (tests/unified-engine.test.js:29, tests/golden-vectors.test.js:35). The remaining engine.js mentions are historical prose in this file and in web/DESIGN.md — history, not references — and stay. Deleted blob 1c8d13a7546dc48841c2024f9f924fe6717376b4 (30,335 bytes); rollback is a straightforward single-file restore of that blob. Nothing else changed: app.js, the unified engine, Social generation and all other files are untouched (the commit diff is exactly 1 file, 467 deletions). Regression, all run from the post-deletion tree: tests/catalog-remote.test.js 22/22 groups; tests/unified-engine.test.js 27/27 groups; tests/golden-vectors.test.js 145/145 vectors matched, 0 mismatches (sequence 5: 72/72; sequence 6: 73/73); tests/desktop-ua-smoke.js PASS; node --check clean on every remaining web/*.js; tools/validate_devices.py on web/devices.json: 59 devices, 0 errors, 0 warnings; python -m compileall backend tools OK. One pre-existing finding, proven unrelated: tools/validate_ua_templates.py on data/ua_templates.proposed.json reports 1 error (facebook/android coverage says 'pending' but records support 'candidate') — the identical result reproduces on the parent tree d557a188 with identical inputs, so it predates this step and belongs to the Workstream B data pipeline. No merge to main, no Vercel deployment.

## Stage 2D.5 Step 2 — standalone legacy generator retired 2026-12-08 (NOT DEPLOYED — branch stage2d4-golden-vectors)
Step 2 of the Stage 2D.5 legacy retirement (owner decision 2026-12-08 — "Yes, retire the old standalone generator page" — relayed to and authorized by ChatGPT with conditions; Step 1 retired web/engine.js). The standalone original generator — web/generator-legacy.html (240 lines), web/generator-legacy.js (544 lines) and web/legacy-atelier.css (75 lines) — is deleted in one atomic change-set commit (d81c076). Immediately before deletion, the repository-wide reference search was repeated on this branch tree: the only references were the page's own script/style tags, the current-status documentation (README link + tree listing + check command, docs/TECHNICAL_SPEC.md, docs/TEST_REPORT.md, CHANGELOG history) and dated historical prose (this file; web/DESIGN.md's P9.1 passage) — no code, test, battery-script, deploy or inbound-link dependency exists (the page was reachable only by direct URL). Deleted blobs for rollback: generator-legacy.html 035c25d4bde3ee1edeb6b1da5ecb2c2dd21b07ba, generator-legacy.js 621b8d7b6144d8d09e45606be4f3cd0a5cc89ca9, legacy-atelier.css b2ff9c60a78651bbf5fc1efea3a7a290ba5a3262; rollback is a straightforward restore of the three blobs from this commit's parent. Accompanying updates in the same commit: README (feature bullet, repo tree, check command), docs/TECHNICAL_SPEC.md §8 (page inventory), docs/TEST_REPORT.md (syntax + absence rows, commands, dated addendum with the regression results), CHANGELOG.md (new top entry recording the retirement; the 1.0.0 release entry left as history). The judging battery (~/workspace/smoke/sweep1.js, Section J) was adjusted in the same change: the former "legacy loads" expectation is replaced by explicit expected-absence assertions (HTTP 404 + no stale generator content); /admin.html load checks unchanged. Direct-URL behaviour verified locally against the branch tree: /generator-legacy.html and /generator-legacy both 404 with no stale generator markup, /generator-legacy.js and /legacy-atelier.css 404, /index.html and /admin.html 200 (vercel.json carries no catch-all rewrite — only /admin → / — so the deployed behaviour is the platform 404; no deployment was made or authorized). Retiring the page also retires its hidden data coupling to the Android app's assets on GitHub raw (DATA_URL/HISTORY_URL in the deleted script). NOT touched, by the ruling: the web/app.js legacy branch, the bundled sequence-3 fallback, Social generation and candidate policy, the unified engine and catalog consumer, and all Windows code. Regression, all run from the post-change tree: tests/golden-vectors.test.js 145/145 matched (sequence 5: 72/72; sequence 6: 73/73); tests/unified-engine.test.js 27/27 groups; tests/catalog-remote.test.js 22/22 groups; tests/desktop-ua-smoke.js PASS; Social regression 352/352 outcomes byte-identical to the Stage 2D.2 baseline; full judging battery 51 passed / 5 failed with a failure set identical to the pre-change baseline run (the 5 are pre-existing branch-vs-battery divergences — one Browser status-label check and four Saved-sets checks aimed at later main-line UI — none in Section J, whose admin-load and new expected-absence checks all pass); node --check clean on every web/*.js; tools/validate_devices.py on web/devices.json: 59 devices, 0 errors, 0 warnings; python -m compileall backend tools OK. One pre-existing finding, proven unrelated: tools/validate_ua_templates.py on data/ua_templates.proposed.json reports 1 error (facebook/android coverage 'pending' vs 'candidate') — identical before and after this change; the file is untouched by this step and belongs to the Workstream B data pipeline. No merge to main, no Vercel deployment.
