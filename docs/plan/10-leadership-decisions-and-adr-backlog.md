---
tags: [plan, decisions, adr, governance, leadership, codex]
status: active
updated: 2026-12-28
---

# ⚖️ Leadership Decisions & ADR Register (Confirmed 2026-12-28)

> **Parent MOC:** [[00-master-roadmap]] · **Blueprint Reference:** `[[BLUEPRINT]]` §46

> [!IMPORTANT]
> **Key Architecture & Launch Decisions Confirmed by Leadership (`2026-12-28`):**
> 1. **Production Hosting:** **Render Paid Production Blueprint (`render.production.yaml`) + portable `Dockerfile`s** → [[0011-render-production-hosting]] (`Accepted`)
> 2. **Identity / OIDC Provider:** **Google Workspace SSO (`hd` domain + 2SV MFA) for Staff Admin + Google Identity Platform OIDC for Congregant Member Portal** → [[0014-google-workspace-and-identity-oidc]] (`Accepted`)
> 3. **Background Worker Queue:** **`pg-boss` on PostgreSQL + transactional `domain_events_outbox`** → [[0012-pg-boss-worker-queue]] (`Accepted`)
> 4. **Email & Object Storage:** **Postmark** (`EMAIL_PROVIDER=postmark`) + **Cloudflare R2** (`@aws-sdk/client-s3` / `@payloadcms/storage-s3`) → [[0009-email-provider]], [[0013-cloudflare-r2-object-storage]] (`Accepted`)
> 5. **Children's Check-In Launch Scope:** **Confirmed Day-1 Launch Requirement** (`WP-08.2` is a mandatory Day-1 production release gate with full security pickup codes, thermal label print CSS, `checkin.admin` lost-tag override, emergency roster, and paper fallback runbook).

---

## 1. Architectural & Vendor Decisions Matrix

| ID | Decision Topic | Status | Authoritative Specification for Codex | ADR |
|---|---|---|---|---|
| **D-01** | **Production Hosting Platform** | **Confirmed (`2026-12-28`)** | Build `render.production.yaml` (non-sleeping Render services for `web`, `admin`, `api`, `cms`, `worker` + Managed PostgreSQL 16 PITR) + multi-stage `Dockerfile`s (`WP-09.1`). | [[0011-render-production-hosting]] |
| **D-02** | **Managed OIDC Identity Provider** | **Confirmed (`2026-12-28`)** | Google Workspace OIDC (`hd=<church-domain>` + 2SV MFA) for `apps/admin` + Google Identity Platform OIDC (Google + verified Email OTP/Passkey) for `apps/web` Member Portal (`WP-02.5`). | [[0003-managed-oidc]], [[0014-google-workspace-and-identity-oidc]] |
| **D-03** | **Background Job Queue Engine** | **Confirmed (`2026-12-28`)** | `pg-boss` on PostgreSQL (`schema: 'pgboss'`) relaying `domain_events_outbox` (`WP-06.1`–`06.2`). | [[0012-pg-boss-worker-queue]] |
| **D-04** | **Object Storage for Media & Private Files** | **Confirmed (`2026-12-28`)** | Cloudflare R2 via S3 SDK (`churchos-<env>-public-media` for Payload CMS + private `churchos-<env>-private-vault` for photos, exports, encrypted DB dumps; `WP-03.3`, `WP-09.4`). | [[0013-cloudflare-r2-object-storage]] |
| **D-05** | **Payment Processor** | **Confirmed** | Stripe Hosted Checkout (Card + US ACH) with signed idempotent webhooks & real Stripe Refunds API (`WP-05.1`–`05.3`). | [[0004-hosted-payment-checkout]] |
| **D-06** | **Public CMS** | **Confirmed** | Payload CMS v3 (`@payloadcms/next`) isolated in PostgreSQL `schemaName: 'cms'` (`WP-03.3`). | [[0005-payload-cms]] |
| **D-07** | **Transactional & Bulk Email Vendor** | **Confirmed (`2026-12-28`)** | Postmark (`EMAIL_PROVIDER=postmark`, RFC 8058 one-click unsubscribe + signed bounce webhook) + `MockEmailProvider` for dev/CI (`WP-06.3`–`06.4`). | [[0009-email-provider]] |
| **D-08** | **RPO & RTO Recovery Targets** | **Target Locked** | Enforce RPO ≤ 24h / RTO ≤ 4h via daily encrypted R2 dumps + Render Postgres PITR, proven via timed staging drill (`WP-09.4`). | [[0010-rpo-rto]] |

---

## 2. All 25 Blueprint §46 Church Leadership Decisions (Config-Driven Spec)

