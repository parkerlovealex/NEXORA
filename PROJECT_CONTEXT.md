# NEXORA --- Project Context & Handoff

**Purpose:** Persistent project memory for ChatGPT, coding agents,
researchers and developers.\
**Last updated:** 2026-11-28 (Alpha30 Wave 2 checkpoint)\
**Status:** Living document --- update after every meaningful milestone.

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

## Alpha30 Wave 1 checkpoint (2026-11-27)

The Alpha29 app sync on main is cd7e69a. Wave 1 on fix/alpha30 closes A01, A07–A10, A24–A26, A28, A32 and B03. The test-infrastructure findings A45, A46 and A48 are also fixed. The [register and per-commit test results](reports/alpha30-findings.md) cover all 74 findings. At this checkpoint, 14 are fixed, five are upload artifacts and 55 are open, including 11 High and zero Critical.

On the final Wave 1 run, the debug APK assembled. Of 104 JVM tests, 102 passed and two failed (A22 and A47). Python had 76 passing tests, six passing subtests and one failure (C14). Desktop smoke passed. The published device and UA validators reported zero errors and warnings against web data. Web specs reported 110 warnings. The bundled catalog and strict specs still have outstanding failures recorded in the register. Live provider calls, production responses and physical-device behavior remain UNVERIFIED.

Wave 2 begins with the Android published-template reader. The release target is 0.4.0-alpha30, versionCode 34. The app is still on 0.4.0-alpha29, versionCode 33.

## Alpha30 Wave 2 checkpoint (2026-11-28)

A06, A16, A17, A18, A20, A22 and A36 are FIXED on `fix/alpha30`. Locale selection and explicit OS selection now survive generation. Android reads the published UA templates. Missing catalog hardware stays unknown. If the active catalog supplies no Safari version, the user can explicitly enter a version labelled manual. The relay starts independent requests promptly, applies a shared five-minute idle limit and a one-hour maximum, and direct browsing waits for WebView to confirm proxy clearance.

