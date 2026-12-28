---
tags: [plan, phase3, website, cms, payload, ui, seo, a11y, codex]
status: active
phase: "3"
updated: 2026-12-28
---

# 🌐 Phase 3: Shared UI Design System, Runnable Payload CMS & Public Website

> **Parent MOC:** [[00-master-roadmap]] · **Prerequisites:** Phase 2 complete · **ADRs:** [[0005-payload-cms]], [[0006-rest-openapi]]

---

## Context & Architectural Boundaries

Per `[[01-execution-audit]]`:
- `@churchos/api-client` and `@churchos/ui` are empty 2-line READMEs.
- `apps/cms` has `payload.config.ts`, **cannot run as an HTTP server**, lacks draft/read access controls, omits 4 Blueprint §14 collections, and has no media storage adapter.
- `apps/web` has no global header/footer navigation, 0 working public forms, broken `sitemap.ts` (`/events` 404), broken Lexical rendering (`[object Object]` + unsanitized `dangerouslySetInnerHTML`), and `cache: 'no-store'` defeating ISR.

**Domain Rule (`[[0005-payload-cms]]`):**
- **Payload CMS owns:** Pages, Ministries, Staff Profiles, Sermons, Sermon Series, Speakers, Announcements, Locations, FAQs, Navigation, Redirects, Media Assets.
- **ChurchOS API (`apps/api`) owns:** Events & registrations, public Groups projection, Forms (Contact, Prayer intake, Serve interest), and Giving Checkout.

---

## Work Packages

### WP-03.1 — Implement `@churchos/api-client` (Typed OpenAPI SDK + CI Drift Gate)
- **Files:** `packages/api-client/package.json`, `packages/api-client/src/{schema.d.ts,client.ts,index.ts}`, `apps/api/scripts/generate-openapi.ts`, `.github/workflows/ci.yml`.
- **Changes:**
  1. Add `openapi-typescript` (dev) and `openapi-fetch` to `@churchos/api-client`.
  2. Add root script `"openapi:sync": "pnpm --filter @churchos/api openapi:generate && pnpm --filter @churchos/api-client generate"`.
  3. Export `createChurchOsClient({ baseUrl, getAccessToken, fetch })` returning a 100% typed client with automatic `Authorization: Bearer`, `x-request-id` forwarding, and typed Problem/Error handling.
  4. Add a CI step verifying `git diff --exit-code apps/api/openapi.json packages/api-client/src/schema.d.ts` so API contracts never drift from TypeScript types.
- **Acceptance Criteria:**
  - [ ] `apps/web` and `apps/admin` import `@churchos/api-client` with full autocomplete on paths, query params, request bodies, and response DTOs.

---

### WP-03.2 — Build `@churchos/ui` Accessible Design System (WCAG 2.2 AA)
- **Files:** `packages/ui/package.json`, `packages/ui/src/**`, `apps/web/app/globals.css`, `apps/admin/app/globals.css`.
- **Design Goals (`[[BLUEPRINT]]` §2.6 & §20):**
  - Warm, trustworthy, uncluttered aesthetic suitable for both first-time church visitors on mobile phones and Sunday-morning volunteers at a check-in desk (Breeze-level simplicity).
  - Semantic HTML, visible `:focus-visible` rings, ≥ 4.5:1 AA contrast tokens, keyboard-navigable dialogs/comboboxes, `prefers-reduced-motion` support, and responsive mobile-first layouts.
- **Components to Export from `@churchos/ui`:**
  - Layout & Typography: `Container`, `PageHeader`, `Card`, `Section`, `Stack`, `Grid`, `StatCard`
  - Controls & Forms: `Button`, `Input`, `Textarea`, `Select`, `Checkbox`, `FormField` (with accessible `<label>`, `aria-describedby`, `aria-invalid` error messaging), `AsyncCombobox` (debounced search picker for people/songs/funds)
  - Data & Feedback: `DataTable`, `Pagination`, `Badge`, `Alert` (`info | success | warning | danger`), `EmptyState`, `ConfirmDialog`, `Skeleton`
- **Acceptance Criteria:**
  - [ ] Component unit + accessibility (`vitest` + `axe-core`) tests pass in `@churchos/ui` with 0 WCAG 2.2 AA violations.

---

