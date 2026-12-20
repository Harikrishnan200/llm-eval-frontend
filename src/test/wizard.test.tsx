import { it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Wizard from "../wizard";
it("reuses the reviewed idempotency key after an ambiguous submission failure", async () => {
  const keys: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, options) => {
      const path = String(url).split("?")[0];
      if (path.endsWith("/preferences"))
        return new Response(
          JSON.stringify({
            theme: "light",
            default_sample_limit: 42,
            default_timeout_seconds: 900,
          }),
        );
      let items: unknown[] = [];
      if (path.endsWith("/models"))
        items = [
          { id: "m", name: "Fixture model", validation_status: "validated" },
        ];
      if (path.endsWith("/models/m/versions"))
        items = [
          {
            id: "mv",
            revision: "a".repeat(40),
            config: { context_length: 1024, quantization: "fp16" },
          },
        ];
      if (path.endsWith("/datasets"))
        items = [{ id: "d", name: "Fixture data", category: "reasoning" }];
      if (path.endsWith("/datasets/d/versions"))
        items = [{ id: "dv", sample_count: 2 }];
      if (path.endsWith("/suites"))
        items = [
          {
            id: "s",
            name: "Reasoning",
            slug: "reasoning",
            definition: { scorer: "exact_match", status: "experimental" },
          },
        ];
      if (path.endsWith("/runs")) {
        keys.push(new Headers(options.headers).get("Idempotency-Key")!);
        throw new TypeError("Simulated lost acknowledgement");
      }
      return new Response(JSON.stringify({ items }));
    }),
  );
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter>
        <Wizard />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await userEvent.click(await screen.findByRole("checkbox"));
  await userEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByLabelText("Maximum sample count")).toHaveValue(42);
  await userEvent.selectOptions(screen.getByLabelText("Dataset version"), "dv");
  await userEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByLabelText("Job timeout (seconds)")).toHaveValue(900);
  await userEvent.type(screen.getByLabelText("Run name"), "Fixture review");
  await userEvent.click(screen.getByRole("button", { name: "Continue" }));
  await userEvent.click(screen.getByRole("checkbox"));
  await userEvent.click(
    screen.getByRole("button", { name: "Start evaluation" }),
  );
  await screen.findByRole("alert");
  await userEvent.click(
    screen.getByRole("button", { name: "Start evaluation" }),
  );
  await waitFor(() => expect(keys).toHaveLength(2));
  expect(keys[0]).toBeTruthy();
  expect(keys[0]).toBe(keys[1]);
  vi.unstubAllGlobals();
});

it("does not continue with an automatically selected offline coding suite", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) => {
      const path = String(url).split("?")[0];
      let items: unknown[] = [];
      if (path.endsWith("/preferences"))
        return new Response(
          JSON.stringify({
            theme: "system",
            default_sample_limit: 2,
            default_timeout_seconds: 900,
          }),
        );
      if (path.endsWith("/models"))
        items = [{ id: "m", name: "Model", validation_status: "validated" }];
      if (path.endsWith("/models/m/versions"))
        items = [
          {
            id: "mv",
            revision: "a".repeat(40),
            config: { context_length: 1024, quantization: "fp16" },
          },
        ];
      if (path.endsWith("/datasets"))
        items = [{ id: "d", name: "Coding data", category: "coding" }];
      if (path.endsWith("/datasets/d/versions"))
        items = [{ id: "dv", sample_count: 1 }];
      if (path.endsWith("/suites"))
        items = [
          {
            id: "coding",
            slug: "coding",
            name: "Coding",
            definition: {
              scorer: "coding",
              status: "requires_additional_configuration",
            },
          },
        ];
      return new Response(JSON.stringify({ items }));
    }),
  );
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter>
        <Wizard />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await userEvent.click(await screen.findByRole("checkbox"));
  await userEvent.click(screen.getByRole("button", { name: "Continue" }));
  await userEvent.selectOptions(screen.getByLabelText("Dataset version"), "dv");
  await expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
  expect(screen.getByText(/This suite is not ready/)).toBeVisible();
  vi.unstubAllGlobals();
});

it("prefers a runnable Inspect task mapped to an existing reasoning dataset", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) => {
      const path = String(url).split("?")[0];
      let items: unknown[] = [];
      if (path.endsWith("/preferences"))
        return new Response(
          JSON.stringify({
            theme: "system",
            default_sample_limit: 2,
            default_timeout_seconds: 900,
          }),
        );
      if (path.endsWith("/models"))
        items = [{ id: "m", name: "Model", validation_status: "validated" }];
      if (path.endsWith("/models/m/versions"))
        items = [
          {
            id: "mv",
            revision: "a".repeat(40),
            config: { context_length: 1024, quantization: "fp16" },
          },
        ];
      if (path.endsWith("/datasets"))
        items = [
          {
            id: "d",
            name: "Reference data",
            category: "reasoning",
            source: "custom",
          },
        ];
      if (path.endsWith("/datasets/d/versions"))
        items = [{ id: "dv", sample_count: 1 }];
      if (path.endsWith("/suites"))
        items = [
          {
            id: "legacy",
            slug: "reasoning",
            name: "Legacy reasoning",
            definition: {
              scorer: "exact_match",
              status: "experimental",
              implementation_origin: "legacy_custom",
            },
          },
          {
            id: "inspect",
            slug: "inspect_reference",
            name: "Inspect reference",
            definition: {
              scorer: "inspect",
              status: "experimental",
              implementation_origin: "framework",
            },
          },
        ];
      if (path.endsWith("/framework-benchmarks"))
        items = [
          {
            id: "inspect_reference",
            name: "Inspect reference task",
            suite: "inspect_reference",
            dataset_category: "reasoning",
            dataset_kind: "custom",
            framework: "inspect",
            kaggle_compatibility: "verification_pending",
            description: "Custom task scoring, not a public benchmark",
          },
        ];
      return new Response(JSON.stringify({ items }));
    }),
  );
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter>
        <Wizard />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await userEvent.click(await screen.findByRole("checkbox"));
  await userEvent.click(screen.getByRole("button", { name: "Continue" }));
  await userEvent.selectOptions(screen.getByLabelText("Dataset version"), "dv");
  await waitFor(() =>
    expect(screen.getByLabelText("Evaluation suite")).toHaveValue(
      "inspect_reference",
    ),
  );
  expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled();
  expect(
    screen.getByText(/Custom task scoring, not a public benchmark/),
  ).toBeVisible();
  vi.unstubAllGlobals();
});
