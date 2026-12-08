# RPG Backend Auth Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a TypeScript REST API for profile operations that works with web and mobile clients using Supabase Auth and PostgreSQL.

**Architecture:** Supabase Auth remains responsible for credentials and sessions. A Fastify API validates each bearer token, passes the user identity to profile operations, and uses a user-scoped Supabase client so database RLS remains active. The API exposes versioned `/api/v1` routes and an OpenAPI contract.

**Tech Stack:** Node.js LTS, TypeScript, Fastify, npm, `@supabase/supabase-js`, Zod, OpenAPI via `@fastify/swagger`, Vitest, Supabase CLI and pgTAP for RLS checks.

**Spec:** `docs/superpowers/specs/2026-11-09-rpg-backend-auth-design.md`

## Global Constraints

- One backend serves web and mobile clients.
- Supabase Auth owns credentials, confirmation, sessions, logout and recovery.
- Never store passwords in public application tables.
- Validate every API access token and derive user identity from that validated token.
- Never trust a request body's `user_id` for authorization.
- Keep Supabase server secrets out of clients; prefer user-scoped database requests that honor RLS.
- Ignore local secret files at repository root; commit only `.env.example` files containing placeholders and no real credentials.
- Check whether credential files are already tracked; `.gitignore` does not untrack files or erase Git history.
- Initial API scope is identity integration and profile only; character and campaign APIs are later work.
- Preserve ordered, forward-only SQL migrations; add `004` instead of modifying prior migrations.

## Review Focus

- Missing or invalid bearer token returns `401` and never reaches profile storage; cover in Task 2.
- A user cannot read or update another user's profile; cover in Task 3's RLS checks and Task 4's route tests.
- Anonymous Data API access to profiles is denied; cover in Task 3's RLS checks.
- Invalid profile fields are rejected with `400` and do not write to the database; cover in Task 4.
- Missing Supabase configuration fails startup with a clear server-side error and does not leak secrets; cover in Task 1.

---

## File Structure

- Create `backend/package.json` and `backend/package-lock.json`: backend scripts and pinned dependencies.
- Create `backend/tsconfig.json`: strict TypeScript build settings.
- Create `backend/.env.example`: names and descriptions of required local configuration; no real keys.
- Create root `.gitignore`: protect environment files and local secret material across the repository, and ignore generated dependencies/build output.
- Create `supabase/config.toml`: local Supabase Auth and database configuration for repeatable local verification.
- Create `backend/src/config.ts`: validated server environment configuration.
- Create `backend/src/app.ts`: Fastify instance, shared plugins and route registration.
- Create `backend/src/server.ts`: production startup and graceful shutdown.
- Create `backend/src/plugins/supabase.ts`: user-scoped Supabase client factory.
- Create `backend/src/plugins/authenticate.ts`: bearer token verification and authenticated request type.
- Create `backend/src/modules/health/health.routes.ts`: liveness endpoint.
- Create `backend/src/modules/profile/profile.schema.ts`: Zod input and output schemas.
- Create `backend/src/modules/profile/profile.repository.ts`: database access for the current user's profile.
- Create `backend/src/modules/profile/profile.routes.ts`: `GET` and `PATCH /api/v1/me/profile`.
- Create `backend/test/`: unit and API tests using Vitest and Fastify injection.
- Create `database/migrations/004_profile_rls.sql`: grants and RLS policies for profile access.
- Create `supabase/tests/004_profile_rls.test.sql`: pgTAP authorization tests.
- Create `backend/README.md`: setup, environment, auth integration, API routes and commands.

## Implementation Tasks

Each numbered task below is a separate approval gate: stop after that task, show its changes and verification output, and wait for the user's approval before starting the next task.

### Task 1: Protect local secrets and bootstrap the backend

**Files:**
- Create: `.gitignore`
- Create: `backend/package.json`, `backend/package-lock.json`, `backend/tsconfig.json`
- Create: `backend/.env.example`, `backend/src/config.ts`
- Create: `supabase/config.toml`
- Create: `backend/src/app.ts`, `backend/src/server.ts`
- Create: `backend/src/modules/health/health.routes.ts`
- Test: `backend/test/config.test.ts`, `backend/test/health.test.ts`

**Interfaces:**
- Produces `buildApp(options)` in `src/app.ts`, returning a Fastify instance for tests and production.
- Produces validated `loadConfig(env)` in `src/config.ts`; required settings are `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`; `PORT` defaults to `3000`.
- `GET /healthz` returns `{ "status": "ok" }` and does not access Supabase.
- Root `.gitignore` ignores `.env`, `.env.*`, `.supabase/`, `supabase/.temp/`, `supabase/.branches/`, dependency/build/test output, logs, and private key files; it explicitly allows `.env.example` and `.env.*.example` templates.
- `.env.example` contains names and safe placeholder values only; it never contains real credentials.

