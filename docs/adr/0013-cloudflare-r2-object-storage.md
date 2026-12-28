# ADR 0013: Cloudflare R2 Object Storage via S3-Compatible API

Status: Accepted
Date: 2026-12-28

## Context

ChurchOS needs private-by-default object storage for profile photos, generated giving statements, off-site encrypted database backups, and Payload CMS public media assets (`BLUEPRINT.md` §17, §19).

## Decision

Use **Cloudflare R2** via the standard S3-compatible API (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, and `@payloadcms/storage-s3`), using two strictly separated buckets per environment:

1. **`churchos-<env>-public-media`**: Exclusively for approved Payload CMS public website media assets (MIME-allowlisted images/PDFs; no congregant records).
2. **`churchos-<env>-private-vault`**: Strictly private (`Block Public Access`), encrypted at rest, accessed only via short-lived presigned URLs (`<= 5 minutes`) or worker backup credentials for profile photos, import source exports, and encrypted `pg_dump` backups.

Local development and CI fall back cleanly to an isolated local filesystem/MinIO adapter behind the same `ObjectStorageAdapter` interface.

## Alternatives considered

- **AWS S3**: Industry standard (and drop-in compatible with the exact same S3 SDK adapter), but charges bandwidth egress fees on public website media.
- **Database `bytea` blobs**: Degrades PostgreSQL backup/restore speed (`RTO`) and memory usage.

## Consequences

- ✅ Zero egress fees for public church media
- ✅ 100% S3 API compatibility (can switch between R2 and AWS S3 via environment variables alone)
- ✅ Hard bucket separation between public CMS media and confidential ChMS files/backups

## Security/privacy impact

High. Enforce strict MIME magic-byte validation, max file-size limits, no executable extensions, and separate credentials for backup writes vs application reads.

## Revisit when

Malware-scanning throughput or compliance policies require AWS S3 native GuardDuty Malware Protection.
