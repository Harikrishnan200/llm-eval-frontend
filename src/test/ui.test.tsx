import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import App from "../app";
import { Remote, Paged } from "../components/shared";
import { Form } from "../components/form";
import { setTokens } from "../services/api";
import { AuthProvider } from "../services/auth";
function wrapper(children: React.ReactNode) {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>,
  );
}
describe("Workspace UI", () => {
  it("shows a usable login without workspace data", async () => {
    setTokens(null);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("{}", { status: 401 })),
    );
    wrapper(
      <AuthProvider>
        <App />
      </AuthProvider>,
    );
    expect(
      await screen.findByRole("heading", { name: "Welcome to your workspace" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
    vi.unstubAllGlobals();
  });
  it("renders request failure rather than fabricated records", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({ error: { message: "Database unavailable" } }),
            { status: 503 },
          ),
        ),
    );
    wrapper(<Remote path="/models">{() => <span>Records</span>}</Remote>);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Database unavailable",
    );
    expect(screen.queryByText("Records")).not.toBeInTheDocument();
    vi.unstubAllGlobals();
  });
  it("validates required form fields before submitting", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    wrapper(
      <Form
        path="/models"
        fields={[{ name: "name", label: "Model name", required: true }]}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Model name is required",
    );
    expect(fetch).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
  it("posts entered model registration metadata to the backend", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ id: "test-only-model" })),
      );
    vi.stubGlobal("fetch", fetch);
    wrapper(
      <Form
        path="/models"
        fields={[{ name: "name", label: "Model name", required: true }]}
      />,
    );
    await userEvent.type(
      screen.getByLabelText("Model name *"),
      "Fixture model",
    );
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
      name: "Fixture model",
    });
    vi.unstubAllGlobals();
    setTokens(null);
  });
});

describe("Resource pagination", () => {
  it.each(["/models", "/models?q=fixture"])(
    "builds valid pagination URLs for %s",
    async (path) => {
      const fetch = vi.fn().mockImplementation(() =>
        Promise.resolve(
          new Response(
            JSON.stringify({
              items: [{ id: "test-only-model", name: "Fixture" }],
              limit: 50,
              offset: 0,
              has_more: true,
            }),
          ),
        ),
      );
      vi.stubGlobal("fetch", fetch);
      try {
        wrapper(
          <Paged<{ id: string; name: string }>
            path={path}
            columns={[{ label: "Name", render: (r) => r.name }]}
          />,
        );
        await screen.findByText("Fixture");
        const prefix = path + (path.includes("?") ? "&" : "?");
        expect(fetch.mock.calls[0][0]).toBe(
          "/api/v1" + prefix + "limit=50&offset=0",
        );
        await userEvent.click(screen.getByRole("button", { name: "Next" }));
        await waitFor(() =>
          expect(fetch.mock.calls.at(-1)?.[0]).toBe(
            "/api/v1" + prefix + "limit=50&offset=50",
          ),
        );
      } finally {
        vi.unstubAllGlobals();
        setTokens(null);
      }
    },
  );
});
