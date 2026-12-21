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
        items = [{ id: "d", name: "Fixture data", category: "lm_eval_gsm8k" }];
      if (path.endsWith("/datasets/d/versions"))
        items = [{ id: "dv", sample_count: 2 }];
      if (path.endsWith("/suites"))
        items = [
          {
            id: "s",
            name: "Harness GSM8K",
            slug: "lm_eval_gsm8k",
            definition: { scorer: "lm_eval", status: "experimental" },
          },
        ];
      if (path.endsWith("/framework-benchmarks"))
        items = [
          {
            id: "lm_eval_gsm8k",
            suite: "lm_eval_gsm8k",
            framework: "lm_eval",
            dataset_kind: "framework",
            dataset_category: "lm_eval_gsm8k",
            kaggle_compatibility: "verification_pending",
            description: "Official task",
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

it("does not offer historical custom datasets or coding suites for new runs", async () => {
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
  expect(
    screen.queryByRole("option", { name: /Coding data/ }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("option", { name: /^Coding/ }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
  vi.unstubAllGlobals();
});

it.each(["multiple_choice", "generate_until"])(
  "selects only the mapped Harness task and applicable controls (%s)",
  async (outputType) => {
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
              name: "Official GSM8K data",
              category: "lm_eval_gsm8k",
              source: "framework",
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
              id: "lm_eval",
              slug: "lm_eval_gsm8k",
              name: "Harness GSM8K",
              definition: {
                scorer: "lm_eval",
                status: "experimental",
                implementation_origin: "framework",
              },
            },
          ];
        if (path.endsWith("/framework-benchmarks"))
          items = [
            {
              id: "lm_eval_gsm8k",
              name: "Harness GSM8K task",
              output_type: outputType,
              suite: "lm_eval_gsm8k",
              dataset_category: "lm_eval_gsm8k",
              dataset_kind: "framework",
              framework: "lm_eval",
              kaggle_compatibility: "verification_pending",
              description: "Official GSM8K task",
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
    await userEvent.selectOptions(
      screen.getByLabelText("Dataset version"),
      "dv",
    );
    await waitFor(() =>
      expect(screen.getByLabelText("Evaluation suite")).toHaveValue(
        "lm_eval_gsm8k",
      ),
    );
    expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled();
    expect(screen.getByText(/Official GSM8K task/)).toBeVisible();
    expect(
      screen.queryByRole("option", { name: /Legacy reasoning/ }),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByLabelText("Context length")).toBeVisible();
    expect(screen.getByLabelText("Random seed")).toBeVisible();
    expect(screen.queryByLabelText("Temperature")).not.toBeInTheDocument();
    if (outputType === "multiple_choice") {
      expect(
        screen.queryByLabelText("Maximum output tokens"),
      ).not.toBeInTheDocument();
      await userEvent.clear(screen.getByLabelText("Context length"));
      await userEvent.type(screen.getByLabelText("Context length"), "128");
      await userEvent.type(screen.getByLabelText("Run name"), "Likelihood run");
      await userEvent.click(screen.getByRole("button", { name: "Continue" }));
      expect(screen.getByText(/"max_new_tokens": 1/)).toBeVisible();
    } else expect(screen.getByLabelText("Maximum output tokens")).toBeVisible();

    vi.unstubAllGlobals();
  },
);
