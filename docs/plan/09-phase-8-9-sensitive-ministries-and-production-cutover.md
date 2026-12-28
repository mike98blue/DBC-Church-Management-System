---
tags: [plan, phase8, phase9, care, checkin, scheduling, worship, facility, production, cutover, codex]
status: active
phase: "8-9"
updated: 2026-12-28
---

# 🏥🚀 Phases 8 & 9: Sensitive Ministries, Phase 2/3 Modules & Production Cutover

> **Parent MOC:** [[00-master-roadmap]] · **Prerequisites:** Phases 0–7 complete · **Runbooks:** [[database-restore]], [[production-outage]], [[payment-webhook-failure]], [[security-incident]], [[account-lockout]]

---

## Phase 8 — Pastoral Care, Threat-Modeled Children's Check-In & Ministry Operations

### WP-08.1 — Harden Pastoral Care & Build Staff Care/Prayer Admin (`/admin/care`, `/admin/prayers`, `[[BLUEPRINT]]` §9.9)
- **Files:** `packages/db/src/schema/care.ts` (additive migration for `care_case_participants` & `care_tasks`), `apps/api/src/modules/care/**`, `apps/admin/app/admin/care/**`, `apps/admin/app/admin/prayers/**`.
- **Security & Domain Upgrades:**
  1. **Schema:** Add `care_case_participants` (`caseId`, `userId`, `role` `'owner' | 'collaborator'`, PK `(caseId, userId)`) and `care_tasks` (`id`, `caseId`, `assignedToUserId`, `title`, `dueDate`, `completedAt`).
  2. **Strict Case ACLs & Read Auditing:**
     - Add paginated `GET /api/v1/care/cases` and `PATCH /api/v1/care/cases/:id` (close/reopen/assign).
     - Restrict case & note reads (`care.read`) to assigned `care_case_participants` **or** explicit senior-pastor `care.read` (`organization` scope) with MFA verified, logging **every** `care.case_listed`, `care.read`, and `care.note_created` in `audit_events` (never logging note text in Pino or audit metadata!).
  3. **Prayer Requests Workflow:**
     - Separate `prayer.read` (Prayer Team sees `public` + `private` prayer requests, **never** `pastoral_only`) from `care.read` (Pastors see `pastoral_only` requests and can escalate a prayer request into a `care_case` in one click).
  4. **Staff UI (`/admin/prayers` & `/admin/care`):**
     - `/admin/prayers`: Paginated prayer queue with visibility filter, mark prayed/answered, escalate to pastoral care case.
     - `/admin/care` & `/admin/care/[id]`: Confidential pastoral banner, case list, participant assignment, timestamped pastoral notes, and follow-up care tasks.
- **Required Tests:** Integration tests proving Prayer Team (`prayer.read`) cannot see `pastoral_only` prayers or `care_cases`, Finance Admin (`giving.*`) gets `403`, and Pino logs contain zero substrings of pastoral note bodies.

---

