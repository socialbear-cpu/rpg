# Optional two-factor authentication — 1 December 2026

The user replaced the previous all-users MFA requirement: two-factor authentication is optional and managed from account settings. This decision supersedes the universal-AAL2 statements in the historical audit/release documents.

## Behavior

- Settings → Password and security → Configure two-step verification opens enrollment/management.
- With no verified provider factor, password login opens the application. An unfinished enrollment can be cancelled and does not enable MFA.
- Verifying the first authenticator enables MFA. Subsequent AAL1 sessions must complete a challenge; verified factors cannot be bypassed through direct REST/RPC, Storage management, account reactivation or deletion.
- After an AAL2 challenge, settings allow removing an authenticator with explicit confirmation. Removing a reserve keeps the other factors active; removing the last verified factor disables MFA for future logins.
- Email/signup/recovery callbacks resolve provider factors before choosing a challenge. Accounts without MFA are returned to their original flow without enrollment. Existing email confirmation requirements and inactive-account isolation remain intact.

## Implementation and verification

Additive mirrored migration 050 changes the existing identity boundary and recovery guards; it does not rewrite older migrations or add a client-editable preference. Provider-owned `auth.mfa_factors` is the authority. The backend validates the `mfa_required` flag from `get_my_security_status`; missing policy data fails closed. Client factor state only chooses navigation.

The new SQL regression failed under universal MFA, then passed with the optional policy (16 assertions). A clean disposable installation of all current migrations passed 101 assertions across profile/RLS and security tests 043–050. Real local GoTrue/PostgREST integration passed password-only access, enrollment, invalid TOTP rejection, AAL1 denial after verification, AAL2 access, authenticated factor removal and password-only access afterward. The existing deletion/phone confirmation, quota and inactive-account checks also passed.

Backend: 328 tests passed with two workers. The initial high-concurrency run had five five-second timeouts during parallel build/typecheck; rerunning with two workers passed without changing test timeouts. Frontend: 207 tests passed. Typecheck and production build passed; the build required the normal sandbox escalation after `.next` directory creation was denied. Read-only independent review found no Critical or Important issues.

Migration 050 and its 16-assertion regression passed on the existing free staging project. Production database/application rollout remains behind the previously documented backup/restoration gate; no paid resource or plan change is authorized or required.

Preview `dpl_Aqv9iHsiJ9SQNKp7dFEyNyEvoadu` is READY at https://rpg-c5qi2rk96-thebearsprogram.vercel.app . Hosted `/readyz` returned HTTP 200. Staging Auth Site URL and exact root/account-settings callbacks were updated to that hostname. Provider security advisors reported the same intentionally callable RPC warnings as before (one anonymous hook and 36 authenticated RPCs); no new exposed-definer warning was introduced.

Read-only production preflight still shows the earlier 41-entry ledger and no `get_my_security_status()` or `private.mfa_satisfied()`. Migration 050 cannot be applied alone there: release the reconciled security baseline and compatible application together after the existing backup gate. This turn made no production configuration, data, schema or application changes.

The migration map also reconciles two identical canonical/Supabase file pairs already committed in HEAD after the earlier audit (`character_sheet_empty_visual_compositions` and `conditional_visual_compositions`). Their SQL was not changed. Manifest verification now covers 58 canonical and 60 Supabase files.
