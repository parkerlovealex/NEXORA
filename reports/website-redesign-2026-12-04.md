# NEXORA User-Agent Studio — Redesign Notes

## What changed
- Rebuilt the generator into a compact app-style workspace: configuration on the left and generated output on the right.
- Added a premium dark theme with a persistent light/dark toggle.
- Added Linux desktop profiles alongside Android, iOS, Windows, and macOS.
- Added Linux browser generation for Chrome, Firefox, Edge, and Opera.
- Added direct editing of generated User-Agent strings before copying or exporting.
- Added Linux result filtering and counts.
- Expanded smartphone-brand icon mapping for Samsung, Google Pixel, Xiaomi, OnePlus, Nothing, Realme, Oppo, Vivo, Motorola, Infinix, Tecno, Honor, and others.
- Preserved the existing device catalog, app templates, saved batches, exports, admin views, and legacy generator.

## Linux User-Agent behavior
- Chromium-family Linux strings use the standard generic `X11; Linux x86_64` platform token.
- Firefox uses the Ubuntu token when Ubuntu is selected; other Linux flavors use the generic Linux token.
- The selected Linux distribution is retained in generated metadata. The generator does not invent a distro token where standard browser User-Agent strings do not expose one.
- Linux browser version choices reuse the shared stable desktop release entries already included in the project catalog; the original project did not contain a separate Linux-specific browser release feed.

## Deployment
Replace the existing website's `web/` directory with the `web/` directory in this archive. The existing `config.js` API configuration is preserved. No backend/API changes are required for the front-end redesign.
