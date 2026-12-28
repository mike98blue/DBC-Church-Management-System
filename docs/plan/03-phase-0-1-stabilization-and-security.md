---
tags: [plan, phase0, phase1, security, ci, testing, codex]
status: active
phase: "0-1"
updated: 2026-12-28
---

# 🛡️ Phases 0 & 1: Branch Unification, Real Test Harness & P0 Security Remediation

> **Parent MOC:** [[00-master-roadmap]] · **Audit Baseline:** [[01-execution-audit]] · **Execution Rules:** [[02-codex-playbook]]

---

## Phase 0 — Branch Unification, Build Hygiene & Real Test Harness

### WP-00.1 — Reconcile `render-staging` into `main` & Clean Branch Sprawl
- **Goal:** Make `main` the single deployable source of truth (`[[BLUEPRINT]]` §28.2 trunk-based development).
- **Context:** `origin/render-staging` (`37fe513`) is 3 commits ahead of `main` (`db4caff`) and fixes `next build` on `web`/`admin` and DTO runtime validation on `api`. Over 50 merged/obsolete `origin/feature/*` branches remain on GitHub.
- **Files to Modify:**
  - `render.yaml`: Update `branch: render-staging` → `branch: main` (or keep staging tracking `main` after CI passes, per Render auto-deploy gate).
  - `.github/workflows/ci.yml`: Trigger CI on `push` to `[main, render-staging]` and all `pull_request` events so no staging branch bypasses CI again.
- **Actions & Acceptance Criteria:**
  - [ ] Merge `origin/render-staging` (`37fe513`) into `main` via reviewed PR.
  - [ ] Prune merged/abandoned `origin/feature/*` branches after confirming zero unmerged commits outside `main`.
  - [ ] Verify CI runs automatically on both `pull_request` and `push` to `main`.

---

### WP-00.2 — Fix Cold-Clone `typecheck`, Clean 29 ESLint Warnings & Align Toolchain Versions
- **Goal:** Ensure `pnpm lint && pnpm typecheck && pnpm test && pnpm build` succeeds in **any** order on a fresh clone with `--max-warnings 0` everywhere.
- **Root Causes (`[[01-execution-audit]]` §2):**
  1. `packages/db/src/schema/enums.ts` imports `@churchos/domain`, failing `pnpm typecheck` before `pnpm build` generates `packages/domain/dist/`.
  2. Root `eslint .` emits 29 `Unused eslint-disable directive` warnings in `apps/api/src/modules/**`, and `apps/api/package.json` lacks `"lint": "eslint . --max-warnings 0"`.
  3. Root `package.json` lists `"typescript": "^7.0.2"` and `"eslint": "^10.10.0"` while `pnpm-workspace.yaml` overrides downgrade them to `^5.9.3` and `^9.39.5`.
  4. `apps/cms/tsconfig.json` has `"include": ["src"]`, excluding `payload.config.ts` from `typecheck`.
- **Implementation Spec:**
  - Configure TypeScript project references (`composite: true`, `references` in `tsconfig.json`) across `packages/domain`, `packages/auth`, `packages/observability`, `packages/db`, and `apps/api`, OR wire `"pretypecheck": "pnpm --filter @churchos/domain --filter @churchos/auth --filter @churchos/observability --filter @churchos/db build"` in root `package.json`.
  - Remove all 29 unused `eslint-disable` comments in `apps/api/src/modules/**` and add `"lint": "eslint . --max-warnings 0"` to `apps/api/package.json` and root `"lint": "eslint . --max-warnings 0"`.
  - Fix `apps/admin/app/globals.css:53` (`end` → `flex-end` autoprefixer warning) and install/configure `@next/eslint-plugin-next` in `eslint.config.mjs`.
  - Align `package.json` `devDependencies` with the actual supported versions (`typescript: ~5.9.3`, `eslint: ^9.39.5`) and remove conflicting hack overrides.
- **Acceptance Criteria:**
  - [ ] Fresh `rm -rf packages/*/dist apps/*/dist && pnpm typecheck` exits `0`.
  - [ ] `pnpm lint` exits `0` with **0 errors and 0 warnings** across all workspace packages.

---

