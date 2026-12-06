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

This section supersedes the earlier Polar Signal colour and component guidance above for the current generator workbench. The NEXORA ghost mark, Atelier visual character, dark/light theme geometry, and copper primary action remain the product identity.

## Token source and ownership

`design-tokens.css` is the canonical token source. It is loaded after `atelier.css` and before `workbench-v3.css` in `index.html`. New and migrated component rules must consume the `--nexora-*` design tokens. The existing `--nx-*` variables are compatibility aliases to those canonical tokens; they must not become a second independent palette. Legacy stylesheets remain in place during the staged migration and are not considered canonical token sources.

Theme switching continues to use `body.theme-light`. Both themes use identical spacing, typography, radius, elevation, and motion geometry. Only colour values change. Copper is the sole primary action/selection accent; success, warning, error, verified, candidate, and pending colours are semantic status colours, not competing brand accents.

## Canonical colour roles

| Role | Dark | Light | Use |
|---|---|---|---|
| Canvas | `#101c27` | `#e9f0ef` | Application background |
| Surface | `#172532` | `#f7faf8` | Main cards and work areas |
| Raised surface | `#1c2b38` | `#e1ebe8` | Nested cards and controls |
| High surface | `#223542` | `#d5e2de` | Selected/raised sub-surfaces |
| Border | `#304452` | `#cbd8d4` | Component boundaries |
| Primary text | `#e9f0ef` | `#172932` | Headings and essential content |
| Muted text | `#a3b6b8` | `#526a70` | Supporting content |
| Copper | `#d98b65` | `#a95635` | Primary actions, selection and focus |
| Verified | `#8fa6bc` | `#647d92` | Verified provenance |
| Candidate | `#d98b65` | `#a95635` | Unverified candidate provenance |
| Pending | `#87939d` | `#78858b` | Unavailable/pending state |
| Success | `#78b7a7` | `#287d70` | Successful completion |
| Warning | `#e5bc79` | `#8b641e` | Non-blocking warning |
| Danger | `#ed8e86` | `#b84e4b` | Blocking error |

Status must never be communicated by colour alone. Keep the visible text labels `Verified`, `Unverified candidate`, and `Pending` wherever provenance or availability is relevant.

## Type scale

UI type uses Manrope with IBM Plex Sans/system fallbacks. User-Agent strings, build identifiers, and version pairs use IBM Plex Mono with system monospace fallbacks. Canonical sizes are 12, 13, 14, 16, 18, 22, 28, and 32px. Body copy targets 14px; compact metadata may use 12px where it remains legible. Use 1.2 tight, 1.5 normal, and 1.65 relaxed line-height tokens.

## Spacing, shape and elevation

Spacing uses a 4px base scale: 4, 8, 12, 16, 20, 24, 32, 40, and 48px. Control, card, panel and dialog radii are 8, 10, 12 and 16px respectively; compact controls may use 6px and pill controls use 999px. Elevation is restrained: none for flat surfaces, then 1px/2px, 6px/18px, and 14px/34px shadow levels. Borders and surface contrast should establish hierarchy before shadows.

## Motion and focus

Standard state feedback is 120–180ms; surface transitions are 240ms. Use the standard or emphasized easing tokens for entrances and state changes, and exit easing for dismissals. No looping or decorative motion. `prefers-reduced-motion: reduce` sets motion duration tokens to zero. Keyboard focus uses a 2px copper outline with a 3px offset and must remain visible in both themes.

## Component state specifications

| Component | Default | Hover / focus | Selected / active | Disabled / feedback |
|---|---|---|---|---|
| Primary button — Generate, Copy all | Copper fill, high-contrast text, 48px action height | Slightly stronger copper; visible focus outline | Pressed state with no layout shift | Disabled uses muted surface/text and remains readable; success uses adjacent toast/live feedback |
| Secondary button — per-result Copy, Download | Raised surface, visible border, primary text; minimum 44px touch target on phone | Copper border/text emphasis | Brief copied confirmation, then returns to normal | Disabled is visibly unavailable, not merely low opacity |
| Result card | Surface background, border, 12px internal rhythm, clear title/metadata/string hierarchy | Border may strengthen | Focus/selection does not obscure copy action | Candidate provenance stays explicit; long strings wrap safely |
| Configuration card | Surface background, border, consistent 16px padding token | No decorative lift required | Selected sub-options use copper border and restrained copper tint | Errors/warnings appear adjacent to the relevant control |
| Inputs and steppers | Raised surface, border, readable value, 40px standard / 44px touch height | Border strengthens | Focus uses copper outline; active stepper gives immediate feedback | Disabled state retains readable label and value |
| Browser / Social mode switch | Two equal, clearly named choices | Surface/border emphasis | Copper fill or copper-tinted selected surface; semantic pressed state | Never communicate mode only by colour |
| Per-app Android / iOS toggles | Explicit OS labels and equal hit areas | Copper border emphasis | Copper selected treatment with visible label and pressed state | Unsupported OS/app combination is disabled with an explanation |
| Status badges | Compact text badge with semantic colour and text | No hover-only meaning | Verified / Unverified candidate / Pending remain distinct | Pending is readable while non-interactive |
| Warnings | Inline surface with warning border, readable heading and named affected app/platform | No motion required | Persistent while the condition remains | Blocking capacity errors must be distinguishable from non-blocking preview-only notices |
| Focus state | Not hidden by overflow or sticky elements | N/A | 2px copper outline, 3px offset | Must pass both themes and keyboard navigation |

