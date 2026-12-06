---
name: NEXORA Polar Signal
colors:
  primary: "#235FEA"
  secondary: "#086F68"
  warning: "#8B550A"
  neutral: "#F3F7FB"
  surface: "#FFFFFF"
  on-surface: "#142B3D"
  error: "#B52D3B"
  success: "#116E4D"
typography:
  display:
    family: "IBM Plex Sans"
    weight: 600
    size: 36px
  heading:
    family: "IBM Plex Sans"
    weight: 600
    size: 22px
  body:
    family: "IBM Plex Sans"
    weight: 400
    size: 15px
  label:
    family: "IBM Plex Sans"
    weight: 600
    size: 12px
  technical:
    family: "JetBrains Mono"
    weight: 400
    size: 12px
spacing:
  unit: 4px
  page-gutter: 28px
  panel-gap: 16px
rounded:
  sm: 6px
  md: 10px
  lg: 14px
  xl: 18px
  full: 9999px
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 140ms
    delay: 0ms
    timingFunction: ease-in
breakpoints:
  sm: 767px
  md: 1199px
  lg: 1200px
---

# NEXORA Polar Signal — Version 2.0

## Product character

NEXORA is a technical workbench for building browser and device compatibility fixtures. Its visual language borrows from measurement instruments and developer tooling: clear hierarchy, exact values, strong status signals, and restrained cobalt/teal accents. The memorable element is the compact signal-blue action rail, not decorative gradients or repeated glow effects.

## Color system

The default theme is light: a cool blue-white canvas, white working surfaces, ink-blue text, cobalt actions, and teal success signals. Dark mode uses deep ocean surfaces and softened blue-white text. Amber communicates a warning; red is reserved for a blocking error. Color never carries meaning alone; pair it with text and an icon.

| Token | Light | Dark | Purpose |
|---|---|---|---|
| Canvas | `#F3F7FB` | `#0B1724` | App background |
| Surface | `#FFFFFF` | `#122235` | Cards and work areas |
| Raised surface | `#EAF1F7` | `#192D42` | Inputs, nested panels |
| Text | `#142B3D` | `#EAF3FA` | Primary content |
| Muted text | `#566E82` | `#9CB0C2` | Supporting content |
| Border | `#D5E0E9` | `#2A4055` | Structural separation |
| Primary | `#235FEA` | `#6D9BFF` | Main action and focus |
| Secondary | `#086F68` | `#4CC9B8` | Positive status and supporting action |
| Warning | `#8B550A` | `#F0BD68` | Non-blocking warning |
| Error | `#B52D3B` | `#F07D86` | Blocking error |

## Typography

IBM Plex Sans carries navigation, labels, instructions, and headings. JetBrains Mono is reserved for User-Agent strings, version identifiers, and other values that benefit from fixed-width alignment. Normal interface copy should not fall below 14px on handheld layouts. Technical strings may be smaller only when they remain readable, selectable, and zoomable.

## Layout

### Desktop — wide workbench (1200px and above)

```text
┌──────────────┬───────────────────────────────────────┬───────────────────┐
│ App rail     │ Configuration workspace               │ Output workspace  │
│ 240px        │ flexible                               │ 360–420px         │
│              │ target → coverage → browser → options  │ results / export  │
└──────────────┴───────────────────────────────────────┴───────────────────┘
```

The app rail remains stable. Configuration is left-aligned and uses the available center width. The output column is sticky and becomes useful as soon as a batch exists. Avoid centering form controls or using oversized empty hero areas.

### Tablet — guided split workspace (768–1199px)

```text
┌───────────────┬────────────────────────────────────────┐
│ Step rail     │ One active configuration step          │
│ + live summary│ Device / browser controls               │
│               │ Sticky Back / Continue / Generate bar    │
└───────────────┴────────────────────────────────────────┘
```

The main navigation collapses to an icon rail. The generation flow becomes a two-pane workspace with one active step, a live summary, and large touch targets.

### Smartphone — focused wizard (below 768px)

```text
┌──────────────────────────────────┐
│ Compact top bar                  │
│ Step progress                    │
│ One focused question             │
│ Large cards and full-width input │
│                                  │
├──────────────────────────────────┤
│ Back          Continue / Generate│
└──────────────────────────────────┘
```

The phone flow asks one question at a time. Results become their own full-screen step after generation; they never appear before the configuration. Sticky controls respect safe-area insets and must not cover focused fields.

## Shapes and components

