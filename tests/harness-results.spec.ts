import { test, expect } from "@playwright/test";
test("Harness likelihood results preserve official metrics and missing generation measurements", async ({
  page,
}) => {
  const writes: string[] = [];
  await page.route("**/api/v1/**", (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    if (path.endsWith("/auth/session"))
      return route.fulfill({ status: 401, json: { detail: "No session" } });
    if (request.method() !== "GET") writes.push(path);
    let data: unknown = { items: [], limit: 50, offset: 0, has_more: false };
    if (path.endsWith("/auth/session/login"))
      data = { access_token: "fixture" };
    else if (path.endsWith("/auth/me"))
      data = { id: "reader", email: "reader@example.test", role: "viewer" };
    else if (path.endsWith("/runs/harness-run"))
      data = {
        id: "harness-run",
        name: "Harness ARC Easy history",
        status: "completed",
        config: {
          models: [],
          generation: null,
          execution: { framework: "lm_eval" },
          quality_thresholds: {},
        },
      };
    else if (path.endsWith("/results"))
      data = {
        items: [
          {
            id: "sample",
            sample_id: "arc-1",
            content: {
              input: "Question fixture",
              response: null,
              output_kind: "multiple_choice",
              generation: null,
              framework_output: {
                resps: [
                  [-3.5, false],
                  [-1.2, false],
                ],
              },
              scores: { "acc,none": 1, "acc_norm,none": 0 },
              error: null,
            },
          },
        ],
      };
    else if (path.endsWith("/performance"))
      data = {
        items: [
          {
            job_id: "job",
            model_version_id: "model-version",
            successful_samples: 1,
            expected_samples: 1,
            latency_ms: {
              count: 0,
              mean: null,
              peak: null,
              p50: null,
              p95: null,
              p99: null,
            },
            tokens: {
              input: null,
              output: null,
              output_tokens_per_inference_second: null,
            },
            telemetry: { row_count: 0, gpus: [] },
          },
        ],
      };
    return route.fulfill({ json: data });
  });
  await page.goto("/runs/harness-run");
  await page.getByLabel("Email", { exact: true }).fill("reader@example.test");
  await page.getByLabel("Password", { exact: true }).fill("test-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", {
      name: "Harness ARC Easy history",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Individual samples", exact: true })
    .click();
  await expect(
    page.getByRole("columnheader", { name: "Recorded output", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Likelihood evaluation", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("No generated text recorded", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("cell", {
      name: '{"acc,none":1,"acc_norm,none":0}',
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Inspect", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText('"framework_output"');
  await expect(page.getByRole("dialog")).toContainText("-3.5");
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Hardware performance", exact: true })
    .click();
  for (const label of [
    "Mean latency (ms)",
    "Output tokens",
    "Output tokens per inference second",
  ]) {
    await expect(
      page
        .getByText(label, { exact: true })
        .locator("..")
        .getByText("Not available", { exact: true }),
    ).toBeVisible();
  }
  await expect(
    page
      .getByText("Telemetry records", { exact: true })
      .locator("..")
      .getByText("0", { exact: true }),
  ).toBeVisible();
  expect(writes).toEqual(["/api/v1/auth/session/login"]);
});

test("historical runs expose exports while only current Harness runs expose retry or cancel", async ({
  page,
}) => {
  const writes: string[] = [];
  await page.route("**/api/v1/**", (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    if (path.endsWith("/auth/session"))
      return route.fulfill({ status: 401, json: { detail: "No session" } });
    if (request.method() !== "GET") writes.push(path);
    let data: unknown = { items: [], limit: 50, offset: 0, has_more: false };
    if (path.endsWith("/auth/session/login"))
      data = { access_token: "fixture" };
    else if (path.endsWith("/auth/me"))
      data = { id: "writer", email: "writer@example.test", role: "evaluator" };
    else if (path.includes("/runs/")) {
      const id = path.split("/").at(-1)!;
      data = {
        id,
        name: id,
        status: id.endsWith("running")
          ? "running"
          : id.endsWith("completed")
            ? "completed"
            : "failed",
        config: {
          models: [],
          generation: {},
          execution: {},
          quality_thresholds: {},
          runner_version: id.startsWith("current") ? "0.3.0" : "0.2.0",
        },
      };
    }
    return route.fulfill({ json: data });
  });
  await page.goto("/runs/legacy-failed");
  await page.getByLabel("Email", { exact: true }).fill("writer@example.test");
  await page.getByLabel("Password", { exact: true }).fill("test-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "legacy-failed", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Export JSON", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Retry as new run", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Cancel", exact: true }),
  ).toHaveCount(0);
  for (const [id, retry, cancel] of [
    ["current-failed", 1, 0],
    ["current-running", 0, 1],
    ["current-completed", 0, 0],
  ] as const) {
    await page.evaluate((id) => {
      history.pushState({}, "", "/runs/" + id);
      dispatchEvent(new PopStateEvent("popstate"));
    }, id);
    await expect(
      page.getByRole("heading", { name: id, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Retry as new run", exact: true }),
    ).toHaveCount(retry);
    await expect(
      page.getByRole("button", { name: "Cancel", exact: true }),
    ).toHaveCount(cancel);
  }
  expect(writes).toEqual(["/api/v1/auth/session/login"]);
});
