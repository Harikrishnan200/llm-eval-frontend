import { it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { FrameworkProvenance } from "../components/framework-provenance";
it("renders supplied framework version and variant without guessing", () => {
  render(
    <FrameworkProvenance
      framework={{
        name: "EvalPlus",
        version: "0.3.1",
        variant: "humaneval_base_assertions",
      }}
    />,
  );
  expect(screen.getByLabelText("Evaluation framework")).toHaveTextContent(
    "EvalPlus",
  );
  expect(screen.getByText("Version: 0.3.1")).toBeVisible();
  expect(screen.getByText("humaneval_base_assertions")).toBeVisible();
});
it("ignores missing or malformed framework identity", () => {
  const { container } = render(
    <FrameworkProvenance
      framework={{ name: { text: "Not a name" }, version: "1" }}
    />,
  );
  expect(container).toBeEmptyDOMElement();
});
