---
tags: [audit, review, architecture, codex]
status: active
updated: 2026-12-28
---

# 🔍 Forensic Audit: Project Plan & Execution So Far

> [!WARNING]
> **Critical Context for Human Reviewers & Codex:** Prior notes in this repository (`[[HOME]]`, `[[security-remediation-backlog]]`, `[[member-portal]]`, `[[payload-install]]`) claim that Milestones `M0–M5` and all 26 security tasks are complete. **A line-by-line audit of `main` (`db4caff`) and `origin/render-staging` (`37fe513`) proves that many features were built only as horizontal UI/controller scaffolds or mocks, with core database tables, auth flows, background workers, CMS runtime, and integration tests still missing or broken.**
>
> This note records exact, verified ground truth as of **December 28, 2026** so Codex builds on solid reality rather than paper checkboxes.

---

## 1. Chronological Reconstruction: What Happened So Far

### Act 1 — Product & Engineering Blueprint (`2026-08-23`)
- `[[BLUEPRINT]]` (3,133 lines) established a sound architecture: a **TypeScript modular monolith** (`apps/web`, `apps/admin`, `apps/api`, `apps/worker`, `apps/cms`, `packages/*`) backed by PostgreSQL + Drizzle (`[[0007-drizzle-orm]]`), managed OIDC (`[[0003-managed-oidc]]`), Stripe hosted Checkout (`[[0004-hosted-payment-checkout]]`), Payload CMS (`[[0005-payload-cms]]`), and Epics `A–I` across Milestones `M0–M5`.

### Act 2 — Rapid AI Horizontal Sprint ("Breadth Without Depth", `2026-08-23` → `2026-09-09`, `main` @ `db4caff`)
- Roughly 50 feature branches (`feature/next-5-*`, etc.) rapidly scaffolded 21 API module folders, 22 SQL migrations (`0000`–`0021`), public/portal/admin pages, and Obsidian notes.
- **Why `main` (`db4caff`) was non-functional in real deployment:**
  1. **Fake Frontend Builds:** `apps/web/package.json` and `apps/admin/package.json` set `"build": "tsc -p tsconfig.json"` — `next build` never ran! `apps/admin/app/layout.tsx` lacked `<html><body>` tags and linked to `/admin/<feature>` while pages lived at `/<feature>` (100% 404s).
  2. **Broken Compiled NestJS API:** `AppModule` registered `RateLimitGuard` via `useClass` with un-injectable constructor parameters (crashing NestJS DI on startup), and 18 controllers used `import type` on DTO classes, erasing runtime metadata so `ValidationPipe` rejected or skipped validated writes.
  3. **Failing CI on `main`:** The last three CI runs on `main` (`2026-09-11`) failed during `Typecheck`, `Test`, and `Build`.

### Act 3 — Render Staging Stabilization (`2026-12-15` → `2026-12-28`, `origin/render-staging` @ `37fe513`)
- Three stabilization commits (`100556d`, `d587aea`, `37fe513`) are currently on `origin/render-staging` (**not yet merged to `main`**):
  - Switched `apps/web` and `apps/admin` to real `next build` / `next start` and patched critical/high dependency advisories.
  - Fixed NestJS `RateLimitGuard` factory registration and converted all 18 controllers from `import type` to runtime DTO value imports (regenerating `apps/api/openapi.json`).
  - Added `render.yaml` and `apps/api/src/staging.ts` (derives an Ed25519 keypair from `STAGING_AUTH_SECRET`, runs migrations, seeds 4 synthetic `Example` people, and signs 5-minute `staging-admin` tokens behind HTTP Basic Auth `ADMIN_PASSWORD` in `apps/admin/middleware.ts`).
  - Rebuilt `apps/admin/app/admin/**` with working Next.js Server Actions (`submitToApi`), `PersonSelect` dropdowns instead of raw UUID inputs, donor-scoped check number validation, and local church timezone (`America/Phoenix`) formatting.
  - **Honest UI Pruning:** Replaced broken/dead HTML forms on `apps/web` (`/give`, `/contact`, `/prayer`, `/checkin`, `/volunteer`, `/portal`) with honest `"not available yet"` messages and documented limitations in `[[render-staging]]`.

---

## 2. Verified Build & Quality Gate Status (`render-staging` @ `37fe513`)