Use 14px radius for primary work surfaces, 10px for nested panels, and 6px for compact controls. Avoid giving every component the same radius or shadow. Buttons have primary, secondary, quiet, and icon variants. Selection cards have explicit selected states. Inputs have default, focus, invalid, disabled, and read-only states. Result rows expose generated versus modified provenance and a restore action.

## Motion and interaction

Motion is feedback, not decoration. Selection changes are immediate; drawers and dialogs enter once; success states use a brief confirmation. No looping motion. Honor `prefers-reduced-motion`. Focus indicators remain visible in both themes.

## Voice and content strategy

- **Tone:** precise, calm, and helpful.
- **Capitalization:** sentence case.
- **Terminology:** use “User-Agent”, “profile”, “batch”, “device coverage”, “browser”, “saved set”, and “catalog”. Avoid switching between “dataset”, “set”, and “batch” for the same object unless context requires it.
- **Actions:** name the outcome: “Generate 10 profiles”, “Copy all”, “Save this set”, “Restore original”.
- **Errors:** say what failed and what to do next. Persistent inline errors accompany transient toast feedback.
- **Empty states:** explain what belongs there and point to the next action.

## Accessibility rules

- Maintain WCAG AA contrast for normal text.
- Provide visible keyboard focus and semantic selected/pressed states.
- Use 44–48px touch targets on tablet and phone.
- Keep status updates in live regions and errors adjacent to the relevant step.
- Dialogs move focus in, contain Tab navigation, close on Escape, and restore focus on close.
- Reflow without horizontal page scrolling at an effective 320px viewport width.


# P8.1 — NEXORA Atelier canonical foundation

This section supersedes the earlier colour guidance for the current generator workbench. The NEXORA ghost mark is white on brand blue `#535EFD`; the workbench palette now follows that blue identity. The P8 layout, component geometry, spacing, typography, and interaction behaviour remain unchanged.

`design-tokens.css` is the canonical token source. It is loaded after `atelier.css` and before `workbench-v3.css` in `index.html`. New and migrated component rules must consume the `--nexora-*` design tokens. The existing `--nx-*` variables are compatibility aliases to those canonical tokens; they must not become a second independent palette. Legacy stylesheets remain in place during staged migration; their old declarations are superseded by the canonical tokens on the workbench.

Theme switching continues to use `body.theme-light`. Both themes use identical spacing, typography, radius, elevation, and motion geometry. Only colour values change. Brand blue is the sole primary interaction accent. Candidate provenance remains warm amber so it cannot be confused with a primary action; verified, browser-profile, pending, success, warning, and error states retain distinct semantic treatments.

### P9 colour tokens

| Role | Dark | Light | Use |
|---|---|---|---|
| Canvas | `#0E0E0E` | `#F3F6FF` | Page background |
| Surface | `#161616` | `#FFFFFF` | Main cards and panels |
| Raised surface | `#1F1F1F` | `#E8EDFC` | Inputs and nested surfaces |
| High surface | `#292929` | `#DCE4FA` | Hover and elevated controls |
| Border | `rgb(255 255 255 / 8%)` | `#C6D1EF` | Default separators |
| Strong border | `rgb(255 255 255 / 14%)` | `#9CADD4` | Emphasized boundaries |
| Primary text | `#F2F2F2` | `#17213B` | Body and headings |
| Muted text | `#C2C2C2` | `#465675` | Supporting copy |
| Subtle text | `#A6A6A6` | `#536487` | Secondary metadata |
| Brand accent | `#535EFD` | `#535EFD` | Selection, slider fill, active indicators, decorative accents |
| Primary action fill | `#414BD6` | `#414BD6` | Generate, Copy all and high-priority filled actions |
| Candidate | `#E8B04B` | `#8A5A00` | Unverified candidate provenance |
| Verified | `#78B7A7` | `#287D70` | Verified status |
| Pending | `#87939D` | `#78858B` | Unavailable / pending status |
| Focus | `#8992FF` | `#414BD6` | Visible keyboard focus ring |

The brand logo blue `#535EFD` is retained for accent graphics and selected-state indicators. Filled primary actions use logo blue `#535EFD` with white text (`4.79:1`, WCAG AA). The deeper sibling `#414BD6` is reserved for stronger hover/focus emphasis. Candidate chips remain amber, never brand blue. Semantic success, warning, and danger hues remain separate from the brand accent.

