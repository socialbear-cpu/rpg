# Quality gates

Node 24, npm workspaces and Chromium. No Docker, hosted secrets or deploy step.

`npm run quality` runs contract generation checks, typechecks, unit/integration tests, migration verification and the production build. `npm run test:e2e` builds the application with the local synthetic provider, starts its production server, and runs the versioned acceptance tests with Playwright. Ports 41900/41901 must be free. Install its browser with `npx playwright install --with-deps chromium` on Linux CI (see https://playwright.dev/docs/ci).

Acceptance uses `localhost:41900` consistently: the Next standalone development host constructs that origin internally. The Origin guard is unchanged. The synthetic credentials in the fixture are test data, never production credentials. A subsequent normal build restores the environment configured for normal application use; no acceptance artifact should be deployed.

`npm run contracts:generate` refreshes the checked-in HTTP schemas from shared TypeScript wire types; `npm run contracts:check` rejects drift. Domain Zod schemas remain responsible for normalized requests and domain constraints. HTTP wire types retain legacy optional fields, which need not equal RPC input/output types.

Fixtures model Auth/API boundaries and never access hosted projects. Hosted staging acceptance is a separate explicit run with disposable identities; passing synthetic tests is not evidence of remote RLS, backup recovery or legal approval.

`node scripts/quality/measure-build.mjs` records gzip totals and rejects build growth above the initial 500,000-byte JavaScript / 80,000-byte CSS budgets. These are aggregate artifact budgets, not per-route download budgets or latency targets. Inbox tests separately enforce the four-request concurrency budget and permission filtering.
