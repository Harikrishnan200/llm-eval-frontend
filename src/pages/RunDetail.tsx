import type {
  EvaluationRun,
  Artifact,
  RunJob,
  SampleResult,
  Items,
  Json as JsonValue,
} from "../services/types";
import { CodeReports } from "../components/code-reports";
import { PerformancePanel } from "../components/performance";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { post, download } from "../services/api";
import {
  Panel,
  Remote,
  Paged,
  Table,
  Badge,
  Empty,
  Json,
  Action,
  text,
} from "../components/shared";
import {
  Heading,
  SampleTable,
  RetryRun,
  status,
  useCanWrite,
} from "../components/sections";
import { ReplayRun, RegressionResults } from "../components/reproduction";
export function RunDetail() {
  const { id } = useParams();
  const [tab, setTab] = useState("Overview");
  const write = useCanWrite();
  const paths: Record<string, string> = {
    "Model results": "results",
    "Evaluation metrics": "metrics",
    "Individual samples": "results",
    "Execution jobs": "jobs",
    "Hardware performance": "hardware",
    "Execution logs": "logs",
    Artifacts: "artifacts",
  };
  return (
    <Remote<EvaluationRun> path={`/runs/${id}`} refresh>
      {(r) => (
        <>
          <Heading
            title={r.name || r.id}
            description={`Run ${r.id}`}
            action={
              <div className="actions">
                <Action
                  label="Export JSON"
                  run={() => download(`/runs/${id}/export`, `run-${id}.json`)}
                />
                {write &&
                  ["0.3.0", "0.4.0", "0.4.1"].includes(
                    String(r.config.runner_version),
                  ) &&
                  ![
                    "completed",
                    "failed",
                    "cancelled",
                    "partially_completed",
                  ].includes(r.status) && (
                    <Action
                      label="Cancel"
                      confirm
                      run={() => post(`/runs/${id}/cancel`)}
                    />
                  )}
                {write &&
                  ["0.3.0", "0.4.0", "0.4.1"].includes(
                    String(r.config.runner_version),
                  ) &&
                  ["failed", "cancelled", "partially_completed"].includes(
                    r.status || "",
                  ) && <RetryRun id={id!} />}
                {write &&
                  [
                    "completed",
                    "failed",
                    "cancelled",
                    "partially_completed",
                  ].includes(r.status) &&
                  (r.config.execution.runtime_snapshot ? (
                    <>
                      <ReplayRun run={r} />
                      {r.status === "completed" && (
                        <ReplayRun run={r} regression />
                      )}
                    </>
                  ) : (
                    <span className="muted">
                      Historical runtime unavailable for exact replay
                    </span>
                  ))}
              </div>
            }
          />
          <div className="tabs">
            {[
              "Overview",
              ...Object.keys(paths),
              "Historical CPU reports",
              "Configuration",
              "Regression",
            ].map((x) => (
              <button
                className={tab === x ? "active" : ""}
                onClick={() => setTab(x)}
                key={x}
              >
                {x}
              </button>
            ))}
          </div>
          {tab === "Overview" ? (
            <div className="two-col">
              <Panel title="Execution status">
                <Badge value={r.status} />
                <p>
                  Remote status is polled periodically. Hardware measurements
                  are historical, not live.
                </p>
                {Object.keys(r.config.quality_thresholds || {}).length ? (
                  <Json value={r.quality_gate} />
                ) : (
                  <p>No quality thresholds configured.</p>
                )}
              </Panel>
              <Panel title="Frozen execution">
                <h3>Models</h3>
                <ul>
                  {r.config.models.map((model, index) => (
                    <li key={index}>{model.name}</li>
                  ))}
                </ul>
                {(
                  [
                    ["Generation", r.config.generation],
                    ["Execution", r.config.execution],
                  ] as const
                ).map(([title, values]) => (
                  <section key={title}>
                    <h3>{title}</h3>
                    <dl>
                      {Object.entries(values || {}).map(([key, value]) => (
                        <div key={key}>
                          <dt>
                            {(key[0].toUpperCase() + key.slice(1)).replaceAll(
                              "_",
                              " ",
                            )}
                          </dt>
                          <dd>{text(value)}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                ))}
                <p className="muted">
                  Runner {r.config.runner_version}. Full frozen configuration is
                  available in the Configuration tab.
                </p>
              </Panel>
            </div>
          ) : tab === "Regression" ? (
            <RegressionResults run={r} />
          ) : tab === "Historical CPU reports" ? (
            <CodeReports key={id} id={id!} />
          ) : tab === "Hardware performance" ? (
            <PerformancePanel id={id!} />
          ) : tab === "Configuration" ? (
            <Panel title="Immutable configuration">
              <Json value={r.config} />
            </Panel>
          ) : (
            <Panel title={tab}>
              <RunTab id={id!} tab={tab} path={paths[tab]} />
            </Panel>
          )}
        </>
      )}
    </Remote>
  );
}

function RunTab({ id, tab, path }: { id: string; tab: string; path: string }) {
  const url = `/runs/${id}/${path}`;
  if (tab === "Artifacts")
    return (
      <Remote<Items<Artifact>> path={url}>
        {(data) => (
          <Table
            rows={data.items}
            columns={[
              { label: "File", render: (a) => a.name },
              { label: "Size", render: (a) => `${a.size_bytes} bytes` },
              {
                label: "Download",
                render: (a) => (
                  <Action
                    label="Download"
                    run={() => download(`/artifacts/${a.id}/download`, a.name)}
                  />
                ),
              },
            ]}
          />
        )}
      </Remote>
    );
  if (tab === "Individual samples" || tab === "Model results")
    return (
      <Paged<SampleResult> key={url} path={url}>
        {(rows) => <SampleTable rows={rows} />}
      </Paged>
    );
  if (tab === "Execution jobs")
    return (
      <Remote<Items<RunJob>> path={url} refresh>
        {(data) => (
          <Table
            rows={data.items}
            columns={[
              { label: "Model", render: (j) => j.config.model.name },
              status,
              { label: "Error", render: (j) => j.error || "Not available" },
              {
                label: "Attempts",
                render: (j) => (
                  <details>
                    <summary>{j.attempts.length} attempts</summary>
                    <Json value={j.attempts} />
                  </details>
                ),
              },
            ]}
          />
        )}
      </Remote>
    );
  return (
    <Remote<Items<JsonValue>> path={url}>
      {(data) => (data.items.length ? <Json value={data.items} /> : <Empty />)}
    </Remote>
  );
}
