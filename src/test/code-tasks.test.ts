import { describe, it, expect } from "vitest";
import {
  buildCodeSample,
  finiteJson,
  type CodeTaskDraft,
} from "../services/code-tasks";
const base: CodeTaskDraft = {
  name: "Test task",
  sampleId: "case-1",
  instruction: "Return the sum",
  entryPoint: "add",
  cases: [{ args: "[1,2]", kwargs: "{}", expected: "3", kind: "acceptance" }],
};
describe("Code task contracts", () => {
  it("builds explicit argument and return-value cases", () =>
    expect(buildCodeSample(base)).toMatchObject({
      category: "coding",
      expected_output: null,
      metadata: {
        entry_point: "add",
        test_cases: [
          { args: [1, 2], kwargs: {}, expected: 3, kind: "acceptance" },
        ],
      },
    }));
  it("rejects nonfinite and deeply nested JSON", () => {
    expect(() => finiteJson("1e999")).toThrow(/finite/);
    expect(() => finiteJson("[".repeat(10) + "0" + "]".repeat(10))).toThrow(
      /nesting/,
    );
  });
  it("requires argument shapes and function identifiers", () => {
    expect(() => buildCodeSample({ ...base, entryPoint: "x.y" })).toThrow(
      /identifier/,
    );
    expect(() =>
      buildCodeSample({ ...base, cases: [{ ...base.cases[0], args: "{}" }] }),
    ).toThrow(/array/);
    expect(() =>
      buildCodeSample({ ...base, cases: [{ ...base.cases[0], kwargs: "[]" }] }),
    ).toThrow(/object/);
  });
  it("bounds ordinary task case counts", () =>
    expect(() =>
      buildCodeSample({
        ...base,
        cases: Array.from({ length: 13 }, () => base.cases[0]),
      }),
    ).toThrow(/12/));
});