- [ ] **Step 1: Create the backend test harness and local Supabase configuration**
  - Create `package.json` and `package-lock.json` with npm scripts for test, typecheck, and build, and install the planned runtime and test dependencies.
  - Create strict `tsconfig.json` and `supabase/config.toml` with local Auth enabled for database/RLS verification.
- [ ] **Step 2: Add failing config and health tests**
  - `loadConfig rejects missing SUPABASE_URL`, `loadConfig rejects malformed URL`, `loadConfig rejects missing SUPABASE_PUBLISHABLE_KEY`, `loadConfig defaults PORT to 3000`, and configuration errors do not echo secret values.
  - `health route returns 200 and { status: "ok" }`.
- [ ] **Step 3: Add root ignore rules and safe example environment configuration**
  - Ignore `.env`, `.env.*`, local Supabase state, `node_modules/`, `dist/`, `coverage/`, logs, and private key/certificate files (`*.pem`, `*.key`, `*.p12`, `*.pfx`).
  - Add negation rules for `.env.example` and `.env.*.example`; inspect the example to ensure values are placeholders only.
  - Do not add broad secret-like patterns that could hide source files or migration files.
- [ ] **Step 4: Verify ignore behavior and check for already tracked credential files**
  - Run `git check-ignore -q backend/.env`, `git check-ignore -q backend/.env.local`, and `git check-ignore -q supabase/.env`; each must report ignored.
  - Run `git check-ignore -q backend/.env.example`; it must report not ignored.
  - Inspect `git ls-files` for committed `.env` files, private keys, and local Supabase state. If any real credential is tracked, stop and report it for immediate rotation/removal before continuing.
- [ ] **Step 5: Run the focused tests and confirm they fail**
  - Run: `npm test -- --run test/config.test.ts test/health.test.ts` from `backend/`.
  - Expected: FAIL because config and route modules do not exist.
- [ ] **Step 6: Implement validated config, Fastify app, health route and startup**
  - Use npm and `buildApp` so route behavior can be tested without opening a port.
  - Register `@fastify/swagger` for OpenAPI and expose docs at `/docs` in development.
- [ ] **Step 7: Run focused tests and TypeScript check**
  - Run: `npm test -- --run test/config.test.ts test/health.test.ts` and `npm run typecheck`.
  - Expected: PASS and no type errors.

### Task 2: Verify Supabase Auth tokens

**Files:**
- Create: `backend/src/plugins/supabase.ts`, `backend/src/plugins/authenticate.ts`
- Modify: `backend/src/app.ts`
- Test: `backend/test/authenticate.test.ts`

**Interfaces:**
- `createUserSupabaseClient(accessToken: string): SupabaseClient` creates a client with the publishable key and that user's bearer token; it must not use a service-role/secret key.
- `authenticate(request, reply): Promise<void>` extracts a bearer token, verifies it with Supabase Auth, and attaches the verified user ID and scoped client to the request.

- [ ] **Step 1: Add failing tests for missing, malformed, rejected and accepted tokens**
  - Assert missing/malformed/rejected tokens produce `401` and do not call downstream handlers.
  - Assert an accepted token attaches the verified Auth user ID and a user-scoped client.
- [ ] **Step 2: Run the focused auth tests and confirm they fail**
  - Run: `npm test -- --run test/authenticate.test.ts` from `backend/`.
  - Expected: FAIL because the authentication plugin is absent.
- [ ] **Step 3: Implement the Supabase client factory and auth guard**
  - Verify tokens with `supabase.auth.getUser(accessToken)`; treat verification errors as unauthenticated.
  - Keep the token-derived user ID as the sole identity source.
- [ ] **Step 4: Run auth tests and TypeScript check**
  - Run: `npm test -- --run test/authenticate.test.ts` and `npm run typecheck`.
  - Expected: PASS and no type errors.

### Task 3: Add profile Row Level Security

**Files:**
- Create: `database/migrations/004_profile_rls.sql`
- Create: `supabase/tests/004_profile_rls.test.sql`

**Interfaces:**
- `user_profiles` permits authenticated users to select and update only the row where `user_id = auth.uid()`; updates are limited to `display_name`, `avatar_url`, and `bio`.
- Profile creation remains owned by the existing Auth trigger; authenticated clients receive no direct insert or delete permission.
- `users` has RLS enabled and no Data API grants for `anon` or `authenticated`; this profile API does not need direct `users` access.

- [ ] **Step 1: Add pgTAP checks for anonymous denial, own-row access, cross-user denial and forbidden insert/delete**
  - Use the local stack configured in Task 1; tests set the Auth UID claim and role explicitly and use two different user UUIDs.
