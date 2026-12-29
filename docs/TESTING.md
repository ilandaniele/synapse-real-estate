# Testing

Every number in this document comes from a real run on the development machine (Windows 11, Node 24,
pnpm 9.15.9) on 2026-11-15. Nothing here is projected.

## Continuous integration

`.github/workflows/tests.yml` runs on every push to any branch: build, typecheck and unit/integration tests in one
job, and the E2E suite split in three shards, each with its own database.

- Packages are tested one at a time (`--workspace-concurrency=1`): the runner is small and the parallel run timed out.
- The demo assets are generated once and cached until `packages/assets`, `packages/cubemap`, the public models or the
  brand files change.
- The Blender renders are not in git, so `tests/minimal-duplex-tour.mjs` builds a one-room duplex tour from the
  generated living panorama. It does nothing when the real tour is already on disk.
- The `@visual` screenshots are left out: their references were taken on Windows. Run them locally with
  `pnpm --filter @synapse/e2e test:visual`.
- When a shard fails, its Playwright report is attached to the run for 7 days.

## Suites

| Suite | Command | Tool | What it covers |
|---|---|---|---|
| Typecheck | `pnpm typecheck` | `tsc --noEmit`, strict | All packages and apps |
| Unit + integration | `pnpm test` | Vitest 5.1 | Domain rules, contracts, engines' pure logic, GLB generator, CAD importer, DB migrations, every API route on in-memory PGlite |
| Build | `pnpm build` | Next 16.4.6 (turbopack) | Production build of showroom, admin, API and import worker |
| E2E | `pnpm test:e2e` | Playwright 1.65.1 (Chromium headless shell) | Key user flows on built apps, keyboard, touch, visual regression |

### Unit and integration (Vitest)

| Package | File(s) | Tests |
|---|---|---|
| `packages/domain` | `src/domain.test.ts` | 21 |
| `packages/assets` | `src/glb.test.ts` | 3 |
| `packages/db` | `test/db.test.ts`, `test/copy-database.test.ts` | 5 |
| `packages/3d-engine` | `src/helpers.test.ts` | 14 |
| `packages/tour-engine` | `src/geometry.test.ts`, `src/tour-navigator.test.ts`, `src/panorama-source.test.ts` | 18 |
| `tools/cad-importer` | `test/cad-importer.test.ts`, `test/ifc.test.ts` | 11 |
| `workers/render-processing` | unit tests | 5 |
| `packages/storage` | local and S3 drivers | 15 (2 need `S3_TEST_ENDPOINT`) |
| `packages/cubemap` | `src/cubemap.test.ts` | 5 |
| `apps/api` | `test/auth-rbac`, `tenancy`, `leads`, `publish`, `uploads-jobs`, `security`, `deploy-config`, `content`, `members`, `storage-s3`, `observability`, `invitations`, `mailpit`, `publication-history`, `publication-diff.unit`, `webhooks`, `visits`, `reservations`, `reservations-stripe`, `member-reset-link`, `translations` | 178 (3 need `S3_TEST_ENDPOINT`, 1 needs `MAILPIT_SMTP_URL`, 2 need `STRIPE_MOCK_URL`, e.g. `docker run -d -p 12111:12111 stripe/stripe-mock:v0.197.0`) |
| `apps/showroom` | `src/lib/kiosk.test.ts`, `src/lib/analytics.test.ts`, `src/i18n/resolve-locale.test.ts`, `src/lib/manifest.test.ts` | 12 |
| **Total** | | **279 passed, 0 failed, 8 skipped without `S3_TEST_ENDPOINT`, `MAILPIT_SMTP_URL` and `STRIPE_MOCK_URL`** (run 2026-11-18) |

The API tests start the real Fastify app with an in-memory PGlite database and cover 401, 403, 404, 409,
413, 415 and 429 responses, cross-organization access (IDOR), the role matrix, the lead honeypot and rate
limit, magic-byte checks on uploads, DWG rejection, IFC conversion and approval, and versioned publishing. `security.test.ts` covers role
changes and removed members on live sessions, the Origin check on writes and the absence of `/docs` in
production. `deploy-config.test.ts` covers relative media URLs and the production guard of the demo seed and the `ADMIN_PUBLIC_URL` rules. `invitations.test.ts` covers invitations
and password resets: no token in responses or in clear in the database, single use, expiry, revocation,
cross-organization 404, 202 for unknown emails, session revocation, the copyable invite link and the 503 of
self-service reset without SMTP in production, and the rate limit. `member-reset-link.test.ts` covers the
owner-issued reset link: single use, audit, 401/403, cross-organization 404 and the 409 for users in two
organizations. `mailpit.test.ts` sends a real email over SMTP and reads it back from Mailpit ([EMAIL.md](EMAIL.md)).

