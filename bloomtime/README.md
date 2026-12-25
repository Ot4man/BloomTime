# BloomTime — Your Little Garden of Focus

Grow your focus, one flower at a time. BloomTime pairs a Pomodoro focus timer with a calm botanical garden where every completed session blooms a flower you can collect and revisit.

## Architecture

- **`backend/`** — Java 21, Spring Boot 3.4, Maven, Spring Data JPA, Hibernate, PostgreSQL REST API
  - Packages: `entity/`, `repository/`, `service/`, `controller/`, `dto/`, `config/`, `exception/`
- **`../`** — Angular 21 client using the Spring Boot API, including marketplace and inventory,
  private and shared gardens, focus-session history, task names, cancellation, and saved browser sessions.

## Prerequisites

- Java 21 (JDK)
- Apache Maven 3.9+
- PostgreSQL 15+
- Node.js 20+ and npm 10+

## 1. Set Up PostgreSQL

Create a database and user:

```sql
CREATE USER bloomtime_user WITH ENCRYPTED PASSWORD 'your_secure_password';
CREATE DATABASE bloomtime OWNER bloomtime_user;
```

Copy `.env.example` to `.env` and fill in your credentials.

Flyway runs before Hibernate validates the schema. For a new database, let Flyway create
the tables. For a database created by the earlier Hibernate setup, back it up and verify it
contains the original `users`, `flowers`, and `focus_sessions` schema. Set
`FLYWAY_BASELINE_ON_MIGRATE=true` for the first startup against that schema, then remove the
override. The migration preserves session records and keeps the newest active session per
account if duplicates already exist. Older active sessions remain in history as cancelled.

## 2. Run the Backend (`http://localhost:8080`)

Export the environment variables (or configure them in your IDE) and run Maven:

```bash
cd backend
export DB_URL="jdbc:postgresql://localhost:5432/bloomtime"
export DB_USERNAME="bloomtime_user"
export DB_PASSWORD="your_secure_password"
export CORS_ALLOWED_ORIGINS="http://localhost:4200"
mvn spring-boot:run
```

Run automated tests (uses in-memory H2 in PostgreSQL compatibility mode):

```bash
cd backend
mvn test
```

On first startup, `FlowerDataSeeder` automatically inserts the five starter flowers: **Rose**, **Sunflower**, **Tulip**, **Daisy**, and **Lavender**.

## 3. Run the Angular Client (`http://localhost:4200`)

From the repository root (the parent directory of `bloomtime/`), run:

```bash
npm install
npm start
```

The Angular dev server proxies `/api` to `http://127.0.0.1:8080` using `proxy.conf.json`.
Start the Spring Boot backend first and sign in to use the account-backed garden, marketplace,
inventory, shared-garden management, and focus-session history. The Angular server-side renderer
also proxies `/api`; set `API_BASE_URL` to the reachable Spring Boot origin when deploying it
(it defaults to `http://127.0.0.1:8080` for local use). Set `NG_ALLOWED_HOSTS` to a
comma-separated list of the Angular deployment's public hostnames; do not use `*`.

## REST API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Backend connectivity check (public) |
| `POST` | `/api/auth/register` | Create account (`displayName`, `email`, `password`) and return Bearer JWT |
| `POST` | `/api/auth/login` | Sign in (`email`, `password`) and return Bearer JWT |
| `GET` | `/api/auth/me` | Fetch authenticated user profile |
| `POST` | `/api/auth/browser-session` | Restore the unexpired browser session via an HttpOnly cookie |
| `DELETE` | `/api/auth/browser-session` | Clear the browser-session cookie |
| `GET` | `/api/flowers` | List all available flowers (public) |
| `GET` | `/api/flowers/{id}` | Get a single flower (public) |
| `POST` | `/api/sessions` | Start a focus session with an optional private `taskName` |
| `GET` | `/api/sessions` | List the signed-in user's focus sessions |
| `GET` | `/api/sessions/{id}` | Fetch one owned session with computed elapsed time & growth % |
| `PATCH` | `/api/sessions/{id}/pause` | Freeze elapsed seconds and pause session |
| `PATCH` | `/api/sessions/{id}/resume` | Record a new `startedAt` timestamp and resume |
| `PATCH` | `/api/sessions/{id}/reset` | Reset elapsed seconds to 0 |
| `PATCH` | `/api/sessions/{id}/cancel` | Cancel an active session and retain it in history |
| `PATCH` | `/api/sessions/{id}/complete` | Validate the elapsed duration and save the bloom to the collection |
| `GET` | `/api/economy` | Get the caller's wallet, marketplace catalog, and inventory |
| `POST` | `/api/economy/purchases` | Buy one item using an `itemId` and a UUID `purchaseKey` |
| `GET` | `/api/gardens/personal` | Load the signed-in user's garden and its current revision |
| `POST` | `/api/gardens/personal/objects` | Place one owned item using `itemId`, `row`, `col`, and `revision` |
| `PATCH` | `/api/gardens/personal/objects/{id}` | Move an owned object using `row`, `col`, and `revision` |
| `DELETE` | `/api/gardens/personal/objects/{id}?revision=…` | Remove an object and return it to inventory |
| `GET`, `POST` | `/api/gardens` | Discover public and joined gardens or create a shared garden |
| `GET`, `PATCH` | `/api/gardens/{id}` | Read a joined garden or update its settings as owner |
| `POST` | `/api/gardens/{id}/join` | Join a public garden |
| `POST`, `PATCH`, `DELETE` | `/api/gardens/{id}/objects` and `/objects/{objectId}` | Place, move, and remove contributions |
| `GET`, `PATCH`, `DELETE` | `/api/gardens/{id}/members` and `/members/{userId}` | See members, change roles, remove a member, or leave |
| `GET`, `POST`, `DELETE` | `/api/gardens/{id}/invitations` and `/invitations/{code}` | List, create, and revoke owner invitations |
| `POST` | `/api/gardens/invitations/redeem` | Join using a one-time invitation code |

