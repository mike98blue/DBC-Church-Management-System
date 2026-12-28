---
tags: [plan, phase2, schema, people, oidc, auth, rbac, codex]
status: active
phase: "2"
updated: 2026-12-28
---

# 🪪 Phase 2: Canonical Contact Schema (`C-02`) & End-to-End OIDC Identity

> **Parent MOC:** [[00-master-roadmap]] · **Prerequisites:** Phase 0 & Phase 1 complete · **ADRs:** [[0003-managed-oidc]], [[0007-drizzle-orm]]

---

## Why Phase 2 Comes Before UI, Giving, Communications & Portal

Per `[[01-execution-audit]]` (`[CRIT-10]`, `[CRIT-11]`):
1. **No Contact Schema Exists (`C-02`):** `people` currently stores only `firstName`, `preferredName`, `middleName`, `lastName`, `status`. Without `person_emails`, `person_phones`, `addresses`, and `date_of_birth`:
   - Email & SMS communications cannot reach real people.
   - Stripe webhooks cannot match guest/member donors by email.
   - Member Directory privacy toggles (`showEmail`, `showPhone`, `showAddress`) have nothing to display.
   - Children's Check-In cannot identify children by age/birthdate.
   - Annual IRS Giving Statements lack donor mailing addresses.
2. **No Browser OIDC Flow or Role Admin Exists:** Neither `apps/web` nor `apps/admin` can sign in real users via OIDC, and `apps/api` has zero endpoints to assign roles or scopes to provisioned users.

---

## Work Packages

### WP-02.1 — Canonical Contact Methods, Addresses & Person Profile Schema (`C-01`, `C-02`)
- **Files:** `packages/db/src/schema/people.ts`, `packages/db/src/schema/contacts.ts` (new), `packages/db/src/schema/households.ts`, `packages/domain/src/index.ts`, new migration `0023_*.sql`.
- **Schema Design (`[[BLUEPRINT]]` §5.2 & §9.2):**
  1. **Extend `people` (additive nullable columns):**
     - `suffix: text('suffix')`
     - `dateOfBirth: date('date_of_birth')`
     - `gender: text('gender')` (nullable/optional per church policy)
     - `campus: text('campus')`
     - `profilePhotoKey: text('profile_photo_key')` (object-storage key, never public raw bucket URL)
     - `baptismDate: date('baptism_date')`
     - `membershipDate: date('membership_date')`
     - `archivedAt: timestamp('archived_at', { withTimezone: true })`
  2. **`addresses` table:**
     - `id` (uuid PK), `line1` (text not null), `line2` (text), `city` (text not null), `state` (text not null), `postalCode` (text not null), `country` (text not null default `'US'`), `createdAt`, `updatedAt`.
  3. **`person_emails` table:**
     - `id` (uuid PK), `personId` (uuid FK → `people.id` cascade), `email` (citext or normalized lowercase text not null), `label` (`'personal' | 'work' | 'other'`), `isPrimary` (boolean not null default `false`), `isVerified` (boolean not null default `false`), `createdAt`.
     - Indexes/Constraints: partial unique index ensuring at most **one** `is_primary = true` per `person_id`; index on `lower(email)` for fast donor & OIDC matching.
  4. **`person_phones` table:**
     - `id` (uuid PK), `personId` (uuid FK → `people.id` cascade), `phoneE164` (text not null), `label` (`'mobile' | 'home' | 'work' | 'other'`), `isPrimary` (boolean not null default `false`), `smsCapable` (boolean not null default `true`), `createdAt`.
     - Partial unique index on `(person_id) WHERE is_primary = true`; index on `phone_e164`.
  5. **`person_addresses` / `households.primary_address_id`:**
     - Add `primaryAddressId: uuid('primary_address_id').references(() => addresses.id, { onDelete: 'set null' })` to both `people` and `households`.
  6. **`person_status_history` table:**
     - `id` (uuid PK), `personId` (uuid FK → `people.id` cascade), `fromStatus` (`personStatusEnum` nullable), `toStatus` (`personStatusEnum` not null), `changedBy` (text), `note` (text), `changedAt` (timestamptz default now).
- **Acceptance Criteria:**
  - [ ] Additive migration `0023` applies cleanly on empty and existing staging databases.
  - [ ] Domain validation normalizes emails (`trim().toLowerCase()`) and phone numbers (E.164 normalization helper in `@churchos/domain`).

