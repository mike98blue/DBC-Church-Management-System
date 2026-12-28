---
tags: [plan, phase5, phase6, giving, stripe, worker, outbox, communications, email, codex]
status: active
phase: "5-6"
updated: 2026-12-28
---

# 💳📬 Phases 5 & 6: End-to-End Giving, Background Worker & Real Communications

> **Parent MOC:** [[00-master-roadmap]] · **Prerequisites:** Phase 2 (`person_emails` + OIDC/RBAC) & Phase 1 (`WP-01.3` finance isolation) · **ADRs:** [[0004-hosted-payment-checkout]], [[0009-email-provider]]

---

## Phase 5 — Online Giving, Donor Reconciliation, Batches & Tax Statements (Epic G)

> [!CAUTION]
> **PCI & Financial Rules (`[[BLUEPRINT]]` §12, `[[payment-security]]`):**
> 1. Never accept or log raw card numbers, CVVs, or bank account credentials — Stripe hosted Checkout only.
> 2. Never mark a donation succeeded from a browser redirect — the verified Stripe webhook (`Stripe-Signature`) is authoritative.
> 3. Never silently overwrite financial history — refunds, disputes, and reversals are immutable ledger entries with matching negative `contribution_allocations`.
> 4. Every finance export, manual gift, refund, statement download, and reconciliation action must write an `audit_events` row inside the transaction.

### WP-05.1 — Public vs Authenticated Giving Endpoints & Fund Visibility (`G-01`, `G-02`, `G-03`)
- **Problem (`[[01-execution-audit]]` `[CRIT-01]`):** Currently `GET /api/v1/giving/funds` and `POST /api/v1/giving/checkout` require `giving.read`, blocking public/guest online giving!
- **Schema & API Changes (`packages/db/src/schema/giving.ts`, `apps/api/src/modules/giving/*`):**
  1. Add `isPublic: boolean('is_public').notNull().default(true)` and `isActive: boolean('is_active').notNull().default(true)` to `funds` (additive migration).
  2. Add public endpoints:
     - `GET /api/v1/giving/public/funds` (no auth, returns `{ id, name, description }` where `is_public = true AND is_active = true`).
     - `POST /api/v1/giving/public/checkout` (`@RateLimit 15/min` per IP): validates `fundId` (`@IsUUID('4')`, active & public), `amountCents` (`@IsInt()`, `@Min(100)`, `@Max(10_000_000)` — \$1.00 to \$100,000.00), optional `frequency` (`'one_time' | 'monthly'`), optional `donorEmail` (`@IsEmail()`), optional `donorName`. If caller has a valid session (`actor?.personId`), automatically attach `metadata.personId = actor.personId`!
  3. Keep `POST /api/v1/giving/funds` & `PATCH /api/v1/giving/funds/:id` restricted to `giving.manage` (`organization` scope).
  4. Update `[[0004-hosted-payment-checkout]]` from `Status: Proposed` → `Status: Accepted`.

---

### WP-05.2 — Fix Live Stripe Donor Matching & Unmatched Reconciliation Queue (`G-04`–`G-08`, `[CRIT-05]`)
- **Files:** `packages/db/src/schema/giving.ts`, `apps/api/src/modules/giving/{stripe.adapter.ts,giving.service.ts,giving.controller.ts}`.
- **Changes:**
  1. **Schema:** Add `giving_reconciliation_items` table (`id`, `providerTransactionId` unique FK → `payment_provider_transactions.id`, `customerEmail` text, `customerName` text, `fundId` uuid nullable, `amountCents` int, `currency` text, `reason` `'unmatched_donor' | 'ambiguous_email' | 'missing_fund'`, `status` `'open' | 'resolved'`, `resolvedContributionId` uuid nullable, `resolvedBy` text, `resolvedAt` timestamptz, `createdAt`).
  2. **`StripeAdapter.createCheckoutSession()`:** Pass human-readable `fund.name` (not `Fund <uuid>`) as `product_data.name`, pass `customer_email: params.donorEmail`, support `payment_method_types: ['card', 'us_bank_account']` (ACH + Card per `[[BLUEPRINT]]` §2.1 & §43), and attach `metadata: { fundId: params.fundId, ...(params.personId ? { personId: params.personId } : {}) }`.
  3. **`GivingService.handleWebhook()` Donor Resolution Order (Transactional):**
     - Step A: Verify `Stripe-Signature` and deduplicate `event.id` in `payment_provider_transactions` (retaining allow-listed metadata only, never PII-heavy full dumps).
     - Step B: If `metadata.personId` exists in `people`, resolve or create `donors` row for `personId`.
     - Step C: Else if `customer_details.email` / `customer_email` matches **exactly one** `person_id` in `person_emails` (`lower(email)`), resolve or create `donors` row for that `person_id`.
     - Step D: If 0 matches (new walk-in online giver) or >1 matches (shared family email across two people) or invalid `fundId`, insert a row into `giving_reconciliation_items` + `giving.reconciliation_needed` audit event so **zero dollars are ever lost or silently misattributed**!
  4. **Reconciliation Admin Endpoint:** `GET /api/v1/giving/reconciliation` & `POST /api/v1/giving/reconciliation/:id/resolve` (`giving.manage` org scope) allowing finance staff to link an unmatched gift to an existing person or create a new donor person + `contributions` + `contribution_allocations` atomically.
