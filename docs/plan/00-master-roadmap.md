---
tags: [moc, plan, roadmap, codex]
status: active
updated: 2026-12-28
---

# 🗺️ ChurchOS Master Long-Horizon Plan (Start to Finish)

> [!IMPORTANT]
> **Purpose of this Vault Section:** This is the authoritative, start-to-finish engineering architecture and execution plan designed for **OpenAI Codex / ChatGPT** to build **ChurchOS** (`DBC-Church-Management-System`) from its current staging baseline (`origin/render-staging` @ `37fe513`) to a production-hardened church launch.
>
> **Rule #1 for Codex:** Do **not** trust the legacy August–September 2026 `[x]` checkboxes in `docs/notes/` or the old `M0–M5 ✅` line in `[[HOME]]`. Read `[[01-execution-audit]]` first for verified ground truth, then follow `[[02-codex-playbook]]` and execute Work Packages (`WP-00.1` → `WP-09.7`) strictly in dependency order.

---

## 📚 Plan Navigation (Obsidian Map of Content)

| Note | Role | Scope |
|---|---|---|
| [[01-execution-audit]] | **Where We Actually Are** | Forensic review of `[[BLUEPRINT]]` vs `main` (`db4caff`) vs `render-staging` (`37fe513`), module truth matrix, 15 critical bugs, test & doc drift |
| [[02-codex-playbook]] | **How Codex Executes** | Operating harness, anti-stub/anti-facade rules, copy-paste ChatGPT/Codex prompt templates, PR & test gates |
| [[03-phase-0-1-stabilization-and-security]] | **Phases 0 & 1 (`WP-00` – `WP-01`)** | Branch unification (`render-staging` → `main`), real Postgres CI + integration/browser E2E harness, P0 security/RBAC/TLS/financial fixes |
| [[04-phase-2-core-schema-and-identity]] | **Phase 2 (`WP-02`)** | Canonical contact schema (`C-02`: emails, phones, addresses, DOB, status history), real OIDC BFF login for Web + Admin, Role/Scope Admin API & UI |
| [[05-phase-3-public-website-and-cms]] | **Phase 3 (`WP-03`)** | `@churchos/ui` + `@churchos/api-client`, runnable Next.js + Payload v3 CMS (`apps/cms`), Lexical rendering, S3/R2 media, complete public website |
| [[06-phase-4-chms-staff-admin-completion]] | **Phase 4 (`WP-04`)** | Complete Staff Admin ChMS: async `PersonCombobox`, full People/Households/Groups/Events, plus missing Forms, Audit, CSV Import, and Reports UIs |
| [[07-phase-5-6-giving-comms-and-worker]] | **Phases 5 & 6 (`WP-05` – `WP-06`)** | Live public/member Stripe Giving, donor matching & reconciliation UI, real Stripe refunds, batches, statements, `apps/worker` (`pg-boss` + outbox), real Email/Comms |
| [[08-phase-7-member-portal-and-pwa]] | **Phase 7 (`WP-07`)** | Authenticated Member Portal (`/portal/**`), self-service profile/household/groups/events/forms/giving/directory, real Service Worker + installable PWA |
| [[09-phase-8-9-sensitive-ministries-and-production-cutover]] | **Phases 8 & 9 (`WP-08` – `WP-09`)** | Pastoral Care & Prayer UI/ACLs, full threat-modeled Children's Check-In + kiosk, Scheduling/Worship/Facility/Vendor integrations, Prod Infra, OTel/Sentry, DR Drill & Cutover |
| [[10-leadership-decisions-and-adr-backlog]] | **Decisions & ADRs** | Leadership decision register (`[[BLUEPRINT]]` §46) with safe engineering defaults so Codex never stalls |

---

## 🏗️ End-to-End Dependency Graph