---

### WP-02.2 — Upgrade `PeopleService`, `HouseholdsService`, `DirectoryService` & Idempotent Seed
- **Files:**
  - `apps/api/src/modules/people/*`
  - `apps/api/src/modules/households/*`
  - `apps/api/src/modules/directory/*`
  - `packages/db/src/seed.ts`
- **Changes:**
  1. **`PeopleService`**:
     - `POST /api/v1/people` and `PATCH /api/v1/people/:id` accept optional `primaryEmail`, `primaryPhone`, `address`, `dateOfBirth`, `campus`, `baptismDate`, `membershipDate` in a single transaction, writing `person_status_history` + `audit.logInTx` whenever `status` changes.
     - Add sub-resource endpoints `POST/DELETE/PATCH /api/v1/people/:id/emails` and `/phones` (enforcing self-ownership for allowed contact fields vs `organization` scope for staff fields).
     - `PeopleService.list()` supports searching across `firstName`, `preferredName`, `lastName`, and `person_emails.email` via indexed SQL `ILIKE` + pagination `COUNT(*)`.
  2. **`DirectoryService` (`[CRIT-13]`)**:
     - Rewrite `DirectoryService.list()` as a single paginated SQL `INNER JOIN` between `directory_preferences` (`WHERE show_in_directory = true`) and `people` + optional `LEFT JOIN` to primary `person_emails`, `person_phones`, and `addresses`.
     - Project email **only** when `show_email = true`, phone **only** when `show_phone = true`, and address **only** when `show_address = true` — **never** load un-opted-in rows or hidden fields from SQL into responses.
  3. **Idempotent Rich Synthetic Seed (`packages/db/src/seed.ts`)**:
     - Make `pnpm db:seed` 100% idempotent (deterministic UUIDs or `onConflictDoNothing`) and seed:
       - Standard ChurchOS roles (`super_admin`, `staff_general`, `finance_admin`, `pastoral_care`, `checkin_volunteer`, `group_leader`, `content_editor`, `member`)
       - 12 synthetic people across 4 households (adults + children with `dateOfBirth`, emails `@example.test`, E.164 phones `+15550100...`, addresses), 3 groups, 3 funds (`General`, `Missions`, `Benevolence`), 4 events (including weekly recurring Sunday Service), 1 published Contact Form, and sample manual/Stripe contributions.
- **Required Tests:**
  - PostgreSQL integration tests verifying contact CRUD, status history recording, directory privacy field projection (`showEmail=false` omits email), and running `pnpm db:seed` twice produces zero duplicate rows.

---

