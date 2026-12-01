# AI usage

## Tools

I used **Claude** (Anthropic's assistant, in chat and in a coding-agent session) throughout. No other AI tool was used.

## What it helped with

- **Planning**: turning the brief into a list of workflows, roles and edge cases (full slot, duplicate barcode, two users acting at once, removed users).
- **Backend**: first versions of the Django models, serializers, permissions, views, the `seed_demo` command and the settings for hosting (environment-based secret key, Postgres through `DATABASE_URL`, WhiteNoise, gunicorn).
- **Frontend**: the React pages and components (map, load dialog, shuttle, dashboard, users) and the mobile layout.
- **Tests**: the structure of the Playwright suite and its helpers.
- **Documentation**: drafts of `README.md`, `DESIGN.md` and the backend README, which I then read against the code.
- **Debugging**: reading a failing test report and finding the cause.

I had not built a Django project before this, so I treated the generated backend as something to learn and verify, not just accept.

## How I checked the output

- Ran the API and UI locally and used every flow by hand as each role, including on a real phone through a dev tunnel.
- Ran the Playwright suite against the running UI and API. It currently passes (21 tests, see README). I did not count a pass as proof that everything works, so I also tried failure cases by hand (duplicate barcode, loading into a taken slot from two browser tabs, removing a user and signing in again).
- Called the API directly with `curl` and from the tests, with and without tokens and with each role, to confirm the server refuses what the UI hides.
- Ran `seed_demo` twice on a fresh database to confirm it does not duplicate accounts or data.
- Checked that no passwords or secrets are committed (demo passwords come from `EVAL_*` environment variables; `.env` and the database file are git-ignored).
- Read the code that the documentation describes (for example the history calculation in `warehouse/services.py`) so the documents match what the code does.

## Concrete corrections and findings

- **A failing test**: my first full run had 20 passed, 1 failed. The "admin removes access" test failed with a Playwright strict-mode error because two `role="alert"` elements were on screen at once: the login error and the earlier "Access removed" success message, which was still visible after signing out. The application was right and the test locator was too broad, so I made the assertion target the login error text specifically. The rerun passed.
- **Mobile layout**: on a phone the login page scrolled for no reason because `100vh` ignores the browser's address bar; I changed it to `100dvh`. The users list used four tall lines per person and was compacted. The legend under the map and the chart tooltip text (too light to read) were also fixed after I looked at screenshots.
- **Passwords**: I considered showing user passwords to the admin. I decided against it: they are hashed and the brief asks for set/reset, not viewing. The admin resets them instead.
- **Hosting readiness**: the generated settings had a hard-coded secret key, debug on and SQLite only. I made the key and debug flag environment-driven and added Postgres support. `seed_demo` now also re-activates a demo account that was removed through the UI, and the unload query locks the row so two simultaneous unloads cannot both succeed on Postgres.

## Remaining uncertainty

- The Playwright suite was run on my own Windows machine with SQLite, not in the evaluator's environment. Chromium on Linux or a different Node version may behave slightly differently.
- Tests cover the main workflows and role rules, not every screen. Only Chromium is used, and there is one phone-size test.
- The hosted demo runs on free infrastructure: cold starts are slow, and the database may not last forever.
- Performance with many pallets was not tested; the pallet table and user list have no pagination.