- [ ] **Step 2: Start a clean local stack, apply existing migrations and confirm the RLS checks fail**
  - Run `supabase start`, `supabase db reset`, then apply `database/migrations/001_initial_schema.sql`, `002_character_fields.sql`, and `003_supabase_auth.sql` to the local database in order with `supabase db query --file <path>`.
  - Run: `supabase test db supabase/tests/004_profile_rls.test.sql` from repository root.
  - Expected: FAIL because migration 004 and policies are absent.
- [ ] **Step 3: Implement migration 004 with explicit grants and owner-only policies**
  - Use both `USING` and `WITH CHECK` for updates; require a non-null authenticated UID matching `user_id`.
- [ ] **Step 4: Apply migration 004 locally and run all database RLS checks**
  - Run: `supabase db query --file database/migrations/004_profile_rls.sql`, then `supabase test db`.
  - Expected: PASS; anonymous and cross-user operations are denied, owner profile select/update is allowed, insert/delete are denied.

### Task 4: Implement profile API

**Files:**
- Create: `backend/src/modules/profile/profile.schema.ts`
- Create: `backend/src/modules/profile/profile.repository.ts`
- Create: `backend/src/modules/profile/profile.routes.ts`
- Modify: `backend/src/app.ts`
- Test: `backend/test/profile.routes.test.ts`, `backend/test/profile.schema.test.ts`

**Interfaces:**
- `GET /api/v1/me/profile` returns `{ "user_id": UUID, "display_name": string, "avatar_url": string | null, "bio": string | null }`.
- `PATCH /api/v1/me/profile` accepts optional `display_name`, `avatar_url`, and `bio`; it does not accept `user_id`, email, role, or password.
  - Empty patch, unknown properties, display name outside 1–80 trimmed characters, bio over 500 characters, avatar URL over 2048 characters or not HTTP(S), or blank display name return `400` without writing.
- Both routes require Task 2 authentication and use Task 3 RLS-protected user-scoped client.

- [x] **Step 1: Add failing schema and route tests**
  - Assert unauthenticated requests return `401`.
  - Assert owner read/update succeed and cross-user data is neither queried nor returned.
  - Assert valid profile edits persist and invalid/unknown fields return `400` without repository writes; include boundaries at 1/80 characters for display name and 500 characters for bio.
- [x] **Step 2: Run focused profile tests and confirm they fail**
  - Run: `npm test -- --run test/profile.schema.test.ts test/profile.routes.test.ts` from `backend/`.
  - Expected: FAIL because profile schemas and routes do not exist.
- [x] **Step 3: Implement schemas, repository and routes**
  - Resolve the target profile using the authenticated user ID from the verified token, never a request parameter or body field.
  - Return a consistent not-found response if the Auth provisioning trigger has not created the profile yet; do not silently create a second account/profile path.
- [x] **Step 4: Run profile tests and TypeScript check**
  - Run: `npm test -- --run test/profile.schema.test.ts test/profile.routes.test.ts` and `npm run typecheck`.
  - Expected: PASS and no type errors.

### Task 5: Document client contract and local operation

**Files:**
- Create: `backend/README.md`
- Modify: `backend/src/app.ts` and API route schemas only if OpenAPI output needs correction.

**Interfaces:**
- README specifies account flows through Supabase Auth, bearer-token use with `/api/v1/me/profile`, local configuration, migration order and exact dev/test commands.
- OpenAPI at `/docs` describes health and profile routes, success shapes, validation errors and `401` behavior.

- [ ] **Step 1: Add contract checks for OpenAPI route and security declarations**
- [ ] **Step 2: Run the contract checks and confirm they fail for missing documentation**
  - Run: `npm test -- --run test/openapi.test.ts` from `backend/`.
  - Expected: FAIL because the OpenAPI contract check is absent.
- [ ] **Step 3: Document setup and complete the OpenAPI schemas**
- [ ] **Step 4: Run the full backend and database verification commands**
  - Run from `backend/`: `npm test -- --run`, `npm run typecheck`, `npm run build`.
  - Run from repository root: `supabase test db` after applying all four canonical migrations locally in order.
  - Expected: all PASS; README commands match actual scripts and the published contract.

## Approval Gates

1. Approve Task 1 before backend scaffolding.
2. Review Task 1 diff and verification output; approve before Task 2.
3. Review Task 2 diff and verification output; approve before Task 3.
4. Review Task 3 migration and RLS output; approve before Task 4.
5. Review Task 4 diff and verification output; approve before Task 5.
6. Review Task 5 docs, OpenAPI contract and full verification output; approve completion.

No task starts until its approval gate is explicitly approved. Do not apply migrations to a hosted Supabase project as part of this plan; local verification only. A matching `.gitignore` rule does not make a previously tracked secret safe: revoke/rotate any exposed credential and remove it from tracking/history using an approved cleanup process.

