// Explicit, read-only UI smoke. Credentials are read locally and never logged.
import fs from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";
import { chromium } from "@playwright/test";
const origin = process.env.UI_URL || "http://127.0.0.1:5173";
const theme = process.env.UI_THEME;
if (theme && !["light", "dark", "system"].includes(theme))
  throw new Error("UI_THEME must be light, dark or system");
const screenshotDir = theme
  ? `test-results/live/${theme}`
  : "test-results/live";
if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname))
  throw new Error("Live smoke credentials are restricted to loopback hosts");
const env = parseEnv(
  fs.readFileSync(path.resolve("../llm-eval-backend/.env"), "utf8"),
);
if (!env.INITIAL_ADMIN_EMAIL || !env.INITIAL_ADMIN_PASSWORD)
  throw new Error("Initial administrator is not configured");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
let tokens;
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
fs.mkdirSync(screenshotDir, { recursive: true });
try {
  await page.goto(origin);
  if (theme) {
    await page
      .getByRole("combobox", { name: "Appearance", exact: true })
      .selectOption(theme);
    await page.waitForFunction((mode) => {
      const resolved =
        mode === "system"
          ? matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light"
          : mode;
      return document.documentElement.dataset.theme === resolved;
    }, theme);
    await page.screenshot({
      path: `${screenshotDir}/login.png`,
      fullPage: true,
    });
  }
  const login = page.waitForResponse(
    (r) => r.url().endsWith("/auth/login") && r.request().method() === "POST",
  );
  await page.getByLabel("Email", { exact: true }).fill(env.INITIAL_ADMIN_EMAIL);
  await page
    .getByLabel("Password", { exact: true })
    .fill(env.INITIAL_ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  tokens = await (await login).json();
  await page.getByRole("heading", { name: "Overview", exact: true }).waitFor();
  const headers = { Authorization: `Bearer ${tokens.access_token}` };
  const refs = {};
  for (const resource of ["models", "datasets", "runs"]) {
    const r = await page.request.get(origin + "/api/v1/" + resource, {
      headers,
    });
    if (!r.ok()) throw new Error("Registry read failed: " + resource);
    refs[resource] = (await r.json()).items[0]?.id;
  }
  const routes = [
    "/",
    "/models",
    "/datasets",
    "/suites",
    "/new",
    "/runs",
    "/leaderboard",
    "/explorer",
    "/playground",
    "/infrastructure",
    "/settings",
    ...Object.entries(refs)
      .filter(([, id]) => id)
      .map(([resource, id]) => "/" + resource + "/" + id),
  ];
  for (const [i, route] of routes.entries()) {
    await page.evaluate((route) => {
      history.pushState({}, "", route);
      dispatchEvent(new PopStateEvent("popstate"));
    }, route);
    await page.waitForTimeout(700);
    if (!(await page.locator("h1").count()))
      throw new Error("Missing page heading: " + route);
    if (
      theme &&
      (await page
        .getByRole("combobox", { name: "Appearance", exact: true })
        .inputValue()) !== theme
    )
      throw new Error("Appearance changed while navigating: " + route);
    await page.screenshot({
      path: `${screenshotDir}/${String(i + 1).padStart(2, "0")}.png`,
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: `${screenshotDir}/mobile.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page.getByRole("dialog").waitFor();
  await page.screenshot({
    path: `${screenshotDir}/mobile-drawer.png`,
    fullPage: true,
  });
  await page.keyboard.press("Escape");
  if (errors.length) throw new Error("UI runtime errors: " + errors.join("; "));
  console.log(
    JSON.stringify({
      pages: routes.length,
      runtimeErrors: errors.length,
      screenshots: screenshotDir,
      appearance: theme || "default",
      writes: "auth login/logout only",
    }),
  );
  await page.request.post(origin + "/api/v1/auth/logout", {
    headers,
    data: { refresh_token: tokens.refresh_token },
  });
} finally {
  if (tokens?.refresh_token)
    await page.request
      .post(origin + "/api/v1/auth/logout", {
        data: { refresh_token: tokens.refresh_token },
      })
      .catch(() => {});
  await browser.close();
}
