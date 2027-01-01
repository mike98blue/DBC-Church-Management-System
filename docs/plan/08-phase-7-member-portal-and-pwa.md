---
tags: [plan, phase7, portal, pwa, member, self-service, codex]
status: active
phase: "7"
updated: 2026-12-28
---

# 📱 Phase 7: Authenticated Member Portal & Offline-Resilient PWA

> **Parent MOC:** [[00-master-roadmap]] · **Prerequisites:** Phase 2 (OIDC BFF + `C-02` contacts), Phase 4 (Groups/Events/Forms), Phase 5 (Giving/Statements), Phase 6 (Comms Preferences) · **Supersedes:** [[member-portal]], [[pwa-offline]]

---

## Context & Audit Cleanup

Per `[[01-execution-audit]]` §1.2–1.5:
- `/portal/**` in `apps/web` currently has **no auth guard**, passes **no Bearer token** to `apiFetch`, hides 5 of 7 nav links while leaving broken routes accessible by URL, has a dead `<form>` on `/portal/profile`, includes **misplaced staff finance routes** (`/portal/giving/manual` and `/portal/giving/refund`), lacks `/icon.png`, and defines `app/sw.ts` (which Next.js App Router ignores because route handlers must be named `route.ts`, and nothing registers a Service Worker).

---

## Work Packages

### WP-07.1 — Portal Session Guard, Account-to-Person Linking & Route Cleanup
- **Files:** `apps/web/middleware.ts`, `apps/web/app/portal/layout.tsx`, `apps/web/lib/api.ts`, **delete** `apps/web/app/portal/giving/manual/` and `apps/web/app/portal/giving/refund/`.
- **Changes:**
  1. Delete misplaced staff routes `apps/web/app/portal/giving/manual` and `apps/web/app/portal/giving/refund` (those belong strictly in `apps/admin/app/admin/giving`).
  2. Protect all `/portal/**` routes via `apps/web/middleware.ts` + server-side session verification in `apps/web/app/portal/layout.tsx` (redirecting unauthenticated visitors to `/auth/login?returnTo=/portal...`).
  3. Update `apps/web/lib/api.ts` (using `@churchos/api-client`) to read the encrypted HttpOnly BFF session cookie on the server (Server Components & Server Actions) and attach `Authorization: Bearer <accessToken>` automatically. Delete all `localStorage.getItem('personId')` and `MOCK_PERSON_ID` hacks!
  4. Handle newly registered OIDC accounts whose `personId` is not yet linked: render a friendly `/portal/onboarding` card collecting first/last name, phone, and address to create & link their `people` (`status: 'attendee'` or `'guest'`) + `user_person_links` record (or request staff match if duplicate detected).
  5. Restore complete, accessible portal navigation in `portal/layout.tsx`: **Dashboard · My Profile · Household · Groups · Events · Forms · Giving · Directory · Sign Out**.

---

### WP-07.2 — Portal Dashboard, Self-Service Profile, Contact Preferences & Household (`/portal`, `/portal/profile`, `/portal/household`)
- **Files:** `apps/web/app/portal/{page.tsx,profile/page.tsx,household/page.tsx}`, `apps/web/app/portal/actions.ts`.
- **Capabilities (`[[BLUEPRINT]]` §5.7):**
  - **Dashboard (`/portal`):** Greeting (`displayName(person)`), My Upcoming Registered Events, My Groups, My Volunteer Assignments (if any), and quick links to Give, Submit Prayer Request, or Update Profile.
  - **My Profile (`/portal/profile`):** Working Server Action updating allowed self fields (`preferredName`, primary email, primary phone, mailing address) + **Communication Preferences** toggles (`emailOptIn` and SMS opt-in consent). Cannot edit staff-only fields (`status`, `membershipDate`, tags, custom fields).
  - **My Household (`/portal/household`):** Calls `GET /api/v1/households?personId=<self>` + `GET /api/v1/households/:id` (enabled for household members in **WP-01.4**), displaying household members, roles, shared mailing address, and allowing household `head`/`spouse` adults to update child/dependent emergency or check-in notes if authorized.

---

### WP-07.3 — Portal Groups & Group Leader Self-Service (`/portal/groups`, `/portal/groups/[id]`)
- **Files:** `apps/web/app/portal/groups/{page.tsx,[id]/page.tsx}`, `apps/api/src/modules/groups/*`.
- **Capabilities:**
  - View **My Groups** (groups where `actor.personId` is a member/leader: meeting schedule, location, leader contact).
  - Browse **Open Public Groups** (`visibility = 'public'`) and submit a **Join / Request-to-Join** action.
  - **Group Leader Tools (when `actor` has `scope=group:<id>`):** View group member contact roster, record weekly group meeting attendance right from their phone at small group, and send a group email (`communications.send` `scope=group:<id>`) without ever needing access to `apps/admin`!

