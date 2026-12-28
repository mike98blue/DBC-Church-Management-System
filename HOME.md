---
tags: [moc, dashboard]
status: active
updated: 2026-12-28
---

# 🏠 ChurchOS Home

> Map of Content for the ChurchOS Obsidian vault. Open this note on vault launch.

## 🚀 Long-Horizon Codex Master Plan (Start Here)

> [!IMPORTANT]
> **Active Build Program (2026-12-28):** All architecture, forensic audit findings, and Codex-ready Work Packages (`WP-00.1` → `WP-09.7`) live under `docs/plan/`.

- **[[00-master-roadmap]]** — **Master Long-Horizon Plan & Progress Tracker (Phases 0–9)**
- **[[01-execution-audit]]** — **Forensic Audit of Plan & Execution So Far (`main` vs `render-staging`)**
- **[[02-codex-playbook]]** — **ChatGPT & Codex Execution Playbook (Prompts & Anti-Facade Rules)**
- **[[03-phase-0-1-stabilization-and-security]]** — Phase 0 (Branch/CI/Postgres Harness) & Phase 1 (P0 Security & Financial Fixes)
- **[[04-phase-2-core-schema-and-identity]]** — Phase 2 (Contact Schema `C-02`, OIDC BFF Sessions & Role/Scope Admin)
- **[[05-phase-3-public-website-and-cms]]** — Phase 3 (`@churchos/ui`, `@churchos/api-client`, Live Payload CMS & Public Website)
- **[[06-phase-4-chms-staff-admin-completion]]** — Phase 4 (Complete Staff Admin ChMS: Forms, CSV Import, Audit, Reports)
- **[[07-phase-5-6-giving-comms-and-worker]]** — Phase 5 (Stripe Giving, Batches, Statements) & Phase 6 (`pg-boss` Worker + Email Comms)
- **[[08-phase-7-member-portal-and-pwa]]** — Phase 7 (Authenticated Member Portal & Privacy-Safe Offline PWA)
- **[[09-phase-8-9-sensitive-ministries-and-production-cutover]]** — Phase 8 (Pastoral Care & Full Child Check-In) & Phase 9 (Prod Infra, DR Drill & Cutover)
- **[[10-leadership-decisions-and-adr-backlog]]** — Leadership Decision Register & Engineering Defaults (`[[BLUEPRINT]]` §46)

---

## 📌 Quick Repository Links

- [[BLUEPRINT]] — original product & engineering research blueprint (3,133 lines)
- [[README]] — repo overview & quick start
- [[AGENTS]] — AI operating rules (applies to humans and Codex)
- [[CONTRIBUTING]] — workflow, quality gates, branch model
- [[SECURITY]] — security policy & sensitive domains
- [[index]] — `docs/notes/` scratchpad index

---

## 📍 Verified Project Snapshot (2026-12-28)

- **Active Staging Branch:** `origin/render-staging` (`37fe513`) — 3 stabilization commits ahead of `main` (`db4caff`); deployed on Render (`[[render-staging]]`) with synthetic data & single shared Basic Auth password.
- **Database & API:** 22 Drizzle SQL migrations (`0000`–`0021`, 45 tables), 21 API module directories in `apps/api/src/modules/`.
- **Real Milestone Status (Corrected per [[01-execution-audit]]):**
  - **M0 Foundation:** 🟡 Partial — monorepo/Drizzle/JWT guard exist; needs real OIDC BFF login, CI Postgres harness, and Phase 1 security fixes (`Phase 0–2`).
  - **M1 Staff Directory:** 🟡 Partial — basic people/households CRUD live on staging; needs `C-02` emails/phones/addresses/DOB, staging CSV import commit, and audit UI (`Phase 2 & 4`).
  - **M2 Digital Front Door:** 🔴 Scaffolded — `apps/cms` is not yet runnable/deployed and public forms are placeholders (`Phase 3`).
  - **M3 Engagement MVP:** 🟡 Partial — events/groups/forms APIs exist; needs Forms UI, worker queue, and real Email provider (`Phase 4 & 6`).
  - **M4 Giving:** 🟡 Partial — Stripe HMAC & manual gift entry work; needs public giving endpoints, live donor email/`personId` matching, Stripe refund API, batches, and IRS statement polish (`Phase 5`).
  - **M5 Production Readiness:** 🔴 Not Started — needs Member Portal OIDC + PWA fix, Care/Check-In hardening, OTel/Sentry, DR restore drill, and cutover (`Phase 7–9`).

---

## 🏛️ Architecture Decision Records (`docs/adr/`)

