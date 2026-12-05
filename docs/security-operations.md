# Security release and operations

## Current Phase 1 workflow — 4 December 2026

Docker is excluded by user instruction. No alternative isolated PostgreSQL environment is currently available. The historical container commands below are not the current execution plan. Staging rollback-only regression evidence remains valid; full installation, legacy upgrade, concurrency and restoration rehearsals remain pending. See [Phase 1 validation](phase-1-security-validation.md).

This document accompanies the approved audit remediation of 28 November 2026. Prepared controls are not evidence that hosted settings, backups or alerting have been enabled. The user subsequently authorized the five hosted release steps with zero additional cost. See `security-release-status.md` for applied staging changes, hosted Auth policy and remaining production backup/release gates.

## Release order and verification gates

1. Review the additive security migrations and `node database/verify-migrations.mjs`. Reconcile the remote migration ledger with actual definitions in a staging copy; version-name differences alone do not prove a migration is missing. Never replay or repair the production ledger blindly.
2. Confirm a recent, restorable backup and capture grants, function definitions and the PostgREST pre-request setting. Check availability of TOTP enrollment/verification in hosted Auth. Confirm the recovery operator and identity-verification procedure before making MFA mandatory.
3. Validate with test accounts in staging: new account enrolls and verifies TOTP; existing account challenges its verified factor; AAL1 is denied by API, direct REST/RPC and authenticated Storage object management; AAL2 preserves the account's existing RPG permissions. Cover image bytes intentionally remain public for game discovery; mandatory MFA does not turn that public bucket into protected delivery. Test expired codes, reserve factor, password recovery, email-confirmed deletion/phone change and inactive-account reactivation.
4. Schedule a coordinated release. The new backend requires `get_my_security_status`; the new database policies require MFA. Apply additive migrations and deploy the compatible frontend/backend in the same controlled window. A short maintenance window avoids exposing an old UI that cannot satisfy the new policies. Do not claim zero downtime for this release.
5. Verify `/healthz` (process only), `/readyz` (Auth + database), actual response security headers, login/setup/challenge, pending email-confirmed actions and one authorized read/write. Confirm the pre-request hook is active and hosted settings match the intended local Auth configuration.
6. Watch authentication denial, 429 and 5xx rates. Check private audit events for expected state/privilege changes. Keep a compatible prior deployment and the schema snapshot available.

The local TOML config enables TOTP and a minimum of eight characters for new passwords. It does not update hosted Auth. Enable compromised-password protection if supported by the subscribed plan; otherwise record the plan limitation and an alternative. Verify real Auth rate limits, signup/recovery quotas, email redirects and MFA settings separately. Existing short passwords can still be entered at login; new-password forms require eight characters.

## MFA, sessions and recovery

- Policy updated on 1 December 2026: MFA is optional, enabled in account settings by verifying the first authenticator. Accounts without verified factors can use AAL1; accounts with any verified factor must use AAL2 for application data, API, direct RPC/REST, authenticated Storage management and recovery settings. Editable user metadata cannot disable this requirement. Removing the last verified authenticator through Supabase Auth requires AAL2 and disables MFA for future logins. Setup and challenge use Supabase Auth directly; provider Auth/Storage controls remain necessary.
- Enrollment secrets are displayed only in the setup screen and kept in memory; no TOTP seed or refresh token is persisted. Users can enroll a separate reserve authenticator from `/security?manage=1`. Confirm the reserve factor before relying on it.
- Access tokens expire locally according to the provider response/JWT; there is no automatic refresh or persistent login. Browser refresh requires a new login. Logout requests provider revocation and clears in-memory state and pending browser actions; expiry also clears local pending actions.
- A password-reset email does not remove a verified factor. Keep recovery callback state through the challenge so the user can complete the password change. Account/action email confirmation may require a fresh TOTP challenge before proceeding.
- Lost factor: use the reserve authenticator first. Without one, the responsible operator must verify identity using an established process, record the decision without copying secrets, revoke existing sessions, remove the lost factor through trusted provider administration and supervise fresh enrollment. Never implement an email-only bypass of the business MFA policy. Do not advertise a guaranteed recovery time until this process has been staffed and tested.
- JWTs may remain cryptographically valid until expiry after logout; this release does not implement an immediate `auth.sessions` lookup for every data operation. Choose hosted lifetime/revocation settings with this residual window in mind.

