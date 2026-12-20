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
  agent: false,
  entryModule: "",
  maxSteps: 3,
  cases: [{ args: "[1,2]", kwargs: "{}", expected: "3", kind: "acceptance" }],
  files: [],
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
  it("requires both agent acceptance and regression coverage", () =>
    expect(() =>
      buildCodeSample({
        ...base,
        agent: true,
        entryModule: "app",
        files: [{ path: "app.py", source: "" }],
      }),
    ).toThrow(/regression/));
  const agent = {
    ...base,
    agent: true,
    entryModule: "app",
    cases: [...base.cases, { ...base.cases[0], kind: "regression" as const }],
    files: [{ path: "app.py", source: "def add(a,b): return a-b" }],
  };
  it("builds a bounded repository task", () =>
    expect(buildCodeSample(agent).metadata).toMatchObject({
      entry_module: "app",
      max_agent_steps: 3,
      repository_files: { "app.py": "def add(a,b): return a-b" },
    }));
  it.each([
    "../app.py",
    "/app.py",
    ".hidden/app.py",
    "app/.hidden.py",
    "C:/app.py",
    "app\\file.py",
    "app.sh",
  ])("rejects unsafe repository path %s", (path) =>
    expect(() =>
      buildCodeSample({ ...agent, files: [{ path, source: "" }] }),
    ).toThrow(/paths/),
  );
  it("bounds file content and agent steps", () => {
    expect(() =>
      buildCodeSample({
        ...agent,
        files: [{ path: "app.py", source: "x".repeat(65537) }],
      }),
    ).toThrow(/64 KiB/);
    expect(() => buildCodeSample({ ...agent, maxSteps: 7 })).toThrow(/1 and 6/);
  });
});
