---
tags: [codex, playbook, prompts, workflow, governance]
status: active
updated: 2026-12-28
---

# 🤖 Codex & ChatGPT Execution Playbook

> [!IMPORTANT]
> **Division of Labor:** Architectural planning, domain modeling, security boundaries, and acceptance criteria are defined in `docs/plan/00-master-roadmap.md` through `10-leadership-decisions-and-adr-backlog.md`. **ChatGPT / OpenAI Codex** is the execution engine. Feed Codex **one Work Package (`WP-XX.Y`) at a time** in dependency order using the prompt harness below.

---

## 1. Anti-Facade Rules (Preventing Repeat of Act 2 Tech Debt)

Every Codex session **must** obey `[[AGENTS]]` **plus** these 10 hard anti-facade rules learned from `[[01-execution-audit]]`:

1. **Never Fake an Integration or Store:** Do not write `else if (process.env.REDIS_URL) { return new InMemoryStore(); }` or adapters that silently `console.log` in production. Either implement the real adapter behind an interface + feature flag, or fail startup explicitly when the feature flag is enabled without credentials.
2. **Never Whitelist `500` or `403` in Happy-Path Tests:** Assertions like `expect([200, 403, 500]).toContain(res.status())` are strictly forbidden. Happy-path tests must assert exact `200`/`201`/`204` responses and verify persisted PostgreSQL state; negative auth tests must assert exact `401` or `403` responses.
3. **No Controller-Only Mock Illusions:** Mocking `Service` with `vi.fn()` does not test SQL queries, transactions, constraints, or Drizzle filters. Every service method touching PostgreSQL must have an integration test running against a real migrated PostgreSQL test database (`@churchos/test-utils`).
4. **No Dead HTML `<form>` Tags or Raw UUID Inputs:** Every UI form in `apps/web` and `apps/admin` must either call a verified Next.js Server Action or typed client handler connected to a real API endpoint with visible loading, validation error, and success states—and must use human-readable pickers (`AsyncPersonCombobox`, fund `<select>`, etc.), never raw UUID text boxes.
5. **Enforce Resource Scope, Not Just Permission Name:** Never call `assertPermission(actor, PERM)` alone on data endpoints where a member or group leader could hold `PERM` at `self`, `household`, or `group:<id>` scope. Always enforce `assertScope` / `assertCanAccessResource` in the service layer and filter SQL `WHERE` clauses by authorized scope.
6. **Never Expose Raw Drizzle Table Rows Directly:** Map responses through explicit response DTOs / projections so internal columns (`pickupCode`, `rawPayload`, `externalSubject`, internal flags) can never leak accidentally.
7. **Never Load Full Congregation Tables Into Node Memory:** Functions like `listAllPeople()` or `db.select().from(people)` without `WHERE` + `LIMIT` are banned. Use indexed SQL `WHERE` filters, `COUNT(*)` pagination queries, and streamed/batched exports.
8. **Additive Migrations Only:** Generate SQL migrations via `pnpm db:generate`, inspect the generated SQL in `packages/db/drizzle/`, never edit an already-committed migration (`0000`–`0021`), and ensure `pnpm db:migrate` runs cleanly from an empty database.
9. **Sensitive Writes Must Audit Transactionally:** Any create/update/delete/export in `people`, `households`, `users/roles`, `giving`, `care/prayers`, `checkin`, `backgroundchecks`, `forms` exports, and `communications` must call `audit.logInTx(tx, ...)` inside the same database transaction.
10. **Cold-Clone Gate Order Must Pass:** Every PR must pass from a clean checkout in this exact order:
    ```bash
    pnpm install --frozen-lockfile
    pnpm format:check
    pnpm lint
    pnpm typecheck
    pnpm test
    pnpm build
    pnpm test:integration
    pnpm e2e
    ```

---

## 2. How to Run Codex Step-by-Step From Obsidian

### Recommended Daily Workflow for Adam
1. Open `[[00-master-roadmap]]` in Obsidian and identify the next unchecked Work Package (`WP-XX.Y`).
2. Open the phase note containing `WP-XX.Y` (for example `[[03-phase-0-1-stabilization-and-security]]`).
3. Copy the **Master Codex Execution Prompt** (§3.1 below), paste in the target `WP-XX.Y` ID and phase note path, and submit it to **Codex / ChatGPT**.
4. Have Codex open **one focused Pull Request** per Work Package (`feature/wp-01-3-giving-scope-isolation`).
5. For sensitive domains (`auth`, `roles`, `giving`, `care`, `checkin`, `migrations`, `infrastructure`), run the **Adversarial Review Prompt** (§3.2 below) in a fresh ChatGPT thread against the PR diff before merging.
6. Once CI is 100% green and merged to `main`, check off `- [x] WP-XX.Y` in `[[00-master-roadmap]]` and the phase note.

---

## 3. Copy-Paste Prompts for ChatGPT / Codex

### 3.1 Master Codex Work-Package Execution Prompt

