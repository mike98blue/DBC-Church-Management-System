# ADR 0011: Production Hosting on Render Blueprint with Portable Dockerfiles

Status: Accepted
Date: 2026-12-28

## Context

The repository currently contains both an active Render staging configuration (`render.yaml`) and an incomplete AWS VPC/RDS/empty-ECS OpenTofu scaffold (`infrastructure/`). ChurchOS requires a production hosting target with low ongoing operational burden for a church team while preserving portability.

## Decision

Standardize **Render** (Paid Production Blueprint `render.production.yaml`, non-sleeping web services + background worker + managed PostgreSQL 16 with Point-in-Time Recovery) as the Day-1 production hosting platform, paired with portable multi-stage `Dockerfile`s for `api`, `web`, `admin`, `cms`, and `worker`.

- Production services **never** execute `apps/api/src/staging.ts`; production runs `node apps/api/dist/main.js` with real OIDC and gated pre-deploy migrations.
- `infrastructure/` (AWS OpenTofu) is retained only as an optional future migration reference, not the active Day-1 deployment target.

## Alternatives considered

- **AWS ECS Fargate + RDS + NAT Gateways (`infrastructure/`)**: Higher monthly fixed cost (2 NAT Gateways + ALB + RDS) and significantly higher operational/IAM complexity for church volunteers.
- **Self-managed VPS**: Unacceptable backup, patching, and single-point-of-failure risk for sensitive church records.

## Consequences

- ✅ Unified staging and production deployment model (`render.yaml` and `render.production.yaml`)
- ✅ Managed TLS, private networking, zero-downtime deploys, and managed PostgreSQL PITR
- ✅ Portable `Dockerfile`s prevent vendor lock-in

## Security/privacy impact

Medium-High. Production secrets are stored in Render environment groups/secret files; database external access is restricted; backups are additionally replicated encrypted to Cloudflare R2 (`ADR 0013`).

## Revisit when

Monthly traffic, multi-region needs, or dedicated compliance requirements justify dedicated AWS ECS/EKS infrastructure.
