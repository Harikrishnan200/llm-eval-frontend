import { test, expect } from "@playwright/test";
const records = [
  ["mmlu", "MMLU", "knowledge", 57],
  ["mmlu_pro", "MMLU-Pro", "knowledge", 14],
  ["arc_easy", "ARC-Easy", "science", 1],
  ["arc_challenge", "ARC-Challenge", "science", 1],
  ["hellaswag", "HellaSwag", "commonsense", 1],
  ["winogrande", "WinoGrande", "commonsense", 1],
  ["gsm8k", "GSM8K", "math", 1],
  ["aime", "AIME", "math", 1],
  ["truthfulqa", "TruthfulQA", "truthfulness", 2],
  ["wikitext", "WikiText-2", "language", 1],
  ["humaneval", "HumanEval", "coding", 1],
].map(([key, name, category, count]) => ({
  id: `lm_eval_${key}`,
  name,
  category,
  binding: key,
  suite: `lm_eval_${key}`,
  framework: "lm_eval",
  dataset_kind: "framework",
  dataset_category: `lm_eval_${key}`,
  enabled: key !== "humaneval",
  status: "verification_pending",
  task_count: count,
  minimum_samples: count,
  cpu_verification: { status: key === "humaneval" ? "pending" : "passed" },
  kaggle_compatibility:
    key === "arc_easy"
      ? "verified"
      : key === "humaneval"
        ? "unavailable"
        : "verification_pending",
  import_available: key !== "humaneval",
  verification: null,
  imported_datasets:
    key === "arc_easy"
      ? [
          {
            id: "saved-arc",
            name: "ARC",
            status: "completed",
            version_id: "arc-version",
          },
        ]
      : [],
  task_config: { num_fewshot: 0 },
  model_capabilities: ["text"],
  description: `Official ${name} benchmark.`,
  execution: {},
  license: "Fixture license",
  license_url: "https://example.test/license",
  unavailable_reason:
    key === "humaneval"
      ? "Requires a verified isolated code-execution environment."
      : null,
  output_type: key === "wikitext" ? "loglikelihood_rolling" : "multiple_choice",
  metrics: [
    {
      name: key === "wikitext" ? "word_perplexity,none" : "acc,none",
      unit: key === "wikitext" ? "perplexity" : "ratio",
      range: [0, 1],
      higher_is_better: key !== "wikitext",
      aggregation: "framework",
    },
  ],
}));
test("all requested benchmark areas have searchable cards and honest readiness", async ({
  page,
}) => {
  let mutations = 0;
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/api/v1/**", (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    if (request.method() !== "GET" && !path.includes("/auth/")) mutations++;
    if (path.endsWith("/auth/session"))
      return route.fulfill({ status: 401, json: {} });
    let data: unknown = { items: [], has_more: false };
    if (path.endsWith("/auth/session/login"))
      data = { access_token: "fixture" };
    else if (path.endsWith("/auth/me"))
      data = { id: "viewer", email: "viewer@example.test", role: "viewer" };
    else if (path.endsWith("/evaluation-frameworks"))
      data = {
        items: [
          {
            id: "lm_eval",
            name: "LM Evaluation Harness",
            version: "0.4.13",
            packages: { lm_eval: "0.4.13" },
            categories: [],
          },
        ],
      };
    else if (path.endsWith("/framework-benchmarks")) data = { items: records };
    return route.fulfill({ json: data });
  });
  await page.goto("/suites");
  await page.getByLabel("Email", { exact: true }).fill("viewer@example.test");
  await page.getByLabel("Password", { exact: true }).fill("fixture-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.locator(".evaluation-card")).toHaveCount(11);
  await expect(page.locator(".evaluation-area")).toHaveCount(7);
  for (const record of records)
    await expect(
      page.getByRole("heading", { name: String(record.name), exact: true }),
    ).toBeVisible();
  const human = page.locator(".evaluation-card").filter({
    has: page.getByRole("heading", { name: "HumanEval", exact: true }),
  });
  await expect(human.getByText("Blocked", { exact: true })).toBeVisible();
  await expect(
    human.getByRole("link", { name: "Prepare dataset" }),
  ).toHaveCount(0);
  await expect(
    human.getByText(/verified isolated code-execution/),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "View dataset", exact: true }),
  ).toHaveAttribute("href", "/datasets/saved-arc");
  await page.getByLabel("Search benchmarks", { exact: true }).fill("MMLU");
  await expect(page.locator(".evaluation-card")).toHaveCount(2);
  await page.getByLabel("Search benchmarks", { exact: true }).fill("");
  await page.getByLabel("Filter benchmark readiness").selectOption("blocked");
  await expect(page.locator(".evaluation-card")).toHaveCount(1);
  await page.getByLabel("Filter benchmark readiness").selectOption("all");
  await page.getByRole("button", { name: /Language modeling/ }).click();
  await expect(page.locator(".evaluation-card")).toHaveCount(1);
  await expect(
    page.getByText("word_perplexity,none", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /All areas/ }).click();
  for (const theme of ["light", "dark"]) {
    await page
      .getByRole("combobox", { name: "Appearance", exact: true })
      .selectOption(theme);
    await page.screenshot({
      path: `test-results/expanded-suites/${theme}.png`,
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/expanded-suites/mobile-dark.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(391);
  expect(errors).toEqual([]);
  expect(mutations).toBe(0);
});

for (const [key, minimum] of [
  ["mmlu", 57],
  ["wikitext", 1],
] as const) {
  test(`wizard respects ${key} subject coverage and likelihood settings`, async ({
    page,
  }) => {
    const binding = records.find((item) => item.id === `lm_eval_${key}`)!;
    let writes = 0;
    await page.route("**/api/v1/**", (route) => {
      const request = route.request(),
        path = new URL(request.url()).pathname;
      if (request.method() !== "GET" && !path.includes("/auth/")) writes++;
      if (path.endsWith("/auth/session"))
        return route.fulfill({ status: 401, json: {} });
      let data: unknown = { items: [], has_more: false };
      if (path.endsWith("/auth/session/login"))
        data = { access_token: "fixture" };
      else if (path.endsWith("/auth/me"))
        data = {
          id: "writer",
          email: "writer@example.test",
          role: "evaluator",
        };
      else if (path.endsWith("/preferences"))
        data = {
          default_sample_limit: 20,
          default_timeout_seconds: 3600,
          theme: "system",
        };
      else if (path.endsWith("/framework-benchmarks"))
        data = { items: [binding] };
      else if (path.endsWith("/suites"))
        data = {
          items: [
            {
              id: "suite",
              slug: binding.suite,
              name: binding.name,
              definition: {
                scorer: "lm_eval",
                status: "experimental",
                capabilities: ["text"],
              },
            },
          ],
        };
      else if (path.endsWith("/models/model/versions"))
        data = {
          items: [
            {
              id: "model-version",
              revision: "fixture-revision",
              config: { context_length: 2048, quantization: "fp16" },
            },
          ],
        };
      else if (path.endsWith("/models"))
        data = {
          items: [
            {
              id: "model",
              name: "Fixture model",
              validation_status: "validated",
            },
          ],
        };
      else if (path.endsWith("/datasets/dataset/versions"))
        data = {
          items: [
            {
              id: "dataset-version",
              sample_count: 14042,
              checksum: "fixture-checksum",
            },
          ],
        };
      else if (path.endsWith("/datasets"))
        data = {
          items: [
            {
              id: "dataset",
              name: binding.name,
              source: "framework",
              category: binding.dataset_category,
            },
          ],
        };
      return route.fulfill({ json: data });
    });
    await page.goto("/new");
    await page.getByLabel("Email", { exact: true }).fill("writer@example.test");
    await page.getByLabel("Password", { exact: true }).fill("fixture-password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.locator('.choice input[type="checkbox"]').check();
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page
      .getByRole("combobox", { name: "Dataset version", exact: true })
      .selectOption("dataset-version");
    const count = page.getByRole("spinbutton", {
      name: "Maximum sample count",
      exact: true,
    });
    await expect(count).toHaveAttribute("min", String(minimum));
    await expect(
      page.getByRole("combobox", { name: "Evaluation suite", exact: true }),
    ).toContainText("kaggle verification pending");
    await expect(
      page.getByRole("option", { name: /experimental/ }),
    ).toHaveCount(0);
    if (minimum > 1) {
      await expect(count).toHaveValue(String(minimum));
      await count.fill(String(minimum - 1));
      await expect(
        page.getByRole("button", { name: "Continue", exact: true }),
      ).toBeDisabled();
      await count.fill(String(minimum));
    }
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(
      page.getByRole("spinbutton", {
        name: "Maximum output tokens",
        exact: true,
      }),
    ).toHaveCount(0);
    await expect(
      page.getByText(/This task evaluates likelihoods/),
    ).toBeVisible();
    expect(writes).toBe(0);
  });
}
