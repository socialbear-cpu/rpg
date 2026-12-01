# Security hardening validation — 28 November 2026

Policy update, 1 December 2026: MFA is now optional and enabled in account settings. The tests below document the earlier audit candidate; current behavior and new verification evidence are in `optional-mfa.md`. Verified-factor accounts still require AAL2.

Scope: the approved audit remediation and mandatory MFA for every application user. This document records the local implementation verification. The subsequent authorized hosted rollout is recorded in `security-release-status.md`; it includes isolated free staging and a hosted Auth password policy change. Production database migrations and application release remain pending the backup/restoration gate. Source changes remain an uncommitted working diff on the existing branch.

## Verified results

| Check | Result |
|---|---|
| Backend Vitest | 324/324 passed in 27 files |
| Frontend Vitest | 200/200 passed in 45 files |
| TypeScript | Backend noEmit and frontend noEmit/incremental=false passed; final Next build also passed TypeScript |
| Production compilation | `npm run build` passed, including `/security` and `/readyz` |
| Security SQL 043–049 | 56/56 assertions passed against PostgreSQL 17.11 in Docker |
| Updated profile/RLS regression 004 | 29/29 passed, preserving edits through the guarded RPC |
| Full SQL regression | 20 files passed (293 assertions); 10 older files still fail, also reproduced against the original Git schema/tests |
| Concurrency | 45 independent quota transactions: 30 accepted, 15 rejected; 8 password attempts: 5 incorrect, 3 limited; counters matched |
| Actual local services | GoTrue 2.197.0 + PostgREST 16.5 + current Fastify app: real signup/TOTP; AAL1 denied; AAL2 accepted; direct delete and phone writes denied; recent-email requirement preserved; REST/API quotas return 429; inactive recovery works |
| HTTP headers | Production-style localhost server returned framing/CSP/nosniff/referrer/permissions headers, with private/no-store on API/health responses |
| Migration manifest | 55 canonical files and 57 authoritative Supabase files mapped; hash/missing-entry behavior tested |

The initial sandbox build failed creating a bracketed generated Next.js directory. Repeating the same build with local process/filesystem permissions succeeded. This was an environment permission issue, not a hidden compilation failure.

## Prior SQL failures retained explicitly

The comparison used a separate `rpg_security_baseline` database containing the original migrations and tests read from `git show HEAD:<path>`, and the hardened `rpg_security_verification` database. Authorized legacy fixtures now specify AAL2; the dedicated security tests independently cover AAL1. No additional failing legacy file remains after updating the intentionally changed profile write contract.

| Existing test | Baseline issue reproduced |
|---|---|
| `005_daily_login_rewards.test.sql` | Expected a specific trigger message; current permissions reject the owner update earlier with the same 42501 code |
| `006_user_hierarchy.test.sql` | Direct system INSERT is no longer granted by later migrations |
| `011_character_experience.test.sql` | Daily-login response reports XP 0 while this older expectation is 25 |
| `012_character_item_trading.test.sql` | Fixture inserts three metadata stacks but expects a count of two |
| `013_system_character_sheets.test.sql` | Old scalar play-mode function contract conflicts with the current array signature |
| `016_character_sheet_visual_elements.test.sql` | Old scalar play-mode argument fails array conversion |
| `022_system_discovery_metadata.test.sql` | Old scalar play-mode argument fails array conversion |
| `027_system_events.test.sql` | Explicit membership fixture duplicates membership already created by a trigger |
| `029_lobby_creator_tools_integrity.test.sql` | Explicit membership fixture duplicates trigger-created membership |
| `034_system_lobby_presence.test.sql` | Explicit membership fixture duplicates trigger-created membership |

These are not reported as passing or silently removed. Updating unrelated RPG expectations/fixtures or changing XP behavior is outside this security correction. Full historical SQL-suite green status remains a release concern requiring separate reconciliation.

## Independent review and fixes

The reviewer inspected the working changes read-only. Important findings were reproduced and addressed: inactive recovery dead end; unmetered mutation paths; signup fragments left in the URL; reserve-factor link losing the in-memory session; legacy fixtures missing AAL2; stale email-session confirmation replay in the UI; unsafe parsing of the MFA return URL; shared synthetic IP limiting; whitespace/signup profile normalization.

Fix evidence includes dedicated SQL and API/client regression tests, real local Auth/REST calls and concurrency checks. There was no second independent review of the fixes; the implementer verified them with tests and a final typecheck/build. This is not an ASVS certification or a claim that all providers' hosted settings have been validated.

Deferred minor: privileged membership audit events currently identify the user but omit the system ID and old/new role. Improve that context in a later additive audit migration; the existing records still identify event/time/actor/resource. Concurrency, although initially noted as missing review evidence, was completed because it was explicitly required by the plan.

## Decisions and residual limits

- Work stayed in the existing clean checkout to reuse installed dependencies. Cost: it is a working diff rather than an isolated branch/worktree; review and integration remain explicit.
- Existing business-function definitions were updated through the repository's established additive function-definition rewrite pattern, using one active+AAL2 identity helper. Cost: future privileged RPCs must use that helper, and the migration/function inventory must remain reviewed.
- Public cover delivery remains public; MFA applies to authenticated management/listing. Protected delivery would change discovery behavior and was not introduced.
- Write quotas measure transactions per bucket and roll back with rejected transactions; they are not a universal edge DDoS control or a per-row bulk-write budget.
- Unknown client addresses in injected Next.js requests do not share one rate-limit bucket. Self-hosted Next therefore needs trusted upstream IP enforcement; standalone Fastify and Vercel's trusted address remain supported.
- No dependency major upgrade or new application dependency was installed. The audit found no advisories; patch/CLI updates remain scheduled maintenance proposals, not an urgent security fix. TypeScript stays at the repository's pinned 5.9.3.
- JWTs may remain valid until expiry after logout. No immediate `auth.sessions` lookup was added to every operation.

## Hosted release gates still open

Confirm backup/PITR and restore evidence; establish an operator recovery process before mandatory MFA; enable hosted TOTP and the intended password policy/leaked-password protection if the plan supports it; reconcile the remote migration ledger without replaying historical migrations; validate actual Vercel source headers, Storage service enforcement and any GraphQL exposure; configure alert delivery and log/audit retention. Define PMP and business RPO/RTO, which are not supplied in the repository. The local service checks do not establish those production guarantees.

Deploy the MFA-capable frontend/backend together with the additive database changes in a coordinated release window. Do not roll the app back to a version that cannot complete MFA while leaving the mandatory-MFA database policies active. See `security-operations.md` for recovery and compensating rollback.
