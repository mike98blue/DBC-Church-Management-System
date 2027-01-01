---
tags: [plan, phase4, admin, chms, forms, import, reporting, audit, codex]
status: active
phase: "4"
updated: 2026-12-28
---

# 🏛️ Phase 4: Complete Staff Admin ChMS (Closing All Missing Modules)

> **Parent MOC:** [[00-master-roadmap]] · **Prerequisites:** Phase 2 (`C-02` contacts + OIDC/RBAC) & `@churchos/ui` (`WP-03.2`)

---

## Why Phase 4 Is Essential

`[[01-execution-audit]]` §2.3–2.4 identified two major gaps in `apps/admin`:
1. **Scalability Hazard:** `apps/admin/lib/people.ts` (`listAllPeople()`) fetches the entire church database in sequential 100-row loops on **every** page load across 7 admin screens.
2. **Missing Admin UIs:** Seven backend capabilities (`Forms`, `CSV Import`, `Audit Viewer`, `Reports`, plus `Users/Roles` built in Phase 2, `Communications` in Phase 6, and `Pastoral Care` in Phase 8) have **zero screens** in `apps/admin`, and existing People/Households/Groups/Events pages omit contact details, custom fields, duplicate merging, recurrence, and group attendance.

---

## Work Packages

### WP-04.1 — Replace `listAllPeople()` With Async Debounced `PersonCombobox` & Typed API Client
- **Files:** `apps/admin/lib/people.ts` (delete `listAllPeople()`), `apps/admin/components/PersonSelect.tsx` (upgrade to `AsyncPersonCombobox` using `@churchos/ui` + `@churchos/api-client`), `apps/admin/lib/api.ts`, `apps/admin/app/admin/layout.tsx`.
- **Changes:**
  - Add `/api/admin/people-search?q=...` BFF proxy route (forwarding staff session Bearer token to `GET /api/v1/people?q=...&limit=20`).
  - Replace all full-table `<PersonSelect>` usages across `households`, `groups/[id]`, `events/[id]`, `checkin`, `giving`, `scheduling`, and `background-checks` with `AsyncPersonCombobox` (supports optional filters like `maxAgeYears` for children's check-in or `householdId`).
  - Reorganize `apps/admin/app/admin/layout.tsx` navigation into clean, permission-aware ministry sections (hiding nav items the logged-in staff user lacks permissions for, while keeping 100% server-side enforcement).
- **Acceptance Criteria:**
  - [ ] Zero calls to `listAllPeople()` remain in the repository; admin pages render in `O(1)` queries regardless of whether the church has 200 or 20,000 people records.

---

### WP-04.2 — Complete Staff People Admin (`/admin/people`, `/admin/people/[id]`, `/admin/people/duplicates`)
- **Files:** `apps/admin/app/admin/people/**`, `apps/api/src/modules/people/**`.
- **Capabilities (`C-05`, `C-06`, `C-08`, `C-09`, `C-10`, `C-12`):**
  1. **People List (`/admin/people`):** Search by name/email/phone, filter by `status` + `tag` + `campus`, accurate total count & pagination, tag chips in table, audited CSV export button (visible only with `people.export`).
  2. **Create & Detail Profile (`/admin/people/[id]`):**
     - Core & Ministry profile fields: first/preferred/middle/last/suffix, status, campus, DOB, baptism/membership dates.
     - Multiple emails & phones management (primary badge, mobile/SMS indicator).
     - Address & Household membership card linking directly to `/admin/households/[id]`.
     - Tags: add **and** remove (`DELETE /api/v1/tags/:personId/:tagName`).
     - Custom Fields: render and save values for all `custom_field_definitions`, plus `/admin/settings/custom-fields` to create/manage field definitions.
     - Engagement & Status History timeline (`person_status_history`, groups, recent event attendance — **never** displaying giving or pastoral notes on the generic person profile per `[[BLUEPRINT]]` §4.3!).
  3. **Duplicate Detection & Merge (`/admin/people/duplicates`, `C-12`):**
     - Backend transactional `POST /api/v1/people/:primaryId/merge` (`people.write` org scope) that safely re-points `household_members`, `group_members`, `event_registrations`, `event_attendance`, `donors`, `person_emails`, `person_phones`, `person_tags`, `custom_field_values`, `user_person_links` to `primaryId`, archives `duplicateId`, and writes a comprehensive `people.merged` audit record in one transaction.
     - Admin UI to review potential duplicates (by normalized name + email/phone/DOB) and preview/confirm merges.
- **Required Tests:** Integration test verifying transactional person merge preserves donor giving history, group memberships, and audit log without FK violations; Playwright E2E test creating/editing a full person record with email, phone, tag, and custom field.

---

### WP-04.3 — Complete Households Admin (`/admin/households`, `/admin/households/[id]`)
- **Files:** `apps/admin/app/admin/households/**`, `apps/api/src/modules/households/**`.
- **Capabilities (`C-03`, `C-04`, `C-07`):**
  - Paginated household list with server-side search (`?q=`) and SQL `COUNT(household_members.id)` member count aggregation (eliminating the current N+1 20-household cap in `households/page.tsx:23-30`!).
  - Dedicated `/admin/households/[id]` detail page: edit household name, set/update household primary mailing address (with one-click option to sync address to household members), add/remove members via `AsyncPersonCombobox`, edit relationship roles (`head`, `spouse`, `adult`, `child`, `other`), and archive inactive households.
- **Required Tests:** Integration + Playwright E2E test for household creation, primary address save, and child/guardian linkage.

---

### WP-04.4 — Complete Groups Admin & Group Attendance (`/admin/groups`, `/admin/groups/[id]`)
- **Files:** `packages/db/src/schema/groups.ts` (additive migration for `group_meetings` & `group_attendance`), `apps/api/src/modules/groups/**`, `apps/admin/app/admin/groups/**`.
- **Capabilities (`[[BLUEPRINT]]` §5.3 & §9.3):**
  1. Add `meetingSchedule` (text), `location` (text), `campus` (text), `status` (`'active' | 'archived'`), `startDate`, `endDate` to `groups`, plus `group_meetings` (`id`, `groupId`, `meetingDate`, `topic`, `notes`, `recordedBy`) and `group_attendance` (`id`, `meetingId`, `personId`, `present` boolean, unique `(meetingId, personId)`).
  2. Enforce `group.capacity` when adding members; allow `PATCH /api/v1/groups/:id` to update group metadata, visibility (`public | private | hidden`), and status.
  3. Enforce resource-instance scoping (`scope=group:<groupId>` from **WP-02.3**): a small-group leader can view/manage **their** group's roster and record attendance on `group_meetings` without receiving organization-wide `groups.manage` or `people.read`!
  4. Update `/admin/groups` and `/admin/groups/[id]` with full edit form, visibility/capacity controls, leader designation, and a fast 1-tap checklist for recording weekly group meeting attendance.
- **Required Tests:** Integration test verifying a `group:<A>` leader can record attendance for Group A and gets `403` on Group B.

---

### WP-04.5 — Complete Events & Calendar Admin (`/admin/events`, `/admin/events/[id]`, `E-02`–`E-10`)
- **Files:** `apps/api/src/modules/events/**`, `apps/api/src/modules/calendar/calendar.service.ts`, `apps/admin/app/admin/events/**`.
- **Capabilities:**
  - Add `PATCH /api/v1/events/:id` (edit title, description, dates, location, capacity, visibility, recurrence rule, cancel status) and `DELETE /api/v1/events/:id/registrations/:regId` (cancel registration).
  - Update `CalendarService` (`GET /api/v1/calendar/events.ics`) to emit RFC 5545 `RRULE` (`FREQ=WEEKLY;INTERVAL=...;BYDAY=...;UNTIL=...`) for recurring events so subscribed Apple/Google/Outlook calendars show every recurring Sunday service!
  - Upgrade `/admin/events` and `/admin/events/[id]`:
    - Friendly recurrence builder (*Does not repeat*, *Weekly on [Day]*, *Monthly*, optional end date — no raw JSON typing!).
    - Edit/cancel event controls + copyable `.ics` calendar feed link.
    - Register either an existing congregant (`AsyncPersonCombobox`) **or** a walk-in guest (`guestName` + `guestEmail`), cancel registrations, and bulk-check attendance with CSV export.
- **Required Tests:** Unit test verifying RFC 5545 `RRULE` output in `.ics` feed; Playwright E2E test creating a recurring event and registering + checking in attendees.

---

### WP-04.6 — Build Staff Forms Builder & Submissions Admin (`/admin/forms`, `/admin/forms/[id]`, Epic F)
- **Files:** `apps/api/src/modules/forms/**`, `apps/admin/app/admin/forms/page.tsx`, `apps/admin/app/admin/forms/new/page.tsx`, `apps/admin/app/admin/forms/[id]/page.tsx`.
- **Backend Completion (`F-01`, `F-02`, `F-06`, `F-08`):**
  1. Wrap `FormsService.create()` in a single `db.transaction()`.
  2. Add `POST /api/v1/forms/:id/versions` (creates immutable `version + 1` from new field definitions without mutating old versions so historical submissions always render against the exact `formVersionId` they answered!) and `POST /api/v1/forms/:id/versions/:version/publish` / `archive`.
  3. Fix `FormsService.exportCsv()` N+1 query: fetch all submissions + answers for `:id` in **one** SQL JOIN query, sanitize cells against formula injection, and write an `audit.log` (`forms.exported`) record!
- **Admin UI (`/admin/forms`):**
  - List all forms with visibility badge (`public | authenticated | staff`), active published version, submission count, and shareable public/portal link (`/forms/[id]`).
  - Interactive Form Builder: add/reorder/remove fields (`text`, `email`, `phone`, `textarea`, `date`, `select`, `multi-select`, `checkbox`, `yes_no`, `consent`), toggle `required`, set options, save draft or publish new version.
  - Submissions viewer table (paginated) + audited CSV export download route.
  - Also add public/member standalone route `apps/web/app/forms/[id]/page.tsx` using `DynamicFormRenderer` so any published form URL can be shared directly in bulletins or QR codes!
- **Required Tests:** Integration test proving publishing v2 preserves v1 submissions intact and logs `forms.exported` on CSV download; Playwright E2E test building a form in `/admin/forms`, submitting it on `apps/web/app/forms/[id]`, and viewing/exporting the submission in `/admin/forms/[id]`.

---

### WP-04.7 — Build Staging-Table CSV Data Import Pipeline & UI (`/admin/import`, `C-11`, `[[BLUEPRINT]]` §24)
- **Files:** `packages/db/src/schema/imports.ts` (new + additive migration), `apps/api/src/modules/import/**`, `apps/admin/app/admin/import/**`.
- **Architecture (`[[BLUEPRINT]]` §24 Pipeline: `Source → Staging → Validate → Match → Human Review → Commit → Report`):**
  1. **Schema:**
     - `import_batches` (`id`, `type` `'people' | 'giving'`, `sourceFilename`, `sha256Checksum`, `status` `'staged' | 'validated' | 'committed' | 'aborted'`, `columnMapping` jsonb, `summary` jsonb, `createdBy`, `committedAt`, `createdAt`).
     - `import_rows` (`id`, `batchId` FK cascade, `rowNumber` int, `rawJson` jsonb, `normalizedJson` jsonb, `validationErrors` jsonb, `matchedPersonId` uuid nullable, `resolution` `'create_new' | 'update_matched' | 'skip'`, `committedEntityId` uuid nullable).
  2. **Proper RFC 4180 CSV Parser:** Use `csv-parse/sync` (handle quoted commas, newlines, UTF-8 BOM, Planning Center / Breeze / Tithely column header mapping) — delete naive `split('\n')` / `split(',')` and delete full-table `db.select().from(people)` memory load!
  3. **Endpoints (`people.write` + `people.export` org scope):**
     - `POST /api/v1/import/batches` (upload CSV ≤ 5 MB, compute SHA-256, stage rows, auto-detect column mapping).
     - `POST /api/v1/import/batches/:id/validate` (validate emails/phones/dates, run indexed SQL duplicate lookup by email/phone/name+DOB).
     - `PATCH /api/v1/import/batches/:id/rows/:rowId` (human exception resolution: `create_new`, `update_matched`, or `skip`).
     - `POST /api/v1/import/batches/:id/commit` (idempotent transactional commit creating people/households/contacts + `audit.logInTx`, producing a permanent Import Report).
     - `GET /api/v1/import/batches` & `GET /api/v1/import/batches/:id`.
  4. **Admin UI (`/admin/import`):** Step-by-step wizard (Upload CSV → Map Columns → Review Duplicates & Errors → Commit → Download Import Report).
- **Required Tests:** Integration test importing a tricky RFC 4180 CSV (quoted commas, duplicate existing email, invalid phone row), resolving the duplicate in staging, committing transactionally, and verifying exact row counts in `Import Report`.

---

### WP-04.8 — Build Audit Log Viewer (`/admin/audit`) & Directory Opt-In Admin (`/admin/directory`)
- **Files:** `apps/admin/app/admin/audit/page.tsx`, `apps/admin/app/admin/directory/page.tsx`, `apps/admin/app/admin/directory/[personId]/page.tsx`.
- **Capabilities:**
  - **`/admin/audit` (`audit.read` org scope):** Filterable, paginated table of `audit_events` (filter by `resourceType`, `action`, `actor` user/name, date range) with expandable safe metadata inspector.
  - **`/admin/directory` (`directory.manage` org scope):** Fulfill `[[directory-admin]]` spec — search congregants, view current opt-in state (`showInDirectory`, `showEmail`, `showPhone`, `showAddress`), and allow authorized staff to toggle opt-in preferences (with audited `directory.preferences_updated` event when staff assists a senior/offline member).

---

### WP-04.9 — Build Ministry Reporting & Analytics Center (`/admin/reports`, `[[BLUEPRINT]]` §5.8)
- **Files:** `apps/api/src/modules/reporting/**`, `apps/admin/app/admin/reports/page.tsx`, `apps/admin/app/admin/page.tsx`.
- **Capabilities:**
  - Expand `ReportingService` (using SQL aggregations, proper numeric casting of `SUM`, and permission-gated routes):
    1. People & Households Summary (active people, status breakdown, new people by month, household count).
    2. Event & Group Attendance Trends (attendance by event, weekly service trend, group membership & attendance rate).
    3. Communication Opt-Outs Report (`communication_preferences` opt-outs & bounced emails).
    4. Finance Reports (`giving.read` org scope **only**): Giving by Fund (joining `funds.name`!), Giving by Period (monthly/weekly totals), Manual vs Online breakdown, plus audited CSV export (`giving.export`).
  - Upgrade `/admin` dashboard with permission-aware quick actions, upcoming Sunday events, follow-up queues, and summary cards (hiding giving card unless `giving.read` org scope).
- **Required Tests:** Integration tests verifying `givingByFund` returns numeric `totalCents` + `fundName`, reflects refunds accurately, and rejects non-finance staff with `403`.