## P8 migration rule

P8 stages migrate one component group at a time. Existing stylesheets are not deleted or rewritten wholesale. A legacy declaration is retired only after the replacement is verified at 393px phone and 1440px desktop, in dark and light themes, plus the relevant functional and admin regression checks. The legacy generator remains isolated. Data files, SVG assets, `engine.js`, and `config.js` are protected from visual-stage changes.

## P8.2 — Structural layout redesign

The generator workspace now uses a results-led two-column desktop composition: a narrower, single-column configuration rail and a wider results surface. At phone and tablet widths the same content becomes one vertical document flow, with configuration first and results second. The document is the only workspace scroll owner at every width; the configuration column, results column, and result list do not create nested scroll regions.

The results heading is the post-generation navigation target. The Edit setup action returns the user to configuration without clearing the current generated dataset. App format/version previews remain available in a closed-by-default native disclosure, rather than occupying the default drawer flow.

On phone widths, the injected `workbench-v3.js` action bar is the sole sticky Generate / Copy all bar. The in-flow Generate bar and in-flow Copy all button are hidden at phone widths to avoid duplicate primary actions; Download remains in the results export area. On desktop the injected bar is hidden and the normal in-flow Generate and export controls remain available.

Social-mode result metrics omit Windows, macOS, and Linux because those platforms are not part of the Social Media generation mode. This is presentation-only and does not change generated records.

P8.2 changes only layout, disclosure presentation, navigation scroll targeting, and cache versions. It does not change generator algorithms, selection state, version resolution, candidate policy, catalog contents, or export formats.

## P8.3 — Configuration UX

Configuration sections use a compact, consistent card rhythm and explicit section hierarchy. Platform quantities, device coverage, browser choices, and Social Media app controls remain grouped by their existing functional boundaries. Advanced browser options remain behind the existing native disclosure. Social mode presents only Android/iOS quantities, mobile device coverage, the app drawer, and the two per-OS app-version panels; browser controls and desktop-only controls are removed from display. Browser mode hides the Social Media drawer. Hidden mode-specific controls use `display:none`, so they are not keyboard-focusable. No application state, version resolver, generation, candidate policy, or catalog logic is changed in P8.3.


## P8.6 — Warning, empty-state and feedback rules

### Warning hierarchy
- **BLOCKING** means generation did not run. The persistent Generate status region is the primary explanation; the existing validation/capacity warning may remain as the contextual detail. Do not repeat the same sentence in a toast.
- **SKIPPED** means generation ran but a requested item was omitted. Show compact, one-line-per-item entries in the batch warning list, each labelled `SKIPPED`; include the skipped-item count in the result subtitle. This includes a platform with no selected social apps when another platform produced output.
- **INFO** is transient toast feedback only. It is not persistent page furniture.

### Empty states and action feedback
- A filter with no matching rows says so and provides a one-tap return to All.
- An empty Saved sets area explains that saving stores the current batch on this device for later reopening.
- Download feedback names the format, file and record count. Copy failures explain that clipboard access was denied/unavailable, select a User-Agent for manual copying where possible, and point to Download as a fallback.
- Do not repeat skipped-item detail in a success toast when it is already present in the persistent SKIPPED list.

## Standing scroll-ownership rule (P8.2, reaffirmed P8.6)
The **document owns scrolling** throughout the public workbench at desktop and phone widths. Configuration, results, and the results list must expand in normal document flow; no workbench pane should become an independent vertical scroll container. The top bar may remain sticky and the phone action bar fixed, but neither changes scroll ownership. Admin views are separate: their scroll behaviour is not governed by this workbench rule and must be audited independently before changing it.

### Known CSS scroll-rule contradictions retained for separate ruling
The following legacy declarations remain in `workbench-v3.css`; P8.6 does not silently alter their behaviour:
1. Initial shell rules set `body`, `.app-shell`, `.main-column`, `.content`, `#view-generator`, and `.ua-workspace` to hidden/contained overflow. Later P8.2 rules override them for the public workbench. They remain legacy cascade declarations, not the effective workbench scroll owner.
2. Initial `.ua-config-column { overflow:auto }` remains in the opening shell block; the later P8.2 `.ua-config-column { overflow:visible !important }` supersedes it.
3. Initial `.ua-results-column .ua-results-list { overflow:auto }` likewise remains in the opening shell block; P8.2 later sets it to visible.
4. `.ua-results-column .ua-result-string { max-height:120px; overflow:auto }` is a legacy declaration in the earlier P8.2 block. The later P8.4 result-editor rule overrides it with `max-height:none` and `overflow:hidden`; it is not an effective inner scroller in the current cascade. Both declarations remain visible in source and are left for the planned stylesheet consolidation rather than deleted here.
5. The admin pages share global styles and have separate layouts; their scroll ownership is explicitly outside this workbench rule and is not changed here.