`packages/ui`, `packages/contracts`, `workers/*` and `apps/admin` have no unit tests of their own. `apps/showroom`
has only the kiosk-mode, analytics, locale-resolution and manifest-localization tests. Contracts are exercised through the API tests; the apps are covered by E2E.

The API files each start an in-memory PGlite database. With one worker per core (24 on the development PC) the
migrations of every worker compete for CPU and the setup hooks exceeded the 10 s timeout, so
`apps/api/vitest.config.ts` caps the workers at a third of the cores: 165 tests in about 15 s with 8 workers. If a
machine is already at full CPU, run them serially: `pnpm --filter @synapse/api exec vitest run --no-file-parallelism`.

With `PG_TEST_URL` the API tests run on real Postgres instead. Each test context creates its own database
`synapse_test_<uuid>` and drops it on close:

```bash
docker run -d --name synapse-pg-test -e POSTGRES_USER=synapse -e POSTGRES_PASSWORD=synapse -e POSTGRES_DB=synapse -p 5433:5432 postgres:17-alpine
docker compose up -d mailpit
cd apps/api && PG_TEST_URL=postgres://synapse:synapse@localhost:5433/synapse S3_TEST_ENDPOINT=http://localhost:9000 MAILPIT_SMTP_URL=smtp://localhost:1025 npx vitest run --no-file-parallelism
```

Run 2026-11-17: 110 passed and 4 skipped on PGlite; 114 passed on Postgres 17 with RustFS and Mailpit, with no
test database left behind.

### E2E (Playwright)

Configuration: `tests/playwright.config.ts`. Playwright starts three servers:

- API on :4000, re-seeded on every run into an isolated database `pglite://.data/pglite-e2e`;
- showroom on :3000 and admin on :3001 with `next start`.

If another app already listens on 3000, set `E2E_SHOWROOM_PORT` (for example `E2E_SHOWROOM_PORT=3002`).
The API started for the run then allows that origin in CORS.

Before running:

1. Run `pnpm assets:generate` once.
2. Run `pnpm build`.
3. Free port 4000: stop any dev API.

WebGL runs on SwiftShader (software rendering).

Projects:

| Project | Viewport | Runs |
|---|---|---|
| `desktop` | 1440×900 | Everything except `@touch` |
| `kiosk-1920` | 1920×1080 | `@kiosk` and `@visual` |
| `mobile` | Pixel 7 (touch, mobile UA) | `@touch` and `@visual` |

Specs (`tests/e2e`):

