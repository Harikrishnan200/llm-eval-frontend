import { expect, test } from "@playwright/test";
test.beforeEach(async ({ context }) => {
  await context.route("**/api/v1/auth/session", (route) =>
    route.fulfill({ status: 401, json: { detail: "No session" } }),
  );
});

test("appearance persists, follows the device and synchronizes across tabs", async ({
  page,
  context,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page
    .getByRole("combobox", { name: "Appearance", exact: true })
    .selectOption("light");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.screenshot({ path: "test-results/appearance/login-light.png" });
  await page.reload();
  await expect(
    page.getByRole("combobox", { name: "Appearance", exact: true }),
  ).toHaveValue("light");
  const second = await context.newPage();
  await second.goto("/");
  await second
    .getByRole("combobox", { name: "Appearance", exact: true })
    .selectOption("dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.screenshot({ path: "test-results/appearance/login-dark.png" });
  await page
    .getByRole("combobox", { name: "Appearance", exact: true })
    .selectOption("system");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await second.close();
});

test("unavailable storage still allows appearance changes", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => {
      throw new Error("Storage disabled");
    };
    Storage.prototype.setItem = () => {
      throw new Error("Storage disabled");
    };
  });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await page
    .getByRole("combobox", { name: "Appearance", exact: true })
    .selectOption("dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("theme applies to the workspace, charts, forms and mobile navigation", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/auth/session"))
      return route.fulfill({ status: 401, json: { detail: "No session" } });
    const data = path.endsWith("/auth/session/login")
      ? { access_token: "test-access" }
      : path.endsWith("/auth/me")
        ? { id: "test", email: "admin@example.test", role: "admin" }
        : path.endsWith("/analytics/overview")
          ? {
              models: 2,
              datasets: 1,
              runs: 1,
              samples: 4,
              run_statuses: { completed: 1 },
              recent_runs: [],
            }
          : path.endsWith("/leaderboard")
            ? {
                groups: [
                  {
                    items: [
                      {
                        model_name: "Test model A",
                        model_version_id: "test-a",
                        value: 0.6,
                      },
                      {
                        model_name: "Test model B",
                        model_version_id: "test-b",
                        value: 0.8,
                      },
                    ],
                  },
                ],
              }
            : path.endsWith("/infrastructure/quota")
              ? {
                  budget_hours: 2,
                  reserved_upper_bound_hours: 2,
                  estimated_remaining_hours: 0,
                  window_days: 7,
                  authoritative_balance: null,
                }
              : path.endsWith("/preferences")
                ? {
                    theme: "system",
                    default_sample_limit: 20,
                    default_timeout_seconds: 3600,
                  }
                : path.endsWith("/users")
                  ? []
                  : { items: [], limit: 50, offset: 0, has_more: false };
    return route.fulfill({ json: data });
  });
  await page.goto("/");
  await page.getByLabel("Email", { exact: true }).fill("admin@example.test");
  await page.getByLabel("Password", { exact: true }).fill("test-only-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("img", { name: "Measured comparison scores" }),
  ).toBeVisible();
  for (const mode of ["light", "dark"]) {
    await page
      .getByRole("combobox", { name: "Appearance", exact: true })
      .selectOption(mode);
    await expect(page.locator("html")).toHaveAttribute("data-theme", mode);
    await expect(page.locator("canvas")).toBeVisible();
    await page.screenshot({
      path: `test-results/appearance/overview-${mode}.png`,
      fullPage: true,
    });
  }
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Settings", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Light", exact: false })
    .filter({ hasText: "bright" })
    .click();
  await expect(
    page.getByRole("combobox", { name: "Appearance", exact: true }),
  ).toHaveValue("light");
  await page.getByRole("button", { name: "Add user", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.screenshot({ path: "test-results/appearance/dialog-light.png" });
  await page.keyboard.press("Escape");
  await page
    .getByRole("combobox", { name: "Appearance", exact: true })
    .selectOption("dark");
  await page.getByRole("button", { name: "Add user", exact: true }).click();
  await page.screenshot({ path: "test-results/appearance/dialog-dark.png" });
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/appearance/mobile-dark.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page.screenshot({
    path: "test-results/appearance/mobile-navigation-dark.png",
  });
  await page.keyboard.press("Escape");
  await page
    .getByRole("combobox", { name: "Appearance", exact: true })
    .selectOption("light");
  await page.screenshot({
    path: "test-results/appearance/mobile-light.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
});

test("invalid saved appearance falls back to system", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("llm-eval.theme", "invalid"),
  );
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(
    page.getByRole("combobox", { name: "Appearance", exact: true }),
  ).toHaveValue("system");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
