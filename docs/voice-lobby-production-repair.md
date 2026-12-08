# Voice lobby production compatibility repair

The deployed application at `rpg-web-jet.vercel.app` returned the generic lobby error. Runtime logs confirmed the voice-lobby route was executing in production. Read-only catalog checks showed that production lacked `public.voice_lobby`, its three feature tables, and the global identity/quota helpers referenced by migration 052. The previous implementation had only applied 052 to security staging.

Migration 053 is a standalone, idempotent installation/upgrade for this feature. It adds private, feature-scoped identity and rate-limit helpers instead of installing the pending global security rollout. Identity checks require an active app account and verified MFA whenever the account has an enrolled factor. Limits remain 30 messages and 120 mutations per user per minute. Private helper execution and direct table writes are revoked from client roles.

Only voice functions, voice tables/policies, and their indexes are installed or replaced. The existing text-directory function is preserved, including its deployed authorization rules; a guarded replacement only adds the exclusion of voice-table IDs. No application data, account, credential, existing table permission, or Auth setting is changed. Historical migrations 043–050 remain separate and pending for production.

The compatibility migration was applied to existing security staging and passed all 29 voice-lobby SQL assertions, with fixtures rolled back, before production installation. The original source directory remains unchanged; the implementation files were copied into the now-writable `lobby-voz` checkout, excluding unrelated app-footer edits.

The migration was then applied to production and the PostgREST schema cache was refreshed. In the user's existing authenticated browser tab, the error disappeared and the actual tables region, creation button and system chat loaded. No application redeployment, credential collection, account mutation or Sites/Git publication was needed. Production checks confirmed RLS enabled for all three feature tables, anonymous RPC execution denied and direct message writes denied. The security advisor reported no affected voice-lobby resources.

The canonical production migration is `supabase/migrations/20261204001212_voice_lobby_legacy_compatibility.sql`, mirrored in `database/migrations/053_voice_lobby_legacy_compatibility.sql`. Its filename matches the production migration ledger.

Production still has no global `private.active_user_id()` or `private.consume_write_quota(text)`; this repair does not imply that security migrations 043–050 ran. Since 053 installed the feature directly, do not blindly replay historical 052 against production: reconcile its now-existing tables/functions first. Fresh databases can still follow normal historical order (052 followed by idempotent 053).
