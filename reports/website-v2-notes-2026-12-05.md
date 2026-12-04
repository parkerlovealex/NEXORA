# NEXORA User-Agent Studio 2.0 — Release Notes

## Design direction

NEXORA 2.0 uses the **Polar Signal** design system: a cool, high-contrast light theme by default, a deep-ocean dark theme, cobalt primary actions, teal status accents, IBM Plex Sans for interface copy, and JetBrains Mono for technical values. The theme toggle remains available in the top bar.

The design system is documented in `web/DESIGN.md`; the new responsive presentation layer is `web/v2.css`. The existing `web/styles.css` remains loaded underneath it so the existing protected administration views and legacy surfaces retain their base layout while sharing the updated palette and controls.

## Experience redesign

### Laptop and desktop (1200px and above)
- Three-zone workspace: application navigation, focused configuration step, and a live configuration/output panel.
- A horizontal stepper replaces the long expert form.
- Only the active configuration step is shown, keeping the first task focused and reducing page scrolling.
- The right panel summarizes requested profiles, platforms, browsers, device coverage, version policy, locale, and catalog source. It becomes the generated-results panel after generation.

### Tablet (768–1199px)
- Collapsed icon navigation plus a two-pane workspace.
- A vertical step rail and live configuration summary sit beside the active step.
- A persistent bottom action bar provides Back, Continue, and Generate.
- Touch controls use larger targets and more breathing room.

### Smartphone (below 768px)
- A real one-question-at-a-time wizard with a horizontal progress rail.
- The sequence is Target → Device coverage → Browsers & apps → Versions & locale → Results.
- Results are hidden until a batch has been generated; they then become their own full-screen step.
- A safe-area-aware bottom action bar and compact slide-in navigation support one-handed use.
- The layout reflows at 320 CSS pixels without horizontal page scrolling.

## Functional and reliability improvements

- Added step-aware validation for batch size, device selection/custom allocations, and browser/version compatibility.
- Added a persistent catalog capability notice when live API data is unavailable or optional catalogs fail.
- Added a fatal catalog-load recovery screen with a Retry action when both API and bundled device data are unavailable.
- Fixed balanced device allocation so it distributes across all eligible devices rather than requiring a preselected device list.
- Added a live desktop configuration summary and requested-count action.
- Generated records now retain `originalUserAgent` and a `modified` flag. Manual edits are visibly marked and can be restored to the generated original.
- Saved sets now expose a delete action, retain the catalog version, and report storage failures instead of silently failing.
- Added defensive session-storage access for browsers that restrict storage APIs.
- Modal dialogs now receive dialog semantics, move focus into the dialog, trap Tab navigation, close on Escape, and restore focus on close.
- Result filters expose their selected state through `aria-pressed`.
- Added icon fallback letters if a remote Simple Icons asset fails or remains unavailable; late-loading icons replace the fallback automatically.
- Removed duplicate `csvValue`, `exportDataset`, and `downloadText` declarations.

## Preserved behavior

The existing User-Agent generation/building logic, bundled Android/iOS device data, desktop release catalog, in-app templates, Linux support, filters, copy/export formats, saved-set data key, admin API integration, and legacy generator assets are retained. The redesign changes the workflow and presentation without replacing the underlying User-Agent builder semantics.

The saved batch key `nexora_ua_batches` is retained; older records are normalized in memory when loaded. No destructive storage migration is performed.

## Verification performed

A browser-rendered QA pass used the project's bundled JSON catalogs and simulated an unavailable API to exercise the local-catalog fallback. **35/35 checks passed**, covering:

- Desktop step navigation, summary, generation, results, editing, and restore-original behavior.
- Tablet two-pane layout, step flow, sticky action bar, and results transition.
- Phone wizard, result transition, slide-in navigation, and 320px reflow with no horizontal overflow.
- Light/dark theme toggle and accessible dialog semantics/Escape closing.
- Blocking browser validation and fatal catalog-load recovery.
- No JavaScript runtime errors in the tested desktop, tablet, and phone flows.
- Android, iOS, Windows, macOS, Linux, and All-platform generation each produced the requested 10-profile batch in the bundled-catalog test.
- Balanced allocation generated across eligible devices; Specific allocation correctly blocked progression until a device was selected.

A live remote API/browser-network session was not available in the test environment. The API-offline path was tested with the bundled catalogs; production API connectivity and external Simple Icons delivery should still be checked on the deployment host.

## Deployment

Replace the deployed site's existing `web/` directory with the `web/` directory in this release. Keep `web/config.js` and its current `apiBase` value; no backend/API schema change is required. The release adds `web/v2.css` and `web/DESIGN.md` and updates `web/index.html` and `web/app.js`.
