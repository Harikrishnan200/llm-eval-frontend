import { test, expect, type Page } from "@playwright/test";
const component = {
  suite: "reasoning",
  dataset_version_id: "dataset-version-1",
  metric: "exact_match",
  weight: 1,
  lower_bound: 0,
  upper_bound: 1,
  higher_is_better: true,
  minimum_samples: 2,
};
const policy = {
  id: "policy-1",
  name: "Measured quality",
  created_at: "2026-12-19T00:00:00Z",
  definition: {
    schema_version: "1.0",
    description: "Explicit test policy",
    category_weights: { reasoning: 1 },
    components: [component],
  },
};
async function setup(page: Page, role: string, initialPolicy: boolean) {
  const policies = initialPolicy ? [policy] : [];
  const writes: { path: string; body: unknown }[] = [];
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/auth/session"))
      return route.fulfill({ status: 401, json: { detail: "No session" } });
    const method = route.request().method();
    if (method === "POST")
      writes.push({ path, body: route.request().postDataJSON() });
    const paged = (items: unknown[]) => ({
      items,
      has_more: false,
      limit: 200,
      offset: 0,
    });
    let data: unknown = paged([]);
    if (path.endsWith("/auth/session/login")) data = { access_token: "test" };
    else if (path.endsWith("/auth/me"))
      data = { id: "user-1", role, email: "test@example.test" };
    else if (path.endsWith("/ranking-policies") && method === "POST") {
      policies.push(policy);
      data = policy;
    } else if (path.endsWith("/ranking-policies")) data = paged(policies);
    else if (path.endsWith("/runs"))
      data = paged([
        { id: "run-1", name: "Completed quality run", status: "completed" },
      ]);
    else if (path.endsWith("/suites"))
      data = paged([
        {
          id: "suite-1",
          name: "Reasoning",
          slug: "reasoning",
          definition: {
            scorer: "exact_match",
            metrics: [
              {
                name: "exact_match",
                unit: "score",
                range: [0, 1],
                higher_is_better: true,
              },
            ],
          },
        },
      ]);
    else if (path.endsWith("/datasets"))
      data = paged([
        {
          id: "dataset-1",
          name: "Quality samples",
          category: "reasoning",
          archived: false,
        },
      ]);
    else if (path.endsWith("/versions"))
      data = paged([{ id: "dataset-version-1", sample_count: 2 }]);
    else if (path.endsWith("/leaderboard")) data = { groups: [] };
    else if (path.endsWith("/rankings"))
      data = {
        algorithm_version: "1.0",
        policy,
        comparison_policy: { version: "2.0" },
        coverage: { required_components: 1, required_suites: ["reasoning"] },
        statistical_significance: "not_assessed",
        groups: [
          {
            compatibility_key: "environment-test",
            items: [
              {
                job_id: "job-1",
                run_id: "run-1",
                model_version_id: "model-1",
                model_name: "Measured model",
                rank: 1,
                weighted_score: 75,
                categories: [
                  {
                    suite: "reasoning",
                    score: 0.75,
                    weight: 1,
                    normalized_weight: 1,
                  },
                ],
                components: [
                  {
                    ...component,
                    raw_value: 0.75,
                    normalized_value: 0.75,
                    sample_count: 2,
                    clipped: false,
                  },
                ],
              },
            ],
          },
        ],
        excluded: [
          {
            job_id: "job-2",
            run_id: "run-1",
            model_version_id: "model-2",
            reason: "Missing required metric coverage",
          },
        ],
      };
    await route.fulfill({ json: data });
  });
  await page.goto("/leaderboard");
  await page.getByLabel("Email", { exact: true }).fill("test@example.test");
  await page.getByLabel("Password", { exact: true }).fill("test-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Weighted rankings", exact: true }),
  ).toBeVisible();
  return writes;
}
test("create an immutable policy with guided metrics and inspect weighted results", async ({
  page,
}) => {
  const writes = await setup(page, "admin", false);
  await page
    .getByRole("button", { name: "Create policy", exact: true })
    .click();
  await page
    .getByLabel("Policy name", { exact: true })
    .fill("Measured quality");
  await page
    .getByRole("combobox", { name: "Suite", exact: true })
    .selectOption("reasoning");
  await page
    .getByRole("combobox", { name: "Dataset version", exact: true })
    .selectOption("dataset-version-1");
  await page
    .getByRole("combobox", { name: "Metric", exact: true })
    .selectOption("exact_match");
  await expect(page.getByLabel("Lower bound", { exact: true })).toHaveValue(
    "0",
  );
  await expect(page.getByLabel("Upper bound", { exact: true })).toHaveValue(
    "1",
  );
  await page.getByLabel("Minimum samples", { exact: true }).fill("2");
  for (const theme of ["light", "dark"]) {
    await page
      .getByRole("combobox", { name: "Appearance", exact: true })
      .selectOption(theme);
    await page.screenshot({
      path: `test-results/rankings/builder-${theme}.png`,
      fullPage: true,
    });
  }
  await page.getByRole("button", { name: "Save policy", exact: true }).click();
  await expect(
    page.getByRole("combobox", { name: "Ranking policy", exact: true }),
  ).toHaveValue("policy-1");
  expect(
    writes.find((write) => write.path.endsWith("/ranking-policies"))?.body,
  ).toMatchObject({
    name: "Measured quality",
    category_weights: { reasoning: 1 },
    components: [component],
  });
  await page.getByLabel("Completed quality run", { exact: false }).check();
  await page
    .getByRole("button", { name: "Compute weighted ranking", exact: true })
    .click();
  await expect(page.getByText("75.00", { exact: true })).toBeVisible();
  await page.getByText(/Inspect raw metrics/).click();
  await expect(
    page.getByRole("cell", { name: "0.7500", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Missing required metric coverage", { exact: true }),
  ).toBeVisible();
  for (const theme of ["light", "dark"]) {
    await page
      .getByRole("combobox", { name: "Appearance", exact: true })
      .selectOption(theme);
    await page.screenshot({
      path: `test-results/rankings/${theme}.png`,
      fullPage: true,
    });
  }
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("ranking-policy-1.json");
});
test("viewers compute existing rankings without policy write controls", async ({
  page,
}) => {
  const writes = await setup(page, "viewer", true);
  await expect(
    page.getByRole("button", { name: "Create policy", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("combobox", { name: "Ranking policy", exact: true })
    .selectOption("policy-1");
  await page.getByLabel("Completed quality run", { exact: false }).check();
  await page
    .getByRole("button", { name: "Compute weighted ranking", exact: true })
    .click();
  await expect(page.getByText("75.00", { exact: true })).toBeVisible();
  expect(
    writes.filter((write) => write.path.endsWith("/ranking-policies")),
  ).toHaveLength(0);
});
