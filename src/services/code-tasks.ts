import type { Json } from "./types";
export interface CaseDraft {
  args: string;
  kwargs: string;
  expected: string;
  kind: "acceptance" | "regression";
}
export interface CodeTaskDraft {
  name: string;
  sampleId: string;
  instruction: string;
  entryPoint: string;
  cases: CaseDraft[];
}
export function finiteJson(source: string): Json {
  const data: unknown = JSON.parse(source);
  function check(value: unknown, depth: number) {
    if (depth > 8) throw new Error("JSON nesting must not exceed 8 levels.");
    if (typeof value === "number" && !Number.isFinite(value))
      throw new Error("JSON numbers must be finite.");
    if (Array.isArray(value)) value.forEach((item) => check(item, depth + 1));
    else if (value && typeof value === "object")
      Object.values(value).forEach((item) => check(item, depth + 1));
  }
  check(data, 0);
  return data as Json;
}
export function buildCodeSample(draft: CodeTaskDraft) {
  if (!draft.name.trim() || !draft.sampleId.trim() || !draft.instruction.trim())
    throw new Error("Enter a dataset name, sample ID and task instruction.");
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(draft.entryPoint))
    throw new Error("Entry point must be a Python function identifier.");
  if (!draft.cases.length || draft.cases.length > 12)
    throw new Error("Provide between 1 and 12 test cases.");
  const cases = draft.cases.map((item, index) => {
    let args, kwargs, expected;
    try {
      args = finiteJson(item.args);
      kwargs = finiteJson(item.kwargs);
      expected = finiteJson(item.expected);
    } catch (error) {
      throw new Error(`Test ${index + 1}: ${(error as Error).message}`, {
        cause: error,
      });
    }
    if (!Array.isArray(args))
      throw new Error(
        `Test ${index + 1}: positional arguments must be a JSON array.`,
      );
    if (kwargs === null || typeof kwargs !== "object" || Array.isArray(kwargs))
      throw new Error(
        `Test ${index + 1}: keyword arguments must be a JSON object.`,
      );
    return { args, kwargs, expected, kind: item.kind };
  });
  const metadata: Record<string, Json> = {
    entry_point: draft.entryPoint,
    test_cases: cases,
  };

  return {
    sample_id: draft.sampleId.trim(),
    input: draft.instruction.trim(),
    category: "coding",
    expected_output: null,
    context: [],
    attachments: [],
    metadata,
  };
}
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object")
    return (
      "{" +
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => JSON.stringify(key) + ":" + canonical(item))
        .join(",") +
      "}"
    );
  return JSON.stringify(value);
}
