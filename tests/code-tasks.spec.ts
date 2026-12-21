import { test, expect, type Page } from "@playwright/test";
async function setup(page: Page) {
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/auth/session"))
      return route.fulfill({ status: 401, json: { detail: "No session" } });
    let data: unknown = { items: [], limit: 100, offset: 0, has_more: false };
    if (path.endsWith("/auth/session/login"))
      data = { access_token: "fixture" };
    else if (path.endsWith("/auth/me"))
      data = { id: "reader", email: "writer@example.test", role: "viewer" };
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
        limit: 100,
        offset: Number(
          new URL(route.request().url()).searchParams.get("offset") || 0,
        ),
        has_more:
          new URL(route.request().url()).searchParams.get("offset") === "0",
        items: [
          {
            id:
              new URL(route.request().url()).searchParams.get("offset") ===
              "100"
                ? "page-two-report"
                : "execution-1",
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
    page.getByRole("heading", { name: "Datasets", exact: true }),
  ).toBeVisible();
}
test("Historical CPU reports display real response scores and baseline/final case failures", async ({
  page,
}) => {
  await setup(page);
  await page.evaluate(() => {
    history.pushState({}, "", "/runs/code-run");
    dispatchEvent(new PopStateEvent("popstate"));
  });
  await page
    .getByRole("button", { name: "Historical CPU reports", exact: true })
    .click();
  await expect(
    page.getByText("Return value mismatch", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("50.00%", { exact: true })).toBeVisible();
  await expect(
    page.getByText("1 passed / 2 checked", { exact: true }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Next reports", exact: true }).click();
  await expect(page.getByText("Page 2", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Verification page-two", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Next reports", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Previous reports", exact: true })
    .click();
  await expect(page.getByText("Page 1", { exact: true })).toBeVisible();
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
