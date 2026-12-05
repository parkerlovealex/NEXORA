# NEXORA Atelier redesign

## Product and audience
NEXORA is a browser-compatibility and User-Agent fixture generator for developers and QA testers. The main job is to configure realistic platform/device/browser combinations, inspect and edit the generated strings, then copy or export them.

## Design direction
The interface is treated as a precision browser-testing instrument rather than a generic SaaS dashboard.

### Core tokens
- Deep ink: `#101C27` — primary application canvas
- Raised slate: `#1C2B38` — grouped controls and secondary surfaces
- Porcelain: `#E9F0EF` — light-theme text and canvas reference
- Signal teal: `#78B7A7` — catalog health and positive status only
- Copper: `#D98B65` — primary interaction and selected state
- Type: Manrope for interface copy; IBM Plex Mono for User-Agent strings and numeric data

### Layout
- Wide screens (1280px and above): fixed-height two-pane workspace; configuration on the left, generated output and editing on the right.
- The configuration and output panes scroll independently only when their contents exceed the available viewport. The page itself does not scroll in the generator view.
- Tablet and phone: retain the accessible step navigator and focus one configuration group at a time, with results as a dedicated step.
- Admin and catalog screens remain available and share the new visual tokens.

## Review and revisions
The initial plan used both teal and copper as prominent accents. That was narrowed before implementation: copper is the only primary interaction accent; teal is reserved for status and catalog health. This prevents competing highlights and gives the interface a more specific identity than a generic dark dashboard.

## Preserved behavior
- Original device catalog and desktop browser catalog
- Android, iOS, Windows, macOS and Linux generation paths
- Existing browser selection and version metadata
- Device distribution and exact device selection
- App User-Agent templates and app selection
- Editable generated User-Agent textareas and restore-original controls
- Individual copy, copy-all, TXT/JSON/CSV export and saved batches
- Existing API health, administrator authentication, catalog editing, review, automation and audit views

## Icon coverage
Existing Simple Icons integration is retained and expanded with platform aliases for macOS/iOS and Linux distributions. The device catalog's current manufacturers are mapped: Apple, Google Pixel, Honor, Infinix, Motorola, Nothing, OnePlus, Oppo, Realme, Samsung, Tecno, Vivo and Xiaomi. Browser icon mappings include Chrome, Firefox, Edge, Opera, Safari, Brave, Vivaldi, DuckDuckGo, Samsung Internet and Tor Browser. Only browsers supported by the current generator are offered as selectable generation choices; icon coverage does not imply a new UA template.

## Accessibility and motion
- Visible keyboard focus
- Native controls and labels retained
- Responsive layouts
- Reduced-motion preference respected
- Result textareas remain editable and copy actions continue to use the edited value
