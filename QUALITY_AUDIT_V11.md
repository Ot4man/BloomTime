# BloomTime V11 quality audit

## Scope and initial findings

Audited the Angular application, Spring Boot API, Flyway migrations, asset references, and the existing test suites on `bloomtime-v11-release`. The worktree was clean at the start. The initial Angular suite had 100 passing tests; the backend suite had 29 passing tests and nine opt-in PostgreSQL tests skipped. The backend emitted Mockito dynamic-agent and generated Spring Security password warnings. No V1–V12 migration was changed.

The Angular API client uses `fetch`, so there is no Angular HTTP interceptor to modify. Routes are lazy loaded. Existing economy writes already use transactions, user-row locking, idempotency keys, and ownership checks. Garden updates already use revision checks. Those controls were retained.

## Confirmed issues and changes

| Finding | Change |
| --- | --- |
| A stalled response body could leave the API client waiting after headers arrived. | Kept the abort timeout active through body parsing; malformed successful JSON now produces a safe API error. Added tests. |
| Security-filter errors had a different shape from controller errors. | Added one JSON writer for security and controller error contracts, with timestamp, status, code, message, and path. Added 401, 403, 400 validation, 503 database availability, and safe 500 handling. |
| A database outage during JWT authentication occurred before MVC exception handling. | Return a safe 503 response from the filter without leaking database details. |
| Day and night garden images were preloaded through separate caches. | Consolidated preload/decode caching in `GardenBackgroundService`, with retry after a failed load. |
| Two unused npm packages and three unused image files remained. | Removed `@google/genai`, `motion`, and the three confirmed unreferenced images. |
| Example environment settings described obsolete frontend configuration and allowed schema updates. | Removed the stale root example and updated the backend example to `JPA_DDL_AUTO=validate` and the current local origins. |
| Spring Boot printed a generated default password despite custom JWT security. | Excluded the unused user-details auto-configuration. |

The error DTO adds `code` and `path` without removing the previous fields. Validation messages remain user-facing; unexpected and database errors use generic messages. Unexpected errors log the exception type, method, and route pattern without logging request bodies or secrets. No automatic retry was added for purchases, exchanges, or other mutations.

## Asset inventory

Before: **22 files, 12,201,762 bytes**. After: **19 files, 11,275,706 bytes**. Saved: **926,056 bytes**. Removed:

- `public/assets/backgrounds/koi-pond-bridge.jpg` (86,268 bytes)
- `public/assets/backgrounds/mountain-sunset.jpg` (20,838 bytes)
- `public/assets/campus/youcode-campus-storybook-empty.jpg` (818,950 bytes)

No images were recompressed. Both supplied night gardens, the original light gardens, active YouCode artwork, avatar images, timer audio, and all six inline animal SVG species remain. Dynamic asset references were checked before deletion.

## Database, performance, and security review

The focus reward, XP exchange, purchase, placement, and garden paths retain their existing transaction and concurrency behavior. The isolated PostgreSQL tests cover Flyway migrations and existing economy and garden behavior. No schema or historical migration change was needed. Backend errors now separate database availability failures from general 500 errors. The garden image cache avoids repeat decoding, and unused dependencies reduce the install and bundle surface. No new library or API request was introduced.

Authentication, ownership validation, CORS, and cookie handling were reviewed without weakening their rules. No credentials were added to tracked files. A package vulnerability audit was attempted but the npm security endpoint was unavailable in this environment; it remains unverified.

## Validation

| Check | Result |
| --- | --- |
| Angular unit tests | 103 passed, 13 files |
| Angular lint | Passed |
| Angular production build | Passed; initial browser bundle 385.73 kB raw / 100.92 kB estimated transfer |
| Backend Maven package and tests | Passed: 40 tests, zero failures, zero errors, zero skips; package produced |
| PostgreSQL/Flyway opt-in tests | Passed: nine tests against disposable PostgreSQL 17, including migrations through V12 |
| `git diff --check` | Passed |
| `npm audit --omit=dev --audit-level=high` | Unable to complete: npm security endpoint request failed |

PostgreSQL tests use a disposable `postgres:17` container with isolated test schemas. The existing local database and production Neon were not used.

## Remaining risks and optional improvements

- `iso-garden-world.ts` is large and would benefit from a focused future component split. The present change only removes duplicate background preload state.
- Mockito still warns about dynamic agent attachment on Java 21. A build configuration update should be planned before moving to a JDK that disables it.
- Frontend error presentation still depends on each page's existing message UI. The shared API client normalizes errors, but a common notification component could improve consistency after a separate UX review.
- Dependency vulnerability status needs a successful audit against the npm security service.
- Browser level regression checks with authenticated fixtures across all pages and timer audio are a separate release-validation step; unit and integration suites do not prove every visual or audio path.
