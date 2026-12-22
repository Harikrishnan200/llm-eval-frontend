import { expect, test, type Page } from "@playwright/test";

async function workspace(page: Page) {
  const writes: {
    path: string;
    body: Record<string, unknown>;
    key?: string;
  }[] = [];
  const reads: number[] = [];
  const config = {
    runner_version: "0.4.0",
    models: [{ name: "Fixture model", version_id: "baseline-version" }],
    generation: { seed: 42 },
    execution: { runtime_snapshot: { sha256: "retained-fixture" } },
    quality_thresholds: {},
  };
  await page.route("**/api/v1/**", (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      path = url.pathname;
    if (path.endsWith("/auth/session"))
      return route.fulfill({ status: 401, json: { detail: "No session" } });
    if (request.method() === "POST" && !path.includes("/auth/"))
      writes.push({
        path,
        body: request.postDataJSON(),
        key: request.headers()["idempotency-key"],
      });
    let data: unknown = { items: [], limit: 50, offset: 0, has_more: false };
    if (path.endsWith("/auth/session/login"))
      data = { access_token: "fixture" };
    else if (path.endsWith("/auth/me"))
      data = {
        id: "evaluator",
        role: "evaluator",
        email: "evaluator@example.test",
      };
    else if (/\/runs\/(baseline|candidate)$/.test(path))
      data = {
        id: path.endsWith("baseline") ? "baseline" : "candidate",
        name: "Reproducible run",
        status: "completed",
        config,
        quality_gate: { passed: false },
      };
    else if (path.endsWith("/reproduce"))
      data = { id: "candidate", name: "Candidate", config, status: "queued" };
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
    else if (path.endsWith("/models/model/versions"))
      data = {
        items: [
          {
            id: "baseline-version",
            model_id: "model",
            revision: "a".repeat(40),
            config: { validation_status: "validated" },
          },
          {
            id: "candidate-version",
            model_id: "model",
            revision: "b".repeat(40),
            config: { validation_status: "validated" },
          },
        ],
      };
    else if (path.endsWith("/metrics"))
      data = {
        items: [
          {
            id: "metric",
            suite: "lm_eval_arc_easy",
            dataset_version: "dataset",
            metric: "acc,none",
            value: 0.8,
          },
        ],
      };
    else if (path.endsWith("/quality-policies") && request.method() === "POST")
      data = { id: "new-policy" };
    else if (path.endsWith("/regression"))
      data = {
        baseline_run_id: "baseline",
        comparable: true,
        note: "Observed changes; statistical significance is not assessed.",
        quality_gate: { passed: false },
        items: [
          {
            job_id: "candidate-job",
            comparable: true,
            metrics: [
              {
                suite: "lm_eval_arc_easy",
                metric: "acc,none",
                baseline_value: 0.8,
                candidate_value: 0.7,
                delta: -0.1,
                absolute_regression: 0.1,
                higher_is_better: true,
                threshold: { operator: "max", value: 0.05 },
                passed: false,
              },
            ],
          },
        ],
      };
    else if (path.endsWith("/results")) {
      const offset = Number(url.searchParams.get("offset") || 0);
      reads.push(offset);
      data = {
        items: [
          {
            id: `row-${offset}`,
            sample_id: `sample-${offset + 1}`,
            content: {
              input: `Prompt ${offset + 1}`,
              expected_output: "answer",
              response: null,
              output_kind: "multiple_choice",
              scores: { "acc,none": 1 },
              error: null,
            },
          },
        ],
        limit: 50,
        offset,
        has_more: offset === 0,
      };
    }
    return route.fulfill({ json: data });
  });
  await page.goto("/runs/baseline");
  await page
    .getByLabel("Email", { exact: true })
    .fill("evaluator@example.test");
  await page.getByLabel("Password", { exact: true }).fill("fixture-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Reproducible run", exact: true }),
  ).toBeVisible();
  return { writes, reads };
}

test("completed evaluation can be reproduced with explicit acceptance and an idempotency key", async ({
  page,
}) => {
  const { writes } = await workspace(page);
  await page.getByRole("button", { name: "Reproduce", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("button", { name: "Start reproduced evaluation" }),
  ).toBeDisabled();
  await dialog.getByLabel("Reproduction run name").fill("Exact replay");
  await dialog.getByRole("checkbox").check();
  await dialog
    .getByRole("button", { name: "Start reproduced evaluation" })
    .click();
  await expect(page).toHaveURL(/\/runs\/candidate$/);
  expect(writes).toHaveLength(1);
  expect(writes[0].body).toEqual({
    name: "Exact replay",
    data_policy_accepted: true,
  });
  expect(writes[0].key).toBeTruthy();
});

test("guided model revision regression creates thresholds and displays pass or fail", async ({
  page,
}) => {
  const { writes } = await workspace(page);
  await page
    .getByRole("button", { name: "Compare new version", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("checkbox", { name: /bbbbbbbbbbbb/ }).check();
  await dialog.getByLabel("Maximum deterioration acc,none").fill("0.05");
  await dialog
    .getByRole("checkbox", { name: /I accept private Kaggle/ })
    .check();
  await dialog
    .getByRole("button", { name: "Start regression evaluation" })
    .click();
  await expect(page).toHaveURL(/\/runs\/candidate$/);
  expect(writes[0].body.thresholds).toEqual({
    "regression.lm_eval_arc_easy.dataset.acc,none": {
      operator: "max",
      value: 0.05,
    },
  });
  expect(writes[1].body.candidate_model_version_ids).toEqual([
    "candidate-version",
  ]);
  expect(writes[1].body.quality_policy_id).toBe("new-policy");
  await page.getByRole("button", { name: "Regression", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "-0.100000", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "failed", exact: true }),
  ).toBeVisible();
});

test("run results and explorer can browse beyond the first fifty samples", async ({
  page,
}) => {
  const { reads, writes } = await workspace(page);
  await page
    .getByRole("button", { name: "Individual samples", exact: true })
    .click();
  await expect(
    page.getByRole("cell", { name: "sample-1", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "sample-51", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Previous", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "sample-1", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Result explorer" })
    .click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "sample-51", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Filter by run ID").fill("baseline");
  await expect(
    page.getByRole("cell", { name: "sample-1", exact: true }),
  ).toBeVisible();
  expect(reads).toContain(50);
  expect(writes).toHaveLength(0);
});
