# llm-eval frontend

React/TypeScript evaluation workspace using the supplied dark-sidebar/light-workspace
reference designs, with llm-eval branding. This is an independent repository on main.
The user authorized frontend work in parallel with backend development on 2026-12-19.

## Run locally

Use Node 24 and the sibling backend running on localhost:8000:

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5173. Sign in with your backend-provisioned account. Access tokens are
kept in memory. A persistent HttpOnly refresh cookie restores the session on reload
and preserves deep links without flashing the login form.
No credentials are bundled, stored in browser localStorage, or placed in URLs.

The development server binds to loopback and proxies /api to localhost:8000.
API_PROXY_TARGET can override the server-side proxy. VITE_API_BASE defaults to
/api/v1 and must never contain secrets. No frontend .env values are required for
normal development. The existing user .env and prompt.md remain ignored.

## Deployment

```sh
docker build -t llm-eval-frontend .
```

The non-root nginx container listens on 8080 and expects the backend hostname
backend:8000 on its Docker network. The parent agent maintains sibling Compose
integration in llm-eval-backend. Bind the published frontend port to loopback.
Nginx provides SPA fallback, authenticated API proxying, security headers and /healthz.

## Implemented workflows

All 14 application pages plus login use real backend APIs: overview, model registry,
model details/versions, dataset registry/import/upload, dataset details/version preview,
suite/benchmark status, four-step evaluation wizard, runs, run detail tabs, compatible
leaderboard, result explorer, batch playground, infrastructure and settings.

Registry metadata forms, immutable model versions, normalized sample JSON/upload,
licensed Hub file import, run creation/cancellation/retry, report/artifact downloads,
provider checks/quota refresh, application preferences, user creation and quality policy
creation invoke the actual APIs. Mutations respect user roles. A stable idempotency
key is reused if a reviewed run submission loses its acknowledgement. Dataset uploads
and evaluation submission retain explicit sensitivity/data-policy controls.

Remote statuses poll periodically. Hardware summaries are historical measurements
of the whole Kaggle environment. Missing measurements remain unavailable; zero remains
a real value. Tiny sample sets do not imply reliable tail percentiles. Quality gates
with no thresholds display that no policy was configured.

Deferred agentic and unimplemented vision modes and broader native benchmarks are
labeled from backend status. No application fixtures, invented scores or synthetic
hardware traces are used. Empty/error/loading states are explicit.

## Structure and contracts

src/pages holds route modules; src/components contains reusable UI/forms/tables and
charts; src/services contains authenticated transport, session state, explicit response
DTOs and request schema types generated from the saved backend OpenAPI snapshot. Regenerate request schemas against the running backend with
`npm run contracts`. Flexible JSON uses unknown and narrows at the UI boundary.
The local Button follows shadcn's Radix Slot/CVA composition. Radix Dialog handles
modal accessibility; React Hook Form/Zod validate forms; TanStack Query manages data;
ECharts renders measured comparisons. Backend validation remains authoritative.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Thirty-eight unit/integration tests cover authentication, serialized refresh, expired-token
downloads, error states, form validation/submission and run-key reuse after ambiguous
failure, plus query-safe resource pagination. Nineteen browser tests use explicitly mocked test-only responses to verify desktop
login/navigation, viewer appearance settings, saved and unavailable browser storage,
invalid preferences, live system changes, cross-tab synchronization, chart redraws,
forms and mobile navigation without launching jobs. Independent CI runs
these checks and builds Docker. CI itself has not run on a remote repository.

An explicit read-only live UI smoke is available with `node scripts/live-smoke.mjs`.
It reads local initial-admin credentials from the sibling backend .env without logging
them, opens all 14 routes against the real backend and saves ignored screenshots under
test-results/live. It performs only auth login/logout writes and never starts evaluations.
Set UI_URL to use a deployed frontend instead of localhost:5173.
Set UI_THEME to light, dark or system to check an explicit appearance and save its
screenshots under test-results/live/<mode>. The deployed application passed all 14
real routes in both light and dark modes with zero JavaScript runtime errors.

## Current limitations

The backend remains in development. Vision attachments, judge models, broader native benchmark adapters and full
regression UX are not yet available. Custom Python function verification uses the isolated CPU worker and remains
experimental. Agentic coding is deferred. Raw artifact/configuration inspectors are intentionally retained
for reproducibility. Some advanced dataset mappings and baseline selection still use
the backend API. This UI is a working control-plane client, not a claim that every
requested evaluation mode or integration is complete. No GPU evaluation is run by CI.

The initial JavaScript chunk is now about 587 kB (180 kB gzip), down from 1,071 kB.
The lazy chart renderer is a separate 485 kB chunk. The initial chunk still triggers
Vite's default size warning; further route splitting and broader browser coverage
remain improvements.