### WP-02.3 — Resource-Instance Scoped Authorization Engine (`@churchos/auth` & `user_permission_scopes`)
- **Goal:** Implement full Blueprint §10.2 scoping (`organization`, `campus:<id>`, `ministry:<id>`, `group:<id>`, `household:<id>`, `self`) without `@nestjs/common` coupling in `@churchos/auth`.
- **Files:** `packages/auth/src/index.ts`, `packages/db/src/schema/roles.ts`, `apps/api/src/common/guards/oidc-auth.guard.ts`.
- **Changes:**
  1. Remove `@nestjs/common` from `packages/auth` — throw a typed `AuthorizationError` mapped to `403 Forbidden` by a global NestJS exception filter in `apps/api`.
  2. Support structured scope strings in `@churchos/auth`:
     - `'organization'` (grants access across entire church)
     - `'self'` (grants access where `targetPersonId === actor.personId`)
     - `'household'` (grants access where `targetHouseholdId` contains `actor.personId`)
     - `'group:<uuid>'` (grants access to that specific group's roster, attendance, and group messages)
     - `'campus:<slug>'` / `'ministry:<uuid>'`
  3. Add helper policy functions: `canAccessPerson(actor, permission, targetPerson, context)`, `canAccessHousehold(actor, permission, memberPersonIds)`, `canAccessGroup(actor, permission, groupId)`.
  4. In `OidcAuthGuard.loadApplicationActor()`, load user + roles + permissions + scopes + `personId` in a **single consolidated SQL query** (or parallel `Promise.all` of 2 queries) instead of 4 sequential round-trips per request.
- **Required Tests:** Unit tests in `packages/auth` covering every scope combination + integration tests in `apps/api`.

---

### WP-02.4 — Roles, Scopes, User Provisioning & Access Review APIs (`B-02`, `B-03`, `B-10`, `[CRIT-11]`)
- **Files:** `apps/api/src/modules/users/*` (expand into `users.controller.ts`, `roles.controller.ts`, `users.service.ts`).
- **Endpoints to Build:**
  - `GET /api/v1/admin/permissions` (`admin.roles` org scope) — list all canonical `PERMISSIONS`.
  - `GET /api/v1/admin/roles` & `POST /api/v1/admin/roles` & `PATCH /api/v1/admin/roles/:id` (`admin.roles` org scope) — create/update roles and their `role_permissions`.
  - `GET /api/v1/admin/users` (paginated, includes linked person, assigned roles, scopes, `isActive`, last login).
  - `POST /api/v1/admin/users` & `PATCH /api/v1/admin/users/:id` (`admin.users` org scope) — link/unlink `personId` (returning clean `409 Conflict` on duplicate link), activate/deactivate `isActive`, assign `roleIds` (`admin.roles`), and assign `scopes` (`admin.roles`).
  - `GET /api/v1/admin/access-review/export` (`admin.roles` + `audit.read` org scope) — `B-10` CSV/JSON access review report listing every active user with elevated permissions (`giving.*`, `care.*`, `checkin.*`, `admin.*`), audited via `audit.logInTx`.
  - `GET /api/v1/auth/me` (any authenticated actor) — returns `{ userId, email, displayName, personId, permissions, scopes, mfaVerified }` for `apps/web` and `apps/admin` session hydration.
- **Security Rule:** Prevent self-lockout / privilege escalation: an actor cannot grant a permission/role they do not hold unless they hold `admin.roles` at `organization` scope, and cannot deactivate the last active `admin.roles` user. Every mutation writes an `audit_events` record inside the DB transaction.
- **Required Tests:** Integration tests covering role creation, scope assignment, deactivated user immediate `403` rejection by `OidcAuthGuard`, self-lockout prevention, and `B-10` access review audit logging.

---

### WP-02.5 — Browser OIDC Authentication (Google Workspace Staff SSO + Congregant OIDC BFF) for `apps/admin` & `apps/web` (`B-01`, `B-05`, [[0014-google-workspace-and-identity-oidc]])

- **Confirmed Vendor Decision (`[[0014-google-workspace-and-identity-oidc]]`):**
  - **Staff Admin (`apps/admin`):** Google Workspace OIDC (`https://accounts.google.com`) enforcing verified `hd === process.env.OIDC_STAFF_HOSTED_DOMAIN` (church Workspace domain) + Google Workspace 2-Step Verification policy.
  - **Member Portal (`apps/web`):** Google Identity Platform OIDC (supporting `"Sign in with Google"` + verified Email OTP/Passkey for congregants without `@<church-domain>` Workspace seats).
  - **Local Dev & CI:** Lightweight standard OIDC dev container in `docker-compose.yml` emitting `iss`, `aud`, `sub`, `email`, `email_verified`, and `hd` claims so local dev and Playwright E2E exercise the exact Authorization Code + PKCE flow offline.
- **Architecture (Next.js Backend-for-Frontend Session Pattern):**
  1. Support multi-issuer allowlist in `OidcAuthGuard` (`OIDC_STAFF_ISSUER`/`AUDIENCE` and `OIDC_MEMBER_ISSUER`/`AUDIENCE`, or unified Identity Platform OIDC issuer) resolving every verified `(issuer, sub)` pair against `users` (`external_subject`) in PostgreSQL.
  2. Implement shared OIDC BFF route handlers (`packages/auth/src/oidc-bff.ts`):
     - `GET /auth/login` → generates PKCE `code_verifier` + `state` + `nonce` in short-lived `HttpOnly; Secure; SameSite=Lax` cookie and redirects to `${OIDC_ISSUER}/authorize` (passing `hd=${OIDC_STAFF_HOSTED_DOMAIN}` hint on `apps/admin`).
     - `GET /auth/callback` → exchanges `code` for tokens, cryptographically verifies token (`iss`, `aud`, `nonce`, `exp`, `email_verified === true`, and `hd === OIDC_STAFF_HOSTED_DOMAIN` for `apps/admin`), and stores an encrypted session (`jose` `EncryptJWT` JWE using `SESSION_ENCRYPTION_SECRET`, max-age 8h for admin / 7d for member portal) in an `HttpOnly; Secure; SameSite=Lax` cookie.
     - `POST /auth/logout` → clears session cookie (with CSRF `Origin` validation) and revokes/ends session.
  3. **Staff MFA & Workspace Domain Enforcement (`B-05`):** For privileged permissions (`admin.*`, `giving.*`, `care.*`, `checkin.admin`, `people.export`), enforce `hd === OIDC_STAFF_HOSTED_DOMAIN` (or explicit `admin.roles` external-volunteer exception) and MFA verification (`amr` / Workspace 2SV policy) when `REQUIRE_STAFF_MFA=true` (mandatory in production).
  4. **First-Login Member Auto-Linking (`B-02`):** When a congregant logs into `apps/web` with `email_verified === true`, if no `users` row exists for `(issuer, sub)`, auto-provision a `member`-role `users` record (`self`/`household` scopes only) and link `user_person_links` **only** when `lower(email)` uniquely matches a single verified primary `person_emails` row (otherwise route to `/portal/onboarding`, logging an audit event).
  5. **Staging Demo Sandbox Compatibility:** Keep `ADMIN_PASSWORD` + `STAGING_AUTH_SECRET` functional **only** when `CHURCHOS_STAGING_SANDBOX=true` and `OIDC_CLIENT_ID` is unset.
- **Required Tests:**
  - Playwright browser E2E test completing full OIDC login redirect → callback → HttpOnly cookie → authenticated `/admin` (Workspace `hd` verified) & `/portal` (member email) session → logout.
  - Integration test proving a non-Workspace Google account (`hd` missing or wrong domain) is rejected from staff `apps/admin` login (`403`).

---

### WP-02.6 — Staff Admin Users, Roles & Access Review UI (`/admin/users`, `/admin/roles`)
- **Files:** `apps/admin/app/admin/users/page.tsx`, `apps/admin/app/admin/users/[id]/page.tsx`, `apps/admin/app/admin/roles/page.tsx`, `apps/admin/app/admin/layout.tsx`.
- **UI Capabilities:**
  - List all application users with status badge (`Active` / `Deactivated`), linked congregant profile (`AsyncPersonCombobox` to link/unlink), assigned role chips, and resource scopes.
  - Provision/invite user by email/OIDC subject, toggle active status, assign roles (`super_admin`, `finance_admin`, `pastoral_care`, `group_leader` scoped to specific group, etc.).
  - View/create roles with grouped permission checkboxes (`People`, `Giving`, `Care`, `Check-In`, `Events`, `Admin`) and clear warnings on **Highly Restricted** permissions.
  - Download `B-10` Access Review CSV report directly from `/admin/users`.
- **Required Tests:** Playwright E2E test assigning `group_leader` role scoped to Group A and verifying UI + API access boundaries.

---

### WP-02.7 — Comprehensive RBAC & Scope Isolation Regression Suite (`[[BLUEPRINT]]` §25)
- **Goal:** Permanently lock down every security invariant in `[[test-coverage-matrix]]` with automated PostgreSQL integration tests.
- **Mandatory Automated Test Matrix (`apps/api/test/security-matrix.integration.test.ts`):**
  - [ ] Group leader (`scope=group:<A>`) **cannot** read giving, pastoral notes, background checks, Group B's private roster, or export people CSV.
  - [ ] Finance admin (`giving.*` org scope) **cannot** read pastoral care cases/notes or child check-in rosters.
  - [ ] Pastoral care user (`care.*` org scope) **cannot** read giving transactions or issue refunds.
  - [ ] Member (`self` + `household` scope) **cannot** read or edit another household, change own `status` to `staff`, read other people's tags/custom fields, or view check-in rosters.
  - [ ] Content editor (CMS role) has **zero** ChMS `apps/api` administrative permissions.
  - [ ] Unauthenticated caller **cannot** enumerate people, children, private events, unpublished/authenticated forms, or donations.
  - [ ] Check off completed cells in `[[test-coverage-matrix]]` and `[[security-remediation-index]]`.