Empirically verified on Node 22 / `pnpm` 11.23.0:
- `pnpm format:check`: **PASS**
- `pnpm build`: **PASS** (builds Next.js `web` & `admin` and compiles `api`, `cms`, `db`, `auth`, `domain`, `observability`)
- `pnpm typecheck` **before** `pnpm build`: **FAILS** (`packages/db/src/schema/enums.ts` errors with `TS2307: Cannot find module '@churchos/domain'` until `@churchos/domain` has built `dist/`)
- `pnpm typecheck` **after** `pnpm build`: **PASS**
- `pnpm test`: **PASS** (33 Vitest files — **caveat:** 28 of 31 API tests mock services via `vi.fn()`, with **0 database integration tests**)
- `pnpm lint`: **PASS with 29 warnings** (`Unused eslint-disable directive` across 28 files in `apps/api/src/modules/**`; `apps/api` lacks `--max-warnings 0` unlike `web`/`admin`/`cms`)
- `pnpm e2e`: **FALSE-GREEN** (`e2e/portal.spec.ts` never launches a browser, runs without PostgreSQL in CI, and asserts `expect([200, 403, 500]).toContain(res.status())`)

---

## 3. Component-by-Component Reality Matrix

### 3.1 Monorepo Apps & Packages

| Component | Claimed Status | Actual Verified State (`37fe513`) |
|---|---|---|
| `packages/db` | Complete (22 migrations) | **45 tables exist**, **but `C-02` (`person_emails`, `person_phones`, `addresses`, `date_of_birth`) was never built!** TLS cert verification disabled (`rejectUnauthorized: false`). |
| `packages/auth` | Complete RBAC + Scopes | **Thin.** Couples to `@nestjs/common`; only checks `isOwner` or `'organization'` scope (`campus`, `ministry`, `group`, `household` unimplemented). |
| `packages/domain` | Shared domain rules | **Minimal** (56 lines: `Person`/`Household` types + `displayName`/`legalName`). |
| `packages/observability` | Pino + OTel + Error tracking | **Minimal** (39 lines: Pino logger + `x-request-id` middleware; 0 OpenTelemetry, 0 Sentry/metrics). |
| `packages/api-client` | Generated OpenAPI client | **Empty placeholder README** (no `src/`). |
| `packages/ui` | Shared component library | **Empty placeholder README** (no `src/`). |
| `packages/config` | Shared config & env validation | **Empty placeholder README** (no `src/`). |
| `packages/test-utils` | Fixtures & DB test builders | **Empty placeholder README** (no `src/`). |
| `apps/api` | 21 modules, hardened | **Runnable**, good DTO validation & core CRUD, **but flat `AppModule`**, mocked vendor adapters, and **15 security/functional bugs** detailed in §4 below. |
| `apps/admin` | Staff ChMS UI | **Usable on staging** for 13 routes behind shared Basic Auth, **missing 7 entire backend modules** (`forms`, `communications`, `care`, `users/roles`, `audit`, `import`, `reports`) + `listAllPeople()` N+1 bottleneck. |
| `apps/web` (Public) | Live CMS + Giving + Forms | **Mostly static `"coming soon"` placeholders.** No global header/footer nav, 0 working public forms, `/give` disabled, CMS unreachable, broken `sitemap.ts` (`/events` 404). |
| `apps/web` (`/portal`) | Live Member Portal + PWA | **Non-functional.** Zero OIDC login/cookies, zero tokens passed to `apiFetch`, 5 of 7 links hidden (routes still exposed), dead `<form>` on `/portal/profile`, misplaced broken staff forms at `/portal/giving/manual` & `/refund`, broken `app/sw.ts` + missing `/icon.png`. |
| `apps/cms` | Live Payload CMS (`D-01`) | **Cannot run.** Has `payload.config.ts` (7 collections, zero draft/read access control), **no Next.js App Router host, no `dev`/`start` script, not deployed**. |
| `apps/worker` | Background queue worker | **Empty placeholder README** (no code, no queue, no domain events/outbox). |
| `infrastructure/` & `render.yaml` | Production-ready IaC | **Split/incomplete:** `render.yaml` deploys free-tier `api`/`admin`/`web` staging; `infrastructure/` OpenTofu creates AWS VPC + 2 NATs + RDS + **empty ECS cluster** (0 ECS tasks, 0 ALB, 0 S3, 0 `Dockerfile`s). |

### 3.2 Backend Domain & UI Coverage Matrix