Body text contrast is at least 4.5:1 on the declared canvas and surface colours. The measured ratios for the palette's normal text pairs are: dark primary text on canvas `17.24:1`; dark muted text on canvas `10.84:1` and surface `10.16:1`; dark subtle text on the raised surface `6.78:1`; light primary text on canvas `14.76:1`; light muted text on canvas `6.82:1` and white surface `7.37:1`; light subtle text on the darkest raised surface `4.67:1`. White text on the primary action fill `#535EFD` is `4.79:1`, passing AA for normal text.

Standard state feedback is 120–180ms; surface transitions are 240ms. Use the standard or emphasized easing tokens for entrances and state changes, and exit easing for dismissals. No looping or decorative motion. `prefers-reduced-motion: reduce` sets motion duration tokens to zero. Keyboard focus uses a 2px brand-aligned outline with a 3px offset and must remain visible in both themes.

### Component states

| Component | Default | Hover / focus | Selected / active | Disabled / feedback |
|---|---|---|---|---|
| Primary button — Generate, Copy all | White text on `#414BD6` fill | Stronger border and visible focus ring | Pressed without layout shift | Disabled remains readable; completion/blocking feedback stays adjacent |
| Secondary button — per-result Copy, Download | Raised surface, visible border, primary text | Brand-blue text/border emphasis | Brief action feedback | Disabled is visibly unavailable |
| Result card | Surface, border, clear title/metadata/string hierarchy | Border may strengthen | Candidate provenance remains explicit amber | Long strings wrap safely |
| Configuration card | Surface, border, consistent padding | No decorative lift required | Selected controls use brand-blue border and restrained tint | Errors appear adjacent to controls |
| Inputs and steppers | Raised surface, readable value | Stronger border and focus ring | Brand-blue active state | Disabled retains readable label/value |
| Browser / Social mode switch | Two equal named choices | Surface/border emphasis | Brand-blue selected treatment | Mode is never communicated by colour alone |
| Per-app Android / iOS toggles | Explicit OS labels and equal hit areas | Brand-blue border emphasis | Brand-blue selected treatment | Unsupported combinations are disabled with explanation |
| Status badges | Verified and browser-profile statuses retain distinct text labels on a neutral blue-grey status treatment; candidate amber; pending muted slate | No hover dependency | Semantic colour plus text label | Never rely on colour alone |
| Warning | Semantic amber/red, distinct from brand | N/A | Blocking remains strongest | Skipped is compact; info uses toast |
| Focus state | 2px outline, 3px offset | Visible on keyboard navigation | N/A | Never hidden by overflow or sticky elements |



### P9 follow-up — legacy Atelier fallback neutralization

`atelier.css` is loaded by both `index.html` and `admin.html`. The workbench loads `design-tokens.css` after it, which overrides the legacy `--nx-*` palette for the main workbench. The admin page does not load `design-tokens.css`, so the old Atelier copper accent was still active there. P9.1 replaces the legacy Atelier accent fallback in both dark and light rules with the NEXORA brand blue (`#535EFD`, strong `#414BD6`, blue-tinted soft/glow values). This closes the remaining active copper path in the shared stylesheet without changing layout or generation behaviour. The isolated `legacy-atelier.css` remains unchanged because it is loaded only by `generator-legacy.html`, outside the current workbench/admin surfaces.


### P10 — hierarchy and semantic colour roles

P10 keeps the established canvas/surface/raised palette and makes the visual roles stricter. Brand blue is reserved for actions and selected states; informational counts, context lines and helper captions use theme-muted text. Selected controls share one restrained blue-tint background with a blue border. Solid brand-blue fill is reserved for the primary action in each context: Generate in configuration and Copy all in the results action area. Copy all remains a contextual primary because it is the main next action after a batch exists; it is not shown as a competing action during configuration.

Borders use a faint white 8% line in dark mode and `#DCE3F4` in light mode. Nested interactive items use smaller 7px radii than their parent section cards. The environment selector's enclosing panel treatment is flattened without changing the page structure.

Semantic status roles are separated: the VERIFIED TEMPLATE badge alone uses green (`#4ADE80` dark, `#176B3A` light); workflow/live indicators and catalog labels are neutral. Candidate and warning notes use amber (`#FFD166` text on `#3B2C16` dark, `#805000` text on `#FFF3D6` light); browser-profile provenance uses neutral slate. The Android quantity glyph and CATALOG caption are neutral, not success indicators.

