# ADR 0012: PostgreSQL-Backed Background Worker Queue (pg-boss + Outbox)

Status: Accepted
Date: 2026-12-28

## Context

ChurchOS requires reliable asynchronous job execution (`apps/worker`) for transactional and bulk email delivery, donation receipts, event confirmations, scheduled volunteer reminders, and maintenance tasks (`BLUEPRINT.md` §8.2, §22).

## Decision

Use **`pg-boss`** backed by the existing PostgreSQL database (isolated in schema `pgboss`) paired with a transactional **`domain_events_outbox`** table in `public`.

Flow:
1. Application services write domain changes and `domain_events_outbox` records atomically in the same PostgreSQL transaction (`DomainEventsService.publishInTx`).
2. `apps/worker` polls `domain_events_outbox` using `FOR UPDATE SKIP LOCKED` and dispatches typed `pg-boss` jobs with retries, exponential backoff, cron schedules, and dead-letter retention.

## Alternatives considered

- **Redis + BullMQ**: Excellent throughput, but adds a second stateful data store to pay for, secure, monitor, and back up, and still requires a Postgres outbox to avoid dual-write race conditions.
- **Cloud-native SQS**: Ties local development and Render deployments to AWS IAM/SQS plumbing.

## Consequences

- ✅ Zero additional Redis infrastructure cost or operational surface
- ✅ ACID transactional guarantees between domain writes and event publication
- ✅ Built-in retries, dead-letter queues, and cron scheduling inside `apps/worker`
- ⚠️ Very high-frequency ephemeral jobs (>5,000 jobs/sec) would contend on Postgres IOPS (far above single-church workload)

## Security/privacy impact

Medium. Job payloads must store entity UUIDs (`personId`, `contributionId`, `messageId`) rather than raw PII, pastoral notes, or sensitive tokens.

## Revisit when

Queue throughput exceeds 500 jobs/second sustained or requires cross-region fan-out.
