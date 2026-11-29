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
| `npm run test:live` | The real app against a running backend: API contract checks and a full sign-up-to-assessment journey (see below) |
| `npm run gen:types` | Re-export the backend's OpenAPI and regenerate `src/api/generated/schema.d.ts` |

### Live tests

Two suites run the real code against a running backend, with no network stubs. Use a **development database**:
they create users and assessments.

```bash
MANPATH_TEST_EMAIL=you@example.com \
MANPATH_TEST_PASSWORD=... \
MANPATH_TEST_BACKEND_LOG=/path/to/backend-console.log \
npm run test:live
```

- `src/api/live.integration.test.ts` needs `MANPATH_TEST_EMAIL` / `MANPATH_TEST_PASSWORD` (an existing, verified account).
  It checks the API conventions the UI relies on: token rotation and single-flight refresh, ordering, SHAP additivity,
  analytics definitions, and that the assessment form's output is accepted by `POST /predict`.
- `src/test/live.journey.test.tsx` needs `MANPATH_TEST_BACKEND_LOG`: the file your backend's console output is written to
  (in development the verification link is printed there instead of emailed). It registers a new user through the real
  forms, follows the emailed link, signs in, completes two assessments, then checks Dashboard, History, Analytics,
  What-if and the Assistant against the stored data. The Assistant step passes whether the model answers or the backend
  reports it unavailable (for example with no Gemini key); what it asserts is that the message is saved and reloads.

When the server bypasses verification the journey needs no log file: set `MANPATH_TEST_JOURNEY=1` instead.
Either suite is skipped when its variables are not set, so `npm test` stays hermetic.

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
- **Re-registering an existing email does nothing**, so an expired verification link cannot be re-sent. The UI does not promise a resend.
- **No `/auth/me`.** The app cannot show the user's name or email.
- **Email verification is a server setting** (`EMAIL_VERIFICATION_REQUIRED`, default `true`). The app asks `GET /auth/config`
  (`features/auth/useAuthConfig.ts` is the only place that decides this) and assumes verification is required if it can't find
  out. When bypassed, registration signs the new account straight in and the check-your-email screen is skipped.
- **When verification is required, unverified and wrong-password logins both return 401**, and there is no resend-verification
  endpoint. The UI does not promise a resend.
- **`POST /predict` returns no assessment id**; the result screen renders from the response itself.
- **Simulation difference is against the model baseline**, not the user's latest score; no contributions are returned.
- **Chat saves the user message before calling the model**, so a 503 still leaves that message in history.
- The model reports country as `Grouped_country`; `lib/features.ts` maps raw keys to display labels.
- **History** has only `skip`/`limit` (newest first): no filters, no search, no delete. The UI asks for one extra row per
  page so each row can show its change since the next-older assessment; the extra row is never displayed.
- **Analytics** returns the whole history in one call, with no date range. Charts plot every assessment, evenly spaced.
- **Simulation** reports its difference against the model *baseline*, not against the user's own score, and returns no
  factor breakdown. The What-if page works out the comparison with the latest assessment itself and labels it as such.
  Scores from `/predict` and `/predict/simulate` are rounded to 4 decimals; saved assessments keep the full value.
- **Chat** conversations are never titled (always "New conversation") and cannot be renamed, so the list is labelled by
  date and the open conversation by its first question. Messages are not paginated and replies are not streamed.
  A failed reply (503) leaves the person's message saved, so retrying sends it a second time.
- **The assistant is given the person's assessments and analytics, but no simulation results**, so it can't discuss
  what-if scenarios. The UI says so and points to the What-if page instead of implying otherwise.

