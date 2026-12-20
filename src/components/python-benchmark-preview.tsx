function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
export function PythonBenchmarkPreview({ metadata }: { metadata: unknown }) {
  if (
    !record(metadata) ||
    typeof metadata.benchmark_protocol !== "string" ||
    typeof metadata.entry_point !== "string" ||
    !/^[A-Za-z_][A-Za-z0-9_]*$/.test(metadata.entry_point) ||
    typeof metadata.prompt !== "string" ||
    typeof metadata.test_harness !== "string"
  )
    return (
      <p className="muted">
        Structured Python benchmark metadata is unavailable for this sample.
      </p>
    );
  return (
    <details className="function-test-preview">
      <summary>
        Python benchmark |{" "}
        {typeof metadata.task_id === "string"
          ? metadata.task_id
          : metadata.benchmark_protocol}
      </summary>
      <dl>
        <div>
          <dt>Protocol</dt>
          <dd>{metadata.benchmark_protocol}</dd>
        </div>
        <div>
          <dt>Function entry point</dt>
          <dd>{metadata.entry_point}</dd>
        </div>
        {typeof metadata.protocol_version === "string" && (
          <div>
            <dt>Protocol version</dt>
            <dd>{metadata.protocol_version}</dd>
          </div>
        )}
      </dl>
      <h3>Prompt prefix</h3>
      <pre className="json">{metadata.prompt}</pre>
      <details>
        <summary>Test harness source</summary>
        <p>
          This source is displayed for inspection. No Python is executed in your
          browser.
        </p>
        <pre className="json">{metadata.test_harness}</pre>
      </details>
      <div className="notice">
        One task outcome represents the full saved harness, not a count of its
        assertions. Complete-source or chat evaluation must be compared with the
        same protocol variant.
      </div>
    </details>
  );
}