---

### WP-07.4 — Portal Events & Authenticated Forms (`/portal/events`, `/portal/forms`)
- **Files:** `apps/web/app/portal/events/page.tsx`, `apps/web/app/portal/forms/{page.tsx,[id]/page.tsx}`.
- **Capabilities:**
  - **`/portal/events`:** View upcoming church events (with occurrence expansion in `CHURCH_TIMEZONE`), see `"Registered ✓"` badge on events the member or their household members are registered for, register self or selected household family members in one click (`POST /api/v1/events/:id/registrations`), or cancel a registration.
  - **`/portal/forms`:** List and submit `visibility = 'authenticated'` member forms (`F-05`, e.g., Membership Class Application, Baptism Interest, Ministry Volunteer Application) pre-populating `submittedBy` with `actor.personId`.

---

### WP-07.5 — Portal Giving History, Tax Statements & Opt-In Member Directory (`/portal/giving`, `/portal/directory`)
- **Files:** `apps/web/app/portal/giving/page.tsx`, `apps/web/app/portal/giving/statements/[year]/route.ts`, `apps/web/app/portal/directory/page.tsx`.
- **Capabilities:**
  - **`/portal/giving`:**
    - Quick `"Give Now"` CTA linking to `/give` (pre-authenticated with `actor.personId`).
    - Paginated table of the logged-in member's **own** contribution history (online Stripe + offline cash/check batches matched to their donor profile: Date, Fund, Method, Amount, Status).
    - One-click **Annual Giving Statement** download (`2026`, `2025`, or custom date range) streaming the IRS-compliant statement from `GET /api/v1/giving/statements/:donorId` via an authenticated Next.js route handler.
  - **`/portal/directory`:**
    - Searchable opt-in Church Directory powered by `GET /api/v1/directory?q=...` displaying name and only opted-in email/phone/address fields.
    - Member's own **Directory Privacy Card** (`PUT /api/v1/directory/preferences/:personId`): clear opt-in master switch (*"Include me in the member directory"*, default `OFF` per Privacy-by-Default `[[BLUEPRINT]]` §4.3!) plus granular checkboxes for Email, Phone, and Address with a live preview of how their card looks to other members.

---

### WP-07.6 — Real Installable PWA & Privacy-Safe Service Worker (`[[BLUEPRINT]]` §15)
- **Files:** `apps/web/public/{icon-192.png,icon-512.png,apple-touch-icon.png,sw.js}`, **delete** broken `apps/web/app/sw.ts`, update `apps/web/app/manifest.ts`, `apps/web/components/PwaInstall.tsx`, `apps/web/app/offline/page.tsx`.
- **Fixes & Security Rules:**
  1. Generate crisp church brand PNG icons (`192x192`, `512x512`, maskable, and `apple-touch-icon.png`) in `apps/web/public/` and wire them in `apps/web/app/manifest.ts` so Chrome/Safari/Edge pass 100% of PWA installability checks.
  2. Delete `apps/web/app/sw.ts` (ignored by Next.js) and serve a real Service Worker at `/sw.js` (`apps/web/public/sw.js` with `Service-Worker-Allowed: /` and `Cache-Control: no-cache`) registered by a client `<ServiceWorkerRegistrar />` in `apps/web/app/layout.tsx`.
  3. **Strict Privacy Cache Policy:**
     - **Cache (`stale-while-revalidate` / precache):** Static assets (`/_next/static/*`, icons, CSS/fonts), `/offline` fallback page, and **public-only** pages (`/`, `/visit`, `/sermons`, `/events`).
     - **NEVER cache in Service Worker Cache Storage:** Any authenticated `/portal/giving*`, `/portal/profile*`, `/portal/household*`, `/portal/directory*`, or `/api/v1/*` response carrying `Authorization` or session cookies — preventing another family member or shared-device user from reading cached financial or personal records after sign-out! On `POST /auth/logout`, explicitly post `'CLEAR_USER_CACHES'` to `navigator.serviceWorker.controller`.
  4. Replace developer text on `/offline` (`"next-pwa background sync coming next"`) with a clean congregant-facing offline page showing cached Sunday service times, church address, and a `"Try Again"` button.
- **Required Tests:**
  - Playwright browser E2E suite (`e2e/member-portal.spec.ts`):
    1. Member A logs in via OIDC → updates preferred name & phone → toggles Directory opt-in (`showEmail: true`, `showPhone: false`) → Member B logs in and sees Member A's email but **not** phone in `/portal/directory`.
    2. Member A registers for an event in `/portal/events` → views own giving history in `/portal/giving` (verifying Member B's gifts are absent) → downloads annual statement (`200`).
    3. Verifies `/manifest.webmanifest`, `/icon-512.png` (`200`), and `/sw.js` (`200`, `application/javascript`) load cleanly and offline navigation renders `/offline` fallback.
