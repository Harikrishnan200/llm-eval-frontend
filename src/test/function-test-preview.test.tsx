import { it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FunctionTestPreview } from "../components/function-test-preview";
it("renders actual nested arguments and preserves zero and null expected returns", async () => {
  render(
    <FunctionTestPreview
      metadata={{
        entry_point: "add",
        test_cases: [
          { args: [-4, 4], kwargs: {}, expected: 0, kind: "acceptance" },
          { args: [], kwargs: { option: { enabled: false } }, expected: null },
        ],
      }}
    />,
  );
  await userEvent.click(screen.getByText("Function add | 2 saved test cases"));
  expect(screen.getByText("Function entry point:")).toHaveTextContent("add");
  expect(screen.getByText("0", { exact: true })).toBeVisible();
  expect(screen.getByText("null", { exact: true })).toBeVisible();
  expect(screen.getByText(/enabled/)).toBeVisible();
});
it("does not invent tests when metadata is malformed", () => {
  render(
    <FunctionTestPreview
      metadata={{
        entry_point: "add",
        test_cases: [{ args: "not an array", kwargs: {}, expected: 5 }],
      }}
    />,
  );
  expect(
    screen.getByText(
      "Structured function tests are unavailable for this sample.",
    ),
  ).toBeVisible();
  expect(screen.queryByText("Test case 1")).not.toBeInTheDocument();
});