Resource response contracts are separate interfaces for models/versions, datasets/versions,
runs/jobs/attempts, samples, artifacts, users and analytics. Generic transport defaults
to unknown; tables, pagination, forms and remote views declare their resource type.
Charts load the ECharts renderer lazily so login and registry routes do not eagerly
load the chart module. The renderer remains a separate vendor-sized chunk.

`npm run test:e2e` owns a Vite server in the Node test-launcher process and closes
it after Playwright exits. This avoids shell process-tree cleanup on Windows.
Port 5173 must be free; the launcher never kills or silently reuses another server.
To test an existing frontend instead, set `PLAYWRIGHT_BASE_URL=http://localhost:3000`
and run the same command. No server is started or stopped in external mode. Browser
API interception remains enabled, so these tests do not submit real GPU jobs.
Direct `npx playwright test` expects an already-running server at the configured URL.


## Appearance

Choose Light, Dark or System from the sign-in page, workspace header or Settings.
Every role can change appearance. The choice applies to this browser and is saved
under `llm-eval.theme`; it never changes workspace evaluation defaults or stores
credentials. System follows the device theme, including changes while the app is
open. Choices synchronize between tabs, and blocked storage falls back to an
in-memory choice. Invalid saved values use System.

Semantic color tokens cover the full workspace, forms, tables, dialogs, status
badges, JSON inspectors and empty/error states. Charts and notifications follow
the resolved theme. An external `theme-init.js` applies the saved preference before
rendering under the production self-script Content Security Policy. Browser tests
save ignored desktop, sign-in, dialog and mobile screenshots to
`test-results/appearance/` for visual review.


## Weighted rankings

The Leaderboard combines existing measurements with an immutable ranking policy.
Administrators and evaluators can create policies using guided suite, registered
metric and immutable dataset-version selectors. Every metric has explicit bounds,
direction, minimum sample coverage and positive weight; category weights control
the contribution of each suite. Finite declared registry ranges are prefilled;
unbounded metrics require the user to enter meaningful bounds. Policy validation
rejects duplicate components, unordered bounds and invalid weights.

Every role can select an existing policy and completed runs, then compute a ranking
without starting inference. The backend groups compatible environments, excludes
incomplete coverage or failed quality gates, and returns weighted scores out of100.
The UI shows category contributions, raw metric breakdowns, normalization/clipping,
excluded-job reasons and a JSON export. Results explicitly state that statistical
significance is not assessed and scores apply to the selected policy. Empty or
unavailable data is never replaced with invented scores. Browser fixtures exercise
policy creation, ranking inspection/export and viewer-only access; they do not
create real evaluations or GPU jobs.


The deployed weighted-ranking UI was verified against the existing two-model
Kaggle run: both strict-reference scores are zero and share rank1. The read-only
check confirmed the exported JSON matches the ranking response and inspected
Light/Dark desktop and mobile layouts, without creating policies or GPU jobs.
Ignored local evidence is stored under `test-results/live-ranking/`; the local
verification helper is `.runtime/live-ranking-check.mjs` and reads credentials
without logging them. The seven mocked browser tests also pass against the
Docker-served UI at localhost:3000.


## Native benchmark import

Datasets shows the backend's supported native benchmark protocols as readable
cards with source, license, split, shot count and protocol version. Writers can
import a protocol by naming the dataset, optionally setting its source revision
and explicitly accepting the linked license. Consent starts unchecked and resets
when the form is reopened. Successful import shows the immutable version's
sample count and a dataset-detail link, and refreshes dataset selectors.

GSM8K is explicitly experimental and zero-shot. Its scores must not be treated as
a five-shot harness reproduction. Evaluation suites displays the benchmark support
matrix as a table with implemented protocol IDs and coverage limitations. Browser
tests use intercepted fixtures only, covering consent, source errors/retry, success,
viewer-only access and Light/Dark/mobile layouts; no public dataset import or GPU
job is performed by these tests.


A separate live UI check imported the official 1,319-sample GSM8K test split at
source revision `3101c7d5072418e28b9008a6636bde82a006892c`. The check first
reconciled the dataset registry, submitted the normal guided form once and verified
immutable source provenance and preserved MIT license text. Ignored evidence is
under `test-results/live-benchmark/`; no evaluation run was started by this check.
All nine browser tests passed against the Docker-served frontend. The live ranking
export and both appearance modes were also rechecked after the mobile table fix.


## Browser sessions

Browser login, restoration and logout use `/auth/session/login`, `/auth/session`
and `/auth/session/logout` with credentials included. The refresh cookie is
HttpOnly and never enters JavaScript. Tokens and passwords are never written to
localStorage or URLs. Bootstrap and expired-access renewal share a single request
within a tab; Web Locks serialize cookie rotation across tabs when available,
with a serialized queue as the tab-local fallback. Logout/account-change broadcasts
contain no credentials, and changing identity clears cached workspace data.

