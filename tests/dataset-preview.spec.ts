import { test, expect } from "@playwright/test";
test("sample preview reaches page two and resets atomically for selected or created versions", async ({
  page,
}) => {
  const reads: { version: string; offset: number }[] = [];
  await page.route("**/api/v1/**", (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      path = url.pathname;
    let data: unknown = { items: [], limit: 50, offset: 0, has_more: false };
    if (path.endsWith("/auth/session"))
      return route.fulfill({ status: 401, json: { detail: "No session" } });
    if (path.endsWith("/auth/session/login"))
      data = { access_token: "fixture" };
    else if (path.endsWith("/auth/me"))
      data = { id: "writer", email: "writer@example.test", role: "evaluator" };
    else if (path.endsWith("/datasets/paged-fixture"))
      data = {
        id: "paged-fixture",
        name: "Paged reference data",
        source: "custom",
        category: "reasoning",
        details: {},
      };
    else if (path.endsWith("/paged-fixture/versions"))
      data = {
        items: [
          { id: "latest-aaaa", sample_count: 100 },
          { id: "older-bbbb", sample_count: 100 },
        ],
        limit: 50,
        offset: 0,
        has_more: false,
      };
    else if (
      path.endsWith("/paged-fixture/samples") &&
      request.method() === "POST"
    )
      data = { id: "created-cccc", sample_count: 1 };
    else if (path.endsWith("/paged-fixture/samples")) {
      const version = url.searchParams.get("version_id") || "latest-aaaa",
        offset = Number(url.searchParams.get("offset"));
      reads.push({ version, offset });
      data = {
        items: [
          {
            id: `${version}-${offset}`,
            sample_id: `${version}-sample-${offset + 1}`,
            content: {
              input: `Actual fixture page ${offset === 0 ? 1 : 2}`,
              expected_output: 0,
              context: [],
            },
          },
        ],
        limit: 50,
        offset,
        has_more: offset === 0 && version !== "created-cccc",
      };
    }
    return route.fulfill({ json: data });
  });
  await page.goto("/datasets/paged-fixture");
  await page.getByLabel("Email", { exact: true }).fill("writer@example.test");
  await page.getByLabel("Password", { exact: true }).fill("fixture-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const pagination = page.getByRole("group", {
    name: "Sample preview pagination",
    exact: true,
  });
  await expect(
    page.getByRole("cell", { name: "latest-aaaa-sample-1", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Next samples", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "latest-aaaa-sample-51", exact: true }),
  ).toBeVisible();
  await expect(pagination.getByText("Page 2", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Next samples", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "older-bb", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "older-bbbb-sample-1", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Previous samples", exact: true }),
  ).toBeDisabled();
  expect(reads).not.toContainEqual({ version: "older-bbbb", offset: 50 });
  await page.getByRole("button", { name: "Next samples", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "older-bbbb-sample-51", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Add samples as JSON", exact: true })
    .click();
  await page
    .getByRole("textbox", {
      name: "Normalized samples JSON array",
      exact: false,
    })
    .fill('[{"sample_id":"new","input":"test","expected_output":0}]');
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("cell", { name: "created-cccc-sample-1", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Previous samples", exact: true }),
  ).toBeDisabled();
  expect(reads).not.toContainEqual({ version: "created-cccc", offset: 50 });
});
