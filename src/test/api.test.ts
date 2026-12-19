import { afterEach, describe, expect, it, vi } from "vitest";
import { api, setTokens, download } from "../services/api";
afterEach(() => {
  setTokens(null);
  vi.unstubAllGlobals();
});
describe("API authentication", () => {
  it("attaches a bearer token without putting credentials in URLs", async () => {
    setTokens({ access_token: "test-access", refresh_token: "test-refresh" });
    const fetch = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ items: [] })));
    vi.stubGlobal("fetch", fetch);
    await api("/models");
    expect(fetch.mock.calls[0][0]).toBe("/api/v1/models");
    expect(fetch.mock.calls[0][1].headers.get("Authorization")).toBe(
      "Bearer test-access",
    );
  });
  it("rotates refresh tokens once for concurrent expired requests", async () => {
    setTokens({ access_token: "old", refresh_token: "refresh" });
    let refreshes = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url, options) => {
        if (String(url).endsWith("/auth/refresh")) {
          refreshes++;
          await new Promise((r) => setTimeout(r, 10));
          return new Response(
            JSON.stringify({ access_token: "new", refresh_token: "rotated" }),
          );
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
  setTokens({ access_token: "old", refresh_token: "refresh" });
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, options) => {
      calls.push(String(url));
      if (String(url).endsWith("/auth/refresh"))
        return new Response(
          JSON.stringify({ access_token: "new", refresh_token: "rotated" }),
        );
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
  expect(calls.filter((p) => p.endsWith("/auth/refresh"))).toHaveLength(1);
  expect(calls.at(-1)).toBe("/api/v1/artifacts/test/download");
  expect(click).toHaveBeenCalled();
  click.mockRestore();
});
