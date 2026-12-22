# BloomTime — Your Little Garden of Focus

Grow your focus, one flower at a time. BloomTime pairs a Pomodoro focus timer with a calm botanical garden where every completed session blooms a flower you can collect and revisit.

## Architecture

- **`backend/`** — Java 21, Spring Boot 3.4, Maven, Spring Data JPA, Hibernate, PostgreSQL REST API
  - Packages: `entity/`, `repository/`, `service/`, `controller/`, `dto/`, `config/`, `exception/`
- **`frontend/`** — React 18, JavaScript (ES Modules), Vite, Axios, React Router DOM, Tailwind CSS v4
  - Folders: `components/`, `pages/`, `services/`, `hooks/`, `context/`, `layouts/`, `assets/`

## Prerequisites

- Java 21 (JDK)
- Apache Maven 3.9+
- PostgreSQL 15+
- Node.js 20+ and npm 10+

## 1. Set Up PostgreSQL

Create a database and user:

```sql
CREATE DATABASE bloomtime;
CREATE USER bloomtime_user WITH ENCRYPTED PASSWORD 'your_secure_password';
GRANT ALL PRIVILEGES ON DATABASE bloomtime TO bloomtime_user;
```

Copy `.env.example` to `.env` and fill in your credentials.

## 2. Run the Backend (`http://localhost:8080`)

Export the environment variables (or configure them in your IDE) and run Maven:

```bash
cd backend
export DB_URL="jdbc:postgresql://localhost:5432/bloomtime"
export DB_USERNAME="bloomtime_user"
export DB_PASSWORD="your_secure_password"
export CORS_ALLOWED_ORIGINS="http://localhost:5173"
mvn spring-boot:run
```

Run automated tests (uses in-memory H2 in PostgreSQL compatibility mode):

```bash
cd backend
mvn test
```

On first startup, `FlowerDataSeeder` automatically inserts the five starter flowers: **Rose**, **Sunflower**, **Tulip**, **Daisy**, and **Lavender**.

## 3. Run the Frontend (`http://localhost:5173`)

```bash
cd frontend
npm install
npm run dev
```

Vite proxies `/api` requests to `http://localhost:8080`, and Axios reads `VITE_API_BASE_URL` when configured.

## REST API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Backend connectivity check (public) |
| `POST` | `/api/auth/register` | Create account (`displayName`, `email`, `password`) and return Bearer JWT |
| `POST` | `/api/auth/login` | Sign in (`email`, `password`) and return Bearer JWT |
| `GET` | `/api/auth/me` | Fetch authenticated user profile |
| `GET` | `/api/flowers` | List all available flowers (public) |
| `GET` | `/api/flowers/{id}` | Get a single flower (public) |
| `POST` | `/api/sessions` | Start a new focus session scoped to the signed-in user |
| `GET` | `/api/sessions` | List the signed-in user's focus sessions |
| `GET` | `/api/sessions/{id}` | Fetch one owned session with computed elapsed time & growth % |
| `PATCH` | `/api/sessions/{id}/pause` | Freeze elapsed seconds and pause session |
| `PATCH` | `/api/sessions/{id}/resume` | Record a new `startedAt` timestamp and resume |
| `PATCH` | `/api/sessions/{id}/reset` | Reset elapsed seconds to 0 |
| `PATCH` | `/api/sessions/{id}/complete` | Mark session `COMPLETED` and save the bloom |

Set `JWT_SECRET` (32+ characters) in your environment before deploying so signed tokens remain valid across server restarts.

## Technical Notes

- **Timestamp-based timer**: Neither frontend nor backend relies solely on `setInterval` ticks. Active sessions record `startedAt` plus accumulated `elapsedSeconds`, so refreshing the page or switching tabs recalculates the exact elapsed duration.
- **Single active session rule**: `FocusSessionService` throws `ConflictException` (`409 Conflict`) if a user attempts to start a new session while another is `RUNNING` or `PAUSED`.
- **DTO separation**: Java 21 `record` DTOs decouple database entities from API JSON responses.
