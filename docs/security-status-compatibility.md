# Account status compatibility repair — 1 December 2026

The published application returned `Unable to verify account status` because production lacked `public.get_my_security_status()`, although the compatible application and optional-MFA UI were already published. The earlier legacy `get_my_account_status()` existed. Read-only inspection confirmed the necessary `public.users(id,is_active)` and `auth.mfa_factors(user_id,status)` columns.

Mirrored migration 051 adds only the missing API contract. It has no dependency on security migrations 043–050 and does not modify account data, table policies, factors, passwords or application code. It returns only the authenticated caller's active state, trusted JWT assurance and presence of a verified provider factor. Accounts with no verified factor report `mfa_required=false`; inactive/missing application accounts report `is_active=false`. PUBLIC/anonymous execution is revoked; authenticated execution is granted. PostgREST receives a schema-cache reload notification.

Verification:

- A disposable copy of the legacy schema reproduced the exact missing-function error before the repair.
- Migration 051 passed eight SQL assertions against the legacy copy, covering optional/verified MFA, inactive/missing accounts, assurance and execution grants.
- All 16 focused backend authentication tests passed, including rejection of invalid tokens, disabled accounts and unverified sessions for accounts with MFA enabled.
- The migration and its eight assertions passed in free staging, then the migration was applied to production.
- A read-only transaction checked the returned contract for every existing production app/Auth account under the authenticated role, with no account values printed or data changes. Anonymous execution was denied.
- In the user's existing production browser session, clicking **Tentar novamente** changed the error screen into the loaded dashboard, greeting and system list. No password, session token or MFA factor was collected or changed.

No application redeployment or paid resource was required. This narrow incident repair is separate from the broader audit rollout and its backup/restoration gate.

## Subsequent migration reconciliation

Production now has the standalone compatibility migration even though the earlier hardening migrations remain pending. Do not treat 051 as evidence that 043–050 ran, and do not blindly replay historical files or repair ledger entries. In particular, migration 044's original `CREATE FUNCTION public.get_my_security_status()` conflicts with the already-installed compatibility RPC. A future production reconciliation must explicitly preserve/replace that existing function and retain the final `mfa_required` contract; rehearse that exact path against a legacy copy with 051 preinstalled before cutover. The normal fresh-install order remains unchanged.