### WP-03.3 — Make `apps/cms` a Runnable Next.js + Payload v3 Application + S3/R2 Media (`D-01`–`D-06`)
- **Files:** `apps/cms/package.json`, `apps/cms/next.config.mjs`, `apps/cms/tsconfig.json`, `apps/cms/payload.config.ts`, `apps/cms/app/(payload)/**`, `apps/cms/src/collections/**`, `apps/cms/src/seed-cms.ts`.
- **Implementation Spec:**
  1. **Next.js Host & Scripts:** Mount `@payloadcms/next` App Router routes (`app/(payload)/admin/[[...segments]]/page.tsx` and `app/(payload)/api/[...slug]/route.ts`), add `"dev": "next dev -p 3002"`, `"build": "next build"`, `"start": "next start -p 3002"`, and include `payload.config.ts` in `tsconfig.json`.
  2. **Database Schema Isolation:** Configure `postgresAdapter({ schemaName: 'cms', pool: { connectionString: ... } })` so Payload tables live cleanly inside PostgreSQL schema `cms.*`, never colliding with `@churchos/db` `public.*` tables! Require `PAYLOAD_SECRET` (≥ 32 chars) outside development.
  3. **CMS Role Separation & Draft/Publish Access Control (`[[0005-payload-cms]]`, `[CRIT-14]`):**
     - Define Payload `cms-users` collection with roles: `site_admin`, `publisher`, `content_editor`, `ministry_editor`, `media_editor` (completely isolated from ChMS `public.users`).
     - Enforce `access.read`: anonymous / public API reads **only** see documents where `status === 'published'`! Only authenticated CMS editors can preview `draft` documents.
  4. **Complete All 12 Blueprint §14 Collections/Globals:**
     - `pages`, `ministries`, `staff-profiles`, `sermons`, `sermon-series`, `speakers`, `announcements`, `locations` (service times, campus address, map link), `faqs`, `redirects`, `media-assets` (backed by `@payloadcms/storage-s3` for Cloudflare R2 / AWS S3 with local disk fallback in dev, MIME allowlist `image/*`, `application/pdf`, max size limits, no executables), plus `navigation` Global (header & footer menus).
  5. **On-Demand Revalidation Webhook:** Add Payload `afterChange` hook posting signed revalidation payload (`CMS_REVALIDATE_SECRET`) to `POST ${WEB_URL}/api/revalidate` so published edits appear immediately on `apps/web`.
  6. **Synthetic CMS Seed (`pnpm --filter @churchos/cms seed`):** Seed realistic sample church content (`About`, `Beliefs`, `Visit`, 4 ministries, 3 staff profiles, 2 sermon series, 4 sermons with YouTube/Vimeo IDs, header/footer nav) for local dev, CI, and staging.
- **Acceptance Criteria:**
  - [ ] `apps/cms` builds with `next build`, boots on `:3002`, serves `/admin` and `/api/*`, hides `status: 'draft'` docs from anonymous `GET /api/pages`, and updates `[[0005-payload-cms]]` to `Status: Accepted`.

---

### WP-03.4 — Public Website Shell, Navigation, SEO, Sitemap & Revalidation (`D-03`, `D-13`, `D-15`)
- **Files:** `apps/web/app/layout.tsx`, `apps/web/components/{SiteHeader,SiteFooter,MobileNav}.tsx`, `apps/web/lib/cms.ts`, `apps/web/app/api/revalidate/route.ts`, `apps/web/app/sitemap.ts`, `apps/web/app/robots.ts`.
- **Changes:**
  1. Build responsive `SiteHeader` (logo/name, links to `Visit`, `About`, `Beliefs`, `Ministries`, `Sermons`, `Events`, `Groups`, `Serve`, `Give`, `Member Login / Portal`) + accessible mobile drawer + `SiteFooter` (service times, location, contact/prayer links, social/calendar `.ics` link).
  2. Fix `apps/web/lib/cms.ts`: Replace hardcoded `cache: 'no-store'` with Next.js `next: { revalidate: 60, tags: [tag] }` + `POST /api/revalidate` (verifying `CMS_REVALIDATE_SECRET`) calling `revalidateTag()`.
  3. Fix `apps/web/app/sitemap.ts`: Include all actual public routes (`/`, `/visit`, `/about`, `/beliefs`, `/leadership`, `/ministries`, `/sermons`, `/events`, `/groups`, `/give`, `/contact`, `/prayer`, `/serve` + dynamic published ministry/sermon slugs), remove `/portal` from public sitemap, and ensure `/events` resolves to a real `200` public route.
  4. Add per-page OpenGraph / Twitter metadata and Schema.org `Church` + `Event` JSON-LD structured data.

---

