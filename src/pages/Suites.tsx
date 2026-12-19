import type { Suite, Page, Items, Json as JsonValue } from "../services/types";

import { Panel, Remote, Badge, Json } from "../components/shared";
import { Heading } from "../components/sections";
export function Suites() {
  return (
    <>
      <Heading
        title="Evaluation suites"
        description="Explore capability coverage, scorer definitions and implementation status."
      />
      <Panel title="What the statuses mean">
        <dl>
          <div>
            <dt>Experimental</dt>
            <dd>
              Runnable custom scoring with limited coverage and validation. This
              does not imply a complete native benchmark implementation.
            </dd>
          </div>
          <div>
            <dt>Not implemented</dt>
            <dd>
              Planned functionality whose input handling, model adapter or
              execution harness has not been built yet.
            </dd>
          </div>
          <div>
            <dt>Unsupported on current infrastructure</dt>
            <dd>
              The selected setup lacks a required execution capability. This
              describes the current setup, not a permanent limit of Kaggle.
            </dd>
          </div>
        </dl>
        <p>
          A successful GPU smoke test verifies the execution pipeline; it does
          not validate every suite or benchmark listed here.
        </p>
      </Panel>
      <Remote<Page<Suite>> path="/suites">
        {(s) => (
          <div className="suite-grid">
            {s.items.map((r) => (
              <Panel
                key={r.id}
                title={r.name || r.id}
                description={r.definition.description}
                action={<Badge value={r.definition.status} />}
              >
                <p>{r.definition.capabilities?.join(" | ")}</p>
                <p>Scorer: {r.definition.scorer || "Not available"}</p>
                <details>
                  <summary>Metrics and execution requirements</summary>
                  <Json value={r.definition} />
                </details>
              </Panel>
            ))}
          </div>
        )}
      </Remote>
      <Panel
        title="Benchmark support matrix"
        description="Listing does not imply an implemented native benchmark protocol."
      >
        <Remote<Items<JsonValue>> path="/benchmarks">
          {(d) => <Json value={d.items} />}
        </Remote>
      </Panel>
    </>
  );
}
