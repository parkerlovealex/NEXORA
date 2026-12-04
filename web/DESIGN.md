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