Measured palette pairs: muted dark text `#C2C2C2` on surface `#161616` is 10.16:1 and on raised `#1F1F1F` is 9.25:1; muted light text `#465675` on raised `#E8EDFC` is 6.34:1. Selected-state dark text `#8FA6FF` on the 12% blue tint over `#1F1F1F` (computed tint `#25273A`) is 6.34:1; light text `#414BD6` on the corresponding tint over `#E8EDFC` is 4.84:1. Verified green `#4ADE80` on its actual 12% green-tinted badge background `#24362B` is `7.36:1`; on the neutral raised surface `#1F1F1F` it is `9.42:1`. Light verified remains 5.61:1 on `#E8EDFC`. Amber warning text is 9.35:1 dark and 6.21:1 light on its warning surfaces.

The only JavaScript change in P10 is display-only: `app.js` formats the total breakdown as Android/iOS only while Social mode is active. It does not alter quantities, scheduling, selection, generation, or result data.


### P10 dark-surface neutralization — owner amendment

The dark workbench surface family is neutral grayscale, not blue-gray. The same dark compatibility aliases are also updated in `atelier.css` so the admin page, which does not load `design-tokens.css`, inherits the neutral dark surface family where it uses those aliases. The canonical dark tokens are canvas `#0E0E0E`, surface `#161616`, raised `#1F1F1F`, and high `#292929`. Each surface is neutral RGB (R=G=B). The default border is white at 8% opacity and the strong border is white at 14%; both are neutral. Every dark surface and neutral text token uses exact grayscale RGB values (R=G=B). Dark primary, muted and subtle text are `#F2F2F2`, `#C2C2C2` and `#A6A6A6`. Light-theme values are unchanged.

The brand/action system is unchanged: solid primary blue `#535EFD`, selected tint and border, focus colour, ghost logo tile, and all semantic status colours retain their existing roles. Dark platform/app icon backplates use the neutral raised gray `#1F1F1F`; light icon backplates retain their previous `#16222E` treatment. The blue selected tint over raised dark `#1F1F1F` computes to `#25273A`; selected text `#8FA6FF` on it is `6.34:1`. Brand-text tint on the neutral dark canvas/surface/raised/high backgrounds is respectively `8.33:1`, `7.81:1`, `7.12:1` and `6.28:1`.

Dark semantic contrast after neutralization: verified green `#4ADE80` on raised `#1F1F1F` is `9.46:1` (and on surface `#161616` is `10.38:1`); amber warning text `#FFD166` on warning background `#3B2C16` is `9.35:1`; candidate amber text `#FFD166` on its dark amber treatment `#3B2C16` is `9.35:1`; error red `#F87171` on raised `#1F1F1F` is `5.96:1` and on high `#292929` is `5.26:1`. Muted informational text `#C2C2C2` is `10.84:1` on canvas, `10.16:1` on surface, `9.25:1` on raised and `8.17:1` on high surface. These are colour-token changes only; the quantity-row mobile clearance correction remains in `workbench-v3.css`.

## P11 — results experience (app-clean)

- Results are mode-owned: `state.modeResults.browser` and `state.modeResults.social` each retain the last generated record set, skipped warnings, duplicate count, active filter and expanded-list preference for the current page session. `state.dataset` remains the active-mode working reference so existing editing, copying, saving and rendering paths remain compatible. Switching modes snapshots the outgoing set and restores only the incoming mode's set; an ungenerated mode shows its own empty state. The results context label follows `state.resultsDisplayMode`, i.e. the batch currently displayed. The normal load-time generation still creates the initial batch in the persisted mode.
- P11 is a results presentation/state-ownership change only. `generateUaBatch()` and its eligibility, capacity, allocation, version resolution, status and counting rules are unchanged.
- On phones, Copy all occupies a full row above the format/Download row. The injected action bar suppresses its Copy all control while the results heading (which owns the in-flow Copy all action) intersects the viewport. Generate's existing visibility rule is unchanged.
- Result textareas auto-size to their full content on render and edit; resize handles are removed. Metadata wraps at whitespace boundaries and does not split a token. The phone summary is a compact one-row set of equal-width count cells.


## P11.1 — Explicit generation (2026-12-06)

A fresh page load does not generate a User-Agent batch. After catalog initialization, the application restores the persisted Browser or Social Media mode, initializes that mode's result dataset as empty, resets its result filter and warning counters, renders the mode-specific empty state, and sets the generation status to `Ready — Generate is available.` with state `idle`. The Generate button and sticky-bar Generate action are the only paths that create a batch. Per-mode result ownership and within-session restoration remain unchanged.