### WP-00.3 — Implement `@churchos/config` & `@churchos/test-utils` (Real Postgres Integration Harness)
- **Goal:** Replace empty placeholder packages `packages/config` and `packages/test-utils` with real shared env validation and an ephemeral PostgreSQL integration test harness.
- **Files to Create/Modify:**
  - `packages/config/src/env.ts` & `index.ts`: Export typed Zod schemas (`ApiEnvSchema`, `WebEnvSchema`, `AdminEnvSchema`, `WorkerEnvSchema`, `CmsEnvSchema`) with fail-fast validation messages.
  - `packages/test-utils/src/db-harness.ts`: Connect to `TEST_DATABASE_URL` (default `postgresql://churchos:churchos@localhost:5432/churchos_test`), run Drizzle migrations once per test suite, and expose `truncateAllTables(db)` / transactional test isolation helpers.
  - `packages/test-utils/src/factories.ts`: Synthetic entity builders (`createTestPerson`, `createTestHousehold`, `createTestUserWithRole`, `createTestFund`, `mintTestJwt` using an ephemeral Ed25519 JWKS for `OidcAuthGuard` live-mode verification!).
  - Root `package.json` & `apps/api/package.json`: Add `"test:integration"` script running `vitest run --config vitest.integration.config.ts`.
- **Acceptance Criteria:**
  - [ ] `@churchos/config` has unit tests covering valid, missing, and unsafe production env combinations.
  - [ ] `@churchos/test-utils` boots against local Docker Postgres, runs all 22 migrations cleanly, seeds a test user + role + scope, and verifies an end-to-end NestJS `Test.createTestingModule({ imports: [AppModule] })` HTTP `supertest` request.

---

### WP-00.4 — Upgrade CI & Playwright to Real PostgreSQL + Real Browser UI E2E
- **Goal:** Eliminate false-green `500` tests (`e2e/portal.spec.ts`) and test real compiled apps against a migrated PostgreSQL 16 database in GitHub Actions.
- **Files to Modify:**
  - `.github/workflows/ci.yml`:
    - Add `services: postgres: image: postgres:16-alpine` (matching AWS RDS / Render Postgres major version; update `docker-compose.yml` from `postgres:18-alpine` to `postgres:16-alpine` for dev/prod parity).
    - Run `pnpm db:migrate` and `pnpm test:integration` in CI `test` job.
    - In CI `e2e` job, run `pnpm db:migrate && pnpm db:seed`, start `apps/api` (`:4000`), `apps/web` (`:3000`), and `apps/admin` (`:3001`), and run browser Playwright specs.
  - `playwright.config.ts`: Configure multi-server `webServer` array for `api`, `web`, and `admin`.
  - `e2e/smoke.spec.ts` & `e2e/portal.spec.ts` & `e2e/admin-smoke.spec.ts`:
    - Delete `expect([200, 403, 500])` assertions!
    - Verify real browser navigation on `http://localhost:3000` (home, events) and `http://localhost:3001/admin` (authenticated staff login → create synthetic person → see person in table → export CSV) plus strict `401`/`403` API checks.
- **Acceptance Criteria:**
  - [ ] Zero occurrences of `500` inside expected Playwright status arrays anywhere in `e2e/`.
  - [ ] CI runs real PostgreSQL migrations, `test:integration`, and multi-app browser Playwright E2E on every PR.

---

### WP-00.5 — Add Missing `.github` AI Governance Files & Reconcile Vault Drift
- **Goal:** Bring repository governance and Obsidian documentation into 100% alignment with actual code (`[[BLUEPRINT]]` §34–35, `[[01-execution-audit]]` §5).
- **Files to Create/Modify:**
  - Create `.github/copilot-instructions.md` and `.github/instructions/{giving,care,checkin,auth,migrations}.instructions.md` referencing `[[AGENTS]]` and `[[02-codex-playbook]]`.
  - Update `.github/CODEOWNERS` to explicitly cover `/apps/api/src/modules/giving/`, `/apps/api/src/modules/care/`, `/apps/api/src/modules/checkin/`, `/apps/api/src/common/guards/`, `/packages/auth/`, `/packages/db/`, and `/infrastructure/`.
  - Update `README.md` (Drizzle ORM selected per ADR 0007; updated scripts including `test:integration`).
  - Add status banners to stale notes in `docs/notes/` (`member-portal.md`, `payload-install.md`, `pwa-offline.md`, `g02-public-giving.md`, `g08-donor-matching.md`, `directory-admin.md`, `e08-event-admin.md`, `security-remediation-backlog.md`) pointing to their active Work Packages in `[[00-master-roadmap]]`.

---

## Phase 1 — P0 Security, RBAC Scope & Financial Integrity Fixes

> [!CAUTION]
> Every Work Package in Phase 1 touches sensitive security, auth, database, or financial boundaries (`[[SECURITY]]`). Every PR requires negative authorization integration tests against real PostgreSQL and human review before merge.