| # | Blueprint §46 Question | Decision / Configurable Default Built Into ChurchOS | Config / Env Location |
|---|---|---|---|
| 1 | Official product/church brand name? | `CHURCH_NAME` env/CMS global (default `"ChurchOS"`, never hardcoded in UI templates) | `@churchos/config` + CMS `navigation`/site settings |
| 2 | Current systems being replaced? | CSV Import Mapper (`WP-04.7`) includes presets for **Planning Center**, **Breeze/Tithely**, and **Generic CSV** | `apps/api/src/modules/import` |
| 3 | Single church or future multi-tenant SaaS? | **Single-church deployment** (clean modular monolith; no premature multi-tenant `org_id` tax on every table) | [[0001-modular-monolith]] |
| 4 | Single campus or multi-campus? | **Single-campus UI default** (`CHURCH_TIMEZONE=America/Phoenix`), with nullable `campus` column & `campus:<slug>` scope ready in DB | `people.campus`, `groups.campus`, `facilities.campus` |
| 5 | **Children's check-in required at first launch?** | **YES — Confirmed Day-1 Launch Requirement (`2026-12-28`).** Built completely in `WP-08.2` (`FEATURE_CHILD_CHECKIN=true` default) with full threat-modeled controls and failure runbook. | `WP-08.2`, `FEATURE_CHILD_CHECKIN=true` |
| 6 | Giving provider? | **Stripe Checkout** (Card + ACH) behind `PaymentProvider` adapter | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` |
| 7 | Authoritative accounting general ledger? | External accounting software (**QuickBooks Online** / CSV Journal Export per `WP-08.5`); ChurchOS is operational sub-ledger | `FEATURE_QUICKBOOKS` |
| 8 | **Email provider?** | **Confirmed: Postmark** (`EMAIL_PROVIDER=postmark`) behind `EmailProvider` interface | `EMAIL_PROVIDER`, `POSTMARK_SERVER_TOKEN` |
| 9 | Is SMS required in year one? | Built behind `FEATURE_SMS=false` default (`TwilioSmsAdapter` + TCPA opt-in/STOP ready when 10DLC campaign is approved) | `FEATURE_SMS`, `TWILIO_*` |
| 10 | Video/streaming platform? | CMS `sermons` supports **YouTube**, **Vimeo**, and **Mux** external IDs + audio URL (no custom video hosting) | `apps/cms` `sermons` collection |
| 11 | Searchable member directory? | **Yes, strictly authenticated & opt-in** (`directory.read` for active members; never public to anonymous web visitors) | `FEATURE_MEMBER_DIRECTORY=true` |
| 12 | Which directory fields are opt-in? | Master `showInDirectory` (`default: false`) + independent `showEmail`, `showPhone`, `showAddress` (`default: false`) | `directory_preferences` |
| 13 | What pastoral information is stored? | Minimal case title, status, assigned pastors, follow-up tasks, and confidential pastoral notes isolated in `care` module | `apps/api/src/modules/care` |
| 14 | Prayer-request privacy levels? | Three explicit levels: `pastoral_only` (Pastors `care.read`), `private` (Prayer Team `prayer.read`), `public` (approved prayer list) | `prayerVisibilityEnum` |
| 15 | Record retention policy? | Financial & audit records retained ≥ 7 years (immutable `audit_events` & `contributions`); soft-archive on `people.archived_at` | `RETENTION_*` policy docs |
| 16 | Who can export people data? | Only Workspace staff explicitly granted `people.export` at `organization` scope + MFA; every export audited | `PERMISSIONS.PEOPLE_EXPORT` |
| 17 | Who can export giving data? | Only finance staff granted `giving.export` at `organization` scope + MFA (members can only generate their **own** statement) | `PERMISSIONS.GIVING_EXPORT` |
| 18 | Who can read pastoral-care data? | Only assigned `care_case_participants` or senior pastors with `care.read` + MFA; every read audited | `PERMISSIONS.CARE_READ` |
| 19 | Emergency production access ("break-glass")? | ≥ 2 church officers hold MFA-protected GitHub Org Owner, Render Admin, Google Workspace Super Admin, and R2 Admin recovery | [[account-lockout]], [[security-incident]] |
| 20 | Approved RPO and RTO? | **RPO 24 hours / RTO 4 hours** (tested quarterly via `verify-restore.sh`) | [[0010-rpo-rto]], [[database-restore]] |
| 21 | Approved launch date? | Driven by completion of Phase 9 exit gates (including Day-1 `WP-08.2` Check-In pilot) | [[00-master-roadmap]] |
| 22 | Monthly hosting & vendor budget? | Render Standard stack + Managed PG + Cloudflare R2 + Postmark (~$60–$120/mo fixed + Stripe processing fees; zero Google Workspace extra SSO cost) | `[[BLUEPRINT]]` §44 |
| 23 | Private or open-source repository? | Confirm public open-source vs switching `DBC-Church-Management-System` to **Private** under a Church GitHub Org (`WP-09.3`), keeping zero secrets/PII in git either way | GitHub Repo Settings |
| 24 | Software license if open source? | Add `LICENSE` (Apache-2.0/MIT if open-source, or All Rights Reserved if private church-owned) in `WP-09.3` | Root `LICENSE` file |
| 25 | Offboarding process when a volunteer/staff member leaves? | Suspend Google Workspace user, revoke GitHub Org & Render access, set `users.isActive = false`, rotate webhook/deploy secrets, and run `B-10` Access Review export | `docs/runbooks/volunteer-offboarding.md` (`WP-09.3`) |
