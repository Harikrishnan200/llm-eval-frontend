import type { Login } from "./contracts";
export type { Entity, Page } from "./types";
export type Tokens = { access_token: string };
let accessToken: string | null = null;
let epoch = 0;
const intentKey = "llm-eval.logout-pending";
let logoutIntent = false;
export function hasPendingLogout() {
  try {
    return logoutIntent || localStorage.getItem(intentKey) === "true";
  } catch {
    return logoutIntent;
  }
}
function markLogout(value: boolean) {
  logoutIntent = value;
  try {
    if (value) localStorage.setItem(intentKey, "true");
    else localStorage.removeItem(intentKey);
  } catch {
    /* Keep intent in memory if storage is unavailable. */
  }
}
let allowed = !hasPendingLogout();
let renewal: { epoch: number; promise: Promise<void> } | null = null;
let queue: Promise<unknown> = Promise.resolve();
const channel =
  typeof window.BroadcastChannel === "function"
    ? new window.BroadcastChannel("llm-eval.session")
    : null;
function invalidate() {
  epoch++;
  accessToken = null;
}
function expired() {
  invalidate();
  allowed = false;
  window.dispatchEvent(new Event("session-expired"));
}
channel?.addEventListener("message", (event) => {
  if (!["logout", "changed", "logout-pending"].includes(event.data)) return;
  invalidate();
  if (event.data === "logout-pending") {
    markLogout(true);
    allowed = false;
    window.dispatchEvent(new Event("session-logout-pending"));
    return;
  }
  markLogout(false);
  allowed = event.data === "changed";
  window.dispatchEvent(
    new Event(event.data === "logout" ? "session-expired" : "session-changed"),
  );
});
export function setTokens(value: Tokens | null) {
  invalidate();
  allowed = true;
  accessToken = value?.access_token ?? null;
}
export function sessionGeneration() {
  return epoch;
}
function locked<T>(work: () => Promise<T>): Promise<T> {
  const next = queue
    .catch(() => {})
    .then(() =>
      navigator.locks?.request
        ? navigator.locks.request("llm-eval.session", work)
        : work(),
    );
  queue = next.catch(() => {});
  return next;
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
async function sessionRequest(path: string, body?: unknown) {
  return decode(
    await fetch(base + path, {
      cache: "no-store",
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
  );
}
export async function renewSession() {
  const current = epoch;
  if (!allowed || hasPendingLogout())
    throw new ApiError("Please sign in again.", 401);
  if (renewal?.epoch === current) return renewal.promise;
  const promise = locked(async () => {
    if (current !== epoch || !allowed || hasPendingLogout())
      throw new ApiError("Session changed.", 401);
    try {
      const data = await sessionRequest("/auth/session");
      if (current === epoch && allowed && !hasPendingLogout())
        accessToken = data.access_token;
    } catch (error) {
      if (
        current === epoch &&
        error instanceof ApiError &&
        error.status === 401
      )
        expired();
      throw error;
    }
  });
  renewal = { epoch: current, promise };
  try {
    await promise;
  } finally {
    if (renewal?.promise === promise) renewal = null;
  }
}
export async function loginSession(email: string, password: string) {
  invalidate();
  allowed = true;
  const current = epoch;
  await locked(async () => {
    const data = await sessionRequest("/auth/session/login", {
      email,
      password,
    } satisfies Login);
    if (current !== epoch) throw new ApiError("Session changed.", 401);
    accessToken = data.access_token;
  });
  markLogout(false);
  channel?.postMessage("changed");
}
async function authorizedFetch(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData))
    headers.set("Content-Type", "application/json");
  const requestGeneration = epoch;
  const usedToken = accessToken;
  if (usedToken) headers.set("Authorization", `Bearer ${usedToken}`);
  let response = await fetch(base + path, {
    ...options,
    cache: "no-store",
    headers,
    credentials: "include",
  });
  if (requestGeneration !== epoch)
    throw new ApiError("Session changed. Please retry this action.", 401);
  if (response.status === 401 && !path.startsWith("/auth/session")) {
    if (!accessToken || accessToken === usedToken) await renewSession();
    if (!accessToken) throw new ApiError("Please sign in again.", 401);
    headers.set("Authorization", `Bearer ${accessToken}`);
    response = await fetch(base + path, {
      ...options,
      cache: "no-store",
      headers,
      credentials: "include",
    });
    if (response.status === 401) expired();
  }
  return response;
}
export async function api<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  return decode(await authorizedFetch(path, options));
}
export const post = <T = unknown>(
  path: string,
  body?: unknown,
  headers?: HeadersInit,
) =>
  api<T>(path, {
    method: "POST",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
export async function logout() {
  invalidate();
  allowed = false;
  markLogout(true);
  window.dispatchEvent(new Event("session-ending"));
  channel?.postMessage("logout-pending");
  await locked(() => sessionRequest("/auth/session/logout"));
  markLogout(false);
  window.dispatchEvent(new Event("session-expired"));
  channel?.postMessage("logout");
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