## Limits and resource use

- HTTP API: 300 requests/minute per source address per Node instance. The map is bounded; this is supplementary protection, not a globally shared firewall. Only Vercel's platform-supplied forwarded address is trusted in the Vercel adapter. Custom global WAF rules remain an operator release task.
- Bodies: reject above 1 MiB while reading the stream, including dishonest/missing Content-Length. Cover files use the separate Storage limit of 5 MiB.
- PostgreSQL: 30 transactions containing message/comment mutations and 120 other mutation transactions per minute per user. Counters use atomic upserts and are shared across instances. Data API writes are checked by `public.enforce_security_request`; multiplexed chat/group actions exclude reads and meter writes in their wrappers. A failed transaction rolls back its quota consumption. These limits do not replace provider Auth/Storage quotas or edge protection.
- The password-attempt decision uses a transaction advisory lock per account/system. Existing five-failure/hour behavior is preserved.
- Readiness coalesces simultaneous upstream probes, uses three-second timeouts and has the ordinary API limiter. Public liveness does not make dependency calls.

Write-effect triggers also meter direct table/GraphQL and authenticated Storage mutations. Gateway/RPC/table checks share one allowance per transaction and bucket, so a normal operation is not double counted. The quotas count transactions/operations, not individual rows in a bulk transaction. Polling/SELECT has no write trigger. For Next.js adapters without a trusted client address (including self-hosted Next), the shared injected loopback address is not treated as one client: deploy IP limits at the trusted upstream proxy. The standalone Fastify listener can use its actual socket address.

Email confirmation carries a one-shot, action/user-scoped marker in browser memory through MFA and consumes it on the target screen. Signup confirmation is a separate callback and strips token fragments without confirming a pending sensitive action. The SQL proof remains the existing one-hour recent-email AMR check; it is not a cryptographically action-bound authorization token. No new server guarantee of one email per individual operation is claimed.

## Logs, audit and alerts

Application logs redact Authorization; do not add request bodies, passwords, factor seeds, tokens or complete Auth responses. Authentication denials have a reason and verified user ID when available; mutation records contain route/status, not payload. Restrict provider log access to operators.

`private.security_audit_events` records account activation/deactivation/deletion, system lifecycle/ownership, privileged memberships, platform administrator changes and phone changes. It contains event/time, actor UUID and resource UUID, without old/new phone values or message content. Clients cannot read or write it. UUIDs are still personal data; define retention and authorized incident access before production. No retention job or external alert destination is silently provisioned.

Configure availability checks for both health endpoints, and alerts for persistent readiness failure, elevated 5xx/429/authentication denials, storage/database resource pressure and privileged role changes. Choose thresholds from normal traffic. Confirm delivery to a staffed destination and run a test alert; a configured endpoint alone is not monitoring evidence.

## Backups and disaster recovery

Owner, incident commander, recovery operator and escalation contact: to be assigned. PMP: definition still required. No RPO/RTO or restore guarantee has been established.

Inventory database backup/PITR entitlement, last successful backup, schedule, retention, region, encryption, operator access and export availability. Inventory Storage objects separately: a database backup must not be assumed to contain uploaded file bytes. Include Auth dependencies and configuration, grants/policies, email templates, Vercel configuration and a recoverable secret inventory without secret values in the repository.

Perform a restoration drill into an isolated target. Disable outbound notifications and avoid production clients. Restore SQL data and storage bytes/configuration, then verify Auth mapping, row counts, referential integrity, wallets/ledgers, same-user isolation and privileged operations. Measure actual data loss against backup time and actual recovery duration; record evidence and operator steps. Select RPO/RTO only after business requirements and measured capabilities are known.

