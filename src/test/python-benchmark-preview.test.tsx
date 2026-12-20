import { it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PythonBenchmarkPreview } from "../components/python-benchmark-preview";
it("shows official prompt and harness source without a canonical solution", async () => {
  const prompt = 'def add(a, b):\n    """Return the sum."""\n';
  const harness = "def check(candidate):\n    assert candidate(2, 3) == 5\n";
  render(
    <PythonBenchmarkPreview
      metadata={{
        benchmark_protocol: "humaneval_python",
        protocol_version: "1.0",
        task_id: "HumanEval/fixture",
        entry_point: "add",
        prompt,
        test_harness: harness,
        canonical_solution: "hidden-reference-fixture",
      }}
    />,
  );
  await userEvent.click(
    screen.getByText("Python benchmark | HumanEval/fixture", { exact: true }),
  );
  await userEvent.click(
    screen.getByText("Test harness source", { exact: true }),
  );
  expect(screen.getByText(/assert candidate/)).toBeVisible();
  expect(screen.getByText(/Return the sum/)).toBeVisible();
  expect(
    screen.queryByText("hidden-reference-fixture"),
  ).not.toBeInTheDocument();
});
it("shows unavailable when the official harness is malformed", () => {
  render(
    <PythonBenchmarkPreview
      metadata={{
        benchmark_protocol: "humaneval_python",
        entry_point: "add",
        prompt: "def add(a,b):",
        test_harness: [],
      }}
    />,
  );
  expect(screen.getByText(/metadata is unavailable/)).toBeVisible();
});
