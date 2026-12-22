import { afterEach, describe, expect, it, vi } from "vitest";
import {
  api,
  setTokens,
  download,
  renewSession,
  logout,
} from "../services/api";
afterEach(() => {
  setTokens(null);
  vi.unstubAllGlobals();
});
describe("API authentication", () => {
  it("attaches a bearer token without putting credentials in URLs", async () => {
    setTokens({ access_token: "test-access" });
    const fetch = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ items: [] })));
    vi.stubGlobal("fetch", fetch);
    await api("/models", { cache: "force-cache" });
    expect(fetch.mock.calls[0][0]).toBe("/api/v1/models");
    expect(fetch.mock.calls[0][1].cache).toBe("no-store");
    expect(fetch.mock.calls[0][1].headers.get("Authorization")).toBe(
      "Bearer test-access",
    );
  });
  it("rotates refresh tokens once for concurrent expired requests", async () => {
    setTokens({ access_token: "old" });
    let refreshes = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url, options) => {
        if (String(url).endsWith("/auth/session")) {
          refreshes++;
          await new Promise((r) => setTimeout(r, 10));
          return new Response(JSON.stringify({ access_token: "new" }));
        }
        return options.headers.get("Authorization") === "Bearer new"
          ? new Response(JSON.stringify({ items: [] }))
          : new Response("{}", { status: 401 });
      }),
    );
    await Promise.all([api("/models"), api("/datasets")]);
    expect(refreshes).toBe(1);
  });
  it("reports safe backend errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({ error: { message: "Not permitted" } }),
            { status: 403 },
          ),
        ),
    );
    await expect(api("/settings")).rejects.toEqual(
      expect.objectContaining({ message: "Not permitted", status: 403 }),
    );
  });
});

it("refreshes an expired token before downloading a private artifact", async () => {
  setTokens({ access_token: "old" });
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, options) => {
      calls.push(String(url));
      if (String(url).endsWith("/auth/session"))
        return new Response(JSON.stringify({ access_token: "new" }));
      const headers = new Headers(options.headers);
      if (headers.get("Authorization") !== "Bearer new")
        return new Response("{}", { status: 401 });
      return String(url).endsWith("/auth/me")
        ? new Response("{}")
        : new Response("artifact data");
    }),
  );
  Object.defineProperty(URL, "createObjectURL", {
    value: vi.fn(() => "blob:test"),
    configurable: true,
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    value: vi.fn(),
    configurable: true,
  });
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {});
  await download("/artifacts/test/download", "report.json");
  expect(calls.filter((p) => p.endsWith("/auth/session"))).toHaveLength(1);
  expect(calls.at(-1)).toBe("/api/v1/artifacts/test/download");
  expect(click).toHaveBeenCalled();
  click.mockRestore();
});

it("keeps access state after temporary cookie refresh failure", async () => {
  setTokens({ access_token: "old" });
  let healthy = false;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, options) => {
      if (String(url).endsWith("/auth/session"))
        return healthy
          ? new Response(JSON.stringify({ access_token: "new" }))
          : new Response("{}", { status: 503 });
      return options.headers.get("Authorization") === "Bearer new"
        ? new Response("{}")
        : new Response("{}", { status: 401 });
    }),
  );
  await expect(api("/models")).rejects.toMatchObject({ status: 503 });
  healthy = true;
  await expect(api("/models")).resolves.toEqual({});
});
it("logout cannot be undone by a refresh already in flight", async () => {
  setTokens({ access_token: "old" });
  let release: () => void = () => {};
  const started = new Promise<void>((resolve) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url) => {
        if (String(url).endsWith("/auth/session")) {
          resolve();
          await new Promise<void>((done) => {
            release = done;
          });
          return new Response(JSON.stringify({ access_token: "late" }));
        }
        return new Response(null, { status: 204 });
      }),
    );
  });
  const refresh = renewSession();
  await started;
  const ended = logout();
  release();
  await Promise.all([refresh, ended]);
  await expect(renewSession()).rejects.toMatchObject({ status: 401 });
});

it("does not replay an old-account request with a newly signed-in token", async () => {
  setTokens({ access_token: "account-a" });
  let release: () => void = () => {};
  const fetch = vi.fn(async () => {
    await new Promise<void>((resolve) => {
      release = resolve;
    });
    return new Response("{}", { status: 401 });
  });
  vi.stubGlobal("fetch", fetch);
  const pending = api("/models", {
    method: "POST",
    body: JSON.stringify({ name: "Old account model" }),
  });
  setTokens({ access_token: "account-b" });
  release();
  await expect(pending).rejects.toMatchObject({
    message: "Session changed. Please retry this action.",
  });
  expect(fetch).toHaveBeenCalledTimes(1);
});
