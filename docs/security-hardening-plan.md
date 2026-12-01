# Security hardening implementation plan

Policy update, 1 December 2026: the user explicitly replaced universal MFA with optional MFA managed in account settings. Migration 050 and `docs/optional-mfa.md` supersede the mandatory-MFA portions of this historical plan.

Approved scope: security audit in this chat, 28 November 2026. MFA is mandatory for every application user (explicit follow-up decision).

Goal: close the demonstrated authorization bypasses without changing RPG rules or replacing infrastructure. Keep production unchanged until local verification and review provide a concrete release candidate.

Architecture: keep Next.js/Fastify/Supabase. Enforce account state and MFA at the database/API boundaries; retain the recovery paths needed to enroll a factor and reactivate an account. Version all database changes in new mirrored migrations.

Constraints: no unrelated refactors, no destructive migration/history repair, no automatic production deployment, no credentials in logs/docs. Use installed tooling and isolated local data for tests. Missing operational evidence remains explicit.

## Tasks

- [x] 1. Add behavioral database regression tests for direct deletion, inactive accounts, profile confirmation/validation and username marker writes. Prove failures against the existing schema, then add the smallest corrective migration and prove success.
- [x] 2. Add mandatory TOTP enrollment/challenge with expiry-aware in-memory sessions, and enforce AAL2 in the backend and database while preserving safe setup/recovery. Tests: absent, invalid and successful factors; session expiry; inactive account; direct RPC/storage access.
- [x] 3. Add bounded request bodies and operation quotas, including direct database mutations. Verify oversized requests, retry windows and concurrent consumption; no load tests against production.
- [x] 4. Add security headers, report-only CSP and HTTPS profile URLs. Verify rendered auth/security forms and route/config behavior; preserve Next.js resources and established visual patterns.
- [x] 5. Reconcile migration manifests without rewriting past migrations or remote history. Add reproducibility checks and a documented fresh-install sequence. Review default ACLs and trigger grants.
- [x] 6. Add readiness and security logging, document secret rotation, backup/restore, RPO/RTO ownership, MFA recovery, deployment order and compensating rollback. Do not invent operational guarantees or a PMP definition.
- [x] 7. Run relevant TypeScript, test suites, local SQL checks and production build, then obtain an independent security review and address important findings. Present verified changes and remaining production actions.

## Review focus

- AAL1 and inactive accounts cannot use direct RPCs or Storage to bypass the app.
- Enrollment, factor loss, account reactivation and email confirmation cannot create a lockout or silently weaken MFA.
- New ACLs preserve username claim, authorized system deletion and trusted Auth synchronization.
- Limits remain effective across requests and do not count ordinary polling as abusive writes.
- Fresh installs and existing environments use additive changes without replaying destructive historical migrations.

## Verification and release

Use real PostgreSQL against disposable fixtures for policies/triggers; HTTP mocks only at external Auth/REST boundaries in application tests. Never label unexecuted SQL checks as passing. Production application, migration and Auth setting changes are a separate final release step after the candidate is reviewable. Rollback uses compatible deployments and additive compensating migrations, not blind reversal of data loss.

Implementation and local verification complete; pre-existing SQL failures are recorded in `docs/security-validation.md`. The user subsequently authorized the five hosted release steps with zero additional cost. See `docs/security-release-status.md` for applied staging work and remaining backup, restoration and production release gates. Completion here does not mean production rollout or operational guarantees.
