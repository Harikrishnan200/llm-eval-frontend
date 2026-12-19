import type { EndpointResponse } from "./types";
export type { Entity, Page } from "./types";
export type Tokens = { access_token: string; refresh_token: string };
let tokens: Tokens | null = null;
let renewal: Promise<void> | null = null;
export function setTokens(value: Tokens | null) {
  tokens = value;
}
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public requestId?: string,
  ) {
    super(message);
  }
}
const base = import.meta.env.VITE_API_BASE || "/api/v1";
async function decode(response: Response) {
  if (!response.ok) {
    let body;
    try {
      body = await response.json();
    } catch {
      body = {};
    }
    throw new ApiError(
      body.error?.message ||
        body.detail ||
        `Request failed (${response.status})`,
      response.status,
      response.headers.get("x-request-id") || undefined,
    );
  }
  return response.status === 204 ? null : response.json();
}
async function authorizedFetch(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData))
    headers.set("Content-Type", "application/json");
  if (tokens) headers.set("Authorization", `Bearer ${tokens.access_token}`);
  let response = await fetch(base + path, { ...options, headers });
  if (
    response.status === 401 &&
    tokens &&
    !["/auth/login", "/auth/refresh", "/auth/logout"].includes(path)
  ) {
    if (!renewal)
      renewal = (async () => {
        const refreshed = await fetch(base + "/auth/refresh", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: tokens?.refresh_token }),
        });
        tokens = await decode(refreshed);
      })().finally(() => {
        renewal = null;
      });
    try {
      await renewal;
      headers.set("Authorization", `Bearer ${tokens!.access_token}`);
      response = await fetch(base + path, { ...options, headers });
    } catch {
      tokens = null;
      window.dispatchEvent(new Event("session-expired"));
      throw new ApiError("Your session expired. Please sign in again.", 401);
    }
  }
  return response;
}
export async function api<T = EndpointResponse>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  return decode(await authorizedFetch(path, options));
}
export const post = <T = EndpointResponse>(path: string, body?: unknown) =>
  api<T>(path, {
    method: "POST",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
export async function logout() {
  try {
    if (tokens)
      await post("/auth/logout", { refresh_token: tokens.refresh_token });
  } finally {
    tokens = null;
  }
}
export async function download(path: string, name: string) {
  const response = await authorizedFetch(path);
  if (!response.ok)
    throw new ApiError(
      "Download failed. Please refresh your session and retry.",
      response.status,
    );
  const url = URL.createObjectURL(await response.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
