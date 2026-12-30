# BloomTime V11 — Global themes

Continues from timer-sound commit `cf3bbdb` in the existing `bloomtime-v11-release` worktree.

## Architecture and implementation

The application uses standalone Angular components, lazy routes, Tailwind 4 utilities and shared storybook panel/card/button styles. Many page templates and the profile/admin component styles previously embedded literal UI colors. Garden artwork is provided separately through image assets, SVG components and environmental effects. The root GardenStore and TimerSoundService continue to own timer state and sound independently of themes.

- Added a root `ThemeService` with readonly signals for preference and resolved appearance. Choices are Light, Dark and System; System is the default. Explicit choices persist under `bloomtime.theme.v1` in localStorage. Device appearance changes update System mode immediately; storage events synchronize other tabs. Invalid or blocked storage falls back safely. Media and storage listeners are removed on destruction; SSR avoids browser-only APIs.
- Added an early script in the document head to apply the stored/system appearance and native `color-scheme` before styles and body paint. This prevents a light first paint when Dark is selected.
- Added `src/theme.css` with centralized CSS design tokens and Tailwind color aliases. The original Light color values are retained. Dark uses forest/charcoal surfaces, warm pale text, soft sage accents, muted rose errors and distinct elevation/border tokens. Foreground, filled controls, overlays and surfaces use separate semantic roles.
- Replaced UI color literals across landing, focus, statistics/history, flowers/collection, personal/shared garden panels and settings, shop/inventory, XP exchange, profile/settings, admin, auth, dialogs, notifications and loading states. Shared styles consume the same tokens; no page-specific Dark stylesheet copies were added.
- Added a reusable three-option selector in the existing global settings, account settings dialog and garden settings popover. Added a labeled quick toggle to the standard header and garden toolbar. The quick toggle chooses the opposite resolved appearance as an explicit preference; System remains available through the selector.
- Adjusted navigation breakpoints and compact-screen account actions to accommodate the quick toggle. Account actions remain in the mobile menu. Global settings scroll in short viewports and move above the garden toolbar on small screens.
- Added focus-visible outlines and semantic colors for native fields, placeholder text and modal backdrops. Preserved exact Light flower-card tints while supplying readable Dark card surfaces.

No dependencies, product API requests, backend changes or migrations were added. Timer accuracy, XP/reward logic and timer-sound implementation were not modified. Garden image files, SVG artwork and environmental effects remain unchanged; garden night mode is intentionally excluded.

## Validation

- `npm test -- --watch=false`: **95 tests pass across 12 files**, including all timer/audio and existing account/garden tests.
- `npm run lint`: passes.
- `npm run build -- --configuration production`: passes. Initial browser bundle **384.15 kB** (about 100.44 kB estimated transfer), below the existing 500 kB warning budget.
- `node scripts/check-theme.cjs`: six prepaint scenarios pass, including stored choices, System, invalid values and blocked storage. **56 Dark text/surface pairs** meet the WCAG AA 4.5:1 normal-text threshold.
- `node scripts/verify-theme-browser.cjs`: production build exercised in headless Microsoft Edge using a localhost fixture server. Captured 28 desktop page/theme combinations, 12 mobile views at 390/320 px, settings, dialogs, notification and loading states. Checked live System changes, persisted reload, absence of theme-triggered API calls, runtime exceptions and horizontal page overflow. Screenshots and JSON evidence are in ignored `tmp/theme-visual/`.
- Visually inspected Light and Dark focus, profile/settings, shop/exchange, admin dialog, flower selection, garden overlays, authentication and mobile layouts. Artwork stays in its original daylight palette.
- Added service tests for preference validation, persistence, system changes, explicit overrides, cross-tab synchronization, blocked storage, missing matchMedia, SSR and listener cleanup. Added accessible control and navigation/sound preservation tests. Existing broad avatar/preview button selectors were narrowed to their intended controls after introducing Appearance fieldsets.

Build/test subprocesses and the hidden browser required execution outside the filesystem sandbox, as with the timer-sound validation. No deployment, push or merge was performed. V10 and the original worktree remain untouched.

## Remaining limits

- Visual verification used Edge/Chromium with local fixture data; Safari, Firefox, physical mobile devices and live backend data were not exercised. The contrast checks cover semantic Dark text/surface pairs, not a complete accessibility certification of every dynamic image or state. The existing Light palette is preserved.
- Garden scenes deliberately remain daytime artwork in both themes. Dynamic night lighting or image variants are not included.
- When localStorage is blocked, preference changes work for the current visit but cannot persist. A future strict Content Security Policy must allow the head prepaint script through its nonce/hash policy to retain flash prevention.
- Existing timer-sound limitations still apply; see [RELEASE_NOTES_V11.md](RELEASE_NOTES_V11.md).
