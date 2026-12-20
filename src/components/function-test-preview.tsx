import type { Json as JsonValue } from "../services/types";
import { Json } from "./shared";
function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function json(value: unknown, depth = 0): value is JsonValue {
  if (depth > 8) return false;
  if (value === null || typeof value === "string" || typeof value === "boolean")
    return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (Array.isArray(value)) return value.every((item) => json(item, depth + 1));
  return (
    record(value) && Object.values(value).every((item) => json(item, depth + 1))
  );
}
function contract(metadata: unknown) {
  if (
    !record(metadata) ||
    typeof metadata.entry_point !== "string" ||
    !/^[A-Za-z_][A-Za-z0-9_]*$/.test(metadata.entry_point) ||
    !Array.isArray(metadata.test_cases) ||
    !metadata.test_cases.length ||
    metadata.test_cases.length > 12
  )
    return null;
  const cases = [];
  for (const value of metadata.test_cases) {
    if (!record(value)) return null;
    const { args, kwargs, expected, kind } = value;
    if (
      !Array.isArray(args) ||
      !json(args) ||
      !record(kwargs) ||
      !json(kwargs) ||
      !Object.hasOwn(value, "expected") ||
      !json(expected)
    )
      return null;
    cases.push({
      args,
      kwargs,
      expected,
      kind: kind === "acceptance" || kind === "regression" ? kind : null,
    });
  }
  return { entryPoint: metadata.entry_point, cases };
}
export function FunctionTestPreview({ metadata }: { metadata: unknown }) {
  const saved = contract(metadata);
  if (!saved)
    return (
      <p className="muted">
        Structured function tests are unavailable for this sample.
      </p>
    );
  return (
    <details className="function-test-preview">
      <summary>
        Function {saved.entryPoint} | {saved.cases.length} saved test{" "}
        {saved.cases.length === 1 ? "case" : "cases"}
      </summary>
      <p>
        Function entry point: <strong>{saved.entryPoint}</strong>
      </p>
      <div className="function-test-cases">
        {saved.cases.map((item, index) => (
          <section key={index} className="ranking-component">
            <h3>
              Test case {index + 1}
              {item.kind ? ` | ${item.kind}` : ""}
            </h3>
            <div className="function-test-values">
              <div>
                <h4>Positional arguments</h4>
                <Json value={item.args} />
              </div>
              <div>
                <h4>Keyword arguments</h4>
                <Json value={item.kwargs} />
              </div>
              <div>
                <h4>Expected return</h4>
                <Json value={item.expected} />
              </div>
            </div>
          </section>
        ))}
      </div>
    </details>
  );
}
