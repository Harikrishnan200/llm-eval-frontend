import { test, expect, type Page } from "@playwright/test";
async function setup(page: Page, ambiguous = false) {
  const writes: { path: string; body: unknown }[] = [];
  let stored: Record<string, unknown> | null = null;
  const list = (items: unknown[]) => ({
    items,
    limit: 200,
    offset: 0,
    has_more: false,
  });
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/auth/session"))
      return route.fulfill({ status: 401, json: { detail: "No session" } });
    let data: unknown = list([]);
    if (path.endsWith("/auth/session/login"))
      data = { access_token: "fixture" };
    else if (path.endsWith("/auth/me"))
      data = { id: "writer", email: "writer@example.test", role: "evaluator" };
    else if (path.endsWith("/suites"))
      data = list([
        {
          id: "coding",
          slug: "coding",
          name: "Coding",
          definition: {
            scorer: "coding",
            status: "requires_additional_configuration",
          },
        },
        {
          id: "agentic",
          slug: "agentic_coding",
          name: "Agent coding",
          definition: { scorer: "agentic_coding", status: "experimental" },
        },
      ]);
    else if (path.endsWith("/infrastructure/status"))
      data = {
        code_executor: { ready: true, profile: { runtime: "isolated" } },
      };
    else if (
      path.endsWith("/datasets") &&
      route.request().method() === "POST"
    ) {
      writes.push({ path, body: route.request().postDataJSON() });
      data = { id: "code-dataset", ...route.request().postDataJSON() };
    } else if (
      path.endsWith("/code-dataset/samples") &&
      route.request().method() === "POST"
    ) {
      const body = route.request().postDataJSON();
      writes.push({ path, body });
      stored = body.samples[0];
      if (ambiguous) return route.abort("failed");
      data = { id: "code-version", sample_count: 1 };
    } else if (path.endsWith("/code-dataset/versions"))
      data = list(stored ? [{ id: "code-version", sample_count: 1 }] : []);
    else if (path.endsWith("/code-dataset/samples"))
      data = list(
        stored
          ? [{ id: "stored", sample_id: stored.sample_id, content: stored }]
          : [],
      );
    else if (path.endsWith("/runs/code-run"))
      data = {
        id: "code-run",
        name: "Code evaluation",
        status: "evaluating_code",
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
            id: "execution-1",
            job_id: "job-1",
            sample_result_id: "sample-1",
            status: "completed",
            created_at: "2026-12-20T00:00:00Z",
            started_at: "2026-12-20T00:00:01Z",
            error: null,
            report: {
              scores: {
                score: 0.5,
                acceptance_pass_rate: 1,
                regression_pass_rate: 0,
              },
              cases: [
                {
                  case_index: 0,
                  kind: "acceptance",
                  passed: true,
                  reason: null,
                  duration_ms: 2,
                },
                {
                  case_index: 1,
                  kind: "regression",
                  passed: false,
                  reason: "Return value mismatch",
                  duration_ms: 3,
                },
              ],
              baseline_cases: [
                {
                  case_index: 1,
                  kind: "regression",
                  passed: true,
                  duration_ms: 1,
                },
              ],
              agent_steps: 2,
              agent_finished: true,
              profile: { network: "disabled" },
            },
          },
        ],
      };
    return route.fulfill({ json: data });
  });
  await page.goto("/datasets");
  await page.getByLabel("Email", { exact: true }).fill("writer@example.test");
  await page.getByLabel("Password", { exact: true }).fill("test-only-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Custom code tasks", exact: true }),
  ).toBeVisible();
  return writes;
}
async function fillTask(page: Page) {
  await page
    .getByLabel("Code dataset name", { exact: true })
    .fill("Function task");
  await page.getByLabel("Sample ID", { exact: true }).fill("sum-1");
  await page
    .getByRole("textbox", { name: "Task instruction", exact: true })
    .fill("Implement add(a, b) and return their sum.");
  await page.getByLabel("Function entry point", { exact: true }).fill("add");
  await page
    .getByRole("textbox", { name: "Positional arguments JSON", exact: true })
    .first()
    .fill("[1,2]");
  await page
    .getByRole("textbox", { name: "Expected return JSON", exact: true })
    .first()
    .fill("3");
}
test("function task reconciles a lost version-save response without duplicating the dataset", async ({
  page,
}) => {
  const writes = await setup(page, true);
  await page
    .getByRole("button", { name: "Python function task", exact: true })
    .click();
  await fillTask(page);
  await page
    .getByRole("button", { name: "Save code task dataset", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Code task saved", exact: true }),
  ).toBeVisible();
  expect(writes.filter((item) => item.path.endsWith("/datasets"))).toHaveLength(
    1,
  );
  expect(writes.filter((item) => item.path.endsWith("/samples"))).toHaveLength(
    1,
  );
  expect(writes[0].body).toMatchObject({ sensitive: true, category: "coding" });
  await expect(
    page.getByRole("link", { name: "View code task dataset", exact: true }),
  ).toHaveAttribute("href", "/datasets/code-dataset");
});
test("repository agent task captures bounded files and acceptance/regression cases", async ({
  page,
}) => {
  const writes = await setup(page);
  await page
    .getByRole("button", { name: "Repository agent task", exact: true })
    .click();
  await fillTask(page);
  await page.getByLabel("Entry module", { exact: true }).fill("app");
  await page
    .getByRole("button", { name: "Add test case", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Expected return JSON", exact: true })
    .nth(1)
    .fill("0");
  await page
    .getByRole("combobox", { name: "Test purpose", exact: true })
    .nth(1)
    .selectOption("regression");
  await page
    .getByRole("button", { name: "Add repository file", exact: true })
    .click();
  await page.getByLabel("Relative file path", { exact: true }).fill("app.py");
  await page
    .getByRole("textbox", { name: "File source", exact: true })
    .fill("def add(a, b):\n    return a - b\n");
  for (const theme of ["light", "dark"]) {
    await page
      .getByRole("combobox", { name: "Appearance", exact: true })
      .selectOption(theme);
    await page.screenshot({
      path: `test-results/code-tasks/agent-${theme}.png`,
      fullPage: true,
    });
  }
  await page
    .getByRole("button", { name: "Save code task dataset", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Code task saved", exact: true }),
  ).toBeVisible();
  expect(writes[1].body).toMatchObject({
    samples: [
      {
        category: "agentic_coding",
        metadata: {
          entry_module: "app",
          max_agent_steps: 3,
          test_cases: [{ kind: "acceptance" }, { kind: "regression" }],
        },
      },
    ],
  });
});
test("CPU reports display real response scores and baseline/final case failures", async ({
  page,
}) => {
  await setup(page);
  await page.evaluate(() => {
    history.pushState({}, "", "/runs/code-run");
    dispatchEvent(new PopStateEvent("popstate"));
  });
  await page
    .getByRole("button", { name: "CPU code verification", exact: true })
    .click();
  await expect(
    page.getByText("Return value mismatch", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("50.00%", { exact: true })).toBeVisible();
  await expect(
    page.getByText("1 passed / 2 checked", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Agent steps:", { exact: false })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/code-tasks/reports-mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
});