### WP-08.2 — Complete Threat-Modeled Children's Check-In & Kiosk Mode (**CONFIRMED DAY-1 LAUNCH REQUIREMENT**, `[[BLUEPRINT]]` §16)
- **Leadership Decision (`2026-12-28`):** **Confirmed required for Day-1 production launch.** Per `[[BLUEPRINT]]` §1 & §16 (*"If included, it must be implemented completely, including authorized pickup, label or code handling, security logging, role restrictions, and tested failure procedures"*), `WP-08.2` is a **hard release blocker** for Day-1 launch (`FEATURE_CHILD_CHECKIN=true` by default).
- **Files:** `packages/db/src/schema/checkin.ts` (additive migration), `apps/api/src/modules/checkin/**`, `apps/admin/app/admin/checkin/**`, `docs/runbooks/checkin-desk-failure.md` (new paper-fallback & lost-tag runbook).
- **Mandatory Security & Operational Controls:**
  1. **Schema & Transactional Locks:**
     - Add `medicalAlertNote: text('medical_alert_note')` (optional, leadership-approved), `labelReprintCount: integer('label_reprint_count').notNull().default(0)`, `overrideReason: text('override_reason')`, `incidentFlag: boolean('incident_flag').notNull().default(false)`, `incidentNote: text('incident_note')` to `checkins`, plus partial unique index `UNIQUE (child_person_id, event_id) WHERE status = 'checked_in'` preventing duplicate active check-ins!
     - Move room capacity check inside a `SELECT ... FOR UPDATE` transaction on `rooms` (`WHERE id = roomId`).
  2. **Child/Guardian Validation & Override:**
     - Filter check-in candidate search to children (`household_members.role = 'child'` or age < 18 via `date_of_birth`) and display authorized household adult guardians (`head`/`spouse`/`adult`).
     - Add `POST /api/v1/checkin/:id/override-checkout` requiring elevated **`checkin.admin`** permission + mandatory `overrideReason` (for lost parent tag after physical ID check) + high-priority `checkin.manual_override` audit event.
     - Add `POST /api/v1/checkin/:id/reprint` (`checkin.operate` org scope) logging `checkin.label_reprinted` and rotating/re-issuing pickup code securely, plus `POST /api/v1/checkin/:id/incident` (`checkin.operate` org scope).
  3. **UI, Kiosk & Print Labels (`/admin/checkin` & `/admin/checkin/kiosk`):**
     - **Welcome Desk & Kiosk Mode (`/admin/checkin` & `/admin/checkin/kiosk`):** Fast phone-last-4 / household last-name lookup → select children & age-appropriate rooms (showing live `12 / 20` capacity) → print/display **Child Name Badge** (first name + last initial, room, allergy icon, event — minimal PII per §16!) + **Parent Security Pickup Tag** (6-digit code, no child full name!) via browser `@media print` / Zebra/Dymo label CSS.
     - **Emergency Roster & Failure Runbook:** Printable/mobile live room count & guardian emergency phone list (`person_phones`) for fire/evacuation drills (`checkin.admin` / `checkin.operate` org scope, audited) + `docs/runbooks/checkin-desk-failure.md` covering printer/Wi-Fi failure paper tag fallback.
- **Required Tests:** Concurrency integration test proving two simultaneous check-ins into a capacity-1 room succeed for 1 and reject 1 with `409 Room at capacity`; duplicate check-in rejected `409`; override checkout denied `403` for regular `checkin.operate` volunteer and audited for `checkin.admin`; Playwright E2E covering full Sunday check-in → label preview → pickup-code check-out → lost-tag admin override.

---

### WP-08.3 — Complete Volunteer Scheduling & Reminders (`/admin/scheduling`, `/portal/serving`)
- **Files:** `apps/api/src/modules/scheduling/**`, `apps/admin/app/admin/scheduling/page.tsx`, `apps/web/app/portal/serving/page.tsx`, `apps/worker/src/handlers/volunteer-reminder.handler.ts`.
- **Capabilities:**
  - Add assignment `status` (`'pending' | 'confirmed' | 'declined'`) and `DELETE / PATCH /api/v1/scheduling/assignments/:id`.
  - Warn staff in `/admin/scheduling` when assigning a volunteer who marked `unavailable` on that date or is already double-booked!
  - Build `/portal/serving` (replacing static `/volunteer` placeholder): volunteers manage their blockout/unavailable dates (`POST /api/v1/scheduling/availability`), view upcoming serving assignments, and tap **Confirm** or **Decline**.
  - Add `apps/worker` scheduled job sending 48-hour reminder emails to confirmed/pending volunteers.

---

### WP-08.4 — Complete Facility & Worship Planning (`/admin/facility`, `/admin/worship`)
- **Files:** `packages/db/src/schema/{facility,worship}.ts`, `apps/api/src/modules/{facility,worship}/**`, `apps/admin/app/admin/{facility,worship}/**`.
- **Facility Upgrades:**
  - Enable `btree_gist` extension in migration and add PostgreSQL exclusion constraint `EXCLUDE USING gist (room_id WITH =, tstzrange(starts_at, ends_at) WITH &&)` on `reservations` for database-guaranteed zero double-booking!
  - Fix `CreateReservationDto` (`@IsISO8601()` on `startsAt`/`endsAt`, persist `resourceId`), expose `GET/POST/DELETE /api/v1/facilities/resources` (projectors, vans, sound gear), and add edit/cancel reservation + calendar week/month view in `/admin/facility`.
- **Worship Upgrades:**
  - Expose `ccli`, `tempo`, and `lyrics` in song DTOs and `/admin/worship`; add reorder (`PATCH .../items/reorder`), edit, and delete (`DELETE .../items/:itemId`) on order-of-service items, printable Sunday service sheet, and link worship services to `scheduling` volunteer teams.

---

