# Warehouse Management System: UI

A 5x5 warehouse (locations A1 to E5, A1 is the transfer point) with a live map, pallet load/unload, shuttle status, an auditor dashboard and user administration. React + TypeScript frontend, Django REST Framework API, JWT login, three roles (admin, auditor, technician).

| | |
| --- | --- |
| UI repository (this one) | [github.com/Umar-MHSSCE/wms-ui](https://github.com/Umar-MHSSCE/wms-ui) |
| API repository | [github.com/Umar-MHSSCE/wms-api](https://github.com/Umar-MHSSCE/wms-api) ([setup instructions](https://github.com/Umar-MHSSCE/wms-api#readme)) |
| Hosted UI | [wms-theta-beige.vercel.app](https://wms-theta-beige.vercel.app) |
| Hosted API | [wms-api-k3d7.onrender.com](https://wms-api-k3d7.onrender.com) (health check: [/health/](https://wms-api-k3d7.onrender.com/health/)) |

Documents: [DESIGN.md](DESIGN.md) (decisions, workflows, the history chart) and [AI_USAGE.md](AI_USAGE.md) (how AI was used and checked).

**Demo users:** `demo_admin`, `demo_auditor`, `demo_technician`. Hosted passwords are given only in the submission form. Locally you choose your own (below).

**Hosted note:** the free API host sleeps after 15 minutes without traffic. A free uptime monitor pings `/health/` every 5 minutes to keep it awake, but the first request after a long gap can still take up to a minute. Open the login page, wait, then sign in.

## Runtimes

- Node.js 22 (npm 10)
- Python 3.13 for the API
- UI: Vite, React 19, MUI, Recharts. Tests: Playwright (Chromium)

## Run everything locally

1. **API** (from the API repository), with three disposable passwords of your choice (12 to 128 characters, no spaces):

   ```bash
   python -m venv venv && source venv/bin/activate     # Windows Git Bash: source venv/Scripts/activate
   pip install -r requirements.txt
   export EVAL_ADMIN_PASSWORD=... EVAL_AUDITOR_PASSWORD=... EVAL_TECHNICIAN_PASSWORD=...
   python manage.py migrate --noinput
   python manage.py seed_demo
   python manage.py runserver 127.0.0.1:8000 --noreload
   ```

2. **UI** (this repository):

   ```bash
   npm install
   npm start                  # http://localhost:5173
   ```

Re-running `seed_demo` is safe: it does not duplicate accounts or delete data.

## Environment variables (UI)

Copy `.env.example` to `.env` (git-ignored) or export them in the shell.

| Variable | Used for | Default |
| --- | --- | --- |
| `HOST`, `PORT` | dev server address (`npm start`) | `localhost`, `5173` |
| `VITE_API_BASE_URL`, `REACT_APP_API_BASE_URL`, `API_BASE_URL` | API address baked into the UI at build/start (first one set wins) | `http://127.0.0.1:8000` |
| `UI_BASE_URL` / `BASE_URL` | where Playwright opens the UI | `http://localhost:5173` |
| `EVAL_{ADMIN,AUDITOR,TECHNICIAN}_PASSWORD` | demo passwords the tests sign in with (same values the API was seeded with) | none, required |
| `EVAL_{ADMIN,AUDITOR,TECHNICIAN}_USERNAME` | demo usernames | `demo_*` |

## Tests (Playwright, Chromium)

With the API and the UI already running and the three `EVAL_*_PASSWORD` variables exported:

```bash
npx playwright install chromium     # once
npm test
```

`npm test` runs `playwright test` without prompts and writes a full JSON report to `$PLAYWRIGHT_JSON_OUTPUT_FILE` (default `test-results/results.json`). There is no `webServer` block: the servers are started separately.

**Last recorded run (1 Dec 2026, Windows, local API on SQLite): 21 passed, 0 failed, 0 skipped (1.9 min).** Raw output: [docs/test-results.txt](docs/test-results.txt).

| # | Area | Test |
| --- | --- | --- |
| 1 | Sign in | A wrong password is rejected and the user stays on the login page |
| 2 | Sign in | Opening a protected page while signed out redirects to login |
| 3 | Sign in | Signing out ends the session |
| 4 | Roles (UI) | Admin sees only the sections that role may use |
| 5 | Roles (UI) | Auditor sees only the sections that role may use |
| 6 | Roles (UI) | Technician sees only the sections that role may use |
| 7 | Roles (UI) | A technician typing the dashboard URL gets an access message, not the dashboard |
| 8 | Roles (API) | Requests without a token are rejected |
| 9 | Roles (API) | A technician cannot read the dashboard or the user list |
| 10 | Roles (API) | An auditor is read-only: dashboard yes, load/unload/users no |
| 11 | Roles (API) | An admin can read the user list |
| 12 | User admin | An admin creates an auditor who can sign in, then removes their access |
| 13 | Auditor | Can inspect pallets on the map but has no stock controls |
| 14 | Auditor | Dashboard figures match the API and the pallet table is searchable |
| 15 | Live view | Changes made in another session appear on an open map within five seconds, without reloading |
| 16 | Mobile | On a phone-sized screen the whole 5x5 floor fits without sideways scrolling |
| 17 | Stock | Loading a pallet shows it on the map with its details and stores it |
| 18 | Stock | Unloading a pallet frees the location and removes it from stock |
| 19 | Failure | A duplicate barcode is rejected next to the field and nothing is stored |
| 20 | Failure | An invalid quantity is caught in the form before anything is sent |
| 21 | Failure | If someone else fills the chosen slot while the dialog is open, the form says so |

Tests create their own data and can be repeated on the same database: pallets get an `E2E-` prefix and are unloaded after every test; the user-administration test creates a throw-away user with a random name (removing access is a soft delete, so that user stays listed as "Removed").

## Known limitations

- Playwright runs on Chromium at desktop size plus one phone-size check. Other browsers and the full mobile flows were checked by hand only.
- Live updates are polling every 3 seconds, not websockets.
- JWTs are kept in `localStorage` (see DESIGN.md for the trade-off). There is no password-reset by email: an admin resets passwords.
- The shuttle values are stored in the database and shown as is; load/unload does not change them (the brief does not require simulation).
- Deployment is free-tier: cold starts, and the free database may be removed by the provider some time after the demo period.
