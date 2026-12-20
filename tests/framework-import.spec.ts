import { test, expect } from "@playwright/test";
const benchmark = {
  id: "inspect_gsm8k",
  name: "Inspect GSM8K",
  category: "reasoning",
  framework: "inspect",
  suite: "inspect_gsm8k",
  binding: "inspect_evals/gsm8k",
  status: "experimental",
  dataset_kind: "framework",
  dataset_category: "inspect_gsm8k",
  metrics: [
    {
      name: "accuracy",
      unit: "ratio",
      range: [0, 1],
      higher_is_better: true,
      aggregation: "mean",
    },
  ],
  model_capabilities: ["text"],
  execution: { provider: "kaggle" },
  task_config: { fewshot: 0 },
  description: "Official public GSM8K task data loaded through InspectEvals.",
  license: "MIT",
  license_url:
    "https://github.com/openai/grade-school-math/blob/master/LICENSE",
  expected_sample_count: 1319,
  kaggle_compatibility: "verification_pending",
  verification: null,
  import_available: true,
};
test("framework import reuses request key after lost response and polls to an immutable version", async ({
  page,
}) => {
  const calls: { key: string | undefined; body: unknown }[] = [];
  let reads = 0;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    let data: unknown = { items: [], limit: 200, offset: 0, has_more: false };
    if (path.endsWith("/auth/session"))
      return route.fulfill({ status: 401, json: { detail: "No session" } });
    if (path.endsWith("/auth/session/login"))
      data = { access_token: "fixture" };
    else if (path.endsWith("/auth/me"))
      data = { id: "writer", email: "writer@example.test", role: "evaluator" };
    else if (path.endsWith("/framework-benchmarks"))
      data = { items: [benchmark] };
    else if (path.endsWith("/datasets/import/framework")) {
      calls.push({
        key: request.headers()["idempotency-key"],
        body: request.postDataJSON(),
      });
      if (calls.length === 1) return route.abort("failed");
      data = {
        dataset: {
          id: "framework-data",
          name: "Inspect GSM8K fixture",
          category: "inspect_gsm8k",
          source: "framework",
          details: { framework_import: { status: "queued" } },
        },
        import_status: "queued",
      };
    } else if (path.endsWith("/datasets/framework-data")) {
      reads++;
      data = {
        id: "framework-data",
        name: "Inspect GSM8K fixture",
        category: "inspect_gsm8k",
        source: "framework",
        details: {
          framework_import:
            reads < 2
              ? { status: "processing" }
              : { status: "completed", version_id: "import-version" },
        },
      };
    } else if (path.endsWith("/framework-data/versions"))
      data = {
        items: [{ id: "import-version", sample_count: 1319 }],
        has_more: false,
      };
    return route.fulfill({ json: data });
  });
  await page.goto("/datasets");
  await page.getByLabel("Email", { exact: true }).fill("writer@example.test");
  await page.getByLabel("Password", { exact: true }).fill("fixture-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page
    .getByRole("button", { name: "Import official Inspect GSM8K", exact: true })
    .click();
  const consent = page.getByRole("checkbox", {
    name: "I have reviewed and accept the MIT license for this official framework dataset",
    exact: true,
  });
  await expect(consent).not.toBeChecked();
  await expect(
    page.getByRole("button", {
      name: "Queue framework dataset import",
      exact: true,
    }),
  ).toBeDisabled();
  await expect(
    page.getByRole("link", {
      name: "Read the official MIT dataset license",
      exact: true,
    }),
  ).toHaveAttribute("href", benchmark.license_url);
  await page
    .getByLabel("Framework dataset name", { exact: true })
    .fill("Inspect GSM8K fixture");
  await consent.check();
  await page
    .getByRole("button", {
      name: "Queue framework dataset import",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Retry same framework import",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Framework dataset name", { exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Retry same framework import", exact: true })
    .click();
  await expect(
    page.getByText("Official framework dataset import completed.", {
      exact: true,
    }),
  ).toBeVisible({ timeout: 10000 });
  await expect(
    page.getByText(/1,319 samples saved in immutable version/),
  ).toBeVisible();
  expect(calls).toHaveLength(2);
  expect(calls[0].key).toBeTruthy();
  expect(calls[1]).toEqual(calls[0]);
  expect(calls[1].body).toEqual({
    name: "Inspect GSM8K fixture",
    benchmark_id: "inspect_gsm8k",
    license_accepted: true,
  });
  await expect(
    page.getByRole("link", { name: "View framework dataset", exact: true }),
  ).toHaveAttribute("href", "/datasets/framework-data");
});

test("framework catalog separates custom tasks, official benchmarks and unconfigured extensions", async ({
  page,
}) => {
  await page.route("**/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown = { items: [], limit: 100, offset: 0, has_more: false };
    if (path.endsWith("/auth/session"))
      return route.fulfill({ status: 401, json: { detail: "No session" } });
    if (path.endsWith("/auth/session/login"))
      data = { access_token: "fixture" };
    else if (path.endsWith("/auth/me"))
      data = { id: "viewer", email: "viewer@example.test", role: "viewer" };
    else if (path.endsWith("/evaluation-frameworks"))
      data = {
        schema_version: "1.0",
        strategy: "framework_first",
        items: [
          {
            id: "inspect",
            name: "Inspect AI",
            version: "fixture-version",
            role: "execution_core",
            packages: {
              inspect_ai: "fixture-core",
              inspect_evals: "fixture-tasks",
            },
            categories: ["reasoning"],
            dependency_group: "inspect",
            kaggle_compatibility: "verification_pending",
            enabled: true,
          },
          {
            id: "lmms",
            name: "LMMS Eval",
            role: "vision_extension",
            packages: {},
            categories: ["vision"],
            dependency_group: null,
            kaggle_compatibility: "not_verified",
            enabled: false,
          },
        ],
      };
    else if (path.endsWith("/framework-benchmarks"))
      data = {
        items: [
          {
            ...benchmark,
            id: "inspect_reference",
            name: "Inspect reference task",
            dataset_kind: "custom",
            dataset_category: "reasoning",
            import_available: false,
            description: "Custom task scoring, not a public benchmark",
          },
          benchmark,
        ],
      };
    return route.fulfill({ json: data });
  });
  await page.goto("/suites");
  await page.getByLabel("Email", { exact: true }).fill("viewer@example.test");
  await page.getByLabel("Password", { exact: true }).fill("fixture-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Evaluation frameworks", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Inspect AI", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Custom dataset task", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Official framework dataset", { exact: true }),
  ).toBeVisible();
  const extension = page
    .locator(".framework-card")
    .filter({
      has: page.getByRole("heading", { name: "LMMS Eval", exact: true }),
    });
  await extension
    .getByText("Packages and reproducibility", { exact: true })
    .click();
  await expect(
    extension.getByText("Not configured", { exact: true }),
  ).toBeVisible();
  for (const theme of ["light", "dark"]) {
    await page
      .getByRole("combobox", { name: "Appearance", exact: true })
      .selectOption(theme);
    await page.screenshot({
      path: `test-results/framework-catalog/${theme}.png`,
      fullPage: true,
    });
  }
});