### WP-01.1 — Harden `OidcAuthGuard` Unsigned Dev Auth & `staging.ts` Production DB Lock (`[CRIT-03]`, `[CRIT-15]`)
- **Files:** `apps/api/src/common/guards/oidc-auth.guard.ts`, `apps/api/src/main.ts`, `apps/api/src/staging.ts`, `apps/admin/middleware.ts`.
- **Changes:**
  1. In `OidcAuthGuard`, only permit unsigned base64 dev tokens when **all three** hold: `process.env.NODE_ENV === 'development'` **AND** `process.env.ALLOW_UNSIGNED_DEV_AUTH === 'true'` **AND** neither `OIDC_JWKS_URI` nor `OIDC_JWKS_JSON` is set. Log a startup warning when enabled; fail closed (`401 Unauthorized`, not `403`, when `Authorization` header is missing/invalid; `403 Forbidden` when authenticated actor lacks permission). *(Note: update existing tests expecting `401` vs `403` semantics cleanly and document in OpenAPI.)*
  2. In `apps/api/src/staging.ts`, require an explicit env flag `CHURCHOS_STAGING_SANDBOX=true` **and** verify a database table/meta sentinel (refuse to boot or seed if `CHURCHOS_ENV=production` or if non-synthetic users exist without the staging sentinel).
  3. In `apps/admin/middleware.ts`, replace `password !== expected` string comparison with `crypto.timingSafeEqual` over UTF-8 buffers (or SHA-256 digests so length isn't leaked).
- **Required Tests:**
  - Unit + integration tests proving `NODE_ENV=test` or `NODE_ENV=staging` **rejects** unsigned tokens when `ALLOW_UNSIGNED_DEV_AUTH` is unset or `NODE_ENV !== 'development'`.

---

### WP-01.2 — Fix PostgreSQL TLS Verification & Real Database `/healthz` Probe (`[CRIT-04]`)
- **Files:** `packages/db/src/client.ts`, `apps/api/src/db/db.module.ts`, `apps/api/src/health/health.controller.ts`.
- **Changes:**
  1. In `packages/db/src/client.ts`: Remove unconditional `ssl: { rejectUnauthorized: false }`. Default SSL verification to `rejectUnauthorized: true` when SSL is enabled (allowing custom CA via `DATABASE_CA_CERT` or explicit opt-out `DATABASE_SSL_REJECT_UNAUTHORIZED=false` documented only for providers without public CA chains).
  2. In `DbModule`: Fail startup outside unit-test harnesses if `DATABASE_URL` is missing unless `ALLOW_NULL_DB_FOR_UNIT_TESTS=true`.
  3. Add `GET /healthz` (liveness: process up) and `GET /readyz` (readiness: executes `SELECT 1` with 2s timeout against PostgreSQL, returning `503` on DB failure). Update `render.yaml` health check and `[[production-outage]]` runbook.
- **Required Tests:** Integration test verifying `/readyz` returns `200` when Postgres is up and `503` when pool query fails.

---

### WP-01.3 — Fix Financial Data Leaks in Giving & Dashboard (`[CRIT-01]`, `[CRIT-02]`)
- **Files:** `apps/api/src/modules/giving/giving.controller.ts`, `giving.service.ts`, `apps/api/src/modules/dashboard/dashboard.controller.ts`, `dashboard.service.ts`.
- **Changes:**
  1. **`GET /api/v1/giving/contributions`**:
     - Support optional query `?personId=<uuid>` (`ParseUUIDPipe`).
     - If `hasScope(actor, PERMISSIONS.GIVING_READ, 'organization')`: return paginated contributions (with joined donor person name + fund allocations), optionally filtered by `personId` / `fundId` / `status` / date range.
     - Else if `hasPermission(actor, PERMISSIONS.GIVING_READ)` and `actor.personId`: strictly enforce `WHERE donors.person_id = actor.personId` (and throw `403` if `?personId` requests anyone else!).
     - Else throw `403`.
  2. **`GET /api/v1/dashboard/summary`**:
     - Require `organization` scope on `people.read` for `totalPeople`.
     - Only compute and return `totalGivingCents` (filtering `WHERE status IN ('succeeded', 'refunded')`) when `hasScope(actor, PERMISSIONS.GIVING_READ, 'organization')`; otherwise return `totalGivingCents: null`.
- **Required Tests:**
  - PostgreSQL integration tests proving:
    - Member A (`giving.read` self-scoped) calling `GET /api/v1/giving/contributions` sees **only** Member A's gifts, never Member B's gifts, and gets `403` for `?personId=<Member B>`.
    - Group leader (`people.read` without `giving.read`) calling `GET /api/v1/dashboard/summary` receives `totalGivingCents: null` (or `403` if not org-scoped).

---

### WP-01.4 — Fix Resource Scope, Ownership & Self-Escalation Bugs Across 7 Controllers (`[CRIT-07]`)
- **Files:**
  - `apps/api/src/modules/checkin/checkin.controller.ts` & `checkin.service.ts`
  - `apps/api/src/modules/scheduling/scheduling.controller.ts`
  - `apps/api/src/modules/people/people.controller.ts`, `people.service.ts`, `tags.controller.ts`, `custom-fields.controller.ts`, `duplicate.controller.ts`
  - `apps/api/src/modules/households/households.controller.ts` & `households.service.ts`
- **Changes:**
  1. **`GET /api/v1/checkin/roster`**: Require `hasScope(actor, PERMISSIONS.CHECKIN_OPERATE, 'organization') || hasPermission(actor, PERMISSIONS.CHECKIN_ADMIN)` and validate `eventId` / `roomId` with `ParseUUIDPipe`. Household-only parents cannot enumerate the room roster.
  2. **`POST /api/v1/scheduling/availability`**: Enforce `if (actor?.personId !== dto.personId) assertCanAccessResource(actor, PERMISSIONS.SCHEDULING_MANAGE, false)`. Also allow volunteers to read their **own** assignments on `GET /api/v1/scheduling/assignments?personId=<self>`.
  3. **`PATCH /api/v1/people/:id`**: When caller is self-owner (`actor?.personId === id`) **without** `organization` scope on `people.write`, forbid mutating `status` (throw `403 Forbidden` if `dto.status` is present and differs). Also fix `PeopleService.list()` (`[CRIT-12]`): combine `q` **AND** `status` with Drizzle `and(...)`, and execute a separate `SELECT count(*)` query for accurate `total`.
  4. **`TagsController`, `CustomFieldsController`, `DuplicateController`**: Require `organization` scope (`assertCanAccessResource(..., false)`) on all tag definitions/assignments, custom-field definitions/values, and duplicate checks; add `ParseUUIDPipe` on all `personId` params/queries.
  5. **`GET /api/v1/households/:id`**: Check whether `actor.personId` is a member of household `:id` in `HouseholdsService`; pass `isMember` to `assertCanAccessResource(actor, PERMISSIONS.HOUSEHOLDS_READ, isMember)` so members can view their own household!
- **Required Tests:** Dedicated negative + positive integration tests for every single route above (`[[test-coverage-matrix]]`).

---

### WP-01.5 — Fix Public/Authenticated Access Controls on Events, Forms & Communications (`[CRIT-08]`)
- **Files:**
  - `apps/api/src/modules/events/events.controller.ts`, `events.service.ts`, `dto/*`
  - `apps/api/src/modules/forms/forms.controller.ts`, `forms.service.ts`
  - `apps/api/src/modules/communications/communications.controller.ts`, `bounce.controller.ts`, `bounce.service.ts`
- **Changes:**
  1. **Private Event Registration:** In `EventsService.register()`, if `event.visibility === 'private'`, require `actor` to have `events.manage` (org scope) or be an authenticated invited/authorized member; reject anonymous callers with `403`. Wrap capacity check + insert in a `SELECT ... FOR UPDATE` transaction on the `events` row so concurrent registrations cannot exceed `capacity`. Replace inline `{ personId: string }` on `POST /:id/attendance` with a validated `RecordAttendanceDto` (`@IsUUID('4')`) and verify `personId` exists.
  2. **Authenticated Forms (`F-05`):** In `FormsController.get()` and `submit()`, if `form.visibility === 'authenticated'`, allow any authenticated active user (`actor !== null` with `forms.submit` or linked `personId`); keep `visibility === 'staff'` restricted to `forms.manage`. Filter public/authenticated `get()` to `formVersions.status = 'published'` (ordered by `desc(version)` `limit(1)`).
  3. **Signed Unsubscribe & Verified Bounce Webhooks:**
     - Replace raw UUID `POST /api/v1/communications/unsubscribe/:personId` with `POST /api/v1/communications/unsubscribe` accepting an HMAC-SHA256 signed token (`token` encoding `{ personId, channel, exp }`, keyed by `UNSUBSCRIBE_HMAC_SECRET`), plus authenticated self-service preference toggle (`PUT /api/v1/communications/preferences/me`).
     - Gate `POST /api/v1/communications/webhook/bounce` behind webhook signature/secret verification (`EMAIL_WEBHOOK_SECRET`), strict `@IsEnum(['bounced', 'complained', 'delivered'])`, and target a specific `messageId` / provider delivery ID rather than corrupting all historical `message_recipients` for a person.
- **Required Tests:** Integration tests covering concurrent event capacity lock, private event `403`, authenticated form `200`/`401`, invalid unsubscribe HMAC `400`/`403`, and unsigned bounce webhook `401`.

---

### WP-01.6 — Fix Rate Limiter Memory/Redis Bug & Configure Strict CORS (`[CRIT-09]`)
- **Files:** `apps/api/src/common/guards/rate-limit.guard.ts`, `apps/api/src/main.ts`, `packages/db/src/schema/rate-limits.ts` (optional Postgres bucket store or `ioredis` store).
- **Changes:**
  1. Remove the fake `else if (process.env.REDIS_URL)` branch in `RateLimitGuard`.
  2. Key buckets by **route template** (`${req.method}:${req.route?.path ?? req.baseUrl}:${clientIp}`) instead of raw `req.path` so random UUIDs cannot explode key cardinality.
  3. Replace the O(N) full-map scan on every request with O(1) key lookup + periodic timer sweep (`unref()`) in `InMemoryRateLimitStore`, and implement a real shared store (`PostgresRateLimitStore` using `INSERT ... ON CONFLICT DO UPDATE` or `RedisRateLimitStore` when `REDIS_URL` is configured).
  4. Configure `app.enableCors({ origin: allowedOriginsFromConfig, credentials: true })` in `apps/api/src/main.ts` and disable Swagger `/docs` & `writeFileSync('openapi.json')` at runtime when `NODE_ENV === 'production'` (generate `openapi.json` strictly via `pnpm --filter @churchos/api openapi:generate` in build/CI).
- **Required Tests:** Unit + integration tests verifying UUID path parameters share the same rate-limit bucket and disallowed CORS origins are rejected.

---

### WP-01.7 — Enforce Database Referential Integrity & Append-Only Audit Log
- **Files:** `packages/db/src/schema/{events,groups,scheduling,forms,audit}.ts` + new additive Drizzle SQL migration `0022_*.sql`.
- **Changes (Additive Migration `0022`):**
  1. Clean any orphan test rows safely, then add `.references(() => people.id, { onDelete: 'cascade' })` FKs on `event_registrations.person_id` and `event_attendance.person_id`.
  2. Add `unique('group_members_group_person_key').on(table.groupId, table.personId)` on `group_members`.
  3. Add `unique('availability_person_date_key').on(table.personId, table.date)` on `volunteer_availability` (with upsert semantics in `SchedulingService`).
  4. Add `required_bool boolean NOT NULL DEFAULT false` (or safe cast migration of `form_fields.required` from `'true'`/`'false'` text to `boolean`).
  5. Add a PostgreSQL trigger `prevent_audit_events_mutation` raising an exception on `UPDATE` or `DELETE` against `audit_events` so audit history is immutable at the database layer.
- **Required Tests:** Migration + integration tests proving duplicate group membership returns `409 Conflict` and `DELETE FROM audit_events` is rejected by PostgreSQL.

---

### WP-01.8 — Refactor Flat `AppModule` into Encapsulated NestJS Domain Modules + Response DTOs
- **Files:** `apps/api/src/app.module.ts`, `apps/api/src/modules/*/*.module.ts`, `apps/api/src/modules/*/dto/*-response.dto.ts`.
- **Changes:**
  - Create explicit `@Module()` classes for each of the 21 domains (`AuditModule`, `UsersModule`, `PeopleModule`, `HouseholdsModule`, `GroupsModule`, `EventsModule`, `CalendarModule`, `FormsModule`, `GivingModule`, `CommunicationsModule`, `SmsModule`, `CareModule`, `CheckinModule`, `SchedulingModule`, `FacilityModule`, `WorshipModule`, `DirectoryModule`, `BackgroundChecksModule`, `ImportModule`, `ReportingModule`, `DashboardModule`).
  - Export only public domain services (`AuditService`, `PeopleService`, etc.) to enforce modular-monolith boundaries (`[[0001-modular-monolith]]`).
  - Map controller outputs through explicit `@ApiProperty()` response DTOs (stripping `rawPayload`, `pickupCode`, etc.) and regenerate `apps/api/openapi.json`.
- **Acceptance Criteria:**
  - [ ] `AppModule` imports domain modules cleanly with zero circular dependencies.
  - [ ] `apps/api/openapi.json` documents typed request **and** response schemas for every endpoint.