```mermaid
flowchart TD
    AUDIT["01: Forensic Audit (render-staging @ 37fe513)"] --> P0["Phase 0: Branch Unification + Real Postgres CI & Browser E2E"]
    P0 --> P1["Phase 1: P0 Security, Scope RBAC, TLS & Financial Bug Fixes"]
    P1 --> P2["Phase 2: Contact Schema (C-02) + Real OIDC BFF Sessions + Role/Scope Admin"]
    P2 --> P3["Phase 3: @churchos/ui + Runnable Payload CMS + Public Website"]
    P2 --> P4["Phase 4: Staff Admin ChMS Completion (Forms, Import, Audit, Reports)"]
    P2 --> P5["Phase 5: Live Stripe Giving, Donor Matching, Batches, Refunds & Statements"]
    P3 --> P6["Phase 6: Background Worker (Outbox + pg-boss) & Real Email Communications"]
    P4 --> P6
    P5 --> P6
    P4 --> P7["Phase 7: Authenticated Member Portal & Offline-Resilient PWA"]
    P5 --> P7
    P6 --> P7
    P4 --> P8["Phase 8: Pastoral Care UI, Full Child Check-In Kiosk & Phase 2/3 Ministries"]
    P7 --> P9["Phase 9: Production Infra, Observability, Restore Drill & 10-Stage Cutover"]
    P8 --> P9
```

---

## 🎯 Target Production Architecture

Per `[[BLUEPRINT]]` §8 and accepted ADRs (`[[0001-modular-monolith]]`, `[[0002-postgresql]]`, `[[0003-managed-oidc]]`, `[[0006-rest-openapi]]`, `[[0007-drizzle-orm]]`, `[[0008-pino-logging]]`, `[[0011-render-production-hosting]]`, `[[0012-pg-boss-worker-queue]]`, `[[0013-cloudflare-r2-object-storage]]`, `[[0014-google-workspace-and-identity-oidc]]`):

1. **Applications (`apps/`)**
   - `apps/web` — Next.js 15 App Router public website (`/`, `/about`, `/beliefs`, `/visit`, `/ministries`, `/sermons`, `/events`, `/groups`, `/give`, `/contact`, `/prayer`, `/serve`) + authenticated Member Portal (`/portal/**` via Google Identity Platform OIDC) + PWA service worker.
   - `apps/admin` — Next.js 15 App Router Staff ChMS & Day-1 Children's Check-In Kiosk (`/admin/**`), authenticated via **Google Workspace SSO** (`hd` hosted domain + 2SV MFA) BFF HttpOnly session cookies (retaining `STAGING_AUTH_SECRET` strictly behind `CHURCHOS_STAGING_SANDBOX=true` for synthetic preview environments only).
   - `apps/api` — NestJS modular monolith REST API (`/api/v1/**`) with real NestJS domain `@Module()` boundaries, response DTOs (never raw ORM rows), generated OpenAPI (`/api/v1/openapi.json`), `@churchos/api-client` typed SDK, and DB-backed RBAC + resource-instance scopes.
   - `apps/worker` — Node.js background job processor powered by PostgreSQL-backed **`pg-boss`** (`[[0012-pg-boss-worker-queue]]`, retries, cron schedules, dead-letter queues, and transactional outbox consumption from `domain_events_outbox`).
   - `apps/cms` — Next.js 15 + Payload CMS v3 (`@payloadcms/next`) connected to an isolated `cms` PostgreSQL schema (`schemaName: 'cms'`) and **Cloudflare R2** object storage (`[[0013-cloudflare-r2-object-storage]]`), completely separated from ChMS roles (`[[0005-payload-cms]]`).
2. **Shared Packages (`packages/`)**
   - `@churchos/db` — Drizzle schema, migrations, safe TLS pool config, idempotent synthetic seed, test transaction helpers.
   - `@churchos/domain` — Pure TypeScript domain types, value objects, money/timezone helpers, and domain event contracts (zero `@nestjs/*` imports).
   - `@churchos/auth` — Pure permission, role, and resource-instance scope (`organization`, `campus:<id>`, `ministry:<id>`, `group:<id>`, `household:<id>`, `self`) policy engine.
   - `@churchos/api-client` — Auto-generated typed fetch client from `apps/api/openapi.json` (`openapi-typescript` + `openapi-fetch`) shared by `apps/web` and `apps/admin`.
   - `@churchos/ui` — Shared accessible (WCAG 2.2 AA) component primitives (Button, Input, Select, AsyncCombobox, DataTable, Dialog, Badge, Alert, Pagination, EmptyState).
   - `@churchos/config` — Shared Zod environment schemas per app + shared ESLint/TS configs.
   - `@churchos/observability` — Pino structured redacting logger, `x-request-id` correlation, OpenTelemetry SDK bootstrap, and Sentry error reporting hook.
   - `@churchos/test-utils` — Ephemeral Postgres test database harness, synthetic factory builders (`buildPerson`, `buildHousehold`, `buildActor`), and signed test JWT minting.

