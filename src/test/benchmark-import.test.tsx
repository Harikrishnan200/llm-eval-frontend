import { it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { BenchmarkImports } from "../components/benchmark-import";
it("requires fresh consent when reopening a protocol import", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({
            items: [
              {
                id: "gsm8k_zero_shot",
                name: "GSM8K zero-shot",
                status: "experimental",
                suite: "gsm8k",
                category: "reasoning",
                protocol_version: "1.0",
                split: "test",
                shots: 0,
                license: "MIT",
                license_url: "https://example.test/license",
                repository_url: "https://example.test",
                default_revision: "master",
                description: "Test-only protocol fixture",
              },
            ],
          }),
        ),
      ),
  );
  const user = userEvent.setup();
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter>
        <BenchmarkImports />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await user.click(
    await screen.findByRole("button", { name: "Import GSM8K zero-shot" }),
  );
  await user.click(screen.getByRole("checkbox"));
  expect(
    screen.getByRole("button", { name: "Confirm benchmark import" }),
  ).toBeEnabled();
  await user.click(screen.getByRole("button", { name: "Cancel import" }));
  await user.click(
    screen.getByRole("button", { name: "Import GSM8K zero-shot" }),
  );
  await waitFor(() => expect(screen.getByRole("checkbox")).not.toBeChecked());
  expect(
    screen.getByRole("button", { name: "Confirm benchmark import" }),
  ).toBeDisabled();
  vi.unstubAllGlobals();
});