Incident sequence: acknowledge and limit exposure; preserve logs/evidence; identify the failure; choose rollback, forward fix or restoration; restore in isolation; validate permissions and integrity; reconcile later writes before cutover; verify recovery and monitor; record timeline and follow-up. Do not overwrite the only production copy during investigation.

## Rollback

Prefer a forward fix for security restrictions. Reverting only the UI/backend to a deployment that lacks MFA will lock users out under the new policies. Keep the MFA-compatible deployment available; document that version as the minimum rollback target.

Before the release, capture the original function definitions and ACLs in a restricted backup. A compensating migration must explicitly select which behavior is restored and why. Do not blanket-drop the account/MFA restrictive policies or restore client DELETE/profile-marker grants to recover an unrelated feature. Reverting the pre-request hook restores the captured previous setting, then reloads PostgREST; do not overwrite another operator's hook.

For data loss, restore first into isolation, validate and reconcile. Audit events and migrations are not substitutes for backups. Never call a rollback verified until it has been exercised in staging.

## Secrets, privacy and maintenance

Keep only publishable/anon keys in browser configuration. Restrict Vercel/Supabase operational identities with MFA and least privilege. Inventory secret owners/scopes/locations; on suspected disclosure revoke or rotate first, update environments, redeploy affected clients/services, inspect access and record the incident. Removing a credential from Git is insufficient. Treat local Vercel OIDC tokens as secrets even when ignored by Git.

Formalize retention/deletion (including logs/audit/backups), data-subject requests, minors and international transfers with the responsible legal/operational owner. Do not change the privacy page to claim guarantees that have not been implemented.

The audited npm advisory query returned no advisories. Plan patch updates for Supabase JS/Vitest and validate them separately; keep TypeScript 5.9.3 pinned until a deliberate major-version migration. CLI upgrades require compatibility review. Periodic dependency/secret scanning should run in CI, with private metadata export authorized according to the organization's policy.

## Local verification

Use an explicitly named disposable container `rpg-security-verification-db`, no published port, image `public.ecr.aws/supabase/postgres:17.11.0.018`. The runner addresses only database `rpg_security_verification` in that container; it does not read production connection variables.

```powershell
node database/verify-migrations.mjs
node --test database/tests/migration-map.test.mjs
node database/tests/run-local-security.mjs setup
node database/tests/run-local-security.mjs test supabase/tests/043_security_access.test.sql supabase/tests/044_mandatory_mfa.test.sql supabase/tests/045_write_quotas.test.sql supabase/tests/046_security_observability.test.sql
npm test
npm run typecheck
npm run build
```

`setup` requires a new disposable database and deliberately refuses to overwrite an existing one. The bootstrap supplies minimal SQL Auth/Storage interfaces, not real service behavior. Hosted Auth enrollment, actual PostgREST hook execution, Storage MIME enforcement and operational recovery must also be verified in staging.

Additional local checks:

```powershell
node database/tests/security-concurrency.mjs
node --import tsx database/tests/auth-service-integration.mjs test
```

The concurrency runner uses only the named disposable database and removes its own UUID fixtures. The service integration runner requires the separate `rpg_security_auth_integration` database with GoTrue v2.197.0 and PostgREST v16.5 already running on loopback ports 3090/3091. Its temporary gateway binds port 3088. Use only throwaway credentials and databases: the test signs up fictitious users, verifies a real TOTP challenge, calls the actual Fastify app and REST API, checks readiness/deletion/phone/quota/recovery boundaries, then removes its fixtures. It is not a production smoke test. An initial clean service setup must give GoTrue `search_path=auth` before its migrations, then install the application schema (`auth-service-integration.mjs setup`). Never rerun setup over an existing hosted Auth database.

See `security-validation.md` for the recorded results, prior SQL failures and remaining release gates.
