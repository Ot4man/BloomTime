# BloomTime production deployment audit

26 December 2026 · GitHub main at 7b79a6d80fb2bfa0a299871ee82dc713c1736dc0

## Production incident

Rimbra rejects the production origin before authentication. The direct backend accepted the application's localhost fallback and rejected the exact production domain on the same public health endpoint. This establishes an effective configuration mismatch. The dashboard value, deployed revision and runtime environment remain unverified. A missing runtime variable, incorrect service scope or stale deployment could explain the mismatch.

Anonymous HTTP probes used https://bloomtime-backend.rimbra.live and https://bloom-time-pi.vercel.app. Both returned the following results for requests carrying `Origin: https://bloom-time-pi.vercel.app`.

| Request | Direct | Vercel |
| --- | --- | --- |
| GET /api/health, /api/flowers, /api/auth/me | 403 | 403 |
| OPTIONS /api/auth/register | 403 | 403 |
| POST /api/auth/register and /api/auth/login with empty JSON | 403 | 403 |
| POST and DELETE /api/auth/browser-session with X-BloomTime-Session set to 1 | 403 | 403 |

The body was `Invalid CORS request`. Both hosts returned `Content-Type: text/plain; charset=utf-8`, `Vary: Origin, Access-Control-Request-Method, Access-Control-Request-Headers` and `Cache-Control: no-cache, no-store, max-age=0, must-revalidate`. Allow-Origin and Allow-Credentials were absent. Vercel reported a cache miss.

Without Origin, health returned 200 on both hosts. Direct flowers returned 200 and anonymous profile returned 401. With `Origin: http://localhost:5173`, Rimbra returned 200 for health and registration preflight, echoed that origin and allowed credentials. The preflight accepted Content-Type, Authorization and X-BloomTime-Session with GET, POST, PUT, PATCH, DELETE and OPTIONS. Empty login reached validation (400) and restoration without a cookie returned 401. Subsequent proxy control requests encountered connection errors.

The proxy results show that changing Origin affects the response. Exact upstream headers require request tracing. No preview hostname was needed to reproduce the failure. Address-bar navigation and same-origin GET fetch can omit Origin, while browser POST and DELETE generally include it. The explicit OPTIONS probe tests backend policy. Same-origin browser requests normally skip CORS preflight.

## Deployment correction

1. In Rimbra open the production backend service, then Environment Variables. Verify the runtime key `CORS_ALLOWED_ORIGINS` is exactly `https://bloom-time-pi.vercel.app` with no quotes or trailing slash. Check the active service and environment, save and redeploy the backend. Verify the latest successful deployment timestamp and commit under Deployments.
2. Keep DB_URL, DB_USERNAME, DB_PASSWORD and JWT_SECRET configured privately. Use JPA_DDL_AUTO=validate, FLYWAY_BASELINE_ON_MIGRATE=false and AUTH_SECURE_COOKIE=true. Verify the runtime PORT matches the routed port (reported 3000). Spring defaults to 8080 and Docker exposes 8080. Health confirms current routing works. Keep a stable JWT secret of at least 32 characters to avoid the random per-start fallback.
3. Repeat direct health with production Origin. Expect 200, the exact allowed origin and credentials true. Repeat OPTIONS with the three headers above. Expect 200. Verify localhost is rejected if production is the sole origin. Then repeat the Vercel checks.
4. If the mismatch persists, obtain the active deployment commit, environment name, non-secret CORS value and deployment timestamp. Compare the running container's CORS variable with the dashboard. In Rimbra request logs correlate the browser timestamp with method, path, Origin, host, scheme and status. If unavailable, temporarily log only those fields and the resolved allowed origins. Exclude cookies, authorization, bodies and secrets.

## Architecture and security

Angular 21 uses relative /api requests with credentials included. Vercel rewrites /api/:path* to Rimbra before the SPA fallback. The static deployment needs no Express runtime. All routes use RenderMode.Client. The separate Express proxy uses API_BASE_URL and forwards selected headers including cookies but omits Origin. It is outside the static deployment.

Vercel settings for bloom-time are main, repository root, Angular, npm install, npm run build and dist/app/browser. The fresh build confirmed index.csr.html. Keep the existing rewrites. No Vercel redeploy is required for the runtime correction. Redeploy Vercel for frontend or rewrite changes and Rimbra for backend changes. The local checkout was fast-forwarded to main, adding the existing remote vercel.json. No application edits were needed.

Rimbra runs Spring Boot 3.4.3 on Java 21 with PostgreSQL through JPA. The supplied Neon PostgreSQL 18.7 startup evidence reports Flyway V1–V6 applied and successful Hibernate initialization. The live flowers response supports database availability. The schema version was not independently queried. No manual migration is needed.

SecurityConfig applies CORS before the JWT filter. Public access covers health, flowers and the specified authentication operations. Other routes require authentication. JwtService verifies signed claims and expiration. The filter looks up the subject and sets the principal. AuthService uses BCrypt. The stateless chain already disables CSRF. Browser-session operations require the custom header and the cookie uses SameSite=Strict. Preserve these controls and the exact origin allowlist.

AuthController returns a JWT in JSON and sets the host-only HttpOnly bloomtime_session cookie at /api/auth/browser-session. Secure depends on configuration or the secure request. GardenStore retains the bearer token in memory and restores it by POST on startup. Logout expires the cookie on the same path and clears client state. A previously issued JWT can remain valid until expiry.

Spring Boot can supply an in-memory user when no authentication provider, manager or user details service replaces its default. A custom filter alone does not suppress this auto-configuration. The chain exposes neither form login nor HTTP Basic. If desired, exclude UserDetailsServiceAutoConfiguration separately after checking dependencies. This warning does not explain the CORS response.

## Browser acceptance plan

Use a fresh browser profile on the production hostname. Open Network with Preserve log enabled. Check the first failing request, URL, method, Origin, status, response headers and cookie acceptance in Application. Record only cookie attributes and header presence. Refresh /auth and /shared-gardens and verify the HTML shell and JS assets load.

| Check | Expected after correction |
| --- | --- |
| GET /api/health and /api/flowers | Anonymous and signed-in 200 JSON |
| POST /api/auth/register | Empty JSON 400. Approved new account 201 with session cookie |
| POST /api/auth/login | Empty JSON 400. Valid credentials 200 with JWT and Set-Cookie, no-store |
| GET /api/auth/me | Anonymous 401. Bearer 200 with matching profile |
| POST /api/auth/browser-session | Header X-BloomTime-Session set to 1. No cookie 401. Reload after login sends Cookie and returns 200 |
| POST /api/sessions | Anonymous 401. Start a valid timer through the UI, expect 201 |
| PATCH /api/sessions/{id}/complete | Anonymous 401. Let the timer finish and verify completion and rewards once |
| GET /api/gardens/personal | Anonymous 401. Owner 200 |
| POST /api/gardens/personal/objects | Anonymous 401. Plant an owned flower and verify persistence after refresh |
| GET /api/gardens | Anonymous 401. Signed-in 200 with accessible shared gardens |
| DELETE /api/auth/browser-session | Header set to 1, 204 with Max-Age=0. Verify cookie removal and reload returns 401 on restoration |

Use staging or obtain explicit authorization before production account creation or writes. Successful authentication, cookie forwarding, request body preservation and browser route refresh remain unverified. No production data was changed. Local npm run build succeeded and Maven passed 14 focus-session tests with zero failures. Git diff checks passed.