Set `JWT_SECRET` (32+ characters) in your environment before deploying so signed tokens remain valid across server restarts.
Use HTTPS and set `AUTH_SECURE_COOKIE=true` in production. Route `/api` to Spring Boot
from the frontend origin and preserve the public host in the reverse proxy. The restore and sign-out requests require the
`X-BloomTime-Session: 1` header. Restoration ends when the original access token expires.

## Free Demo Deployment

One free-tier setup is **Render** for the Spring Boot API and **Neon** for PostgreSQL, with the
Angular frontend hosted on a Node-capable platform (for example Render or Fly.io) running
`npm run serve:ssr:app`. Render's free API may sleep when idle, so the first request can take a
little time to wake it. Use Neon rather than Render's free database for persistent data; free-tier
limits and terms can change.

1. Create a PostgreSQL project on Neon. Copy its host and database name, and keep the
   username and password for the Render environment variables. Use SSL (`sslmode=require`).
2. Deploy the API on Render as a Docker web service, with the backend directory as its
   root (`bloomtime/backend`) and the included `Dockerfile`. Set:
   - `DB_URL` to `jdbc:postgresql://<neon-host>/<database>?sslmode=require`
   - `DB_USERNAME` and `DB_PASSWORD` to the Neon credentials
   - `JWT_SECRET` to a newly generated, random secret of at least 32 characters
   - `CORS_ALLOWED_ORIGINS` to the exact production Angular origin
   - `AUTH_SECURE_COOKIE` to `true`
3. Deploy the Angular SSR server from the repository root with `API_BASE_URL` pointing to the
   Spring Boot origin and `NG_ALLOWED_HOSTS` set to the Angular deployment's public hostnames.

Proxying `/api` through the Angular server keeps API requests on the frontend's origin, which is
needed for the app's secure, `SameSite=Strict` browser-session cookie. Do not publish database
credentials or `JWT_SECRET` in frontend environment variables or source files.

## Technical Notes

- **Timestamp-based timer**: The API returns `elapsedSeconds` as a snapshot and `accumulatedElapsedSeconds` as the time recorded before the current running interval. The frontend adds the time since `startedAt` to the accumulated value so refreshing the page or switching tabs preserves the countdown.
- **Single active session rule**: User-row locking serializes focus mutations, and a
  PostgreSQL unique index limits each user to one `RUNNING` or `PAUSED` session.
- **Rewards and purchases**: Each newly validated completion earns one XP and one Bloom
  Coin per minute by default. Configure the two rates with `XP_PER_FOCUS_MINUTE` and
  `COINS_PER_FOCUS_MINUTE`. The completion and its ledger entry commit together.
  Historical completions stay in the collection without a currency backfill.
  Prices and XP unlocks live in `marketplace_items` and can be changed through a
  follow-up migration. Purchases debit coins and credit inventory together.
  Retrying the same purchase key returns the original receipt.
- **Inventory**: Open `/marketplace` to buy items and `/inventory` to review quantities.
- **Personal gardens**: `/garden` opens a private YouCode campus. The marked grass around
  the building and paths accepts items from inventory. The **Open plain lawn** link switches
  to the original layout and its existing placements. Both layouts share the account inventory.
  Garden API calls can select the campus with `?map=youcode-v1`, and each mutation checks
  the layout revision. Old local browser drafts remain in their original storage.
- **Shared gardens**: Open `/gardens` to join YouCode Community Garden or create a
  public or private garden. Owners manage settings, roles, and seven-day single-use
  invitations. Admins and owners may move or remove any contribution, while members can
  change only their own. A removal returns the item to its contributor. Use **Refresh garden**
  to see other members' committed changes.
- **DTO separation**: Java 21 `record` DTOs decouple database entities from API JSON responses.