### WP-03.5 — CMS-Backed Public Pages & Safe Lexical RichText Renderer (`D-07`–`D-11`, `[CRIT-14]`)
- **Files:**
  - `apps/web/components/RichText.tsx` (safe Lexical AST → React renderer; delete `dangerouslySetInnerHTML={{ __html: String(content) }}`!)
  - `apps/web/app/page.tsx` (Home hero, Sunday service times & location from `locations`, latest sermon card, upcoming 3 events from `apps/api`, active announcements, clear `Plan Your Visit` CTA)
  - `apps/web/app/about/page.tsx` & `apps/web/app/beliefs/page.tsx` (CMS `pages` slug `about` and `beliefs`)
  - `apps/web/app/leadership/page.tsx` (CMS `staff-profiles` ordered grid)
  - `apps/web/app/visit/page.tsx` (Service times, address, what to expect, children's check-in info, FAQs from CMS `locations` + `faqs`)
  - `apps/web/app/ministries/page.tsx` & `apps/web/app/ministries/[slug]/page.tsx`
  - `apps/web/app/sermons/page.tsx` & `apps/web/app/sermons/[slug]/page.tsx` (series/speaker filter, scripture search, responsive privacy-enhanced YouTube/Vimeo embed, audio link, sermon notes)
- **Acceptance Criteria:**
  - [ ] Zero `dangerouslySetInnerHTML` without AST/DOMPurify sanitization; Lexical richText renders headings, lists, links, quotes, and images cleanly.
  - [ ] Graceful degraded state if CMS is temporarily unreachable during build, while rendering full rich content when CMS is seeded.

---

### WP-03.6 — ChMS-Backed Public Pages: Events, Public Groups, Contact, Prayer & Serve (`D-12`, `E-03`, `E-04`, `E-06`, `F-03`, `F-04`)
- **Files:**
  - `apps/api/src/modules/groups/groups.controller.ts` & `groups.service.ts` (add public projection endpoint `GET /api/v1/groups/public` returning only `visibility = 'public'` groups with safe public fields: `name`, `description`, `type`, `meetingSchedule`, `campus` — never member PII!)
  - `apps/api/src/modules/care/care.controller.ts` & `care.service.ts` (add `POST /api/v1/care/prayers/public` rate-limited `5/min` with honeypot/validation for guest/member prayer requests, defaulting `visibility` per submitter choice `'public' | 'private' | 'pastoral_only'`, never returning private prayers publicly!)
  - `apps/web/components/DynamicFormRenderer.tsx` (`F-03`: renders versioned ChurchOS forms across all Blueprint §5.5 field types)
  - `apps/web/app/events/page.tsx` & `apps/web/app/events/[id]/page.tsx` (public calendar & occurrence list, `.ics` subscribe link, capacity badge, **working guest & member registration form** posting to `POST /api/v1/events/:id/registrations`)
  - `apps/web/app/groups/page.tsx` (searchable public groups directory + interest/join request submission)
  - `apps/web/app/contact/page.tsx` & `apps/web/app/serve/page.tsx` (powered by seeded published ChurchOS forms `contact` and `serve-interest` via `DynamicFormRenderer` → `POST /api/v1/forms/:id/submissions`)
  - `apps/web/app/prayer/page.tsx` (working prayer request form with clear privacy selector: *Pastors Only*, *Prayer Team*, or *Public Prayer Wall*)
- **Acceptance Criteria:**
  - [ ] Every public page and form works end-to-end against `apps/api` with rate limiting, server-side validation, accessible error messages, and confirmation states.

---

### WP-03.7 — Public Website Playwright E2E + Automated WCAG 2.2 AA Audit (`D-14`)
- **Files:** `e2e/public-website.spec.ts`.
- **Required Browser E2E Scenarios:**
  1. Visitor navigates from `/` → `/visit` → `/sermons` → `/ministries` using header navigation on both desktop (`1280x800`) and mobile (`390x844`) viewports.
  2. Visitor opens `/events`, selects an upcoming event, submits guest registration (`Guest Example`, `guest@example.test`), sees confirmation, and capacity increments.
  3. Visitor submits `/contact` form and `/prayer` request (`pastoral_only`) and receives confirmation; verifies anonymous `GET` cannot read submitted data.
  4. `@axe-core/playwright` scan runs across `/`, `/visit`, `/about`, `/beliefs`, `/ministries`, `/sermons`, `/events`, `/groups`, `/contact`, `/prayer`, `/serve` with **0 critical or serious WCAG 2.2 AA violations**.
  5. Every URL emitted by `/sitemap.xml` returns HTTP `200`.
