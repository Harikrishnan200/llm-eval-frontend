import { expect, test } from "@playwright/test";
test("login and navigate empty workspace without starting jobs", async ({
  page,
}) => {
  await page.route("**/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/auth/session"))
      return route.fulfill({ status: 401, json: { detail: "No session" } });
    if (path.endsWith("/auth/session/login"))
      return route.fulfill({
        json: { access_token: "test-access" },
      });
    if (path.endsWith("/auth/me"))
      return route.fulfill({
        json: { id: "test", email: "viewer@example.test", role: "viewer" },
      });
    if (path.endsWith("/analytics/overview"))
      return route.fulfill({
        json: {
          models: 0,
          datasets: 0,
          runs: 0,
          samples: 0,
          run_statuses: {},
          recent_runs: [],
        },
      });
    if (path.endsWith("/leaderboard"))
      return route.fulfill({ json: { groups: [] } });
    if (path.endsWith("/infrastructure/quota"))
      return route.fulfill({
        json: {
          budget_hours: 0,
          reserved_upper_bound_hours: 0,
          estimated_remaining_hours: 0,
          window_days: 7,
          authoritative_balance: null,
        },
      });
    return route.fulfill({
      json: { items: [], limit: 50, offset: 0, has_more: false },
    });
  });
  await page.goto("/");
  await page.getByLabel("Email", { exact: true }).fill("viewer@example.test");
  await page.getByLabel("Password", { exact: true }).fill("test-only-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Overview", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Model registry" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Model registry", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("No records yet.")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await expect(
    page
      .getByRole("navigation")
      .getByRole("link", { name: "Datasets", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("navigation")).not.toBeVisible();
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page.getByRole("button", { name: "Close navigation" }).click();
  await expect(page.getByRole("navigation")).not.toBeVisible();
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Settings", exact: true })
    .click();
  await page.getByRole("button", { name: /Dark.*softer/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
