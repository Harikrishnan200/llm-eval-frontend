import { test, expect, type Page } from "@playwright/test";
const protocol = {
  id: "gsm8k_zero_shot",
  name: "GSM8K zero-shot",
  status: "experimental",
  suite: "gsm8k",
  category: "reasoning",
  protocol_version: "1.0",
  split: "test",
  shots: 0,
  license: "MIT",
  license_url:
    "https://github.com/openai/grade-school-math/blob/master/LICENSE",
  repository_url: "https://github.com/openai/grade-school-math",
  default_revision: "master",
  kind: "reference_answer",
  comparison_note:
    "This is a zero-shot protocol. Its results are not directly comparable with five-shot benchmark or harness scores.",
  description: "Official GSM8K test data with a native zero-shot protocol.",
};
async function setup(page: Page, role: string) {
  const imports: unknown[] = [];
  let fail = true;
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/auth/session"))
      return route.fulfill({ status: 401, json: { detail: "No session" } });
    let data: unknown = { items: [], limit: 50, offset: 0, has_more: false };
    if (path.endsWith("/auth/session/login")) data = { access_token: "test" };
    else if (path.endsWith("/auth/me"))
      data = { id: "user", email: "test@example.test", role };
    else if (path.endsWith("/benchmark-protocols"))
      data = { items: [protocol] };
    else if (path.endsWith("/datasets/import/benchmark")) {
      imports.push(route.request().postDataJSON());
      if (fail) {
        fail = false;
        return route.fulfill({
          status: 503,
          json: {
            error: { message: "Dataset source temporarily unavailable" },
          },
        });
      }
      data = {
        dataset: { id: "imported-1", name: "My GSM8K test", category: "gsm8k" },
        version: {
          id: "version-1",
          dataset_id: "imported-1",
          sample_count: 1319,
        },
      };
    }
    return route.fulfill({ json: data });
  });
  await page.goto("/datasets");
  await page.getByLabel("Email", { exact: true }).fill("test@example.test");
  await page.getByLabel("Password", { exact: true }).fill("test-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", {
      name: "Native benchmark datasets",
      exact: true,
    }),
  ).toBeVisible();
  return imports;
}
test("native benchmark import requires license consent and shows immutable version", async ({
  page,
}) => {
  const imports = await setup(page, "evaluator");
  await expect(
    page.getByText(/not directly comparable with five-shot/),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Import GSM8K zero-shot", exact: true })
    .click();
  const consent = page.getByRole("checkbox", {
    name: "I have reviewed and accept the MIT dataset license",
    exact: true,
  });
  await expect(consent).not.toBeChecked();
  await expect(
    page.getByRole("link", {
      name: "Read the canonical MIT license",
      exact: false,
    }),
  ).toHaveAttribute("href", protocol.license_url);
  await expect(
    page.getByRole("button", { name: "Confirm benchmark import", exact: true }),
  ).toBeDisabled();
  await page.getByLabel("Dataset name", { exact: true }).fill("My GSM8K test");
  await expect(page.getByLabel("Source revision", { exact: true })).toHaveValue(
    "master",
  );
  for (const theme of ["light", "dark"]) {
    await page
      .getByRole("combobox", { name: "Appearance", exact: true })
      .selectOption(theme);
    await page.screenshot({
      path: `test-results/benchmark-import/${theme}.png`,
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/benchmark-import/mobile-dark.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  expect(imports).toHaveLength(0);
  await consent.check();
  await page
    .getByRole("button", { name: "Confirm benchmark import", exact: true })
    .click();
  await expect(page.getByRole("alert")).toHaveText(
    "Dataset source temporarily unavailable",
  );
  await page
    .getByRole("button", { name: "Confirm benchmark import", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Benchmark dataset imported",
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.getByText(/1,319 samples/)).toBeVisible();
  await expect(
    page.getByRole("link", { name: "View imported dataset", exact: true }),
  ).toHaveAttribute("href", "/datasets/imported-1");
  expect(imports).toEqual([
    {
      name: "My GSM8K test",
      protocol: "gsm8k_zero_shot",
      revision: "master",
      license_accepted: true,
    },
    {
      name: "My GSM8K test",
      protocol: "gsm8k_zero_shot",
      revision: "master",
      license_accepted: true,
    },
  ]);
});
test("viewer can read benchmark protocols without import actions", async ({
  page,
}) => {
  const imports = await setup(page, "viewer");
  await expect(
    page.getByRole("heading", { name: "GSM8K zero-shot", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Import GSM8K zero-shot", exact: true }),
  ).toHaveCount(0);
  expect(imports).toHaveLength(0);
});
