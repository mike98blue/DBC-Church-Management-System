# ADR 0014: Google Workspace Staff SSO and Google Identity Platform Member OIDC

Status: Accepted
Date: 2026-12-28

## Context

`ADR 0003` established that ChurchOS uses a managed OpenID Connect (OIDC) provider rather than custom password authentication. Leadership selected **Google Workspace** as the church's identity ecosystem.

Two distinct user populations authenticate to ChurchOS:
1. **Church Staff & Authorized Ministry Admins (`apps/admin`)**: Hold church-managed Google Workspace accounts (`@<church-domain>`) where 2-Step Verification (MFA) and account offboarding are centrally enforced in Google Admin Console.
2. **Congregants / Church Members (`apps/web/app/portal`)**: Do **not** hold `@<church-domain>` Workspace accounts; they sign in with personal emails (Gmail, Yahoo, iCloud, Outlook, etc.).

## Decision

Implement standard OIDC Authorization Code + PKCE (`WP-02.5`) supporting two explicit OIDC clients/issuers (configurable via environment variables and unified through `OidcAuthGuard` multi-issuer or federated Google Identity Platform OIDC):

1. **Staff Admin (`apps/admin`) — Google Workspace OIDC (`https://accounts.google.com`)**:
   - Enforces Google's `hd` (Hosted Domain) claim (`OIDC_STAFF_HOSTED_DOMAIN=<church-domain>`) so only church Google Workspace accounts can initiate `apps/admin` staff sessions (unless explicitly invited as a scoped volunteer via member identity).
   - Enforces 2-Step Verification (MFA) via Google Workspace Organizational Unit policy (`BLUEPRINT.md` §10.1, `B-05`).
   - Suspending a staff account in Google Workspace + setting `users.is_active = false` revokes access immediately.
2. **Member Portal (`apps/web`) — Google Identity Platform (or Google + Email Link/Passkey OIDC)**:
   - Allows any congregant to sign in using "Sign in with Google" or verified email OTP/passkey without requiring a `@<church-domain>` Google Workspace seat license.
   - Member tokens resolve strictly to `member`-scoped roles (`self` / `household` / assigned `group:<id>`) in PostgreSQL (`OidcAuthGuard.loadApplicationActor`).

Local development and CI run a local OIDC dev issuer (`docker-compose.yml`) emitting standard `iss`, `aud`, `sub`, `email`, `email_verified`, and `hd` claims so tests exercise the exact production code path without external network dependencies.

## Alternatives considered

- **Google Workspace only for everyone**: Would prevent regular church members without `@<church-domain>` seats from using the Member Portal, or incur per-seat Google Workspace licensing for the entire congregation.
- **Custom email/password database**: Rejected by `ADR 0003`.

## Consequences

- ✅ Zero additional SSO per-seat cost for church staff already on Google Workspace
- ✅ Centralized Google Admin Console MFA enforcement and instant staff offboarding
- ✅ Congregants can access the Member Portal with personal Google or non-Google email addresses
- ✅ Application authorization (`roles`, `permissions`, `user_permission_scopes`) remains 100% owned by ChurchOS PostgreSQL

## Security/privacy impact

High. Always verify `email_verified === true` and `hd === OIDC_STAFF_HOSTED_DOMAIN` cryptographically inside the verified ID/access token (never from unverified query parameters).

## Revisit when

Church adds multi-organization federation or enterprise SAML requirements.