| Spec | Flow |
|---|---|
| `flow-a-visit` | Villa 6 360 tour: hotspot, room menu, floor plan modal, thumbnails; fast room switches during a transition do not break the viewer; keyboard focus and accessible hotspots |
| `flow-b-masterplan-lead` | Masterplan, select Villa 6, sheet, tour, another room, back with selection kept, lead submitted; filters synced with the list; lead validation, honeypot and consent |
| `flow-c-admin-publish` | Admin creates villa V9, publishes version 2 and the public site shows it; the diff of v2 lists V9 as added; restoring v1 shows V9 as removed, creates v3 «restaurada de v1» and the public site drops V9; the English name entered for V9 shows to an `en-US` visitor; VIEWER sees no write actions; bad login shows an error |
| `flow-d-hotspot-editor` | Create a hotspot by clicking the panorama, set its target, preview, publish, and navigate with it on the public tour |
| `flow-e-admin-content` | Gallery item with an uploaded image, point of interest with a coordinate error then fixed, floor-plan list; draw a camera route on the plan (undo, save, reload, download the JSON for Blender, clear); owner creates a VIEWER member who cannot see «Miembros», gets a wrong-current-password error, changes the password and logs in with it |
| `flow-f-invitations` | Needs `E2E_SMTP_URL` (Mailpit). Owner invites a SALES member, the link is read from Mailpit, the invitee accepts and appears in «Miembros»; then «¿Olvidaste tu contraseña?», reset link from Mailpit, the old password fails and the new one works. A second test generates a reset link from «Miembros» for the SALES user, uses it, and logs in with the new password |
| `flow-h-analytics` | Visiting Villa 6's sheet and tour sends visit events (204); the admin «Analítica» page lists V6 and its rooms, also over the last 7 days |
| `flow-i-reservation` | From Villa 5's sheet «Reservar con señal»: empty form shows 3 errors; a declined simulated payment shows an error, an approved one confirms V5; the admin «Reservas» page, filtered by «Pagada», lists V5. Two more tests intercept the API to act as Stripe: the form redirects to the returned `checkoutUrl` and the return page polls the status with the checkout token until PAID; a cancelled return shows a notice and a retry link back to the form |
| `flow-g-webhooks` | Owner creates a webhook to a local receiver from «Integraciones», the secret is shown once; a public lead arrives signed (HMAC checked in the test); the delivery log shows «Entregado»; the webhook is deleted |
| `flow-k-construction-progress` | `/obra` from the menu shows the seeded timeline newest first with the 60 % bar, and in English the translated title and date; the admin «Avance de obra» tab rejects 120 %, creates an entry at 75 % that lists first, and deletes it |
| `flow-l-amenities` | «Áreas» lists the four seeded amenities in order, translated in English; the admin «Amenities» tab rejects order -1, creates one that lists first, and deletes it |
| `flow-m-poi-description` | «Ubicación» shows a point's description only once it is selected, also in English |
| `flow-n-payment-plans` | Villa 3's sheet shows both seeded payment plans with the computed down payment, 24 installments of 22.750 € and the 468.000 € balance on handover, also in English; the admin «Formas de pago» tab rejects 101 %, creates a plan that lists first, and deletes it |
| `flow-o-buildings` | The admin «Edificios» tab rejects 0 floors and creates «Torre E2E» with 3 floors, placing its label by clicking the 3D model (the X/Y/Z fields fill in); Villa 3 is placed on «Piso 2», moved to «Piso 1» and back through the bulk-edit table (a villa outside the building has no floor select) and published. `/unidades` shows 3 floor chips (top first, empty floors disabled); picking «Piso 2» leaves only V3 and the sheet shows building and floor. The building is deleted and the development republished, so later specs see the seed |
| `flow-p-typologies` | `/unidades` shows one card per typology (m² range, bedrooms, «X de Y disponibles», «Desde» price). Picking «Villa 4D» presses the card and filters the grid to that typology; picking it again clears the filter |
| `flow-q-bulk-units` | Admin «Edición masiva»: an invalid price (`1.234`) is flagged, two prices are saved in one request («Guardar 2 cambios») and show in the units table, then restored |
| `flow-r-day-night` | Masterplan «Hora del día»: the slider moves to 21:00 (`data-night=true`), then ArrowLeft twice brings it to 19:00 (day again) |
| `flow-s-poi-route` | «Ubicación»: picking «Playa del Faro» shows «A N km en línea recta» and an OpenStreetMap «Cómo llegar» link (English too); when the map loads, `data-route` marks the drawn line; without `NEXT_PUBLIC_GOOGLE_MAPS_KEY` the «3D realista» toggle is absent |
| `flow-t-org-home` | «Proyectos» shows the organization name and both published demo projects with availability; opening «Mirador del Puerto» makes it the active development (`site-name`) and marks it as current. An editor sees no brand form in «Mi cuenta»; the owner changes tagline, color and uploads a PNG logo, `/proyectos` shows all three (`portfolio-logo`), and «Quitar logo» leaves the public portfolio with `logoUrl: null` (checked on the API because the browser caches the portfolio for 30 s) |
| `flow-u-amenity-labels` | On the masterplan (desktop) the «Piscina comunitaria» floating label opens its card with the description; clicking villa V1 closes it and shows the unit card |
| `flow-v-material-variants` | Villa 6 living: «Comparar materiales» starts on «Original», «Porcelanato» loads the `living-porcelanato` media and is pressed, «Original» comes back; after moving to the kitchen (no variants, no toggle) and back, the living is on «Original» again. Variants never show as rooms of their own; an `en-US` visitor sees the label as «Porcelain tile» |
| `flow-w-cutaway` | Villa 6: «Vista sin techo» starts unpressed; pressing it sets `data-cutaway-unit` on the canvas and the card lists «Terraza» and «Total construido»; pressing again clears it; with the view on, picking Villa 5 resets it |
| `flow-x-balcony` | Villa 6: «Vista desde el balcón» sets `data-balcony-unit`; pressing «Vista sin techo» replaces it (only one view at a time); pressing the balcony twice leaves both views off |
| `flow-y-home-plan` | Home: the site-plan section shows its heading, one plot per published villa (same as the units counter) and the status legend; «Ver en 3D» goes to `/masterplan` |
| `csp` | Masterplan, tour and location pages log no Content Security Policy violations (catches the production CSP blocking the GLB decoder's WebAssembly) |
| `kiosk` | Kiosk mode with Playwright's simulated clock: after 90 s idle the warning appears and 15 s later the showroom returns home with the search cleared; «Seguir navegando» cancels it; the mode persists across pages and `?kiosk=0` turns it off; no reset outside kiosk mode; an installed app stays in kiosk mode on a screen already set up |
| `i18n` | Switch to English: `lang`, menu, heading, unit count, status filter and page title change, the choice survives a reload, and switching back restores Spanish; with no cookie an `en-US` browser gets English; in English the tour rooms, hotspot and unit description show the seeded translations while the untranslated unit name stays in Spanish |
| `a11y-touch-visual` | Tab through the main menu with visible focus; at 1024 px the header fits the width and the menu opens from its button; select a villa with the keyboard; accessibility-tree snapshots (what a screen reader is given) of the main menu, Villa 3's card and the contact form with its errors; mobile menu, tap a villa, swipe the panorama and tap a hotspot; a two-finger pinch zooms the masterplan in (the gap between the V1 and V7 labels grows); 15 visual baselines (5 pages × 3 projects, 3D canvas masked) |

**Last full run (2026-11-30, after the balcony view from a tower floor): 81 passed, 0 failed, 2 skipped (3.0 min); `pnpm typecheck`, `pnpm test` (API 261 passed, 6 skipped; 3d-engine 36; showroom 32) and `pnpm build` exit 0.**

Previous run (2026-11-30, clean rerun after the drawn camera route and organization subdomains): 81 passed, 0 failed, 2 skipped (3.1 min); `pnpm typecheck`, `pnpm test` (API 261 passed, 6 skipped; 3d-engine 34; showroom 32) and `pnpm build` exit 0.

Previous run (same day, same code): 80 passed, 1 failed, 2 skipped (3.4 min). The failure was the Playwright worker process crashing (Windows exit code 0xC0000409) during `flow-d`; `flow-d`, `flow-e` and `flow-o` then passed on their own after a fresh seed (4 passed). `pnpm typecheck`, `pnpm test` (API 261 passed, 6 skipped; 3d-engine 34; showroom 32) and `pnpm build` exit 0. `flow-o` now clicks the first «Nuevo edificio» button, because the empty state shows a second one.

Previous run (2026-11-30, after translating the material variant label): 81 passed, 0 failed, 2 skipped (3.1 min); `pnpm typecheck`, `pnpm test` (API 257 passed, 6 skipped; 3d-engine 34; showroom 30) and `pnpm build` exit 0.

Previous run (2026-11-29, after the property type filter, the unit-aware WhatsApp message and the Villa 7 balcony panorama): 80 passed, 0 failed, 2 skipped (3.1 min); `pnpm typecheck`, `pnpm test` (API 253 passed, 6 skipped; showroom 30) and `pnpm build` exit 0.

Previous run (2026-11-29, after collapsing the header menu below 1280 px): 80 passed, 0 failed, 2 skipped (2.9 min); `pnpm typecheck`, `pnpm test` (API 253 passed, 6 skipped; showroom 27) and `pnpm build` exit 0.

Previous run (2026-11-28, after the optional Google 3D view): 79 passed, 0 failed, 2 skipped (2.8 min); `pnpm typecheck`, `pnpm test` and `pnpm build` exit 0. The Google 3D view itself was not exercised: there is no API key.

**Previous run (2026-11-28, after the dynamic home): 79 passed, 0 failed, 2 skipped (2.8 min); `pnpm typecheck` and `pnpm build` exit 0. The first run failed 4: the three home snapshots (changed by design, regenerated after a visual check) and `flow-y` (fixed plot count; the E2E data publishes one more villa than dev, so it now compares with the units counter).**

Previous full run (2026-11-28, after the balcony view): 78 passed, 0 failed, 2 skipped (2.8 min); `pnpm typecheck`, `pnpm test` and `pnpm build` exit 0 (API 253 passed, 6 skipped; showroom 25; 3d-engine 30).

Previous full run (2026-11-28, after the roofless view): 77 passed, 0 failed, 2 skipped (2.8 min).

Previous full run (2026-11-28, after material variants): 76 passed, 0 failed, 2 skipped (2.6 min); `pnpm test` exit 0 (API 253 passed, 6 skipped; showroom 25; domain 41). The first run of this slice failed 2 (`flow-d` hotspot target ambiguous with the variant, `flow-v` choice not reset on room change); both fixed before this run.

Previous full run (2026-11-28, after the POI route): 71 passed, 0 failed, 2 skipped (2.5 min); `pnpm test` exit 0 (API 237 passed, 6 skipped; domain 41).

Previous full run (2026-11-28, after the day/night slider): 70 passed, 0 failed, 2 skipped (2.5 min).

Previous full run (2026-11-28, after bulk unit editing): 69 passed, 0 failed, 2 skipped (2.4 min).

Previous full run (2026-11-28, after typology cards): 68 passed, 0 failed, 2 skipped (`flow-f-invitations`,
run without `E2E_SMTP_URL`), 2.3 min, on PGlite, with `E2E_SHOWROOM_PORT=3002`. The `unidades` baselines were refreshed
for the typology cards, and the `ficha-villa-6` mobile one because `flow-o` republishes after `flow-e` adds a gallery image,
so the mobile project (which runs after the desktop flows) now sees six gallery images.

Previous full run (2026-11-28, after buildings and floors): 66 passed, 1 failed (`ficha-villa-6` mobile, for that reason), 2 skipped.

Previous full run (2026-11-28, after payment plans): 66 passed, 0 failed, 2 skipped, 2.3 min.

Previous full run (2026-11-18, after the pinch and screen-reader tests): 53 passed, 0 failed, 0 skipped,
2.1 min, on PGlite, with `E2E_SHOWROOM_PORT=3002` and `E2E_SMTP_URL=smtp://localhost:1025`. The pinch test was
also checked the other way: with a scale of 1 (no pinch) it fails, the label gap stays at 169 px.

Previous full run (2026-11-18, after Stripe Checkout and the copyable links): 49 passed, 0 failed, 0 skipped,
1.9 min, with `E2E_SHOWROOM_PORT=3002` and `E2E_SMTP_URL=smtp://localhost:1025`.

Previous full run (2026-11-18, after reservations): 46 passed, 0 failed, 0 skipped, 2.1 min, with
`E2E_SHOWROOM_PORT=3002` and `E2E_SMTP_URL=smtp://localhost:1025`.

The first run after adding reservations had 45 passed and 1 failed: the `ficha-villa-6` mobile baseline, because
the sheet of an available unit now shows the «Reservar con señal» button. That baseline was refreshed; the others
were kept.

Previous full run (2026-11-18, after tour analytics): 45 passed, 0 failed, 0 skipped, 2.3 min, with
`E2E_SHOWROOM_PORT=3002` and `E2E_SMTP_URL=smtp://localhost:1025`.

Previous full run (2026-11-18, after lead webhooks): 44 passed, 0 failed, 0 skipped, 2.0 min. The run before it had 42 passed and 2 failed:
`flow-f` and the new `flow-g` got «Too many requests» on login, because seven admin flows log in from the same IP.
The E2E API now starts with `LOGIN_RATE_LIMIT=60`; the default stays 10 and the limit itself is covered by the API
security tests. `LEAD_RATE_LIMIT=60` does the same for leads (default 5), since the three device projects all submit leads.

Previous full run (2026-11-18, after publication rollback): 41 passed, 2 failed, 0 skipped, 2.8 min, with
`E2E_SHOWROOM_PORT=3002` and `E2E_SMTP_URL=smtp://localhost:1025`. `flow-c` failed because the browser had kept the
manifest for its 30 s `max-age` and still showed V9 after the restore; the test now checks the public site from a
new browser context, as a new visitor. `flow-f` hit the login rate limit again. Both run again together after the
fix: 3 passed.

Earlier run (2026-11-18): 42 passed, 1 failed, 0 skipped, 2.3 min, with `E2E_SMTP_URL=smtp://localhost:1025`.
The failure was `flow-f-invitations`: the earlier admin flows had used up the per-IP login rate limit and the
last login got «Too many requests». Run on its own 75 s later it passed (1 passed). The config pins the browser
locale to `es-ES`, because Playwright's default `en-US` would now switch the showroom to English.

Previous full run (2026-11-17): 40 passed, 0 failed, 0 skipped, 2.6 min, with `E2E_SHOWROOM_PORT=3002` because another
container held port 3000. It includes `kiosk.spec.ts`, `csp.spec.ts` and `flow-e-admin-content.spec.ts`, with the CSP
and security headers active. `flow-f-invitations` was added later and run on its own with `flow-e` on desktop
(2026-11-17, `E2E_SMTP_URL=smtp://localhost:1025`): 3 passed. Without `E2E_SMTP_URL` it is skipped.

On 2026-11-15 the full suite could not be rerun: another project's container held port 3000. `csp.spec.ts`
was run alone against the production Docker stack (`baseURL: http://showroom.localhost`, through Caddy).
It failed before the fix and passed after it. See the local stack test in [DEPLOYMENT.md](DEPLOYMENT.md).

Visual baselines live in `tests/e2e/a11y-touch-visual.spec.ts-snapshots/`. They are platform-specific
(`-win32`). Update them only on purpose, with `npx playwright test --update-snapshots`.

### E2E on Postgres

`E2E_DATABASE_URL` points the API that Playwright starts at a Postgres database instead of PGlite; the seed
runs against it first. Run 2026-11-18 against a throwaway Postgres 17 container:

```bash
docker run -d --name synapse-pg-e2e -p 5439:5432 -e POSTGRES_USER=synapse -e POSTGRES_PASSWORD=e2e -e POSTGRES_DB=synapse postgres:17
E2E_DATABASE_URL=postgres://synapse:e2e@localhost:5439/synapse E2E_SHOWROOM_PORT=3002 E2E_SMTP_URL=smtp://localhost:1025 pnpm test:e2e
```

Result: 49 passed, 0 failed, 0 skipped, 2.0 min (the suite before the pinch and screen-reader tests).

## Load test

`pnpm --filter @synapse/e2e test:load` (`tests/load/load-test.ts`, no dependencies) sends requests from
`CONCURRENCY` workers (default 20) for `DURATION_S` seconds (default 20) to `BASE_URL` (default
`http://localhost:4000`): `/health`, the public manifest, the hero image and the masterplan GLB. It prints
status counts and p50/p95/p99 per path and exits 1 on any 5xx or network error. It is meant for a local stack;
do not point it at the deployed VM without agreeing on it first.

Run 2026-11-18 against the local API (`pnpm --filter @synapse/api start`, PGlite, one process):

| Path | Statuses | p50 | p95 | p99 |
|---|---|---|---|---|
| `/health` | 200×10509 | 2.3 ms | 7.5 ms | 11.1 ms |
| manifest | 200×300, 429×10213 | 1.9 ms | 6.8 ms | 11.5 ms |
| `/media/demo/hero.jpg` | 200×10518 | 9.6 ms | 18.2 ms | 27.5 ms |
| `/media/demo/models/masterplan.glb` | 200×10519 | 20.8 ms | 35.5 ms | 56.5 ms |

42 059 requests, about 2 100 req/s, 0 failures. The manifest answers 429 after 300 requests in the minute:
that is the per-IP rate limit, which holds under load. Media and `/health` are outside the limit. The numbers
are from a development laptop with client and server on the same machine; the 1/8 OCPU VM will be much slower.

## Not automated

- Real GPU rendering. E2E uses SwiftShader.
- Redis. There is no Redis backend to test: the job queue is a Postgres table on purpose (ADR-006). The S3
  driver is tested against local RustFS only when `S3_TEST_ENDPOINT` is set (see [STORAGE.md](STORAGE.md));
  real R2/AWS is not tested.
- Listening with a real screen reader (NVDA, VoiceOver). The tests check the accessibility tree a screen reader
  receives, not how a given reader speaks it.

## Notes for writing new E2E tests

- Hotspot test ids are `hotspot-<slugify(label)>`.
- On mobile, the masterplan unit list is inside the drawer opened by the "Unidades y filtros" button.
- In the narrow mobile field of view most hotspots start off-screen. Use `swipe()` from `e2e/helpers.ts`
  to pan. It rests the finger before lifting so that Chrome starts no fling, because a fling swallows the
  click of the next tap.