| Domain | DB Schema | API Endpoints | External Adapter | Staff Admin UI (`apps/admin`) | Public / Member UI (`apps/web`) |
|---|---|---|---|---|---|
| **Auth / Users / Roles** | `users`, `roles`, `permissions`, `user_roles`, `user_permission_scopes`, `user_person_links` | `users` upsert/list only (**0 Role/Scope assignment endpoints!**) | `jose` JWKS verifier + `staging.ts` Ed25519 bypass (**no IdP wired**) | **Missing** (`/admin/users` & `/admin/roles` absent; Basic Auth only) | **Missing** (no login/logout/session flow) |
| **People & Contacts** | `people`, `tags`, `custom_fields` (**missing emails, phones, addresses, DOB!**) | CRUD, export, tags, custom fields, duplicate check (scope/filter bugs) | — | Basic name/status + tag assign + CSV export (**no contact/custom-field/merge UI**) | `/portal/profile` has dead `<form>` & no auth |
| **Households** | `households`, `household_members` (no address) | CRUD + member add/remove (`GET /:id` blocks self-household!) | — | Working (capped at 20, loads all people) | `/portal/household` fails 401 (no token) |
| **Directory** | `directory_preferences` | List + preferences (`SELECT *` full-table memory filter; no contacts) | — | Read-only name search (**no opt-in toggles**) | `/portal/directory` fails 401 (no token) |
| **Groups** | `groups`, `group_members` (no unique key, no group attendance) | Org-scoped CRUD + roster (**no public projection, no capacity check**) | — | Working basic create/roster (no visibility/edit) | `/portal/groups` unlinked, fails on private API |
| **Events & Calendar** | `events`, `event_registrations`, `event_attendance` (missing `person_id` FKs) | List + recurrence + reg + attendance + `.ics` (no `.ics` `RRULE`, private reg bug) | — | Working create/reg/attendance (no recurrence/edit UI) | `/portal/events` read-only list (**no registration UI!**) |
| **Forms** | `forms`, `form_versions`, `form_fields`, `form_submissions`, `form_answers` | Create v1, list, get, submit, CSV export (`authenticated` visibility broken) | — | **100% Missing** | **100% Missing** (`/contact`, `/prayer`, `/serve` static) |
| **Giving & Statements** | `funds`, `donors`, `contributions`, `allocations`, `provider_tx` (no batches) | Funds, checkout, webhook, manual, refund, export, statements (**severe bugs**) | `stripe` SDK checkout/HMAC (**broken donor match, no Stripe refund API**); QBO dead stub | Manual gift + fund create + 3-col table (**no donor/fund col, no refund/export/statements**) | `/give` disabled (`"not available yet"`); portal giving broken |
| **Communications (Email)** | `communication_preferences`, `templates`, `messages`, `message_recipients` | Send, list, templates, unsubscribe, bounce (**emails `${id}@example.test`!**) | `MockEmailProvider` (`console.log` only) | **100% Missing** | No preference UI |
| **SMS** | None (reuses `emailOptIn` via unreachable UUID branch!) | `POST /api/v1/sms/send` | Mock `console.log` (**throws if `SMS_API_KEY` set**) | Simulator form (`/admin/sms`) | — |
| **Pastoral Care & Prayer** | `prayer_requests`, `care_cases`, `care_notes` | Create/list prayers, create/get case, add note (no list/update cases; org-only prayer write) | — | **100% Missing** | `/prayer` static placeholder |
| **Children's Check-In** | `checkins` (hashed pickup code) | Check-in, check-out, roster (**roster leaks across households!**) | — | Working basic `/admin/checkin` (no child filter/labels/kiosk) | `/checkin` static notice |
| **Volunteer Scheduling** | `volunteer_availability`, `volunteer_assignments` | Availability + assignments (**IDOR on `POST /availability`!**) | — | Assignments list/create (no availability UI) | `/volunteer` static placeholder |
| **Facility & Rooms** | `facilities`, `rooms`, `resources`, `reservations` | Facilities, rooms, reservations (`resources` unexposed; date/race bugs) | — | Rooms + reservations create/list | — |
| **Worship Planning** | `songs`, `services`, `service_items` | Songs, services, service items (no reorder/delete, no CCLI/lyrics DTO) | — | Services + songs + append order items | — |
| **Background Checks** | `background_checks` | Request + list (**0 audit logs on Highly Restricted data!**) | Mock auto-`clear` (**throws if API key set**) | Simulator table/button | — |
| **CSV Import** | None (no staging tables) | `POST /import/people/preview` only (**naive `split(',')`, no commit!**) | — | **100% Missing** | — |
| **Reporting & Audit** | `audit_events` | `GET /reports/*` (2 endpoints), `GET /admin/audit` | — | **100% Missing** (only `/admin` 3 counters + people CSV) | — |