- **Required Tests:** Integration tests covering: (a) authenticated member checkout → webhook matches `metadata.personId`, (b) guest checkout with known unique `person_emails` → webhook matches by email, (c) unknown guest email → lands in `giving_reconciliation_items` and resolves cleanly via `/resolve`, (d) duplicate webhook replay returns `200` idempotently with 0 duplicate contributions.

---

### WP-05.3 — Real Stripe Refunds, Disputes & Negative Fund Allocations (`G-13`, `[CRIT-06]`)
- **Files:** `apps/api/src/modules/giving/{stripe.adapter.ts,giving.service.ts}`.
- **Changes:**
  1. Add `StripeAdapter.refundPayment({ paymentIntentIdOrSessionId, amountCents, idempotencyKey })` calling `stripe.refunds.create(...)` when `STRIPE_SECRET_KEY` is configured (and returning mock refund ID in dev/test mock mode) for `original.provider === 'stripe'`.
  2. When recording a refund/reversal in `GivingService.refundContribution()` (or when receiving Stripe `charge.refunded` / `charge.dispute.created` webhooks):
     - Insert the negative `-original.amountCents` reversal row in `contributions`.
     - **Also** insert matching negative `-alloc.amountCents` rows in `contribution_allocations` for every allocation of `original.id` so `GET /api/v1/reports/giving/by-fund` is 100% mathematically accurate!
     - Write `giving.refund` / `giving.dispute` audit event in the same transaction.
- **Required Tests:** Integration test proving a \$100 gift followed by a refund yields net `0` in `GET /api/v1/reports/giving/by-fund` and calls `StripeAdapter.refundPayment` with an idempotency key.

---

### WP-05.4 — Offline Cash/Check Giving Batches & Deposit Reconciliation (`G-10`, `[[BLUEPRINT]]` §5.6 & §9.6)
- **Files:** `packages/db/src/schema/giving.ts` (additive migration for `giving_batches` & `deposit_reconciliations`), `apps/api/src/modules/giving/*`.
- **Capabilities:**
  - Sunday counting workflow: Finance staff open a `giving_batch` (e.g., `"2027-01-03 Sunday Offering"`, expected total cents, status `'open' | 'closed' | 'reconciled'`), enter cash/check items linked to `batchId` (including multi-fund split allocations `G-07` on a single check!), verify `SUM(items) === expectedTotalCents` before closing batch, and mark bank deposit reconciliation date/reference.
- **Required Tests:** Integration test creating an open batch, adding split-fund check + cash items, rejecting close when sum mismatches expected total, and closing + reconciling when balanced.

---