The register contains 74 findings, including 21 FIXED, 5 UPLOAD ARTIFACT and 48 OPEN. 9 High and 0 Critical findings are open. The final debug APK assembled. JVM ran 120 tests with 119 passing, 1 failing (A47) and 0 skipped. Python reported 1 failed, 76 passed, 1 warning, 6 subtests passed (C14). Desktop smoke passed. Published web devices and UA templates had zero errors and warnings. Web specs and the bundled device, spec and UA checks still have the failures recorded in the register. [Full suite results](https://github.com/parkerlovealex/NEXORA/actions/runs/46114824341) · [Findings register](reports/alpha30-findings.md)

Handset latency, installed WebView routing, manual-entry interaction on a phone and production behavior are UNVERIFIED. Wave 3 awaits owner approval. The version at this checkpoint is 0.4.0-alpha29, versionCode 33.

## Alpha30 Wave 3 checkpoint (2026-12-05)

Wave 3 (backend only: `backend/app.py`, `tools/`, `tests/`) was executed by Muse in a local working copy of the Wave 2 end state (commit e8f9a80 of `fix/alpha30`), after Codex became unavailable; the owner assigned the wave to Muse on 2026-12-05. Nothing was pushed to GitHub from this wave. The commits were then rebased onto the current `fix/alpha30` tip (62144f7): the branch had already FIXED C01 (9f3daf5), A34 (5acd89c) and C02 (62144f7), so Muse's duplicate C01 and A34 commits were dropped in the rebase and the branch's implementations and register dispositions stand.

15 findings are FIXED by this line: A23 (CORS allows PATCH), A27 (Chrome refresh collects a missing current version and reports fetch failures instead of a silent no-change), A29 (UA validator rejects duplicate coverage entries, coverage states not derived from the records, and a missing/mismatched deviceCatalogVersion), A30 (identical UA refresh keeps the existing revision and does not repeat the downgrade review note), A31 (non-object display is a 422 field error, not a 500), A33 (rate-limit windows for inactive clients are pruned), A40 (app-version collector advances dataVersion on a real merge), A43 (device proposal approval advances dataVersion), A44 (specs validator requires HTTPS evidence URLs), B02 backend half (device edit merges over the stored record so omitted fields survive; the web/app.js half is untouched), B04 (GET /admin serves the app in the single-process setup), C03 (device refresh propagates its changes into the web catalog instead of overwriting it), C08 (UA validator treats null app entries as unresolvable instead of crashing), C14 (shipped-proposal test skips with a reason when the workflow-generated proposal is absent) and C18 (public stats count an app version as verified only with a valid version string and its substantiating quote). C01, A34 and C02 are FIXED by the branch commits named above, not by this line. Each fix landed with a regression test that failed on the pre-fix code and passes after it; per-finding dispositions and test evidence are in the register.

Test results: the Python suite went from the baseline 76 passed / 1 failed (C14) / 6 subtests passed to **99 passed, 1 skipped (C14's shipped-proposal check on a clean checkout), 0 failed, 6 subtests passed**. No Android, web JS, workflow or published catalog data was changed.

Remaining defects and notes: the register still carries OPEN findings outside this wave's scope (including C09, whose stale facebook/android coverage cell in the published UA catalog is now flagged by the strengthened A29 validator — the published data itself was not changed). C18's stricter count means the currently published catalog, whose app entries embed no sourceEvidence, honestly reports 0 verified app versions until the collectors embed evidence; the catalog data was not altered. The B02 web/app.js half remains open. Android black-page investigation, the Alpha30 device-test list and any merge of `fix/alpha30` into main remain owner/Codex decisions, untouched by this wave.

Next steps: owner review of the Wave 3 commits; on approval, push the working copy to `fix/alpha30` and proceed with the remaining waves/findings as directed.

### Wave 3 revision addendum — ChatGPT review R1–R4 (2026-12-05)

ChatGPT reviewed Wave 3 and requested four changes before final approval; all four are implemented in this working copy (still nothing pushed):

- **R1 (C03 reporting bug in `tools/refresh_devices.py`):** when the Android catalog already had the latest Chrome but the web catalog was stale, a successful fetch updated and re-versioned the web catalog while the summary still reported "No changes". Web-catalog changes are now recorded separately, printed, and written to `refresh-summary.md` with the new web dataVersion; a successful update is never reported as no change. Regression test: `test_web_chrome_update_is_reported_when_android_already_current` (failed pre-fix, passes post-fix).
- **R2 (C14 revision):** the shipped-proposal coverage test is now self-contained — it runs the same assertions (10 primary PPI resolutions, 8 primary codename resolutions, Honor X9b 1200×2652@429) against the tracked published catalog and retained evidence (`web/devices.json` + `data/evidence/specs/latest.json`) and passes on a clean checkout. The workflow-generated `output/` check remains as a separate integration test that skips only when those artifacts genuinely do not exist.
- **R3 (coverage precedence):** the collector (`build_proposal`) and the validator (coverage derivation) were read side by side and already use exactly the same precedence — verified > pending > candidate > outdated > not-collected — so no production code changed. New tests pin the shared order for multi-record cells (verified+candidate → verified, pending+candidate → pending, outdated+candidate → candidate, no records → not-collected) on both sides, plus a collector→validator round-trip test.
- **R4 (deviceCatalogVersion against the real catalog):** verified against the real files, not fixtures — `web/ua_templates.json` carries `deviceCatalogVersion` **2026.11.25.7**, equal to `web/devices.json` `dataVersion` **2026.11.25.7**. A collector-generated proposal from the real catalog carries the field and validates 0 errors / 0 warnings. The published catalog itself, validated from a clean state, returns exactly 1 error — the known C09 cell (facebook/android coverage says 'pending', records derive 'verified') — and no deviceCatalogVersion error. Published catalog data was not edited; correcting the C09 cell is a data change that still needs owner authorization.

Test results after the revision: **106 passed, 1 skipped (the workflow output/ integration test), 0 failed, 9 subtests passed**; `validate_devices.py` reports 0 errors / 0 warnings on both the web and Android catalogs (59 devices each). Next steps unchanged: owner review, then push on approval.

## Alpha30 Wave 4 checkpoint (2026-12-05)

Wave 4 (Android/Kotlin only: `app/src/`) was executed by Muse in the same local working copy, on local branch `wave4` created from the Wave 3 checkpoint (2efc19d, tree byte-identical to `fix/alpha30` tip 7bdf1f4). Nothing was pushed to GitHub. Scope was the 13 findings ChatGPT assigned to this wave, in seven groups, one commit per finding: A47 (c2f18ad), A14 (37e29dd), A15 (06ce0c3), A35 (602ffce), A11 (130fa5a), A12 (6e2a36b), A13 (8526d0e), A37 (15313fc), A19 (25d60e1), A39 (5255215), A41 (1d104e7), A21 (e8ba7d2), A38 (ef1b53f). All 13 are FIXED in the register with per-finding dispositions and test evidence. No file under `backend/`, `tools/`, `web/`, workflows or published data was touched.

What changed, briefly: A47's test fixture now supplies real newlines (test-only). A14/A15/A35 harden the catalog updater — refresh and rollback are serialized on one lock with separate temp files, the previously active catalog is retained as the first download's rollback copy, and a failed fetch no longer stamps the last-check time (a successful one still does). A11 deletes a profile's browsing-metadata SharedPreferences namespaces along with its WebView data; A12 routes all three cleanup paths through a completion combiner so success is reported only when cookie removal actually completed without error; A13 rolls back provisioned WebView stores when batch creation fails midway or the save fails. A37 makes restore remapping deterministic (derived from the backup profile's original ID), so retrying a restore recognises its own earlier copy instead of duplicating it. A19 reserves download destinations in memory so simultaneous same-name downloads cannot collide. A39 accounts for every valid proxy-import row (added / duplicate / failed with endpoint and actionable reason); A41 percent-decodes proxy URI credentials without turning '+' into a space; A21 excludes already-assigned proxies from the one-to-one assignment pool across repeated runs; A38 makes Select All select exactly the profiles visible under the active dashboard filter.

Test results: JVM suite baseline for this wave was 120 run / 115 passed / 5 failed (the A47 fixture failure plus 4 ProxyRelayServerTest socket tests that cannot bind loopback in this sandbox — environmental, UNVERIFIED here). Final: **168 run / 164 passed / 4 failed, the only failures being those same 4 environmental socket tests**; no baseline test regressed. Each finding's regression test was shown failing against the pre-fix behaviour before the fix (behaviourally where a JVM seam existed; for A11/A12/A13 the test could not compile pre-fix because the API it pins did not exist — the absence is the defect, recorded in the register). Python suite unchanged: **106 passed, 1 skipped, 9 subtests passed**.

APK: assembled with the manual pipeline from this tree's `app/src` — package `com.nexora.browser`, versionCode 34 / versionName 0.4.0-alpha30 (unchanged), signing certificate SHA-256 711092167e71a8711ce94f2ac1e31395dcbd6ab59aff694981b149fcbd467348, 5,320,753 bytes, at `~/workspace/nexora-app/NEXORA-wave4.apk` with its matching source zip. The DEX was checked to contain the Wave 4 classes, including the A39 correction below.

Correction (ChatGPT Wave 4 review, 2026-12-05): ChatGPT gave the wave conditional approval — 12 findings approved as-is, one correction required. A39's first version still dropped the would-be-added rows when `save()` itself failed, so a persistence failure left those rows unaccounted. Per ChatGPT's instruction the local history was corrected cleanly (nothing had been uploaded): the fix was amended into the original A39 commit and A41/A21/A38 were replayed on top, preserving one finding = one commit; the pre-correction tip is preserved on local branch `wave4-precfix`. `import()` now delegates to the extracted `proxyImportResult` helper, which on a failed save appends every would-be-added entry as a persistence failure with its endpoint and a storage-actionable reason, preserving duplicates and earlier failures. The new regression test failed against the pre-correction behaviour (added + duplicates + failures accounted for 2 of 4 submitted valid rows) and passes post-fix; ProxyImportMergeTest is now 6/6 and the final JVM totals above include the two new tests. The APK was rebuilt from the corrected tree and is the artifact described above; the earlier assembly is superseded. ChatGPT also ruled that A37's residual corner — a re-restore can still duplicate after the original conflicting profile is deleted between restores — stands as a documented limitation of the accepted A37 fix and is recorded as the separate OPEN follow-up finding **A49** in the register; closing it needs a persisted backup-to-restored-ID mapping and was kept out of this wave's scope.

**Device verification is pending.** This wave's fixes are verified at JVM level only. The app is NOT described as fully verified: the black-screen problem on the owner's Poco F3 remains unresolved (a separate line, deliberately untouched by this wave), and the 15-item Alpha30 device-test list — which now also covers the A11/A12/A15/A19/A35/A37/A38 behaviours — still awaits a working build on the device. The 4 ProxyRelayServerTest socket tests likewise still owe a device/Actions-side run.

Next steps: present the revised commit hashes and verification results to ChatGPT for final upload authorization (upload is NOT yet authorized); on approval, push branch `wave4` (or its commits) as directed and proceed with the remaining register findings (including A49) and the black-screen investigation as separate lines.

## Alpha30 Wave 5 — B07 checkpoint (2026-12-05)

Wave 5's first item — and the only one ChatGPT has authorized so far — is FIXED on local branch `wave5`, created from the Wave 4 checkpoint (bdb3527, tree identical to `fix/alpha30` tip a54e14d). Nothing was pushed to GitHub. All other Wave 5 findings remain unauthorized and untouched.

B07 (Android generator lacks the requested one-record copy action): the results screen in `UserAgentGeneratorActivity` offered only Copy all / Copy Android / Copy iOS, and the preview truncated at 12 records, so one arbitrary record could not be copied — nor even read in full. The fix follows ChatGPT's specified interaction exactly: the clipboard text for every copy control is now computed by the new `GeneratedUaCopy` helper (`app/src/main/java/com/nexora/browser/util/GeneratedUaCopy.kt`) — the three bulk actions return exactly the strings they produced before — and a new "View all records" action opens a RecyclerView list (`GeneratedUaRecordAdapter`) of the whole batch in which every record, including records past the preview up to the 500-record batch limit, shows its full UA with its own explicit "Copy this UA" button (not tap-to-copy), copying `GeneratedUaCopy.recordText` for its index. The 12-record preview is unchanged apart from its footer, which now points at View all records.

Test results: `GeneratedUaCopyTest` could not compile pre-fix (no per-record copy seam existed — the absence is the defect) and passes 5/5 post-fix: each record's copy text is exactly its own UA string, records 12 and 499 of a 500-record batch are individually copyable, and the bulk joins are pinned byte-for-byte. JVM suite: baseline 168 run / 164 passed / 4 failed → final **173 run / 169 passed / 4 failed**, the only failures being the same 4 ProxyRelayServerTest socket tests that cannot bind loopback in this sandbox (environmental, UNVERIFIED here); no baseline test regressed. Python suite unchanged: **106 passed, 1 skipped, 9 subtests passed**.

APK: the final APK was assembled by the corrected manual pipeline (see the packaging correction below) from this tree's `app/src` — package `com.nexora.browser`, versionCode 34 / versionName 0.4.0-alpha30 (unchanged), signing certificate SHA-256 711092167e71a8711ce94f2ac1e31395dcbd6ab59aff694981b149fcbd467348 — at `~/workspace/nexora-app/NEXORA-wave5-b07-fixed.apk` with its matching source zip `NEXORA-wave5-b07-fixed-source.zip`, produced unattended by the corrected script. An earlier hand-completed assembly (`NEXORA-wave5-b07.apk`, 6,758,531 bytes) is superseded by it.

**Packaging defect found and permanently corrected (2026-12-05):** the manual pipeline's d8 step produces two dex files for this app, but `rebuild_nexora.sh` zipped only `classes.dex` into the APK; the app's entire `ui` package — including the launcher `MainActivity` — lands in `classes2.dex`, so every full-app APK the uncorrected script produced (Alpha30, the A/B baseline builds, the fresh-data clone, the Wave 4 APK) was missing its UI layer and could never display the app (dex census: MainActivity = 0 references, ui package = 0 references in those APKs; the original Gradle-built Alpha29 APK is complete — 342 / 6,716 — and was never launch-verified on the owner's phone before the campaign). The defect was first surfaced during B07's assembly, when the delivered APK was hand-completed with the script's own zipalign + signing steps (the unmodified script output is preserved at `~/workspace/alpha30-takeover/NEXORA-wave5-b07-pipeline-output.apk`, 5,320,753 bytes, classes.dex only). The script was then PERMANENTLY corrected: `~/tools/rebuild_nexora.sh` line 48 now reads `zip -q -j $WORK/unsigned.apk $WORK/dex/*.dex` (was: `... $WORK/dex/classes.dex`); corrected script SHA-256 9bfca388dc7ad7be52875258ac21f4958bdc9f95641f15995e482792acf1660d; a preserved copy sits at `~/workspace/alpha30-takeover/rebuild_nexora.sh.corrected`. The final APK above was rebuilt by the corrected script itself and verified: both `classes.dex` and `classes2.dex` present, `MainActivity` (372 references) and `GeneratedUaRecordAdapter` (63 references) in `classes2.dex`, package/version/certificate unchanged. Per ChatGPT's 2026-12-05 ruling, the earlier black-screen A/B conclusions are SUPERSEDED and the P2/P2a probe results are INCONCLUSIVE (P0/P1 remain valid for those minimal probes); the old records are preserved with those annotations, and no further black-screen diagnosis happens until the owner tests the corrected complete APK on the Poco F3 (install as an update, preserving the existing installation and data).

**Device verification is pending.** B07 is closed at JVM level only, per ChatGPT's Wave 5 acceptance; it must not be described as device-verified. The black-screen problem on the owner's Poco F3 is now re-baselined on the packaging defect above: the corrected complete APK is with the owner for the decisive install-as-update test, and the 15-item Alpha30 device-test list begins only if it opens.

Next steps: present the reconciled checkpoint (permanent script correction + final APK verification) to ChatGPT for the B07 upload ruling (upload is NOT yet authorized); the remaining Wave 5 findings proceed only as ChatGPT authorizes them.

## Checkpoint — Wave 5: B02 backend half FIXED on main; deployment pending infrastructure (2026-12-05)

ChatGPT's revised Wave 5 sequencing made the B02 backend half the highest-priority task (live admin data-loss exposure in code). A pre-implementation audit of the actual current main (5869eb2) confirmed the prerequisite failure ChatGPT had predicted: main's `update_device` replaced `row.record` wholesale and main's web editor omits `buildsRecent`, `codename` and `display.ppi` — the Wave 3 protection had never reached main. ChatGPT ruled option (a): fix BOTH halves on main, backend first (immediately), web round-trip after the unified-catalog Stage 2 handoff and a re-audit of the new editor.

**Backend half — FIXED at code/API-test level on main (ChatGPT final acceptance, 2026-12-05).** The merge protection was ported to main's simpler `update_device` (no campaign-branch verified-record machinery): merged record = stored overlaid with payload; omitted keys keep stored values; explicit null clears a field (pinned by test, so intentional clearing stays possible); nested `display` merged the same way when both sides are dicts, so the editor's `{w,h,dpr}` payload cannot delete `display.ppi`; `validate_device` runs on the merged record and returns 422 before any write; auth, response shape, meta bump and audit unchanged. Approved local commit **a2cb741**; uploaded to main as **e640d70a75e0a78a5fdc43653f7fe3405fe5538f** (parent 5869eb2; fresh-fetch tree comparison byte-identical; uploaded via a temporary branch squash-merged as the single authorized commit — method accepted by ChatGPT). Tests written first and shown failing pre-fix (editor-shaped update deleted `buildsRecent` outright); 4 endpoint-level regression tests pass; full main suite 56 passed / 1 pre-existing unrelated failure (`test_specs_pipeline_v14.py`, missing generated artifact, identical at baseline). Pre-change catalog safeguard: `web/devices.json` backed up (dataVersion **2026.11.28.1**, SHA-256 5dc5b4fc…) and verified byte-identical after all work — no published data modified.

**Production deployment is PENDING INFRASTRUCTURE — record this accurately.** There is no verified production FastAPI deployment: the public Vercel site sets no `NEXORA_CONFIG.apiBase`, `GET /api/v1/health` and `GET /api/v1/data` on the site origin return 404 (checked 2026-12-05), and the site runs on its bundled read-only catalog fallback. The public website must NOT be described as actively losing device metadata through this backend. Hosting the backend (production hosting + database, admin password, ≥32-char secret, restricted CORS, correct `apiBase`, health/API verification) is a separate owner infrastructure task, outside B02's scope.

**Documented special case (do not "fix" without a separate finding + test):** `source_url = merged_record.get("source_url") or row.source_url` — an explicit null does not clear the separate database `source_url` column; the existing value is retained through fallback. Existing behaviour, confirmed by ChatGPT as not a B02 defect.

**B02 overall remains OPEN:** the web-editor half (round-trip `buildsRecent` / `codename` / `display.ppi` through the form, no new visible controls) waits for the Stage 2 handoff and a re-audit of the current main editor. Next per ChatGPT's order: obtain the Stage 2 handoff → re-audit main's editor → B02 web half → B08 → B06 → B05; B01 stays blocked on the owner's candidate-policy decision. No merge of fix/alpha30 into main is authorized.

## Checkpoint — Black screen RESOLVED on device; Gate B complete (2026-12-05)

The owner installed `NEXORA-wave5-b07-fixed.apk` (the first build from the corrected multi-dex pipeline) as an update over his existing app on the Poco F3: the full NEXORA home screen renders, and his existing data survived the update (1 Profile, 1 Recent visible in the screenshot he sent). ChatGPT formally closed the black-screen investigation the same day: the manual DEX packaging defect is CONFIRMED as the explanation for every previous black build; it was not an Alpha29/Alpha30 startup-code defect. The old P2/P2a probe conclusions remain marked superseded/inconclusive (recorded in the B07 checkpoint above); P0/P1 remain valid only for those minimal probes. The corrected build script and its SHA-256 (9bfca388…) are preserved as recorded above.

**Gate B — COMPLETE (owner device results, accepted by ChatGPT 2026-12-05):** profile launcher and existing-profile visibility PASS; profile creation and saving PASS (new profile appears in the list); browser opening, navigation and page loading PASS; B07 View all records PASS; individual copy from beyond the first 12 PASS; copied UA text matches the selected record PASS. **B07 is therefore verified at code/JVM level AND on device.**

**UI defects recorded for the improvement phase (no fixes authorized yet):** UI-01 hero button labels (Create profile / Open browser) vertically clipped at the bottom edge of their buttons; UI-02 the floating + button overlaps the Compatibility Lab card. Owner's words: "Open but ui not perfectly optimized." Functional verification first, per the owner's sequencing rule.

Next: the 15-item Alpha30 device-test list is running in batches on the owner's phone (results recorded here as they complete); the Android unified-catalog consumer is being implemented on a separate local branch under the catalog workstream's authorization; B01 remains blocked on the owner's decision; the B02 web half, B05 and B06 wait for the Stage 2 handoff.

## Checkpoint — Bulk creation: mixed Android/iOS batch, random-by-default identities, per-profile browser version (2026-12-05)

Owner-ordered change to the bulk profile wizard (`BulkCreateActivity`, local commits on top of `0642b64`; not uploaded):

- **Mixed batch.** Step 1 now takes an Android count and an iOS count (each 0–50, total 1–50) instead of the single-platform toggle. Per-profile rows carry their platform positionally (first `androidCount` rows Android, rest iOS); Step 2 cards and the Step 4 review show each platform's composition and template summary. Saved legacy single-platform drafts migrate to a fully pinned template for their platform with the whole count on that platform, preserving their exact behaviour.
- **Random by default.** Each platform has a `BulkTemplateDraft`: device preset, OS version, RAM hint, storage label and browser version each offer "Random (per profile)" as the first, default option, and every specific catalog value remains selectable (pinning a specific model is unchanged — pinned templates resolve verbatim and build the byte-identical legacy User-Agent, pinned by test). `BulkIdentityResolver` draws per profile only from catalog data: a random preset of the platform, an OS version from that preset's `osVersions`, RAM/storage from that preset's own options (0/Unknown when the preset lists none — the pre-existing fallback), and a browser version from the catalog list. When the device is random, OS/RAM/storage are drawn from the drawn device.
- **Browser version.** New additive `BrowserProfile.browserVersion` (blank = legacy behaviour). `UaBuilder.build` gained a defaulted `browserVersion` parameter: a valid explicit version wins (Chrome token on Android, Safari `Version/` on iOS); blank/invalid keeps the previous behaviour exactly, so all existing callers are unchanged. `BrowserActivity` passes the stored version when rebuilding AUTO User-Agents and accepts it in the iOS Safari guard; `EditProfileActivity` preserves the field on save (no editor control yet). Version lists come from the device catalog's `meta.browserVersions` (`chromeAndroid` / `safariIos`) via `CatalogBrowserVersions`; the verified UA templates' UA strings are the implemented fallback source, and a platform with no data-backed versions falls back to the installed-WebView behaviour — no version is ever invented. With the shipped catalogs (bundled asset and seq5) the device-catalog source is the one actually used for both platforms.
- **MAC address — NOT implemented, recorded as a finding.** `BrowserProfile` has no MAC field, and the wizard's Step 3 roadmap already states per-profile MAC spoofing is unavailable and would be misleading (stock Android cannot change the device MAC; websites do not receive it through browser APIs). Per the brief's stop rule, no data model was invented for it.
- **Out of scope, untouched:** proxy/network wizard settings, the single-profile create flow (`ProfileStudioActivity` / `EditProfileActivity` UI), catalog consumer code, and pinned-input generation rules.
- **Tests:** JVM suite **310 run / 306 passed / 4 failed** vs baseline 280/276/4 — the +30 are new tests (`BulkIdentityResolverTest` 10, `BulkBatchCompositionTest` 9, `CatalogBrowserVersionsTest` 7, `UaBuilderTest` +4), all passing; the only failures remain the 4 environmental `ProxyRelayServerTest` loopback-socket failures. Existing `BulkProfileValidatorTest` passes unmodified via the draft's legacy accessors.
- **Build:** `NEXORA-alpha30-bulkrandom.apk` from the hash-verified pipeline (script SHA-256 9bfca388…660d), both dexes, package `com.nexora.browser`, versionCode 34 / 0.4.0-alpha30, campaign cert 71109216…348. UNVERIFIED: no on-device run of the new wizard (this VM cannot run an emulator); wizard rendering, spinner behaviour and end-to-end batch creation on the Poco F3 remain device-confirmable only.

## Checkpoint — Device-test fixes, Home UI fixes, UA generator redesign, new-tab omnibox fix; owner device confirmation (2026-12-05)

Nine local commits on top of `0c12ed08` (the diagnostics commit, already on fix/alpha30 as b829f93c), prepared as upload batch 2 (staging manifest: `upload-staging/BATCH2-MANIFEST.md`, 33 files, 682,665 bytes, zero deletions; final local tree of a0faf8a = `01d2a9e0ee58dcf81658cadf363fc4a6b0cad253`). This records commit follows as round 10.

- **DT-TILES — FIXED (`bc44d5f`).** Device-test finding: returning from a feature page landed Home scrolled to the top. Root cause: `MainActivity.onResume()` programmatically sets `bottomNavigation.selectedItemId = R.id.nav_home`, and that selection fires the nav listener whose Home branch scrolls to top. ChatGPT approved the guard-flag approach: the new pure `HomeScrollGate` suppresses the scroll-to-top action only for the programmatic onResume selection; a genuine user Home tap keeps scroll-to-top; `refresh()` preserves position; no delayed-scroll hacks. Regression tests cover programmatic selection, genuine tap, and the full return-from-feature sequence.
- **DT-SOUND — FIXED by removal (`2d213ac`).** The Touch sounds feature never produced sound on device (it only toggled the system click effect per view). Owner decision (2026-12-05): "Sounds not important in click so remove sounds section not need." ChatGPT approved complete removal: Settings switch, `KEY_SOUND_EFFECTS` handling, preference read/write, the UiFeedback sound path and view click-sound calls are all deleted; haptics/vibration preserved exactly; browser audio/media and notification sounds untouched. Existing installs migrate via `.remove(KEY_SOUND_EFFECTS)` through the existing preference mechanism — no other preference or profile data touched. Regression tests pin the removal and the haptics preservation.
- **Home UI-01 / UI-02 — FIXED (`2b30776`).** The two defects recorded in the Gate B checkpoint above (recorded there as not yet authorized; the owner later ordered the UI polish build): UI-01 hero button labels ("Create profile" / "Open browser") vertically clipped — fixed; UI-02 the floating + button overlapping the Compatibility Lab card — fixed. Home spacing audited for the owner's symmetry standard.
- **UA generator redesign — two passes (`492b7da`, then `2ce6182`).** Pass 1 rebuilt the generator as one premium screen in website order (Country → Device → App templates → Count → Generate) with results as individual cards, each with its own Copy button; generation logic and outputs byte-untouched (B07 behaviours preserved exactly: 12-record preview, View all records, Copy all / Android / iOS byte-identical). The owner reported pass 1 as visually "not change at all" — correct: it reorganized structure under the same skin. Pass 2 is the real visual redesign: designed step cards with number chips, header with database badge, restyled fields, locked CTA colour (the Generate button had been rendering the phone theme's Material purple because it relied on theme tinting), staggered card entry animation and screen fade/slide transition.
- **New-tab omnibox fix (`0642b64`).** Owner-reported: tapping + for a new tab showed `https://nexora.invalid/` in the address bar. Root cause: the new tab loads the bundled start page under the internal `nexora.invalid` host; `loadIntoTab`/`updateToolbar` blanked the omnibox for that URL, but three other write sites — `onPageStarted`, `onPageFinished`, and `switchToTab` — overwrote the bar with the raw internal URL as soon as the page loaded. Fix: one pure display mapping (`OmniboxText`) — any URL on the internal host displays as empty (the bar shows its "Search or enter address" hint); all five omnibox write sites and the tab-switcher label go through it. Stored tab URLs, persistence and session restore are untouched (DT-RESTORE behaviour preserved); the diagnostics/Privacy Center page works identically from its own entry point.
- **Bulk creation (already recorded in the checkpoint above, `3fddb18` + `7244776` + `a0faf8a`).** Mixed Android/iOS batch counts and random-by-default identities stand as recorded there, including the honesty finding that per-profile MAC randomization was NOT built — `BrowserProfile` has no MAC field, stock Android cannot change the device MAC, and websites never receive a MAC through browser APIs, so a random-MAC control would have been a fake feature.
- **Test state at a0faf8a:** JVM suite **310 run / 306 passed / 4 failed** — the only failures remain the 4 environmental `ProxyRelayServerTest` loopback-socket failures (this sandbox cannot bind loopback; UNVERIFIED here, unchanged across every batch).
- **Owner device verification (2026-12-05 22:30 +06):** Karn installed `NEXORA-alpha30-bulkrandom.apk` (SHA-256 619b8bc3…, built from a0faf8a; carries all nine commits) over his existing app on the Poco F3 and confirmed: **"Worked"** — the mixed bulk create with per-profile random identities, the empty address bar on a new tab, and the redesigned UA screen all confirmed working on device. DT-TILES and DT-SOUND are therefore device-verified as part of the same build.
- **Findings register note:** DT-TILES, DT-SOUND, UI-01 and UI-02 have no rows in `reports/alpha30-findings.md` — that register covers the A/B/C audit findings only; these were device-test findings tracked in this file's checkpoints. No register rows were created or altered by this batch.

Next: upload batch 2 (the nine commits, in order) onto fix/alpha30 via the established temp-branch/PR route with exact commit messages, verify the remote tree against `01d2a9e0ee58dcf81658cadf363fc4a6b0cad253`, then this records commit as round 10. Still open: B01 (owner decision), C09 (owner authorization), B02 web half / B05 / B06 (Stage 2 handoff), proxy-per-profile check (parked, awaiting a proxy from the owner). Merge of fix/alpha30 into main remains unauthorized.

## Checkpoint — IP-based timezone/language: Auto (IP) mode (2026-12-05)

Owner-ordered major feature (local commits on top of `c74ef14`; prepared as upload batch 3, staging manifest: `upload-staging/BATCH3-MANIFEST.md`, 16 files, 383,205 bytes, zero deletions; final local tree of ede7059 = `80165b75544ae4763f06eea83e0005c07250d69e`). This records commit follows as the batch's final round.

- **New "IP" (Auto) mode** for `BrowserProfile.timezoneMode` and `languageMode`, alongside the existing DEVICE/CUSTOM modes. It is the first and default option for new profiles everywhere they are created: the single-profile editor (timezone spinner entry 0, language spinner Auto / Device / Custom), the bulk wizard Step 3 (new drafts default to IP; the two former "IP-based timezone/language" roadmap cards are removed as implemented), and ProfileStudio-created profiles (default IP, batch locale kept as fallback). **Existing stored profiles are never rewritten** — their saved modes load exactly as stored; nothing about existing profiles, preferences, catalog code or generation rules changed.
- **Launch-time resolution** (`29c04aa` core, `a3987a6` BrowserActivity integration, `ede7059` editor/bulk/ProfileStudio defaults + validators). When a profile with an IP-mode field starts browsing, a fresh lookup runs at every profile launch, wired into `BrowserActivity.onCreate` before the fingerprint script is built, so the first page already sees the resolved values. The lookup travels through the profile's **own** connection path: proxied profiles resolve through a throwaway `ProxyRelayServer` built from the profile's own proxy config; proxy-free profiles resolve directly (direct is their path). If a profile declares a proxy whose route cannot be established (missing/unsupported entry, locked credentials, invalid config), the lookup is **skipped entirely — never routed around the proxy**.
- **Geo source:** `https://ipapi.co/json/` — the same keyless endpoint the app's pre-existing `ProxyLocaleResolver` already used (refactored to share fetch/parse; its editor suggestion flow is unchanged). The returned timezone is validated against `TimeZone.getAvailableIDs()`, language tags are regex-validated, and the first tag is applied. No new provider and no bundled geo data was invented.
- **Fallback chain** (pure `IpLocaleMapping`, pinned by tests): fresh lookup → the profile's stored manual value (in Auto mode the editor/wizard custom field is stored as exactly this fallback) → the last cached success **for the same route** (`IpLocaleCacheStore`, SharedPreferences-backed; route fingerprint = SHA-256 of entry id + type/host/port/user, password excluded) → device default. On lookup failure nothing false is recorded and the stored profile is never modified; resolution produces a session-only effective copy.
- **Audit limits, recorded honestly (Phase-1 code audit of the existing `FingerprintScript` mechanism, which Auto mode feeds):** genuinely controlled — the `Intl.DateTimeFormat().resolvedOptions().timeZone` label, `getTimezoneOffset()`, and `navigator.language` / `languages` in document globals. NOT controllable in Android WebView — native local Date getters (`getHours()`, `toString()`, …), default-zone date formatting, and the HTTP `Accept-Language` header (derived from the system/app locale; no per-profile API exists). The in-app Auto-mode notes disclose exactly this; no cosmetic "applied" state exists. One boundary left as-is and flagged: `CompatibilityLabActivity` still builds its script from the stored profile, so for an IP-mode profile the Lab shows stored/fallback values rather than a live resolution.
- **Validators:** `ProfileEditorValidator` and `BulkProfileValidator` accept `IP` and validate its optional fallback values; `BulkProfileDraft.normalizeUnavailableSelections()` no longer resets IP modes to DEVICE.
- **Tests:** JVM suite **323 run / 319 passed / 4 failed** at ede7059 vs baseline 310/306/4 — the +13 are new tests (`IpLocaleMappingTest` 8, `IpLocaleCacheStoreTest` 4, `ProfileEditorValidatorTest` +1; `BulkProfileValidatorTest` updated for IP), all passing; the only failures remain the 4 environmental `ProxyRelayServerTest` loopback-socket failures.
- **Build:** `NEXORA-alpha30-ipgeo.apk` (SHA-256 e80a9ae3…) from the hash-verified pipeline (script SHA-256 9bfca388…660d), both dexes, package `com.nexora.browser`, versionCode 34 / 0.4.0-alpha30, campaign cert 71109216…348.
- **Owner device verification (2026-12-05 23:08 +06):** Karn installed the ipgeo build over his existing app on the Poco F3 and confirmed: **"Working"** — the Auto (IP-based) option present as the first/default choice and the profile flow working on device. The full proxied-launch lookup against a foreign exit remains device-confirmable only with a real proxy (the proxy-per-profile check stays parked, awaiting a proxy from the owner).

Next: upload batch 3 (the three IP-locale commits, in order) onto fix/alpha30 via the established temp-branch/PR route with exact commit messages, verify the remote tree against `80165b75544ae4763f06eea83e0005c07250d69e`, then this records commit as the final round. Still open: B01 (owner decision), C09 (owner authorization), B02 web half / B05 / B06 (Stage 2 handoff), proxy-per-profile check (parked). Merge of fix/alpha30 into main remains unauthorized.
