import { test, expect, type BrowserContext } from "@playwright/test";
async function sessionFixture(context: BrowserContext) {
  let valid = false,
    version = 0,
    minimum = 0,
    restores = 0,
    active = 0,
    maxActive = 0,
    unavailable = false;
  let logoutFailure = false;
  const headers = () => ({
    "set-cookie": `fixture_session=${version}; HttpOnly; SameSite=Strict; Path=/api/v1/auth/session`,
  });
  await context.route("**/api/v1/**", async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    if (path.endsWith("/auth/session/login")) {
      valid = true;
      version++;
      minimum = version;
      return route.fulfill({
        headers: headers(),
        json: { access_token: `access-${version}` },
      });
    }
    if (path.endsWith("/auth/session/logout")) {
      if (logoutFailure)
        return route.fulfill({
          status: 503,
          json: { detail: "Temporary logout failure" },
        });
      valid = false;
      return route.fulfill({
        status: 204,
        headers: {
          "set-cookie":
            "fixture_session=; Max-Age=0; HttpOnly; SameSite=Strict; Path=/api/v1/auth/session",
        },
      });
    }
    if (path.endsWith("/auth/session")) {
      restores++;
      if (unavailable)
        return route.fulfill({
          status: 503,
          json: { detail: "Temporary outage" },
        });
      if (
        !valid ||
        !(request.headers().cookie || "").includes(`fixture_session=${version}`)
      )
        return route.fulfill({ status: 401, json: { detail: "No session" } });
      active++;
      maxActive = Math.max(active, maxActive);
      await new Promise((resolve) => setTimeout(resolve, 40));
      version++;
      minimum = version;
      active--;
      return route.fulfill({
        headers: headers(),
        json: { access_token: `access-${version}` },
      });
    }
    if (path.endsWith("/auth/me"))
      return route.fulfill({
        json: { id: "viewer-1", email: "viewer@example.test", role: "viewer" },
      });
    if (path.endsWith("/datasets")) {
      const access = Number(
        (request.headers().authorization || "").split("access-")[1],
      );
      if (access < minimum)
        return route.fulfill({
          status: 401,
          json: { detail: "Expired access" },
        });
    }
    return route.fulfill({
      json: { items: [], limit: 50, offset: 0, has_more: false },
    });
  });
  return {
    counts: () => ({ restores, maxActive }),
    expireAccess: () => {
      minimum = version + 1;
    },
    setUnavailable: (value: boolean) => {
      unavailable = value;
    },
    setLogoutFailure: (value: boolean) => {
      logoutFailure = value;
    },
    expireSession: () => {
      valid = false;
    },
  };
}
test("reload restores deep route once, refreshes access and signs out across tabs", async ({
  page,
  context,
}) => {
  const fixture = await sessionFixture(context);
  await page.goto("/settings?section=appearance#account");
  await page.getByLabel("Email", { exact: true }).fill("viewer@example.test");
  await page.getByLabel("Password", { exact: true }).fill("fixture-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Settings", exact: true }),
  ).toBeVisible();
  const count = fixture.counts().restores;
  await page.addInitScript(() => {
    (window as unknown as { loginFlash: boolean }).loginFlash = false;
    new MutationObserver(() => {
      if (
        document.querySelector("h1")?.textContent ===
        "Welcome to your workspace"
      )
        (window as unknown as { loginFlash: boolean }).loginFlash = true;
    }).observe(document, { childList: true, subtree: true });
  });
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Settings", exact: true }),
  ).toBeVisible();
  expect(page.url()).toContain("/settings?section=appearance#account");
  expect(fixture.counts().restores).toBe(count + 1);
  expect(
    await page.evaluate(
      () => (window as unknown as { loginFlash: boolean }).loginFlash,
    ),
  ).toBe(false);
  expect(
    await page.evaluate(() => JSON.stringify({ ...localStorage })),
  ).not.toMatch(/access_token|refresh_token|fixture-password/);
  fixture.expireAccess();
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Datasets", exact: true })
    .click();
  await expect(
    page.getByText("No records yet.", { exact: true }),
  ).toBeVisible();
  expect(fixture.counts().restores).toBe(count + 2);
  const [second, third] = await Promise.all([
    context.newPage(),
    context.newPage(),
  ]);
  await Promise.all([second.goto("/settings"), third.goto("/settings")]);
  await expect(
    second.getByRole("heading", { name: "Settings", exact: true }),
  ).toBeVisible();
  await expect(
    third.getByRole("heading", { name: "Settings", exact: true }),
  ).toBeVisible();
  expect(fixture.counts().maxActive).toBe(1);
  await second.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("heading", {
      name: "Welcome to your workspace",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    third.getByRole("heading", {
      name: "Welcome to your workspace",
      exact: true,
    }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await second.close();
  await third.close();
});
test("temporary session failure offers retry and expired cookie returns sign-in", async ({
  page,
  context,
}) => {
  const fixture = await sessionFixture(context);
  fixture.setUnavailable(true);
  await page.goto("/settings");
  await expect(
    page.getByRole("button", {
      name: "Retry session restoration",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toHaveCount(0);
  fixture.setUnavailable(false);
  await page
    .getByRole("button", { name: "Retry session restoration", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
});

test("unconfirmed logout stays blocked across reload until server revocation succeeds", async ({
  page,
  context,
}) => {
  const fixture = await sessionFixture(context);
  await page.goto("/settings");
  await page.getByLabel("Email", { exact: true }).fill("viewer@example.test");
  await page.getByLabel("Password", { exact: true }).fill("fixture-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Settings", exact: true }),
  ).toBeVisible();
  fixture.setLogoutFailure(true);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Retry sign out", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Retry sign out", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Retry sign out", exact: true }),
  ).toBeVisible();
  const before = fixture.counts().restores;
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Retry sign out", exact: true }),
  ).toBeVisible();
  expect(fixture.counts().restores).toBe(before);
  fixture.setLogoutFailure(false);
  await page
    .getByRole("button", { name: "Retry sign out", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
});