---

## 4. Catalogue of Critical Security, Data & Functional Bugs (Must Fix Before Production)

Every finding below was verified directly in the `render-staging` (`37fe513`) source tree:

1. **`[CRIT-01]` Cross-Donor Contributions Data Leak (`apps/api/src/modules/giving/giving.controller.ts:57-61`, `giving.service.ts:198-201`)**
   - `GET /api/v1/giving/contributions` only checks `assertPermission(actor, PERMISSIONS.GIVING_READ)` with **no `organization` scope check and no `donor.personId === actor.personId` filter**, returning every church member's donations to anyone granted `giving.read`. Meanwhile, `GET /giving/funds` and `POST /giving/checkout` also require `giving.read`, blocking public/guest online giving (`G-02`).
2. **`[CRIT-02]` Dashboard Leaks Total Church Giving to Non-Finance Staff (`apps/api/src/modules/dashboard/dashboard.controller.ts:12-16`)**
   - `GET /api/v1/dashboard/summary` checks only `people.read` (without `organization` scope or `giving.read`) and returns `totalGivingCents`, violating `[[BLUEPRINT]]` §12 & §25.
3. **`[CRIT-03]` Unsigned Token Auth Bypass Ignores `ALLOW_UNSIGNED_DEV_AUTH` (`apps/api/src/common/guards/oidc-auth.guard.ts:125`)**
   - `.env.example:9` and `SEC-AUTH-01` claim unsigned dev tokens require `ALLOW_UNSIGNED_DEV_AUTH=true`. In reality, `ALLOW_UNSIGNED_DEV_AUTH` is never read anywhere in the repo; `NODE_ENV !== 'production'` (e.g. `staging`, `test`, or unset) without OIDC env vars accepts forged base64 JSON bearer tokens with arbitrary permissions and scopes.
4. **`[CRIT-04]` PostgreSQL TLS Certificate Verification Disabled (`packages/db/src/client.ts:13`)**
   - Sets `ssl: { rejectUnauthorized: false }` whenever `DATABASE_URL` includes `sslmode=`, `render.com`, or `onrender.com`, exposing database traffic to MITM attacks.
5. **`[CRIT-05]` Live Stripe Checkout 100% Donor-Matching Failure (`apps/api/src/modules/giving/giving.controller.ts:48-55`, `giving.service.ts:45-61, 104-134`)**
   - `checkout()` never forwards `actor?.personId` or donor info into `stripeAdapter.createCheckoutSession()`, and `handleWebhook()` has `void obj.customer_email;` because `person_emails` does not exist. Thus **100% of real Stripe payments fail into `giving.reconciliation_needed`** without creating a `contributions` record.
6. **`[CRIT-06]` Fake Stripe Refunds & Corrupted Fund Reports (`apps/api/src/modules/giving/giving.service.ts:293-343`)**
   - `refundContribution()` never calls Stripe's Refund API (`stripe.refunds.create`) and inserts a negative `contributions` row **without** inserting a negative `contribution_allocations` row, permanently overstating `GET /api/v1/reports/giving/by-fund`.
7. **`[CRIT-07]` Missing Scope & Ownership Checks Across 7 Controllers (IDOR / Escalation)**
   - `GET /api/v1/checkin/roster` (`checkin.controller.ts:42-50`): lets any parent/actor with `checkin.operate` enumerate **all checked-in children** across any event.
   - `POST /api/v1/scheduling/availability` (`scheduling.controller.ts:22-27`): lets any volunteer with `availability.manage` overwrite **another person's** availability.
   - `PATCH /api/v1/people/:id` (`people.controller.ts:71-79`): lets a self-scoped member update their own `status` to `'staff'`.
   - `TagsController`, `CustomFieldsController`, `DuplicateController`: check only `people.read`/`people.write` without `assertCanAccessResource`, exposing all congregants' tags/custom fields to self-scoped portal users.
   - `GET /api/v1/households/:id` (`households.controller.ts:39`): hardcodes `isOwner = false`, blocking members from viewing their own household details.