### WP-05.5 — IRS-Compliant Giving Statements (`G-12`, `[[BLUEPRINT]]` §5.6)
- **Files:** `apps/api/src/modules/giving/{statements.controller.ts,statements.service.ts}`.
- **Fixes (`[[01-execution-audit]]` §2.12.4):**
  1. **Self-Service Permission:** Allow `GET /api/v1/giving/statements/:personOrDonorId?year=2026` (or `startDate` & `endDate`) when **either** `hasScope(actor, PERMISSIONS.GIVING_EXPORT, 'organization')` **OR** (`hasPermission(actor, PERMISSIONS.GIVING_READ)` and target donor's `personId === actor.personId`).
  2. **Accurate Financial Query:** Single SQL JOIN query over `contributions` + `contribution_allocations` + `funds` filtering `contributions.status IN ('succeeded', 'refunded')` (excluding `pending`/`failed`) within date range in `CHURCH_TIMEZONE`.
  3. **IRS Tax Receipt Requirements:** Include church legal name & EIN (`CHURCH_LEGAL_NAME`, `CHURCH_EIN` from config), donor `legalName()` & primary mailing address, itemized date/method/fund/amount table, net tax-deductible total, and mandatory IRS §170(f)(8) statement (*"No goods or services were provided in exchange for these contributions other than intangible religious benefits"*), renderable as clean print-ready HTML/PDF (`application/pdf` or printable HTML view).
  4. **Mandatory Audit Logging:** Log `giving.statement_generated` in `audit_events` on **every** statement generation (both staff and self-service).
- **Required Tests:** Integration tests verifying self-service access (`200` own, `403` other donor), exclusion of `pending`/`failed` rows, net total after refund, and `giving.statement_generated` audit row.

---

### WP-05.6 — Complete Public `/give` Page & Staff Finance Admin UI (`/admin/giving`)
- **Files:** `apps/web/app/give/**`, `apps/admin/app/admin/giving/**`.
- **Public `/give` UI (`apps/web/app/give/page.tsx`):**
  - Clean, reassuring church giving card: preset buttons (\$25, \$50, \$100, \$250, Custom), active public Fund selector, email receipt input (pre-filled if logged in), redirects to Stripe Checkout URL (`https://checkout.stripe.com/...` or local dev mock confirmation harness).
  - Polish `/give/success` (warm thank-you message explaining email receipt arrives shortly — zero internal `"webhook is source of truth"` dev jargon!) and `/give/cancel`.
- **Staff Finance UI (`/admin/giving`):**
  - Tabs: **Transactions** (showing Donor Name, Fund(s), Method, Amount, Status, Refund button with `ConfirmDialog`, date/fund filters, audited CSV Export), **Batches** (Sunday cash/check batch entry & deposit reconciliation), **Reconciliation Queue** (resolve unmatched online Stripe gifts), **Funds** (create/toggle active/public), and **Statements** (generate individual or annual batch statements).
- **Required Tests:** Playwright E2E test completing a simulated online gift → signed webhook delivery → gift visible in `/admin/giving` with donor & fund name → statement generated → refund issued.

---

## Phase 6 — Background Worker, Domain Events Outbox & Real Email Communications (Epic H)

### WP-06.1 — Transactional Domain Events Outbox (`[[BLUEPRINT]]` §22)
- **Files:** `packages/db/src/schema/outbox.ts` (new + additive migration), `packages/domain/src/events.ts`, `apps/api/src/modules/events-outbox/*`.
- **Design:**
  - Create `domain_events_outbox` table (`id` uuid PK, `eventType` text not null, `aggregateType` text not null, `aggregateId` text not null, `payload` jsonb not null, `status` `'pending' | 'dispatched' | 'failed'`, `attempts` int default 0, `lastError` text, `createdAt` timestamptz, `dispatchedAt` timestamptz; index on `(status, created_at)`).
  - Export `DomainEventsService.publishInTx(tx, event)` and emit canonical events (`person.created`, `event.registration_created`, `donation.succeeded`, `donation.refunded`, `form.submitted`, `communication.requested`) inside the same DB transaction as domain writes!

---

### WP-06.2 — Build `apps/worker` With PostgreSQL-Backed `pg-boss` Queue
- **Why `pg-boss`:** Uses the existing managed PostgreSQL database (`schema: 'pgboss'`) with `SKIP LOCKED` semantics, retries, exponential backoff, cron schedules, and dead-letter queues — **zero extra Redis monthly cost on Render or AWS RDS**, while scaling cleanly to thousands of church jobs/minute!
- **Files:** `apps/worker/package.json`, `apps/worker/tsconfig.json`, `apps/worker/src/{main.ts,outbox-relay.ts,handlers/**}`.
- **Capabilities:**
  - Polls `domain_events_outbox` (`SELECT ... FOR UPDATE SKIP LOCKED LIMIT 50`) and enqueues typed `pg-boss` jobs (`email.send_transactional`, `email.send_campaign_recipient`, `giving.send_receipt`, `events.send_registration_confirmation`, `forms.notify_staff`, `maintenance.purge_expired_idempotency_keys`).
  - Exposes lightweight HTTP health server (`/healthz`, `/readyz`) or worker heartbeat row for operational monitoring (`[[BLUEPRINT]]` §18) and handles `SIGTERM` graceful drain.
- **Required Tests:** Integration test publishing `form.submitted` in a DB transaction and verifying `apps/worker` relays it out of `domain_events_outbox` and executes the job handler idempotently.

---

### WP-06.3 — Real Email Provider Adapter (`Postmark` / `SES` + Dev `MockEmailProvider`, `H-02`)
- **Files:** `packages/email/` or `apps/api/src/modules/communications/providers/{email.interface.ts,postmark.provider.ts,ses.provider.ts,mock.provider.ts}` (shared with `apps/worker`), `[[0009-email-provider]]`.
- **Implementation:**
  - Select provider via `EMAIL_PROVIDER=postmark | ses | mock` (`mock` forbidden when `CHURCHOS_ENV=production`).
  - Implement real HTTP/SDK transport for **Postmark** (`POST https://api.postmarkapp.com/email` with `X-Postmark-Server-Token`, `MessageStream`, `List-Unsubscribe`, `List-Unsubscribe-Post: List-Unsubscribe=One-Click` RFC 8058 headers!) and optional **AWS SES v2**, with timeouts, structured error classification (transient retry vs permanent bounce), and zero PII body logging.
  - Update `[[0009-email-provider]]` status once configured.

---

### WP-06.4 — Fix `CommunicationsService`: Real Recipient Emails, Queued Delivery & Opt-Out Enforcement (`H-01`, `H-03`–`H-07`, `[CRIT-10]`)
- **Files:** `packages/db/src/schema/communications.ts` (additive migration for `communication_lists`, `communication_list_members`, `message_delivery_events`, `unsubscribe_events`), `apps/api/src/modules/communications/**`.
- **Fixes:**
  1. Delete hardcoded `` `${personId}@example.test` ``! Resolve primary email via SQL `INNER JOIN person_emails ON is_primary = true` filtered by `inArray(personId, targetIds)` and `LEFT JOIN communication_preferences` excluding `email_opt_in = false`.
  2. Support sending to a **Group** (`groupId`, honoring group leader `scope=group:<id>`!), a **Tag** (`tagId`), a **Communication List** (`listId`), or explicit `personIds`.
  3. Render `templates` (`{{firstName}}`, `{{churchName}}`, `{{unsubscribeUrl}}`) with HTML-escaped variable interpolation (`H-04`).
  4. Enqueue delivery via `domain_events_outbox` → `apps/worker` (`H-03`) rather than blocking the HTTP request in a synchronous `for` loop! Worker updates `message_recipients.status` (`queued → sent → delivered | bounced | skipped_no_email | skipped_opted_out`) and records `message_delivery_events`.
  5. Record `unsubscribe_events` when a congregant clicks the RFC 8058 signed one-click unsubscribe link (`H-07`) or when a verified provider bounce/spam-complaint webhook arrives (`H-06`), automatically setting `email_opt_in = false`.
- **Required Tests:** Integration tests verifying: (a) opted-out and no-email congregants are skipped cleanly, (b) `apps/worker` delivers to real primary `person_emails` and transitions `message_recipients.status` to `'sent'`, (c) group leader `scope=group:<A>` can email Group A (`201`) and gets `403` attempting to email Group B or org-wide tags.

---

### WP-06.5 — Build Staff Communications Admin UI (`/admin/communications`)
- **Files:** `apps/admin/app/admin/communications/{page.tsx,compose/page.tsx,templates/page.tsx,[id]/page.tsx}`.
- **Capabilities:**
  - **Compose Message:** Pick audience (Group, Tag, Communication List, or individuals), live recipient count preview (*"42 recipients · 3 opted out · 2 missing email"*), select & preview template (`{{firstName}}`), send via background queue.
  - **Templates:** Create/edit reusable email templates (Welcome Guest, Group Update, Event Reminder).
  - **Sent Log & Delivery Status:** View sent messages with per-recipient delivery/bounce counts.

---

### WP-06.6 — Automated Transactional Emails via Worker (`F-07`, `G-06`, `E-06`)
- **Files:** `apps/worker/src/handlers/{donation-receipt,event-confirmation,form-notification}.handler.ts`.
- **Capabilities:**
  - `donation.succeeded` → sends tax-receipt confirmation email to donor.
  - `event.registration_created` → sends event date/time/location + `.ics` attachment/link to registrant.
  - `form.submitted` → sends notification email to configured ministry owner for that form (`F-07`).
  - All handlers enforce idempotency (keyed by `outboxEventId`) so retries never double-email congregants!
