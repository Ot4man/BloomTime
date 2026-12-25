# BloomTime — Your Little Garden of Focus

BloomTime pairs a calm Pomodoro focus timer with an interactive isometric botanical garden powered by **Angular 21** and a **Java 21 Spring Boot** backend (`bloomtime/backend`).

## Run Locally

### 1. Start the Backend (`http://127.0.0.1:8080`)

See [bloomtime/README.md](bloomtime/README.md) for PostgreSQL setup and Spring Boot instructions.

### 2. Start the Angular Frontend (`http://localhost:4200`)

```bash
npm install
npm start
```

The dev server proxies `/api` requests to `http://127.0.0.1:8080` via `proxy.conf.json`.

## Useful Commands

- `npm start` — Run the Angular dev server
- `npm run build` — Build for production (with SSR)
- `npm test` — Run unit tests with Vitest
- `npm run lint` — Run ESLint checks