```text
You are executing Work Package [WP-XX.Y] for ChurchOS (`DBC-Church-Management-System`).

Before modifying any code, read these repository files in full:
1. `AGENTS.md`
2. `docs/plan/00-master-roadmap.md`
3. `docs/plan/01-execution-audit.md`
4. `docs/plan/02-codex-playbook.md`
5. `docs/plan/[PHASE-NOTE-FILENAME].md` (specifically section `[WP-XX.Y]`)
6. Any ADRs in `docs/adr/` and existing module/schema/test files referenced by `[WP-XX.Y]`.

Step 1 — Output a brief pre-flight verification plan (max 15 bullets):
- Exact files you will create or modify
- Database schema/migration impact (if any)
- Authorization & scope rules enforced
- Unit, PostgreSQL integration, and Playwright E2E tests you will add/update

Step 2 — Implement ONLY `[WP-XX.Y]`:
- Obey all 10 Anti-Facade Rules in `docs/plan/02-codex-playbook.md`.
- Do NOT introduce mocks/stubs where `[WP-XX.Y]` specifies real persistence or real provider logic.
- Do NOT edit any existing SQL migration (`0000`–`0021`); generate additive migrations only when specified.
- Use synthetic test data only (`Alex Example`, `Jordan Example`, etc.) — never real PII or secrets.
- Update `apps/api/openapi.json` (and `@churchos/api-client` once WP-03.1 lands) whenever API DTOs or routes change.
- Update relevant Obsidian docs (`docs/plan/00-master-roadmap.md` checkbox for `[WP-XX.Y]` and any affected `docs/notes/` or `docs/adr/` file).

Step 3 — Run and verify all quality gates:
- `pnpm format:check`
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- `pnpm build`
- `pnpm test:integration` (once WP-00.3 lands)
- `pnpm e2e` (once WP-00.4 lands)

Step 4 — Provide a PR summary containing:
1. Root cause / capability delivered
2. Files changed
3. Migrations added & rollback/forward-recovery notes
4. Security, RBAC scope, and audit log verification
5. Exact test & build command outputs
```

---

### 3.2 Fresh-Context Adversarial Security & Quality Review Prompt (ChatGPT Reviewer)

Use this in a **separate** ChatGPT session to review Codex's PR before merging sensitive Work Packages:

```text
Act as a Principal Application Security & Staff TypeScript Reviewer auditing a Pull Request for Work Package [WP-XX.Y] in ChurchOS.

Read:
- `AGENTS.md`
- `docs/plan/02-codex-playbook.md`
- The specification for `[WP-XX.Y]` in `docs/plan/[PHASE-NOTE-FILENAME].md`
- The full `git diff` of this PR.

Check skeptically for:
1. Spec drift: Did Codex skip any acceptance criterion in `[WP-XX.Y]` or silently stub behavior?
2. Scope / IDOR bugs: Can a user with `self`, `household`, or `group:<id>` scope read or mutate another person's, donor's, or household's records?
3. Finance / Care / Check-in leaks: Are raw Drizzle rows returned? Could pastoral notes, pickup codes, or giving totals leak through list/summary/export routes?
4. Transaction & Concurrency safety: Are multi-table writes and `audit.logInTx()` inside a single DB transaction? Are capacity/uniqueness invariants enforced by Postgres constraints rather than racy `SELECT COUNT(*)` checks?
5. Fake tests: Do tests run against real PostgreSQL and real UI pages, or do they mock away the SQL/service layer or accept 4xx/5xx in happy paths?
6. Performance: Any N+1 loops or unbounded `SELECT *` queries without pagination?

Output:
- VERDICT: `APPROVE` or `REQUEST_CHANGES`
- Ranked findings (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`) with `file:line`, exploit/failure scenario, and exact fix instructions for Codex.
```

---

### 3.3 Phase Gate Sign-Off Prompt (End of Each Phase)

Run at the end of each Phase (`Phase 0` through `Phase 9`) before moving to the next Phase:

```text
Perform a Phase Gate Audit for [Phase N] of ChurchOS against `docs/plan/00-master-roadmap.md` and `docs/plan/[PHASE-NOTE-FILENAME].md`.

1. Verify every `WP-0N.*` task in `[Phase N]` is implemented in code (not stubbed) and has passing unit, DB integration, and Playwright E2E coverage.
2. Run the full validation suite (`pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:integration && pnpm e2e && pnpm audit --prod --audit-level high`).
3. Inspect `git status`, `apps/api/openapi.json` freshness, migration journal consistency (`packages/db/drizzle/meta/_journal.json`), and Obsidian vault links (`HOME.md`, `docs/plan/00-master-roadmap.md`).
4. Report whether `[Phase N]` passes exit criteria or list exact remaining blockers.
```

---

## 4. Branch, Commit & PR Conventions for Codex

- **Base branch:** Always branch from `main` (after **WP-00.1** merges `render-staging` into `main`).
- **Branch naming:** `feature/wp-XX-Y-short-slug` or `fix/wp-XX-Y-short-slug` (e.g., `fix/wp-01-1-oidc-unsigned-gate`).
- **PR size target:** ≤ 15–25 files of cohesive domain change per Work Package so human review stays sharp.
- **Commit style:** Conventional Commits (`feat(people): ...`, `fix(giving): ...`, `test(e2e): ...`, `docs(plan): ...`).
- **Merge rule:** Squash-merge to `main` only after all CI checks (including Postgres integration + browser Playwright E2E) pass and human owner reviews sensitive paths (`.github/CODEOWNERS`).
