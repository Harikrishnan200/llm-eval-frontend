import { test, expect } from "@playwright/test";

test("failed imports can retry the same dataset after a lost retry response", async ({
  page,
}) => {
  let phase = "failed",
    attempts = 0,
    unexpectedImports = 0;
  await page.route("**/api/v1/**", (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    if (path.endsWith("/auth/session"))
      return route.fulfill({ status: 401, json: {} });
    let data: unknown = { items: [], has_more: false };
    const dataset = () => ({
      id: "retry-data",
      name: "Retry MMLU fixture",
      source: "framework",
      category: "lm_eval_mmlu",
      details: {
        framework_import: {
          status: phase,
          error:
            phase === "failed"
              ? "Increase MAX_SAMPLES and retry the import."
              : null,
          version_id: phase === "completed" ? "saved-version" : null,
        },
      },
    });
    if (path.endsWith("/auth/session/login"))
      data = { access_token: "fixture" };
    else if (path.endsWith("/auth/me"))
      data = { id: "writer", email: "writer@example.test", role: "evaluator" };
    else if (path.endsWith("/framework-import/retry")) {
      attempts++;
      phase = "queued";
      if (attempts === 1) return route.abort("failed");
      data = { dataset: dataset(), import_status: "queued" };
    } else if (path.endsWith("/datasets/import/framework")) unexpectedImports++;
    else if (path.endsWith("/datasets/retry-data")) {
      if (phase === "queued") phase = "completed";
      data = dataset();
    } else if (path.endsWith("/retry-data/versions") && phase === "completed")
      data = {
        items: [
          {
            id: "saved-version",
            sample_count: 14042,
            checksum: "fixture",
            provenance: {},
          },
        ],
        has_more: false,
      };
    return route.fulfill({ json: data });
  });
  await page.goto("/datasets/retry-data");
  await page.getByLabel("Email", { exact: true }).fill("writer@example.test");
  await page.getByLabel("Password", { exact: true }).fill("fixture-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const retry = page.getByRole("button", {
    name: "Retry dataset import",
    exact: true,
  });
  await expect(
    page.getByText("Increase MAX_SAMPLES and retry the import.", {
      exact: true,
    }),
  ).toBeVisible();
  await retry.click();
  await expect(retry).toBeEnabled();
  await retry.click();
  await expect(
    page.getByText("Official framework dataset import completed.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(retry).toHaveCount(0);
  expect(attempts).toBe(2);
  expect(unexpectedImports).toBe(0);
});
const benchmark = {
  id: "lm_eval_gsm8k",
  name: "GSM8K (LM Evaluation Harness, zero-shot)",
  category: "reasoning",
  framework: "lm_eval",
  suite: "lm_eval_gsm8k",
  binding: "gsm8k",
  status: "experimental",
  dataset_kind: "framework",
  dataset_category: "lm_eval_gsm8k",
  metrics: [
    {
      name: "exact_match,strict-match",
      unit: "ratio",
      range: [0, 1],
      higher_is_better: true,
      aggregation: "mean",
    },
  ],
  model_capabilities: ["text"],
  execution: { provider: "kaggle" },
  task_config: { fewshot: 0 },
  description:
    "Official public GSM8K task data loaded through LM Evaluation Harness.",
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
    else if (path.endsWith("/datasets"))
      data = {
        items: [
          {
            id: "registry-fixture",
            name: "Official GSM8K historical dataset",
            category: "lm_eval_gsm8k",
            source: "framework",
            sensitive: false,
          },
        ],
        has_more: false,
      };
    else if (path.endsWith("/datasets/import/framework")) {
      calls.push({
        key: request.headers()["idempotency-key"],
        body: request.postDataJSON(),
      });
      if (calls.length === 1) return route.abort("failed");
      data = {
        dataset: {
          id: "framework-data",
          name: "Harness GSM8K fixture",
          category: "lm_eval_gsm8k",
          source: "framework",
          details: { framework_import: { status: "queued" } },
        },
        import_status: "queued",
      };
    } else if (path.endsWith("/datasets/framework-data")) {
      reads++;
      data = {
        id: "framework-data",
        name: "Harness GSM8K fixture",
        category: "lm_eval_gsm8k",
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
  for (const name of [
    "Create dataset",
    "Import dataset",
    "Create Python task",
    "Import HumanEval Python",
  ]) {
    await expect(page.getByRole("button", { name, exact: true })).toHaveCount(
      0,
    );
  }
  await expect(page.locator(".benchmark-protocol .badge").first()).toHaveText(
    "kaggle verification pending",
  );
  await expect(page.getByText("experimental", { exact: true })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  const importAction = page.getByRole("button", {
    name: `Import official ${benchmark.name}`,
    exact: true,
  });
  expect(
    await importAction.evaluate(
      (button) => button.scrollWidth <= button.clientWidth,
    ),
  ).toBeTruthy();
  const card = importAction.locator("..");
  const bounds = await importAction.boundingBox(),
    cardBounds = await card.boundingBox();
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(
    cardBounds!.x + cardBounds!.width,
  );
  expect(
    await page
      .locator(".dataset-registry-table td")
      .first()
      .evaluate((cell) => cell.getBoundingClientRect().width),
  ).toBeGreaterThanOrEqual(220);
  await page.screenshot({
    path: "test-results/framework-catalog/import-mobile.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page
    .getByRole("button", {
      name: `Import official ${benchmark.name}`,
      exact: true,
    })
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
    .fill("Harness GSM8K fixture");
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
    name: "Harness GSM8K fixture",
    benchmark_id: "lm_eval_gsm8k",
    license_accepted: true,
  });
  await expect(
    page.getByRole("link", { name: "View framework dataset", exact: true }),
  ).toHaveAttribute("href", "/datasets/framework-data");
});

test("catalog offers Harness only and excludes legacy engine setup", async ({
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
        strategy: "lm_eval_only",
        items: [
          {
            id: "lm_eval",
            name: "LM Evaluation Harness",
            version: "fixture-version",
            role: "evaluation_engine",
            packages: { lm_eval: "fixture" },
            categories: ["reasoning"],
            dependency_group: null,
            kaggle_compatibility: "verification_pending",
            enabled: true,
          },
          {
            id: "inspect",
            name: "Obsolete engine fixture",
            role: "legacy",
            packages: {},
            categories: [],
            dependency_group: null,
            kaggle_compatibility: "not_verified",
          },
        ],
      };
    else if (path.endsWith("/framework-benchmarks"))
      data = {
        items: [
          benchmark,
          {
            ...benchmark,
            id: "lm_eval_arc_easy",
            name: "ARC Easy",
            binding: "arc_easy",
            metrics: [{ ...benchmark.metrics[0], name: "acc,none" }],
          },
          {
            ...benchmark,
            id: "lm_eval_hellaswag",
            name: "HellaSwag",
            binding: "hellaswag",
            metrics: [{ ...benchmark.metrics[0], name: "acc_norm,none" }],
          },
          {
            ...benchmark,
            id: "legacy",
            name: "Legacy task fixture",
            framework: "inspect",
          },
        ],
      };
    return route.fulfill({ json: data });
  });
  await page.goto("/suites");
  await page.getByLabel("Email", { exact: true }).fill("viewer@example.test");
  await page.getByLabel("Password", { exact: true }).fill("fixture-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByText("LM Evaluation Harness", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByLabel("Search benchmarks", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("exact_match,strict-match", { exact: false }),
  ).toBeVisible();
  await expect(page.getByText("ARC Easy", { exact: true })).toBeVisible();
  await expect(page.getByText("HellaSwag", { exact: true })).toBeVisible();
  await expect(page.getByText("acc,none", { exact: false })).toBeVisible();
  await expect(page.getByText("acc_norm,none", { exact: false })).toBeVisible();
  await expect(
    page.getByText("Obsolete engine fixture", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText("Legacy task fixture", { exact: true }),
  ).toHaveCount(0);
  for (const theme of ["light", "dark"]) {
    await page
      .getByRole("combobox", { name: "Appearance", exact: true })
      .selectOption(theme);
    await page.screenshot({
      path: `test-results/framework-catalog/${theme}.png`,
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.locator(".evaluation-card").count()).toBe(3);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(391);
  await page.screenshot({
    path: "test-results/framework-catalog/mobile-dark.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});