### WP-08.5 — Feature-Flagged External Phase 2 Adapters: SMS (Twilio), Background Checks (Checkr) & QuickBooks Online
- **Rule (`[[02-codex-playbook]]` Rule #1):** Replace the three `throw new Error('... not implemented')` adapters with clean, feature-flagged (`FEATURE_SMS`, `FEATURE_BACKGROUND_CHECKS`, `FEATURE_QUICKBOOKS`) production adapters + explicit schemas:
  1. **SMS (`TwilioSmsAdapter`):** Add `smsOptIn`, `smsOptInAt`, `smsOptOutAt` to `communication_preferences` (`[[BLUEPRINT]]` §13 TCPA/A2P 10DLC compliance), fix `SendSmsDto` to accept `personId` / `groupId` (resolving `person_phones.phoneE164` where `sms_opt_in = true`), add signed Twilio inbound webhook (`/api/v1/sms/webhook/inbound`) handling `STOP`/`UNSTOP` keywords automatically, and log every SMS in `audit_events`.
  2. **Background Checks (`CheckrAdapter`):** Implement candidate invite + signed webhook status update (`pending → clear | flagged | expired`) + `expiresAt` date + mandatory `audit.logInTx` on every read and request (`Highly Restricted`), blocking check-in volunteer scheduling when check is expired/flagged (`WP-08.2` children's safety integration).
  3. **QuickBooks Online (`QuickBooksBatchExportService`):** Per `[[BLUEPRINT]]` §43 (*"ChurchOS is not the general ledger"*), implement both a **QuickBooks IIF / Journal Entry CSV batch export** (works immediately with zero OAuth maintenance!) **and** optional OAuth2 QBO JournalEntry API sync per closed `giving_batch`, mapping each `fund` to a QBO Account/Class.

---

## Phase 9 — Production Infrastructure, Observability, DR Drill & 10-Stage Cutover

### WP-09.1 — Render Production Blueprint IaC & Portable Dockerfiles (`I-09`, `I-10`, [[0011-render-production-hosting]])
- **Confirmed Hosting Decision (`[[0011-render-production-hosting]]`):**
  1. Create `render.production.yaml` deploying non-sleeping Render Standard/Pro services (`churchos-web`, `churchos-admin`, `churchos-api` starting `node apps/api/dist/main.js` — **never** `staging.ts`!, `churchos-cms`, `churchos-worker`), Managed Render PostgreSQL 16 (with Point-in-Time Recovery + High Availability), and Cloudflare R2 buckets (`churchos-prod-public-media` & `churchos-prod-private-vault` per `[[0013-cloudflare-r2-object-storage]]`).
  2. Add multi-stage non-root `Dockerfile`s (`apps/api/Dockerfile`, `apps/web/Dockerfile`, `apps/admin/Dockerfile`, `apps/cms/Dockerfile`, `apps/worker/Dockerfile`) for local container smoke verification and cloud portability.
- **Acceptance Criteria:**
  - [ ] Production deployment runs migrations in a gated pre-deploy step separate from app boot (`[[production-readiness]]`), and `staging.ts` cannot be invoked by production start scripts.

---

### WP-09.2 — OpenTelemetry, Error Tracking & Operational Alerting (`I-01`–`I-04`, `[[BLUEPRINT]]` §18)
- **Files:** `packages/observability/src/{otel.ts,sentry.ts,redact.ts}`, `apps/api/src/main.ts`, `apps/worker/src/main.ts`, `apps/web/instrumentation.ts`, `apps/admin/instrumentation.ts`.
- **Capabilities:**
  - Configure Pino `redact` paths (`req.headers.authorization`, `req.headers.cookie`, `*.password`, `*.token`, `*.pickupCode`, `*.note`, `*.request`, `*.rawPayload`) so sensitive data can never be emitted to log streams.
  - Initialize OpenTelemetry (`@opentelemetry/sdk-node` HTTP + `pg` auto-instrumentation exporting OTLP when `OTEL_EXPORTER_OTLP_ENDPOINT` is set).
  - Initialize Sentry (`SENTRY_DSN`) with `sendDefaultPii: false` and `beforeSend` scrubber stripping request bodies on `/care`, `/checkin`, `/giving`, and `/auth`.
  - Configure uptime monitors on `web /`, `admin /healthz`, `api /readyz`, `cms /api/health`, plus alert rules on Stripe webhook `5xx` / `giving_reconciliation_items` spikes and `domain_events_outbox` stuck `pending > 5m`.

---

### WP-09.3 — GitHub Organization Governance & Supply-Chain Hardening (`A-01`, `A-05`)
- **Checklist (`[[BLUEPRINT]]` §28):**
  - [ ] Transfer or mirror repo into a church-owned GitHub Organization with ≥ 2 church-controlled owners with hardware/TOTP MFA enabled.
  - [ ] Enable branch protection on `main`: require PR review, require CODEOWNERS approval, require all CI checks (`lint`, `typecheck`, `test`, `test:integration`, `build`, `audit`, `e2e`), block force-pushes.
  - [ ] Configure GitHub `production` environment requiring manual approval from Technical Lead + Church Approver (`I-10`) before production migration/deploy workflow executes.
  - [ ] Enable Dependabot / scheduled weekly `pnpm audit --prod --audit-level moderate` workflow.

---

### WP-09.4 — Automated Encrypted Backups & Timed Disaster Recovery Restore Drill (`I-05`–`I-07`, `[[0010-rpo-rto]]`)
- **Files:** `scripts/maintenance/{backup-db.sh,verify-restore.sh}`, `.github/workflows/backup-verify.yml`, `[[database-restore]]`, `[[0010-rpo-rto]]`.
- **Capabilities:**
  - Confirm provider daily automated snapshots + PITR **plus** an independent nightly encrypted `pg_dump --format=custom` uploaded to versioned, object-lock-protected off-account S3/R2 storage with SHA-256 manifest.
  - Execute and record a **timed staging Restore Drill**: restore dump to a fresh Postgres instance, run `pnpm db:migrate`, verify row counts & financial checksums (`people`, `households`, `contributions`, `contribution_allocations`), boot `api` + `web` + `admin`, pass `pnpm e2e`, and record elapsed RTO (< 4 hours) and RPO (< 24 hours) in `[[database-restore]]`, promoting `[[0010-rpo-rto]]` to `Status: Accepted`.

---

### WP-09.5 — Pre-Launch Security, Accessibility & Load Verification (`[[BLUEPRINT]]` §42)
- **Complete and sign off every item in `[[BLUEPRINT]]` §42 & `[[security-remediation-index]]`:**
  - [ ] All 28 Security Review Checklist boxes in `[[BLUEPRINT]]` §42 verified against staging/prod config.
  - [ ] Load test Sunday-morning peak concurrency (`k6` / `autocannon`: simultaneous event check-ins, check-in kiosk bursts, sermon page traffic, and Stripe webhook bursts) verifying p95 API latency < 250 ms and zero DB pool exhaustion.
  - [ ] Screen-reader & keyboard walkthrough + Axe WCAG 2.2 AA check across Public Website, Member Portal, and Staff Check-In.

---

### WP-09.6 — Legacy Church Data Migration Rehearsal & Ministry Pilot (`[[BLUEPRINT]]` §38 & §41 Stages 1–5)
- **Operational Execution (Human + Admin Import UI from `WP-04.7`):**
  1. Export full datasets from legacy church systems (People, Households, Groups, Funds, Year-to-Date Giving).
  2. Run dry-run import into isolated staging environment (de-identified or leadership-approved access-restricted staging; **never** paste real congregant PII into AI prompts!).
  3. Reconcile People counts, Household relationships, and **penny-exact Giving totals by Fund and Period** with the Finance Representative.
  4. Conduct hands-on pilot with 5–10 staff & Sunday volunteers (Welcome Desk, Finance Counter, Small-Group Leader, Content Editor, Pastor); triage and close UX polish issues.

---

### WP-09.7 — 10-Stage Production Cutover & First-Sunday Hypercare (`[[BLUEPRINT]]` §41 Stages 6–10)
- **Cutover Sequence (Mid-Week Window, Never Saturday Night!):**
  1. Freeze writes in legacy ChMS/giving forms at agreed mid-week maintenance window (e.g., Tuesday 8:00 PM local time).
  2. Export final delta from legacy systems, commit through `/admin/import`, and obtain written Finance Representative sign-off on YTD fund totals.
  3. Switch live Stripe keys & verified production webhook endpoint (`/api/v1/giving/webhook`), execute a real \$1.00 live card donation + refund smoke test, and verify Postmark/SES DKIM/SPF/DMARC delivery.
  4. Point church primary DNS (`www`, `portal`/`app`, `admin`, `api`, `cms`) with HTTPS HSTS enabled and old-website URL redirects loaded in Payload `redirects` collection.
  5. Keep legacy ChMS read-only for 60–90 days per retention agreement; staff Technical Lead on-site for first two Sundays of live service check-in, giving, and attendance!
