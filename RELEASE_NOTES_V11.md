# BloomTime V11 — Timer completion sound

Based on V10 commit `7015e7f`, in branch `bloomtime-v11-release` and a separate worktree at `.angular/bloomtime-v11-release`.

## Architecture and changes

- The existing root `GardenStore` owns the 250 ms timer tick, server clock offset, restored sessions, completion retries and server-confirmed state changes. Focus and garden timer components share this store. V10 has no break-session model or break countdown.
- Added a root `TimerSoundService`. A short birdsong phrase uses softly enveloped, rising sine chirps through Web Audio. No audio files, dependencies, API requests or migrations were added.
- Confirmed running-to-completed transitions trigger the birdsong, including synchronization after returning to the app. Historical completed sessions do not trigger sounds. Session/user identities prevent duplicate playback within the running application. Pause, reset and cancel operations remain silent, including conflict recovery.
- Added a global, dismissible status message: “Great work! Time to take a break.” It remains available while navigating and overlays the garden without resizing its viewport.
- Added globally available “Timer sound” controls with an enable checkbox, volume slider and preview. Sound defaults to enabled at 50%. Preferences persist under `bloomtime.sound.v1` in localStorage. Invalid or blocked storage falls back safely.
- User pointer/keyboard interactions, start/resume and preview attempt to unlock the audio context. Unsupported or blocked playback shows guidance in sound settings. Completion sounds are never queued for a later interaction; muted or blocked completions are consumed without stale replay.
- Existing timer math, backend completion requests, retry timing, rewards, XP, authentication and garden logic remain in place. SSR avoids browser audio and storage access.

## Verification

- `npm test -- --watch=false`: all 80 tests across 10 files pass.
- `npm run lint`: passes.
- `npm run build -- --configuration production`: passes; initial browser bundle 370.40 kB, below the existing 500 kB warning budget.
- Added tests for completion confirmation/retries, duplicate prevention, navigation, historical restoration, silent controls and server conflicts, preferences, UI controls, previews, volume, autoplay rejection/recovery, missing Web Audio, storage failures, SSR and listener cleanup.
- Build/test subprocesses required execution outside the filesystem sandbox after esbuild received access-denied errors under the sandbox.

## Limitations and manual checks

- No break completion chime is wired because V10 has no break timer. No new break-timer feature was introduced.
- Browser autoplay policy, system mute, device audio routing and background tab suspension remain browser/device constraints. If completion occurs before audio is unlocked, the visible message remains and that sound is skipped. When a tab is suspended, completion can be delayed until execution resumes and server confirmation succeeds.
- Deduplication covers one running application across client-side route changes. Multiple open tabs can each notify for the same session; this release does not coordinate audio ownership between tabs. Closing the page prevents playback.
- Automated audio tests use a mocked AudioContext. Audible tone quality and autoplay behavior on desktop Safari/Chrome/Firefox and iOS/Android require manual listening/device checks. Start a short focus session, navigate to another page, confirm one birdsong and the message, then repeat while muted and after pausing/resetting/cancelling. Test Preview and persisted volume after reload.
- This initial timer-sound stage included no backend change. The original worktree and V10 branch were preserved. Subsequent global theme work is documented in [THEME_NOTES_V11.md](THEME_NOTES_V11.md).

The final birdsong repetition, night garden, error-handling and cleanup work is documented in [FINAL_REPORT_V11.md](FINAL_REPORT_V11.md). Its validation results supersede the counts above.