---

## 📊 Master Phase & Work Package Tracker

Update these checkboxes only when **every** acceptance gate in `[[02-codex-playbook]]` (including real PostgreSQL integration tests and browser Playwright E2E tests) passes in CI.

### Phase 0 — Branch Unification, Build Hygiene & Real Test Harness (`[[03-phase-0-1-stabilization-and-security]]`)
- [x] **WP-00.1** Configure CI for all pull requests and pushes to `main` and `render-staging`. Point the three Render staging services at `main`.
  - [x] [PR #15](https://github.com/mike98blue/DBC-Church-Management-System/pull/15) brought the staging fixes, plan and dependency updates into `main` at `4012382`.
  - [ ] **Repository follow-up** Verify the updated workflow on a pull request and a push to `main`. Review obsolete `feature/*` branches and prune only those confirmed to be fully merged.
- [x] **WP-00.2** Prepare shared packages before type checks and tests, enforce zero lint warnings, fix the CSS warning and align TypeScript and ESLint.
  - Local verification from clean build folders passed formatting, lint, type checking, 116 unit tests and the full build. GitHub CI verification remains pending.
- [ ] **WP-00.3** Build `@churchos/config` (Zod env validation) and `@churchos/test-utils` (real PostgreSQL integration test harness)
- [ ] **WP-00.4** Fix CI & Playwright E2E: add PostgreSQL 16 service container to `.github/workflows/ci.yml`, boot `api` + `web` + `admin`, and eliminate `expect([..., 500])` false-green tests
- [ ] **WP-00.5** Add `.github/copilot-instructions.md`, `.github/instructions/*.instructions.md`, and reconcile stale Obsidian notes

### Phase 1 — P0 Security, RBAC Scope & Financial Integrity Fixes (`[[03-phase-0-1-stabilization-and-security]]`)
- [ ] **WP-01.1** Fix `OidcAuthGuard` unsigned-token bypass (`ALLOW_UNSIGNED_DEV_AUTH` explicit gate + `staging.ts` production DB safety lock)
- [ ] **WP-01.2** Fix PostgreSQL TLS verification (`packages/db/src/client.ts` — remove blanket `rejectUnauthorized: false`) and make `GET /healthz` + `GET /readyz` probe PostgreSQL (`SELECT 1`)
- [ ] **WP-01.3** Fix financial data leaks (`GET /giving/contributions` cross-donor leak, `GET /dashboard/summary` `totalGivingCents` leak to `people.read`)
- [ ] **WP-01.4** Enforce resource-instance & ownership scopes across `checkin/roster`, `scheduling/availability`, `tags`, `custom-fields`, `duplicate-check`, `households/:id`, and `people/:id` self-status escalation
- [ ] **WP-01.5** Fix public/private endpoint leaks & abuse vectors (private event registration, unsigned email bounce webhook, raw UUID unsubscribe, `authenticated` form visibility)
- [ ] **WP-01.6** Replace fake `RateLimitGuard` Redis branch & O(N) path scan with route-template keys and Postgres/Redis backing store, and configure strict CORS
- [ ] **WP-01.7** Fix database integrity constraints (FKs on `event_registrations.person_id` & `event_attendance.person_id`, unique `(group_id, person_id)` & `(person_id, date)`, boolean `form_fields.required`, append-only `audit_events` trigger)
- [ ] **WP-01.8** Encapsulate all 21 API domains into true NestJS `@Module()` classes with explicit response DTOs

### Phase 2 — Canonical Contact Schema (`C-02`) & Google Workspace / Member OIDC Identity (`[[04-phase-2-core-schema-and-identity]]`)
- [ ] **WP-02.1** Add `person_emails`, `person_phones`, `addresses`, `people.date_of_birth` / ministry milestone columns, `households.primary_address_id`, and `person_status_history` (`C-02`)
- [ ] **WP-02.2** Upgrade `PeopleService`, `HouseholdsService`, `DirectoryService` (SQL JOIN instead of full-table memory load), and `Seed` (idempotent rich synthetic congregation)
- [ ] **WP-02.3** Upgrade `user_permission_scopes` to support resource-instance scopes (`organization`, `campus:<id>`, `ministry:<id>`, `group:<id>`, `household:<id>`, `self`)
- [ ] **WP-02.4** Build Roles, Permissions, User Provisioning & Access Review APIs (`GET/POST/PATCH /api/v1/admin/roles`, user role/scope assignment, deactivation, `B-10` access review export) + full audit logging
- [ ] **WP-02.5** Implement Google Workspace Staff SSO (`hd` domain + 2SV MFA) in `apps/admin` and Google Identity Platform Member OIDC in `apps/web` (BFF PKCE + HttpOnly encrypted session cookies, `[[0014-google-workspace-and-identity-oidc]]`)
- [ ] **WP-02.6** Build Staff Admin Users, Roles & Access Review UI (`/admin/users`, `/admin/users/[id]`, `/admin/roles`)
- [ ] **WP-02.7** Add comprehensive RBAC & OIDC session E2E regression matrix (proving role & scope isolation across all sensitive domains)

### Phase 3 — Shared UI, Runnable Payload CMS & Public Website (`[[05-phase-3-public-website-and-cms]]`)
- [ ] **WP-03.1** Generate `@churchos/api-client` from `apps/api/openapi.json` and enforce CI contract-drift check
- [ ] **WP-03.2** Build `@churchos/ui` accessible design system (WCAG 2.2 AA primitives, church typography/palette, responsive navigation, toast/error states, `AsyncCombobox`)
- [ ] **WP-03.3** Convert `apps/cms` into a runnable Next.js + Payload v3 app (`schemaName: 'cms'`, collection access controls hiding `draft` docs, 12 Blueprint §14 collections, CMS-only editor roles, Cloudflare R2 storage adapter)
- [ ] **WP-03.4** Build Public Website Shell (global header/footer, navigation from CMS + fallback, SEO/OpenGraph metadata, corrected `sitemap.ts` & `robots.ts`)
- [ ] **WP-03.5** Build CMS-backed Public Pages (`/`, `/about`, `/beliefs`, `/visit`, `/leadership`, `/ministries`, `/ministries/[slug]`, `/sermons`, `/sermons/[slug]` with safe Lexical serializer & video embeds)
- [ ] **WP-03.6** Build ChMS-backed Public Pages (`/events`, `/events/[id]` with public & guest registration, `/groups` public projection, `/contact`, `/prayer` public/member submission, `/serve` volunteer interest form)
- [ ] **WP-03.7** Public Website Playwright E2E + Axe WCAG 2.2 AA accessibility automated audit

### Phase 4 — Complete Staff Admin ChMS (`[[06-phase-4-chms-staff-admin-completion]]`)
- [ ] **WP-04.1** Replace `listAllPeople()` full-table scan across `apps/admin` with paginated `/api/v1/people` search + `AsyncPersonCombobox`
- [ ] **WP-04.2** Complete `/admin/people` & `/admin/people/[id]` (emails, phones, addresses, DOB, status history, tag add/remove, custom fields CRUD, duplicate detection & merge)
- [ ] **WP-04.3** Complete `/admin/households` & `/admin/households/[id]` (pagination, primary address, relationship roles, archive/edit)
- [ ] **WP-04.4** Complete `/admin/groups` & `/admin/groups/[id]` (visibility/capacity/schedule edit, `group_meetings` & `group_attendance`, group leader scoped access)
- [ ] **WP-04.5** Complete `/admin/events` & `/admin/events/[id]` (recurrence rule UI, edit/cancel event, guest registration, waitlist/capacity transaction lock, `.ics` RRULE support)
- [ ] **WP-04.6** Build `/admin/forms` & `/admin/forms/[id]` (versioned form builder, publish/archive v1→v2+, field renderer, submissions table, audited single-query CSV export)
- [ ] **WP-04.7** Build Staging-Table CSV Data Import Pipeline (`import_batches` + `import_rows` schema, column mapper, validation, duplicate matching, exception review, commit & report at `/admin/import`)
- [ ] **WP-04.8** Build `/admin/audit` (filterable Audit Log Viewer) and `/admin/directory` (opt-in admin toggles & directory preview matching `[[directory-admin]]`)
- [ ] **WP-04.9** Build `/admin/reports` (Blueprint §5.8 report catalog: active people, status breakdown, attendance trends, group health, giving by fund/period, opt-outs, audited CSV exports)

### Phase 5 — Online Giving, Reconciliation & Statements (`[[07-phase-5-6-giving-comms-and-worker]]`)
- [ ] **WP-05.1** Separate public giving endpoints (`GET /giving/public/funds`, `POST /giving/public/checkout` with strict rate limit) from `giving.read` donor endpoints
- [ ] **WP-05.2** Fix Stripe Checkout & Webhook Donor Matching (`personId` metadata + verified `person_emails` lookup + `giving_reconciliation_items` queue for unmatched gifts)
- [ ] **WP-05.3** Implement real Stripe Refunds (`stripe.refunds.create`), negative `contribution_allocations` entries, and Stripe dispute webhook handling
- [ ] **WP-05.4** Add Offline Giving Batches & Deposit Reconciliation (`giving_batches`, `batch_items`, `deposit_reconciliations` schema + `/admin/giving/batches`)
- [ ] **WP-05.5** Upgrade Annual/Range Giving Statements (`G-12`: filter `succeeded` + reversals, legal donor name/address, IRS non-quid-pro-quo tax disclaimer, printable PDF/HTML, self-service `giving.read` scope + mandatory audit log)
- [ ] **WP-05.6** Build Public `/give` UI (preset + custom amounts, fund picker, guest/member flow, clean `/give/success` & `/give/cancel`) and complete `/admin/giving` (donor/fund names, refunds, reconciliation queue, CSV export, statement generation)

### Phase 6 — Background Worker (`pg-boss`), Outbox & Postmark Communications (`[[07-phase-5-6-giving-comms-and-worker]]`)
- [ ] **WP-06.1** Add `domain_events_outbox` table and `DomainEventsService.publishInTx()` across People, Events, Forms, Giving, and Communications
- [ ] **WP-06.2** Implement `apps/worker` using `pg-boss` (`[[0012-pg-boss-worker-queue]]`: outbox poller/dispatcher, retry/backoff, dead-letter logging, health probe, graceful shutdown)
- [ ] **WP-06.3** Implement real **Postmark** Email Provider Adapter (`PostmarkEmailProvider` behind `EmailProvider` interface, retaining `MockEmailProvider` for dev/test)
- [ ] **WP-06.4** Fix `CommunicationsService`: resolve real primary emails from `person_emails`, queue delivery via `apps/worker`, update `message_recipients` + `message_delivery_events`, sign HMAC one-click `List-Unsubscribe` tokens, and verify Postmark bounce webhook signatures
- [ ] **WP-06.5** Build `/admin/communications` (template manager with `{{variable}}` preview, group/list/tag recipient builder, opt-out preview, sent message delivery log)
- [ ] **WP-06.6** Wire transactional automated emails via Worker (event registration confirmation, donation receipt, form submission staff alert, new-guest follow-up task)

### Phase 7 — Authenticated Member Portal & Installable PWA (`[[08-phase-7-member-portal-and-pwa]]`)
- [ ] **WP-07.1** Secure `/portal/**` with Google Identity Platform OIDC BFF session guard, link `users` ↔ `people` (`user_person_links`), and remove misplaced staff routes (`/portal/giving/manual`, `/portal/giving/refund`)
- [ ] **WP-07.2** Build `/portal` Dashboard, `/portal/profile` (edit allowed self contact fields + `communication_preferences`), and `/portal/household` (view authorized household members & address)
- [ ] **WP-07.3** Build `/portal/groups` (my groups, public group discovery & request-to-join, group leader attendance/roster tab for `scope=group:<id>`)
- [ ] **WP-07.4** Build `/portal/events` (one-click member & household event registration, my registrations, cancel registration) and `/portal/forms` (authenticated member forms `F-05`)
- [ ] **WP-07.5** Build `/portal/giving` (own contribution history, recurring gift portal link, one-click annual tax statement download) and `/portal/directory` (live opt-in directory search + field-level privacy toggles)
- [ ] **WP-07.6** Fix & ship real PWA (`apps/web/public/icon-192.png` & `icon-512.png`, `/sw.js` + client registration, safe cache policy that **never** caches sensitive finance/care/checkin responses)

### Phase 8 — Day-1 Children's Check-In, Pastoral Care & Ministry Modules (`[[09-phase-8-9-sensitive-ministries-and-production-cutover]]`)
- [ ] **WP-08.1** Harden Pastoral Care (`care_case_participants` + `care_tasks`, `GET /care/cases` + `PATCH /care/cases/:id`, member/public prayer intake separation) and build `/admin/care` & `/admin/prayers`
- [ ] **WP-08.2** (**DAY-1 LAUNCH GATE**) Complete Threat-Modeled Children's Check-In (transactional room capacity & duplicate check-in lock, child DOB/household filter, allergy/medical consent badge, `checkin.admin` manual override + audit, thermal label print CSS, dedicated `/admin/checkin/kiosk` mode & failure runbook)
- [ ] **WP-08.3** Complete Volunteer Scheduling (self-service volunteer schedule & blockout dates in `/portal/serving` + `/admin/scheduling` conflict warnings & worker email reminders)
- [ ] **WP-08.4** Complete Facility & Worship Planning (Postgres `EXCLUDE USING gist` room/resource overlap constraint, edit/cancel reservations, worship order-of-service reorder/delete, CCLI/lyrics, volunteer service team linkage)
- [ ] **WP-08.5** Implement Feature-Flagged External Phase 2 Adapters: Twilio SMS (with explicit `sms_opt_in` + `STOP` webhook compliance), Checkr Background Checks (invite + signed webhook + expiry, audited), and QuickBooks Online batch export/sync

### Phase 9 — Render Production Infrastructure, Observability, DR Drill & Cutover (`[[09-phase-8-9-sensitive-ministries-and-production-cutover]]`)
- [ ] **WP-09.1** Build Render Paid Production Blueprint (`render.production.yaml`) + portable `Dockerfile`s (`[[0011-render-production-hosting]]`) covering `web`, `admin`, `api`, `worker`, `cms`, Managed PostgreSQL 16 PITR, and Cloudflare R2 public/private buckets (`[[0013-cloudflare-r2-object-storage]]`)
- [ ] **WP-09.2** Implement OpenTelemetry tracing/metrics, Sentry error tracking (with PII/pastoral/payment scrubbing), and external uptime + webhook failure alerting (`I-01`–`I-04`)
- [ ] **WP-09.3** Configure GitHub Organization governance (`A-01`, `A-05`), protected `main` & `production` environment approvals (`I-10`), and automated nightly dependency/container scans
- [ ] **WP-09.4** Automate encrypted daily PostgreSQL backups to Cloudflare R2 + checksums and execute a timed staging Restore Drill proving RPO ≤ 24h / RTO ≤ 4h (`[[database-restore]]`, `I-05`–`I-07`)
- [ ] **WP-09.5** Execute full Security Regression, Penetration/Abuse Checklist (`[[BLUEPRINT]]` §42), and Sunday-morning Load Verification
- [ ] **WP-09.6** Rehearse Legacy Church Data Import in Staging with Ministry Owners (People, Households, Groups, Funds, Historical Giving reconciliation) + Staff/Check-In Volunteer Pilot Training
- [ ] **WP-09.7** Execute 10-Stage Mid-Week Production Cutover (`[[BLUEPRINT]]` §41), DNS/TLS switch, live Stripe/Postmark/Google Workspace OIDC/Check-In smoke verification, and first-Sunday hypercare

---

## 🏁 Milestone Exit Criteria (Blueprint §40 Mapped to Phases)

| Blueprint Milestone | Satisfied After | Hard Verification Gate |
|---|---|---|
| **M0: Foundation** | **Phase 0 + Phase 1 + Phase 2** | Google Workspace + Member OIDC login working in browser; DB-backed RBAC + scopes tested against real Postgres in CI; 0 critical/high security bugs |
| **M1: Staff Directory** | **Phase 2 + Phase 4 (`WP-04.1`–`04.3`, `04.7`–`04.8`)** | Full People + Contact Methods + Households + Staging CSV Import + Audit Viewer verified end-to-end |
| **M2: Digital Front Door** | **Phase 3** | Runnable Payload CMS + Cloudflare R2 publishing live pages/sermons/ministries to `apps/web`, + live ChMS events/groups, WCAG 2.2 AA green |
| **M3: Engagement MVP** | **Phase 4 + Phase 6** | Groups, recurring Events, Registrations, Attendance, Versioned Forms, `pg-boss` Worker Outbox, and Postmark Transactional/Group Email live |
| **M4: Giving** | **Phase 5** | Live Stripe Checkout (Card + ACH), verified idempotent webhooks, donor matching + reconciliation UI, batches, refunds, IRS statements |
| **M5: Production Launch** | **Phase 7 + Phase 8 + Phase 9** | Member Portal + PWA live, **Day-1 Children's Check-In Kiosk & Labels verified**, Care hardened, OTel/Sentry active, R2 Backup Restore Drill passed, Legacy Data Reconciled, Cutover complete |