| ADR | Decision | File Status | Plan Target |
|---|---|---|---|
| [[0001-modular-monolith]] | Modular monolith architecture | Accepted | Enforce NestJS `@Module()` boundaries (`WP-01.8`) |
| [[0002-postgresql]] | PostgreSQL database | Accepted | Enforce TLS verification & PG 16 CI parity (`WP-00.4`, `WP-01.2`) |
| [[0003-managed-oidc]] | Managed OIDC authentication | Accepted | Wire BFF Authorization Code + PKCE (`WP-02.5`) |
| [[0004-hosted-payment-checkout]] | Stripe hosted checkout | Proposed | Promote to Accepted & fix donor matching (`WP-05.1`–`05.3`) |
| [[0005-payload-cms]] | Payload CMS for public content | Proposed | Promote to Accepted & mount Next.js Payload host (`WP-03.3`) |
| [[0006-rest-openapi]] | REST + OpenAPI | Accepted | Generate `@churchos/api-client` + response DTOs (`WP-01.8`, `WP-03.1`) |
| [[0007-drizzle-orm]] | Drizzle ORM | Accepted | Add `C-02` contact schema & constraints (`WP-01.7`, `WP-02.1`) |
| [[0008-pino-logging]] | Pino structured logging | Accepted | Add PII redaction, OpenTelemetry & Sentry (`WP-09.2`) |
| [[0009-email-provider]] | Email delivery vendor (Postmark) | Proposed → Confirmed | Build Postmark adapter + worker queue (`WP-06.3`) |
| [[0010-rpo-rto]] | RPO 24h / RTO 4h | Proposed | Prove via timed staging restore drill (`WP-09.4`) |
| [[0011-render-production-hosting]] | Render Paid Production Blueprint + Dockerfiles | Accepted | Build `render.production.yaml` + `Dockerfile`s (`WP-09.1`) |
| [[0012-pg-boss-worker-queue]] | `pg-boss` PostgreSQL worker + transactional outbox | Accepted | Build `apps/worker` & `domain_events_outbox` (`WP-06.1`–`06.2`) |
| [[0013-cloudflare-r2-object-storage]] | Cloudflare R2 S3-compatible public/private buckets | Accepted | Wire Payload media & private vault (`WP-03.3`, `WP-09.4`) |
| [[0014-google-workspace-and-identity-oidc]] | Google Workspace Staff SSO + Google Identity Member OIDC | Accepted | Wire BFF PKCE sessions & `hd` guard (`WP-02.5`) |

---

## 🚑 Runbooks (`docs/runbooks/`)

- [[database-restore]] — RPO 24h / RTO 4h restore procedure
- [[production-outage]] — outage detection & response
- [[payment-webhook-failure]] — Stripe webhook replay & reconciliation
- [[security-incident]] — Highly Restricted data incident flow
- [[account-lockout]] — MFA lockout recovery

---

## 🔐 Security & Operational Notes (`docs/notes/`)

- [[render-staging]] — current Render staging setup & synthetic data warning
- [[security-remediation-index]] — release-blocking security gates
- [[security-remediation-backlog]] — initial Aug 2026 remediation items (superseded by [[03-phase-0-1-stabilization-and-security]])
- [[authorization-model]] — application-owned RBAC & resource-scope rules
- [[payment-security]] — giving and webhook security rules
- [[production-readiness]] — deployment and recovery gates
- [[test-coverage-matrix]] — security test coverage tracker

## 📝 Historical Feature Notes (`docs/notes/` — Superseded by `docs/plan/`)

- [[member-portal]] → superseded by [[08-phase-7-member-portal-and-pwa]]
- [[pwa-offline]] → superseded by [[08-phase-7-member-portal-and-pwa]]
- [[payload-install]] & [[website-seo-analytics]] → superseded by [[05-phase-3-public-website-and-cms]]
- [[g02-public-giving]] & [[g08-donor-matching]] → superseded by [[07-phase-5-6-giving-comms-and-worker]]
- [[h04-email-templates]] → superseded by [[07-phase-5-6-giving-comms-and-worker]]
- [[e08-event-admin]] & [[directory-admin]] → superseded by [[06-phase-4-chms-staff-admin-completion]]
- [[facility-admin]] & [[worship-admin]] → superseded by [[09-phase-8-9-sensitive-ministries-and-production-cutover]]

---

## 🔧 Conventions in This Vault

- Long-horizon Codex execution plans live in `docs/plan/` — execute in `WP-XX.Y` order per [[02-codex-playbook]].
- ADRs live in `docs/adr/` — number-prefixed, immutable once Accepted.
- Runbooks live in `docs/runbooks/` — update after every drill or incident.
- Never paste real congregant data or secrets into notes or AI prompts ([[AGENTS]] rule).
