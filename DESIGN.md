# Design notes

## How I read the brief

A 5x5 floor with 24 storage locations and one transfer point (A1). A pallet is **loaded** (palletized at A1, shuttled to a chosen free slot) or **unloaded** (shuttled back to A1 and removed from stock). Operations are instant. Three roles with different powers, enforced by the API, and a UI that reflects them. The map must stay current across sessions within five seconds.

## Architecture

```
React + TypeScript (Vite, MUI)  --HTTPS, JSON, JWT-->  Django REST Framework  -->  SQLite (local) / Postgres (hosted)
```

- **UI**: pages for the map, shuttle, dashboard (auditor/admin) and users (admin). A route guard hides what a role may not use, but that is only a convenience; the API is the authority.
- **API**: one Django app (`warehouse`) with a custom `User` (adds `role`), `Location`, `Pallet`, `Shuttle` and `DailyOccupancy`.
- **Settings by environment**: `SQLITE_PATH` for the local database, `DATABASE_URL` for hosted Postgres, `CORS_ALLOWED_ORIGINS`, `DJANGO_ALLOWED_HOSTS`, `DJANGO_SECRET_KEY`.

### Data

| Table | Meaning |
| --- | --- |
| `Location` | 25 rows, code `A1` to `E5`; `is_transfer_point` is true only for A1 |
| `Pallet` | pallet number (unique), barcode (unique), product, quantity, `location` (one-to-one), loaded at/by |
| `Shuttle` | identifier, status, battery percent (plain stored values) |
| `DailyOccupancy` | one row per date: occupied and free counts at the end of that day |

A pallet row exists only while the pallet is in the warehouse. **Occupied = a pallet row points at that location.** There is no separate "occupied" flag that could drift out of sync. Unloading deletes the row, which is how a pallet "leaves warehouse stock". The one-to-one link means the database itself refuses two pallets in one slot.

## Roles and permissions

| | Map, pallet details, shuttle | Load / unload | Dashboard | Users |
| --- | --- | --- | --- | --- |
| Admin | yes | yes | yes | yes |
| Auditor | yes | no | yes | no |
| Technician | yes | yes | no | no |

Checked in `warehouse/permissions.py` on every endpoint (default is "must be signed in"). Tests call the API directly with each role to prove 401/403 without relying on the UI. The role is read from the database on each request, so changing a role or removing a user takes effect immediately, even for a token already issued.

Admin account rules: new users can be auditor or technician only; the admin role cannot be assigned or changed; an admin cannot remove themselves or another admin; an admin can reset their own password.

**Removing a user** sets `is_active = false` instead of deleting the row. Pallets keep their "loaded by" name, and the user can no longer sign in (an existing token stops working too, because SimpleJWT checks `is_active`).

**Passwords** are hashed by Django. Nobody, including the admin, can read them; the admin sets or resets them. Rule: 12 to 128 characters, no whitespace.

## Workflows, validation and failure handling

**Load** requires pallet number, barcode, product name, quantity (1 to 100000) and a destination.
- The destination must exist, must not be A1, and must be free.
- Pallet number and barcode must not already be in the warehouse.
- The UI validates the same rules first, next to the field. The API stays the authority and returns field-level errors.
- **Race:** if two technicians pick the same slot, or reuse a barcode, at the same moment, the database constraint rejects the second request and the API answers `409` with a clear message. The dialog stays open and tells the user to refresh and retry. The UI also warns while the dialog is open if the chosen slot gets taken.

**Unload** is only on an occupied storage location. A1 returns `400`; an already-empty slot returns `409` ("already empty"), so a double click or two sessions cannot unload twice. The pallet row is read with `select_for_update`, so on Postgres two simultaneous unloads are serialized.

**Both** write inside a transaction and update today's occupancy snapshot afterwards.

**Failure handling in the UI:** every action shows success or an error message; failed polling keeps the last known map and says so; an expired access token is refreshed once and the request retried; a 401 that cannot be refreshed signs the user out.

**Live view:** the map and shuttle **poll** every 3 s (comfortably inside five seconds) and the users list every 10 s. Polling is simple and enough for a 25-cell grid.

**Map accessibility and mobile:** colour is never the only signal. Each state has its own icon and word (Free, Occupied, A1 transfer point) plus a legend. On phones the 5x5 grid fits the screen, and pallet details open as a popup instead of far below the map. The users page stacks to compact rows on small screens.

## The history chart

The dashboard chart shows the last **seven days, including today**, as stacked bars of occupied and free storage (always 24 in total).

- **Daily value = the number of occupied storage locations at the end of that day.** The API saves it as the latest snapshot written by the last load or unload of that day.
- **Today is always the live count**, computed when the dashboard is read. Reading the dashboard never writes.
- A day with no load or unload keeps the previous day's end-of-day count (nothing changed), so the chart has no holes.
- A table with the same numbers sits under the chart, for exact values and screen readers.

**Sample data:** `seed_demo` writes a fixed sequence of occupied counts for the seven days before today (1, 2, 4, 5, 3, 2, 3, oldest first). The chart shows the last six of them (2, 4, 5, 3, 2, 3) plus today's live count; the oldest value only acts as the starting point. It is the same on every fresh database. Only the history is synthetic and relative to the day you seed. The pallet table and "current" numbers always come from real pallet rows, so they agree with the map. The history for past days is not a recording of real events.

## Shuttle

One shuttle row (`SHUTTLE-01`, idle, 87%) read from the database and shown to all roles. As the brief says, there is no status editing, battery simulation or hardware link, and load/unload does not change it.

## Demo data and repeatability

`python manage.py seed_demo` is idempotent. It creates or updates only the three demo users (from the `EVAL_*` variables, which are never committed), the locations, the shuttle, three sample pallets if their slots are free, and the sample history. It deletes nothing.

## Testing approach

Playwright against the running UI and API, with a mix of browser flows and direct API calls for setup, assertions on the database state and role checks. Tests create their own uniquely named data and clean up, so they are repeatable. Details and the last result are in the README.

## Trade-offs

- **Polling over websockets**: simpler to run and host; costs a request every 3 seconds per open map.
- **JWT in `localStorage`**: survives a page refresh and keeps the SPA simple, but any script injected into the page could read it. Mitigations: React escapes output, no HTML is injected, access tokens are short (8 hours) and the server re-checks the user's role and status on every request. HttpOnly cookies would be stronger and are the first thing I would change.
- **Soft delete for users**: keeps history intact; a username stays taken.
- **SQLite locally, Postgres hosted**: the same code runs on both. Row locking only has an effect on Postgres; on SQLite, writes are serialized by taking the write lock at the start of each transaction.
- **History is end-of-day snapshots**, not an event log. It is cheap and matches the brief, but it cannot answer "what was occupied at 3 pm yesterday".

## Deferred (not done)

- Pallet movement history / audit log of who loaded or unloaded what and when
- Pagination for the pallet table and user list (fine at this size)
- Password rules beyond length, lockout after failed sign-ins, HttpOnly-cookie sessions
- Websocket live updates
- Backend unit tests (the Playwright suite also covers the API by calling it directly)
- Playwright projects for Firefox/WebKit and more mobile flows