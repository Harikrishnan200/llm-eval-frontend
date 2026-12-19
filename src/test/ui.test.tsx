import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import App from "../app";
import { Remote } from "../components/shared";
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
      <MemoryRouter>
        <AuthProvider>{children}</AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
describe("Workspace UI", () => {
  it("shows a usable login without workspace data", () => {
    wrapper(<App />);
    expect(
      screen.getByRole("heading", { name: "Welcome to your workspace" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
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
