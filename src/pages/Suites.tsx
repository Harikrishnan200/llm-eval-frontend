import type { Suite, Page, Items } from "../services/types";

import { Panel, Remote, Badge, Json, Table } from "../components/shared";
import { FrameworkCatalog } from "../components/framework-catalog";
import { originLabel } from "../services/frameworks";
import { Heading } from "../components/sections";
interface BenchmarkEntry {
  name: string;
  category: string;
  status: string;
  reason: string;
  protocols?: string[];
}
export function Suites() {
  return (
    <>
      <Heading
        title="Evaluation suites"
        description="Explore capability coverage, scorer definitions and implementation status."
      />
      <FrameworkCatalog />
      <Panel title="What the statuses mean">
        <dl>
          <div>
            <dt>Experimental</dt>
            <dd>
              Runnable scoring or a supported protocol with limited coverage and
              validation. This does not imply a complete native benchmark
              implementation.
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
            <dt>Requires additional configuration</dt>
            <dd>
              The evaluation path is implemented, but its execution worker is
              not ready. Check the infrastructure page before running it.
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
                {originLabel(r.definition.implementation_origin) && (
                  <p>
                    <strong>
                      {originLabel(r.definition.implementation_origin)}
                    </strong>
                  </p>
                )}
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
        title="Legacy benchmark support matrix"
        description="Historical custom protocol coverage is separate from the framework registry above."
      >
        <Remote<Items<BenchmarkEntry>> path="/benchmarks">
          {(d) => (
            <Table
              rows={d.items.map((item) => ({
                ...item,
                id: `${item.category}-${item.name}`,
              }))}
              columns={[
                {
                  label: "Benchmark",
                  render: (item) => <strong>{item.name}</strong>,
                },
                { label: "Category", render: (item) => item.category },
                {
                  label: "Status",
                  render: (item) => <Badge value={item.status} />,
                },
                {
                  label: "Protocol",
                  render: (item) =>
                    item.protocols?.length
                      ? item.protocols.join(", ")
                      : "Not implemented",
                },
                {
                  label: "Coverage and limitations",
                  render: (item) => item.reason,
                },
              ]}
            />
          )}
        </Remote>
      </Panel>
    </>
  );
}
