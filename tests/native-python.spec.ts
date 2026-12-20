import { test, expect } from "@playwright/test";
const protocol = {
  id: "humaneval_python",
  name: "HumanEval Python",
  status: "experimental",
  suite: "humaneval",
  category: "humaneval",
  protocol_version: "1.0",
  split: "test",
  shots: 0,
  framework: {
    name: "EvalPlus",
    version: "0.3.1",
    variant: "humaneval_base_assertions",
  },
  kind: "python_test_harness",
  expected_sample_count: 164,
  comparison_note:
    "This complete-source chat variant is independent of the official completion leaderboard.",
  license: "MIT",
  license_url: "https://github.com/openai/human-eval/blob/master/LICENSE",
  repository_url: "https://github.com/openai/human-eval",
  default_revision: "master",
  description: "Official Python function prompts and test harnesses.",
};
test("native Python protocol cards, official metadata and harness reports use accurate units", async ({
  page,
}) => {
  const writes: string[] = [];
  await page.route("**/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/auth/session"))
      return route.fulfill({ status: 401, json: { detail: "No session" } });
    if (route.request().method() === "POST") writes.push(path);
    let data: unknown = { items: [], limit: 100, offset: 0, has_more: false };
    if (path.endsWith("/auth/session/login"))
      data = { access_token: "fixture" };
    else if (path.endsWith("/auth/me"))
      data = { id: "viewer", email: "viewer@example.test", role: "evaluator" };
    else if (path.endsWith("/benchmark-protocols"))
      data = { items: [protocol] };
    else if (path.endsWith("/datasets/native-python"))
      data = {
        id: "native-python",
        name: "Official Python fixture",
        category: "humaneval",
        source: "benchmark",
        details: { benchmark_protocol: "humaneval_python" },
      };
    else if (path.endsWith("/datasets/native-python/versions"))
      data = { items: [{ id: "version-1", sample_count: 164 }] };
    else if (path.endsWith("/datasets/native-python/samples"))
      data = {
        items: [
          {
            id: "sample-1",
            sample_id: "HumanEval/fixture",
            content: {
              input: "Return complete Python source for this prompt.",
              expected_output: null,
              context: [],
              metadata: {
                benchmark_protocol: "humaneval_python",
                protocol_version: "1.0",
                task_id: "HumanEval/fixture",
                entry_point: "add",
                prompt: 'def add(a, b):\n    """Return the sum."""',
                test_harness:
                  "def check(candidate):\n    assert candidate(2, 3) == 5",
                canonical_solution: "hidden-reference-fixture",
              },
            },
          },
        ],
      };
    else if (path.endsWith("/runs/native-run"))
      data = {
        id: "native-run",
        name: "Native harness run",
        status: "completed",
        config: {
          models: [],
          generation: {},
          execution: {},
          quality_thresholds: {},
        },
      };
    else if (path.endsWith("/code-executions"))
      data = {
        items: [
          {
            id: "native-execution",
            job_id: "job",
            sample_result_id: "result",
            status: "completed",
            error: null,
            created_at: "2026-12-20T00:00:00Z",
            started_at: null,
            report: {
              kind: "python_test_harness",
              benchmark_protocol: "humaneval_python",
              framework: protocol.framework,
              scores: { score: 1, pass_at_1: 1 },
              cases: [
                {
                  case_index: 0,
                  kind: "harness",
                  passed: true,
                  duration_ms: 100,
                },
              ],
            },
          },
        ],
        limit: 100,
        offset: 0,
        has_more: false,
      };
    return route.fulfill({ json: data });
  });
  await page.goto("/datasets");
  await page.getByLabel("Email", { exact: true }).fill("viewer@example.test");
  await page.getByLabel("Password", { exact: true }).fill("test-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const card = page.locator("article").filter({
    has: page.getByRole("heading", { name: "HumanEval Python", exact: true }),
  });
  await expect(
    card.getByText("Python test harness", { exact: true }),
  ).toBeVisible();
  await expect(
    card.getByLabel("Evaluation framework", { exact: true }),
  ).toContainText("EvalPlus");
  await expect(
    card.getByLabel("Evaluation framework", { exact: true }),
  ).toContainText("0.3.1");
  await expect(
    card.getByLabel("Evaluation framework", { exact: true }),
  ).toContainText("humaneval_base_assertions");
  await expect(
    card.getByText("164 expected source tasks", { exact: true }),
  ).toBeVisible();
  await expect(
    card.getByText(protocol.comparison_note, { exact: true }),
  ).toBeVisible();
  await expect(card).not.toContainText("five-shot");
  await page
    .getByRole("button", { name: "Import HumanEval Python", exact: true })
    .click();
  await expect(page.getByLabel("Dataset name", { exact: true })).toHaveValue(
    "HumanEval Python",
  );
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  await page.evaluate(() => {
    history.pushState({}, "", "/datasets/native-python");
    dispatchEvent(new PopStateEvent("popstate"));
  });
  await page
    .getByText("Python benchmark | HumanEval/fixture", { exact: true })
    .click();
  await page.getByText("Test harness source", { exact: true }).click();
  await expect(page.getByText(/assert candidate/)).toBeVisible();
  await expect(
    page.getByText("hidden-reference-fixture", { exact: true }),
  ).toHaveCount(0);
  for (const theme of ["light", "dark"]) {
    await page
      .getByRole("combobox", { name: "Appearance", exact: true })
      .selectOption(theme);
    await page.screenshot({
      path: `test-results/native-python/preview-${theme}.png`,
      fullPage: true,
    });
  }
  await page.evaluate(() => {
    history.pushState({}, "", "/runs/native-run");
    dispatchEvent(new PopStateEvent("popstate"));
  });
  await page
    .getByRole("button", { name: "CPU code verification", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Task harness outcomes",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByText("1 passed / 1 task harness checked", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("columnheader", { name: "Task outcome", exact: true }),
  ).toBeVisible();
  await expect(
    page
      .locator(".code-report")
      .getByLabel("Evaluation framework", { exact: true }),
  ).toContainText("EvalPlus");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/native-python/report-mobile.png",
    fullPage: true,
  });
  expect(writes).toEqual(["/api/v1/auth/session/login"]);
});