## P12 — Production finish (2026-12-06)

- Generation blocking status is a single concise human sentence; skipped apps are represented as one compact `App — no completable format for Platform.` line each. Internal candidate-probe errors are not exposed in the interface.
- Distribution choices use a symmetric 2×2 grid so each label and description has sufficient width in the desktop configuration column and on phones.
- Saved sets are placed after the results card; when no sets exist, the utility collapses to a 46px desktop / 44px phone bar.
- Configuration cards and the Generate panel share a consistent 16px desktop / 14px phone padding, border and radius treatment.
- Generation eligibility, accounting, candidate policy, output construction and catalog data are unchanged.


## P13.1 — JellyKit-inspired token foundation (2026-12-06)

P13.1 is a theme/token and font-loading stage only. The existing DOM, shell structure, navigation, layout, generation pipeline, state ownership, picker markup, and result rendering are intentionally unchanged. Later P13 stages apply the app-shell and component treatments.

### Canonical palette

The canonical primitives live in `design-tokens.css`; existing `--nx-*` aliases remain available so the P12 component styles continue to resolve while ownership migrates stage by stage.

| Role | Light | Dark |
|---|---|---|
| Canvas / paper | `#F7F5F0` | `#161513` |
| Surface | `#FFFFFF` | `#1E1D1B` |
| Raised / surface-2 | `#EFEBE3` | `#2A2723` |
| Field | `#FFFFFF` | `#161513` |
| Primary text | `#2A2723` | `#F7F5F0` |
| Muted text | `#4D4943` | `#EFEBE3` |
| Subtle text | `#6E6A62` | `#A9B5EF` |
| Accent / focus | `#3554F5` | `#A9B5EF` |
| Accent foreground | `#FFFFFF` | `#161513` |
| NEXORA logo tile | `#535EFD` | `#535EFD` |

Edges use ink-derived 8%, 14%, and 23% mixes. The palette is flat: no gradients or glows. Radii are 6px small, 10px control/base, 14px card/panel, and 999px pill. Elevation tokens are 0 1px 2px at 8%, 0 4px 14px at 8%, and 0 12px 28px at 12%.

### Action and selection roles

- Primary-action tokens are near-black `#1C1917` with white `#FFFFFF` text and a restrained yellow `#FACC15` lower edge.
- Secondary-action tokens use the theme surface, hairline edge, and ink text.
- Selected segmented controls use the ink treatment (`#1C1917` / white); accent blue remains for links, focus, and accent-level interaction affordances.
- `#FDE68A` and `#FACC15` are the restrained highlighter family.
- The NEXORA ghost remains on its own `#535EFD` brand tile; this mark blue is distinct from the JellyKit interaction accent.

P13.1 applies the ink/yellow primary treatment to the existing Generate and Copy all controls (including the injected phone actions), and the ink-selected treatment to the existing Browser/Social segmented switch. This is a CSS/token-layer application only; it does not restructure or rewire components. Secondary, card-hover, eyebrow, and final component treatments are refined in later stages.

### Status semantics

| Meaning | Light | Dark |
|---|---|---|
| Verified text | `#12804A` | `#AEE3C6` |
| Verified background | `#FFFFFF` | `#1E1D1B` |
| Candidate text | `#6B4E00` | `#F6DC84` |
| Candidate background | `#F6DC84` | `#3A321F` |
| Browser profile | neutral `#4D4943` | neutral `#EFEBE3` |
| Warning text | `#6B4E00` | `#F6DC84` |
| Warning background | `#FFF3D6` | `#3A321F` |
| Danger text | `#D4291B` | `#F3B1A8` |

The semantic success family is mint, candidate/warning is warm yellow/amber, browser-profile is neutral, and danger is coral/red. Semantic colours do not inherit the interaction accent.

### Typography

The workbench loads Inter weights 400–800 for interface text and JetBrains Mono weights 400–700 for UA/code surfaces. Existing UA editor/result-string surfaces use the mono token. The mono eyebrow hierarchy and final component typography are applied in later P13 stages.

### P13.1 scope and protected behaviour

Changed files: `design-tokens.css`, `index.html`, and this document. `index.html` adds the Inter/JetBrains Mono font stylesheet and updates the design-token cache key. No DOM structure or JavaScript changes are made. All JSON data, all 48 SVGs, `engine.js`, `config.js`, picker logic, saved sets, mode-owned result state, blocked/partial routing, and P12 generation behaviour remain untouched.
