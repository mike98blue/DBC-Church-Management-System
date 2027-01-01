---
tags: [notes, index]
status: active
updated: 2026-12-28
---

# Docs Notes Index

Working notes that don't belong in ADRs or runbooks. For the authoritative start-to-finish build roadmap and Codex execution specs, start at **[[HOME]]** and **[[00-master-roadmap]]**.

## Master Plan & Audit (`docs/plan/`)

- [[00-master-roadmap]] — Master Phases 0–9 Roadmap & Work Package Checklist
- [[01-execution-audit]] — Forensic Audit of `main` (`db4caff`) & `render-staging` (`37fe513`)
- [[02-codex-playbook]] — Codex / ChatGPT Prompts & Anti-Facade Rules
- [[03-phase-0-1-stabilization-and-security]] — Phases 0 & 1
- [[04-phase-2-core-schema-and-identity]] — Phase 2
- [[05-phase-3-public-website-and-cms]] — Phase 3
- [[06-phase-4-chms-staff-admin-completion]] — Phase 4
- [[07-phase-5-6-giving-comms-and-worker]] — Phases 5 & 6
- [[08-phase-7-member-portal-and-pwa]] — Phase 7
- [[09-phase-8-9-sensitive-ministries-and-production-cutover]] — Phases 8 & 9
- [[10-leadership-decisions-and-adr-backlog]] — Open Leadership Decisions & Defaults

## Environments & Security Notes (`docs/notes/`)

- [[render-staging]] — Render staging blueprint (`render.yaml`) & synthetic auth notes
- [[security-remediation-index]] — release-blocking security gates
- [[security-remediation-backlog]] — Phase 0–6 initial backlog (audit reconciliation in [[01-execution-audit]])
- [[authorization-model]] — application-owned authorization model
- [[payment-security]] — giving and webhook security rules
- [[production-readiness]] — deployment and recovery gates
- [[test-coverage-matrix]] — security test coverage matrix

## Early Feature Drafts (`docs/notes/` — Historical Context)

- [[member-portal]] · [[pwa-offline]] · [[payload-install]] · [[website-seo-analytics]]
- [[g02-public-giving]] · [[g08-donor-matching]] · [[h04-email-templates]]
- [[e08-event-admin]] · [[directory-admin]] · [[facility-admin]] · [[worship-admin]]

## Review Log

- 2026-08-23 — Initial blueprint, ADRs, and rapid horizontal module scaffolding (`main`).
- 2026-12-15 → 2026-12-28 — Render staging stabilization (`render-staging` @ `37fe513`): real `next build`, DTO runtime validation fixes, `/admin` name pickers & local time, honest pruning of unfinished public forms.
- 2026-12-28 — Full forensic audit (`[[01-execution-audit]]`) and 10-phase start-to-finish Codex execution plan (`[[00-master-roadmap]]`) authored in Obsidian vault.
