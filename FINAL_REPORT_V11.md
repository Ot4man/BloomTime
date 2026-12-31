# BloomTime V11 final improvement report

## Changes

- Kept the existing user-edited birdsong phrase and play it three times on a server-confirmed focus completion. Each phrase lasts about 1.1 seconds and starts 2.1 seconds after the previous start, leaving about a one-second pause. The root sound service owns the sequence across route changes, deduplicates by user and session, respects volume, and cancels pending repeats when sound is disabled or the service is destroyed. Preview remains a single phrase. Timer completion, XP, and coin logic are unchanged.
- Added the supplied `personal-night.jpeg` and `youcode-night.jpeg` to the garden assets. The former is used for personal and user-created gardens; the latter is used only for the official YouCode campus. Light uses the existing daytime images, and System follows the resolved theme. Night images are decoded and cached before use. The garden loader prepares the selected image before revealing a garden. A failed night decode falls back to the corresponding daytime image. Generation guards prevent stale asynchronous theme results from replacing newer ones.
- Kept the existing 1376 × 768 world stage, terrain, isometric grid, items, animal positions, and day artwork unchanged. Desktop screenshots of both maps in Light and Dark show the buildings, fences, paths, and lawn in the same locations. No garden coordinates or migrations changed.
- Centralized network and timeout handling in the existing fetch-based `BloomtimeApiService` (the app has no HTTP interceptor). Requests time out after 20 seconds and expose friendly network, authorization, conflict, and server messages. Non-JSON server responses are not shown to users. No automatic retry was added to purchases, XP exchanges, or other mutations; their existing retry actions and idempotency keys remain intact.
- Extended the existing Spring `@RestControllerAdvice` to return a safe 409 response for database integrity violations. Unexpected errors and constraint rejections are logged without exception messages, SQL, or stack traces in API responses. The existing structured error fields and domain-exception status mapping remain compatible with Angular.
- Updated the local production browser fixture's JPEG MIME type and garden assertions, including rapid theme switches without additional API requests.

## File and asset audit

- Removed `public/assets/gardens/personal.png` (2,847,364 bytes) and `public/assets/gardens/youcode.png` (2,833,880 bytes). A full source/config/test search found no static or constructed path references. The active day images are `personal-cottage.png` and `youcode-lawn.png`.
- Added 4,808,840 bytes of user-provided night JPEGs. Net tracked garden asset size falls by **872,404 bytes**. These images are loaded only for a dark garden; there are no new packages, polling loops, or API requests.
- Reviewed the main Angular services, garden rendering, Spring exception handling, migrations, and tracked assets. Other components, CSS, dependencies, and deployment files were retained where use or safe removal could not be proven. No build artifacts were added to source control.

## Validation

- Angular: 100 tests pass across 13 files; lint passes; production build passes. The browser bundle starts at about 386 kB raw and 101 kB estimated transfer, below the configured warning budget.
- Backend: Maven `package` passes, including 27 focus tests and 2 new exception-handler tests. The executable 58.4 MB JAR contains the Spring Boot launcher and BloomTime entry point in its manifest.
- Production browser fixture: 28 desktop route/theme combinations and 12 mobile views at 390 and 320 px pass; garden paths, modals, notifications, loading, persisted preference, live System changes, overflow, and runtime exceptions were checked. Personal and official garden day/night screenshots were visually compared.
- `git diff --check` passes. No migration, backend API contract, deployment configuration, or production database was changed.

## Limits and manual release checks

- The 9 opt-in Flyway migration tests require an isolated local PostgreSQL server on `127.0.0.1:55432`; it was unavailable, so Maven skipped them. The packaged JAR was inspected but not started against a database because valid local database credentials were unavailable. A release should run these tests and a JAR smoke test against disposable PostgreSQL before deployment.
- Browser audio tests use a mocked AudioContext. On target devices, listen to a short focus completion while changing pages, confirm three non-overlapping birdsong phrases and one reward/message, then repeat muted and after pause/reset/cancel. Verify the one-phrase preview, volume, autoplay guidance, and persistence after reload. Multiple tabs can each notify for the same session.
- On a real account, check planted objects and animals against paths and lawn in both garden images; exercise personal, user-created public/private, and official YouCode gardens. Also verify shop, inventory, exchange, profile, admin, and auth operations with a running backend, including network and timeout errors.
- Existing V10 has no break timer, so there is no break-completion sound. Browser background suspension may delay completion until the tab resumes. Night-image failure uses daytime artwork. The release is **not yet fully production-verified** until PostgreSQL migration, JAR startup, device audio, and live-account checks pass.

No push, merge, deployment, production infrastructure, or production Neon change was performed.
