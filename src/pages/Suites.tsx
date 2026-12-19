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
