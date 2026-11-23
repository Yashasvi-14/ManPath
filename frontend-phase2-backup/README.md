# ManPath frontend

React 19, TypeScript (strict), Vite, Tailwind CSS 4, React Router, TanStack Query, Recharts, Lucide.
It talks to the frozen FastAPI backend in `../backend` and never modifies it.

## Run

```bash
cp .env.example .env     # set VITE_API_BASE_URL if the API is not on 127.0.0.1:8000
npm install
npm run dev              # http://localhost:5173
```

The dev server **must** use port 5173: the backend's CORS policy allows exactly one origin
(`FRONTEND_URL`, default `http://localhost:5173`). For another origin, set `FRONTEND_URL` in the backend.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` / `build` / `preview` | Vite dev server, production build, serve the build |
| `npm run typecheck` | `tsc -b`, including the contract check against the backend's OpenAPI schema |
| `npm run lint` | oxlint |
| `npm test` | Unit and routing tests (hermetic, no backend needed) |
| `npm run test:live` | Real client against a running backend (needs a verified test account, see below) |
| `npm run gen:types` | Re-export the backend's OpenAPI and regenerate `src/api/generated/schema.d.ts` |

### Live tests

```bash
MANPATH_TEST_EMAIL=you@example.com MANPATH_TEST_PASSWORD=... npm run test:live
```

Use a throwaway account on a development database. The suite saves assessments and a chat conversation
for that account and ends by deliberately revoking the session.

## Configuration

| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | Backend origin (default `http://127.0.0.1:8000`) |
| `VITE_GOOGLE_CLIENT_ID` | Enables Google sign-in; must match the backend's `GOOGLE_CLIENT_ID`. Unset hides the button |
| `VITE_SCORE_SCALE_MIN` / `MAX` | Optional official score range. **Unset by default**: no range is assumed, nothing is clamped, and chart axes fit the data |

## Structure

```
src/
  app/          router, providers, error boundary, query client
  api/          client (refresh logic), session store, errors, typed contracts, services, generated schema
  config/       env + score-scale configuration
  features/     auth, dashboard, assessment, history, analytics, assistant, whatif
  components/   ui primitives, layout (shell, sidebar, drawer), feedback (empty/error/disclaimer)
  lib/          cn, formatting, feature labels
```

## Backend behaviours the UI is built around

- **Tokens rotate and reuse revokes the session.** Refresh is single-flight per tab, serialised across tabs
  (Web Locks), and skipped when another tab already rotated the tokens.
- **No `/auth/me`.** The app cannot show the user's name or email.
- **Unverified and wrong-password logins both return 401**, and there is no resend-verification endpoint.
- **`POST /predict` returns no assessment id**; the result screen renders from the response itself.
- **Simulation difference is against the model baseline**, not the user's latest score; no contributions are returned.
- **Chat saves the user message before calling the model**, so a 503 still leaves that message in history.
- The model reports country as `Grouped_country`; `lib/features.ts` maps raw keys to display labels.
