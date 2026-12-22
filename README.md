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
model details/versions, official task dataset imports, dataset details/version preview,
suite/benchmark status, four-step evaluation wizard, runs, run detail tabs, compatible
leaderboard, result explorer, playground history, infrastructure and settings.

The Evaluation suites library groups 11 reviewed benchmark families into seven
areas, with search, readiness filters, dataset links, explicit HumanEval blocking
and separate CPU/Kaggle verification. MMLU and MMLU-Pro enforce complete subject
coverage in the wizard; WikiText keeps rolling likelihood and lower-is-better
metrics. Light, Dark and System appearance persist across reloads.

Model metadata forms, immutable model versions, official Harness dataset import,
run creation/cancellation/retry, report/artifact downloads,
provider checks/quota refresh, application preferences, user creation and quality policy
creation invoke the actual APIs. Mutations respect user roles. A stable idempotency
key is reused if a reviewed run submission loses its acknowledgement. Official dataset imports and evaluation submission retain explicit license/data-policy controls.

Remote statuses poll periodically. Hardware summaries are historical measurements
of the whole Kaggle environment. Missing measurements remain unavailable; zero remains
a real value. Tiny sample sets do not imply reliable tail percentiles. Quality gates
with no thresholds display that no policy was configured.

Unsupported tasks remain unavailable; agentic coding is deferred. No application fixtures, invented scores or synthetic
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

Unit/integration tests cover authentication, serialized refresh, expired-token
downloads, error states, form validation/submission and run-key reuse after ambiguous
failure, plus query-safe resource pagination. Browser tests use explicitly mocked test-only responses to verify desktop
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

The active task set is limited to official Harness paths advertised by the backend.
Readiness distinguishes Kaggle smoke verification, pending verification and blocked
tasks. Smoke verification is not a full benchmark/model-quality result. Historical
artifact/configuration inspectors remain available. Agentic coding is deferred.

The initial JavaScript chunk is about 624 kB (190 kB gzip), down from 1,071 kB.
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

## Official Harness task imports

LM Evaluation Harness is the only active evaluation engine. Datasets offers ten
reviewed benchmark families advertised by the backend, including the complete
MMLU and MMLU-Pro subject groups. Each import requires explicit acceptance of the
linked dataset license. Lost responses retain the same idempotency key and body;
the dataset worker is polled until an immutable version is available. Dataset
loading does not start inference. HumanEval is displayed as blocked.

New evaluations only allow advertised Harness tasks with compatible official dataset versions. Exact official metric and filter names are preserved. Likelihood evaluations may have no generated text or per-sample generation timing; missing measurements are never fabricated. Telemetry remains separate from evaluation scoring.

Custom dataset creators, Hub file import, sample editing, custom Python task builders and earlier native protocol import controls have been removed from active flows. Existing dataset versions, raw results and historical CPU reports remain readable. No evaluation or import is submitted by CI.

The deployed Harness UI was checked against official ARC-Easy data (2,376 saved samples), distinct preview pages, the saved choices/answer-key record, and the earlier three-case CPU report. Reloads retained six deep links and the persistent cookie session. Light, Dark and mobile layouts were inspected without submitting evaluations or imports.

The existing two-sample ARC-Easy verification run completed with official `acc,none` and `acc_norm,none` values of 0. Its samples retain structured likelihood output, null generation measurements, 100 real hardware telemetry rows and the downloadable raw `framework_results.json`. This verifies the pipeline on those two samples; it is not a full benchmark result. Historical runs expose read-only exports and report/artifact inspection; retry/cancel controls are reserved for the current Harness runner.

Expanded catalog verification: 34 unit tests and 21 browser checks passed, including
MMLU minimum subject coverage and WikiText likelihood-only execution settings.
The deployed catalog and all 14 pages passed light/dark/mobile, session reload and
runtime-error checks. All ten enabled paths have CPU framework evidence and saved
datasets. All ten enabled paths now have a bounded real Kaggle verification: one
model, 87 documents and 92 official metrics. This does not establish full-benchmark
accuracy. Active dataset/wizard labels use Kaggle smoke verification rather than
the blanket experimental flag; immutable historical configs retain their labels.

Failed official dataset imports offer a writer-only retry action that reuses the
same dataset identity and resumes polling, including after a lost retry response.
The suites catalog refreshes import/verification status automatically. The Docker
frontend proxy resolves the backend service address periodically; replacing only
the backend was tested without a frontend restart or losing the browser session.
The wizard waits for model-version loading before displaying an empty-state prompt.


## Reproduction and regression readiness

Completed runs with retained runtime provenance offer **Reproduce** and **Compare new version**. The comparison form selects candidate revisions from the baseline model lineage and creates direction-aware deterioration thresholds or selects a matching policy. The Regression tab shows baseline/candidate metrics, revisions, deltas and pass/fail gates. Legacy runs without retained provenance remain readable, with exact replay explicitly unavailable.

Run samples and the explorer now paginate beyond the first fifty rows. The sidebar identifies the authenticated workspace, shared provider controls are reserved for its platform operator, and account changes clear cached data. Authentication reload and Light/Dark/System behavior are retained.

Verification: 34 unit tests, 24 mocked browser tests, lint/types/build and Docker builds passed. Two real Kaggle runs also completed with matching metrics and passing zero-deterioration gates. They use the same revision and two ARC-Easy documents to verify repeatability, not full-benchmark accuracy. See the sibling backend `docs/readiness-remediation.md` for evidence and deployment limits.

GitHub Actions additionally define commit-labelled image publishing after successful checks. Actual cloud execution requires the repository remote and authorized access; no remote is currently configured.