8. **`[CRIT-08]` Unauthenticated Abuse & Access-Control Bugs on Public/Form/Event Routes**
   - `POST /api/v1/events/:id/registrations` (`events.service.ts:128-181`): allows anonymous callers to register for `visibility = 'private'` events.
   - `POST /api/v1/communications/unsubscribe/:personId` (`communications.controller.ts:50-55`): unauthenticated raw UUID allows arbitrary unsubscribes (no signed token).
   - `POST /api/v1/communications/webhook/bounce` (`bounce.controller.ts:33-39`): unauthenticated, unsigned webhook updates **all** `message_recipients` rows for `personId` to an arbitrary string `dto.type`.
   - `GET/POST /api/v1/forms/:id*` (`forms.controller.ts:46, 59`): blocks `visibility = 'authenticated'` forms for logged-in members unless they hold staff `forms.manage`.
9. **`[CRIT-09]` Fake Redis Rate Limiter & Unbounded Memory/O(N) Scan (`apps/api/src/common/guards/rate-limit.guard.ts:86-90, 128-132`)**
   - `else if (process.env.REDIS_URL)` still instantiates `new InMemoryRateLimitStore()`, keys by raw `req.path` (creating new Map entries per random UUID), and scans every entry in the Map on every HTTP request.
10. **`[CRIT-10]` Missing Contact Schema (`C-02`) & Hardcoded `${personId}@example.test` Emails**
    - `people` has no email, phone, address, or DOB tables/columns; `CommunicationsService.send()` (`communications.service.ts:102`) literally sends to `` `${personId}@example.test` `` and leaves `message_recipients.status` forever `'queued'`.
11. **`[CRIT-11]` Zero Role/Scope Management APIs (`apps/api/src/modules/users/**`)**
    - No endpoints exist to create/list roles, assign `user_roles`, assign `user_permission_scopes`, or deactivate users. Outside `staging.ts` raw SQL, provisioned OIDC users have zero permissions.
12. **`[CRIT-12]` Broken People Search + Status Filter & Pagination Total (`apps/api/src/modules/people/people.service.ts:44-53, 82`)**
    - Supplying both `q` and `status` silently drops the `status` filter; `total` returns `rows.length` (current page size) instead of total matching rows.
13. **`[CRIT-13]` Full-Table Memory Scans (`listAllPeople()`, `DirectoryService.list()`, `ImportService.previewPeopleCsv()`)**
    - Multiple services and admin pages load the entire `people` table into Node.js memory on every request.
14. **`[CRIT-14]` Lexical `[object Object]` & Unsanitized HTML Injection Risk (`apps/web/app/about/page.tsx:16`)**
    - Renders Payload Lexical JSON richText via `dangerouslySetInnerHTML={{ __html: String(content) }}` and `apps/cms/payload.config.ts` defines zero `access.read` filters to hide `status: 'draft'` content.
15. **`[CRIT-15]` Staging Superuser Auto-Seed Without Production DB Guard (`apps/api/src/staging.ts:51-152`)**
    - Runs under `NODE_ENV=production` on Render and auto-provisions an all-permissions `staging-admin` account + synthetic rows with no sentinel check preventing accidental execution against a production database.

---

## 5. Documentation & Vault Drift Summary

The following vault notes currently contradict actual code and must be superseded or updated during **WP-00.5**:
- `[[HOME]]`: Lists `Main: 930494b`, `17 migrations`, `M0–M5 ✅`, and omits `[[render-staging]]`, `[[facility-admin]]`, `[[worship-admin]]`, and `docs/plan/*`.
- `[[README]]`: Line 37 still says `"Prisma or Drizzle (select before implementation)"` despite `[[0007-drizzle-orm]]` and 22 Drizzle migrations.
- `[[0004-hosted-payment-checkout]]`: Marked `Status: Proposed` in file while `[[HOME]]` lists it as `Accepted`.
- `[[security-remediation-backlog]]` vs `[[security-remediation-index]]` & `[[test-coverage-matrix]]`: Backlog marks all 26 tasks `[x]`, while every release gate in the index and every test cell in the coverage matrix remains `[ ]`, and multiple `[x]` items (`SEC-AUTH-01`, `SEC-ABUSE-01`, `SEC-PAY-03`/live donor match) were incomplete.
- `[[member-portal]]`, `[[payload-install]]`, `[[pwa-offline]]`, `[[g02-public-giving]]`, `[[g08-donor-matching]]`, `[[h04-email-templates]]`, `[[directory-admin]]`, `[[e08-event-admin]]`: Describe unbuilt or reverted capabilities as live.
