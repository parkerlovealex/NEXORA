# NEXORA User-Agent Studio 2.0

## Release summary

A full UI/UX redesign built around three distinct responsive experiences rather than a single layout scaled down to fit.

## Included files

- `web/index.html` — updated product shell, responsive step navigation, summary, recovery states, and wizard controls.
- `web/app.js` — responsive flow state, validation, catalog status, storage handling, accessible dialogs, result provenance, and responsive navigation.
- `web/v2.css` — Polar Signal theme and desktop/tablet/phone compositions.
- `web/DESIGN.md` — design tokens, visual rules, component guidance, breakpoints, and accessibility rules.
- `REDESIGN-NOTES.md` — implementation details, preserved behavior, QA notes, and deployment instructions.

## Device modes

| Viewport | Experience | Main interaction |
|---|---|---|
| 1200px+ | Desktop workbench | Horizontal stepper, focused center panel, live summary/output panel |
| 768–1199px | Tablet split workspace | Vertical step rail, active step, fixed action bar |
| Below 768px | Phone wizard | One step per screen, fixed safe-area-aware controls, separate results screen |

## QA snapshot

- 35/35 responsive and interaction checks passed.
- Android, iOS, Windows, macOS, Linux, and All-platform generation produced 10-profile batches with the bundled catalogs.
- No duplicate HTML IDs or duplicate JavaScript function declarations.
- No CSS parser errors in `styles.css` or `v2.css`.

## Deployment

Replace the deployed `web/` directory with the included `web/` directory. No backend change is required. See `REDESIGN-NOTES.md` for verification details and deployment notes.
