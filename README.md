# BloomTime — Your Little Garden of Focus

**Live demo:** https://bloom-time-pi.vercel.app/

BloomTime pairs a calm Pomodoro focus timer with an interactive isometric botanical garden: every completed focus session blooms a flower you can collect and revisit. It includes a marketplace and inventory, private and shared gardens, focus-session history, task names and session cancellation.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | Angular 21, TypeScript, Angular Material, Tailwind CSS, SSR |
| Backend | Java 21, Spring Boot 3.4, Spring Data JPA, Hibernate |
| Database | PostgreSQL (Flyway migrations) |
| Tests | Vitest (frontend), JUnit with H2 in PostgreSQL compatibility mode (backend) |
| Build | npm / Angular CLI, Maven |

## Features

- Pomodoro focus timer linked to a growing isometric garden
- Account-backed gardens: private and shared gardens
- Flower collection, marketplace and inventory
- Focus-session history with task names and cancellation
- Starter flowers seeded on first backend startup (Rose, Sunflower, Tulip, Daisy, Lavender)
- REST API with Bearer-token authentication

## Getting Started

### Prerequisites

- Java 21 (JDK), Maven 3.9+
- PostgreSQL 15+
- Node.js 20+, npm 10+

### 1. Database

```sql
CREATE USER bloomtime_user WITH ENCRYPTED PASSWORD 'your_secure_password';
CREATE DATABASE bloomtime OWNER bloomtime_user;
```

### 2. Backend (`http://localhost:8080`)

```bash
cd bloomtime/backend
export DB_URL="jdbc:postgresql://localhost:5432/bloomtime"
export DB_USERNAME="bloomtime_user"
export DB_PASSWORD="your_secure_password"
export CORS_ALLOWED_ORIGINS="http://localhost:4200"
mvn spring-boot:run
```

### 3. Frontend (`http://localhost:4200`)

```bash
npm install
npm start
```

The Angular dev server proxies `/api` requests to the backend via `proxy.conf.json`.

### Tests

```bash
npm test          # frontend (Vitest)
cd bloomtime/backend && mvn test   # backend
```

## Author

**Otman Mellouki** — Full-Stack Developer (Java / Angular), YouCode UM6P
[GitHub](https://github.com/Ot4man) · [LinkedIn](https://www.linkedin.com/in/mellouki-otman-93bb4b223/) · [Portfolio](https://portfolio.melloukiotmane.workers.dev/)