A temporary restoration failure offers a retry rather than discarding a valid
session. An unconfirmed logout blocks restoration until server revocation is
confirmed; the noncredential `llm-eval.logout-pending` flag preserves that intent
across reloads when browser storage is available. The Nginx proxy preserves the
browser's host and port and forwards its scheme for same-origin CSRF validation.
Session browser tests cover deep-link reload, no login flash, refresh concurrency,
cross-tab logout, temporary outages and pending logout recovery.


Live Docker verification confirmed reload/deep-link restoration, persistent
HttpOnly cookie attributes, restoration across three tabs, broadcast logout,
retry after a temporary restoration outage and pending logout recovery across
reload. No evaluation or dataset writes were made. Ignored screenshots are under
`test-results/live-session/`; its local helper is `.runtime/live-session-check.mjs`.
All twelve mocked browser tests also pass against localhost:3000.


## Custom Python function tasks

Writers can create ordinary Python function tasks on Datasets when the coding
suite is advertised by the backend. The form captures a function entry point,
positional/keyword argument JSON, expected return JSON and test purposes. Dataset
creation marks these tasks sensitive. Agentic coding is deferred; the creator
provides no agent mode, repository editor or agent metadata.

Validation enforces at most 12 test cases and finite JSON with nesting limited
to eight levels. After dataset creation, the creator keeps that dataset ID and
freezes submitted task content. If saving the version loses acknowledgement,
it reconciles recorded versions and offers an explicit retry of the same body
within the existing dataset. Identical content is deduplicated by the backend.

Infrastructure and the task creator show CPU worker readiness. Run details has
a paginated CPU verification tab with actual status, pass/fail case counts,
reasons, durations and score metrics. Model generation runs on Kaggle first;
isolated CPU verification determines final function-test results. Historical
baseline fields remain readable without enabling agentic evaluation. Browser
tests cover ordinary function creation, lost-response reconciliation, argument
validation and report pagination without creating real datasets or GPU jobs.


A live Docker check saved one ordinary Python addition task with three explicit
return-value cases through the guided creator. The resulting immutable version
contains one sample, retains all three cases and is marked sensitive. The check
reconciles the registry before creating data and does not start an evaluation.
Ignored evidence is under `test-results/live-coding/`; the local helper is
`.runtime/live-coding-task.mjs`. All fifteen browser tests and the live cookie-session
regression check passed against the deployed ordinary-coding build. Agentic
creation remains deferred.


Coding dataset versions show expandable saved function-test contracts: entry point,
positional arguments, keyword arguments and expected return values for each case.
Zero and null expected returns are preserved. Malformed metadata is shown as
unavailable rather than replaced with invented cases; other dataset previews retain
their existing reference-answer tables.


## Protocol-aware benchmark UI

Benchmark cards accept optional protocol kind, expected source-task count and
comparison notes from the backend catalog. Import controls preserve explicit
license consent. Python benchmark samples can show their saved task ID, entry
point, original prompt prefix and test harness as escaped, read-only source;
canonical solutions are not rendered. Reports distinguish an entire task harness
outcome from individual assertions or custom return-value cases.

The evaluation wizard shows the selected native protocol's shot count, split,
version and comparison note, and prevents continuing with a non-runnable suite.
This frontend support does not enable or verify an additional benchmark or
framework integration; availability and implementation status remain controlled
by the backend registry. Tests use intercepted fixtures only. Agentic coding
remains deferred.


Protocol cards and CPU reports display framework name, version and variant only
when supplied by backend provenance. The UI does not infer a framework, install
one, or enable a benchmark. Missing or malformed identity is omitted. Framework
integration strategy and available protocols remain controlled by the backend.


## Framework-first catalog and dataset imports

Evaluation suites shows the central framework catalog with pinned packages,
roles, mapped categories and reported Kaggle verification. Separate benchmark
bindings identify custom dataset scoring and official public tasks. Legacy custom
scorers and protocol imports retain explicit legacy labels. Agentic coding remains
deferred; mapped framework categories alone do not imply implemented coverage.

Datasets provides official framework imports with explicit linked license consent.
An import queues CPU dataset loading, without inference. A stable Idempotency-Key
is retained across an unconfirmed submission; its body is frozen until the same
submission is acknowledged. Progress polls queued/processing/completed/failed state
and displays the saved immutable version and sample count. Dataset details also
shows importer progress and safe error messages.

The wizard maps framework suites to their advertised dataset categories and
prefers eligible, runnable Inspect tasks. An Inspect custom reference task can
reuse a reasoning dataset without being labeled as a public benchmark. Official
Inspect task data uses its separate framework binding and verification state.
A live UI import of the official Inspect GSM8K task completed with 1,319 samples;
ignored evidence is under `test-results/live-framework-import/`. No evaluation
run or GPU job was submitted by the frontend verification agent.


Dataset sample previews use 50-row limit/offset pages. The selected version and
page offset are updated together, so version selection or successful upload/sample
creation resets to page one without requesting the new version at an old offset.
Changing dataset routes resets preview state. A read-only check against the real
1,319-sample framework import confirmed 50 distinct samples on page two and a
correct version-selection reset, without data or evaluation writes.
