import { PerformancePanel } from "../components/performance";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { post, download, type Entity } from "../services/api";
import {
  Panel,
  Remote,
  Table,
  Badge,
  Empty,
  Json,
  Action,
} from "../components/shared";
import {
  Heading,
  SampleTable,
  RetryRun,
  status,
  useCanWrite,
} from "../components/sections";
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
    <Remote path={`/runs/${id}`} refresh>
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
                {write && (
                  <Action
                    label="Cancel"
                    confirm
                    run={() => post(`/runs/${id}/cancel`)}
                  />
                )}
                {write &&
                  ["failed", "cancelled", "partially_completed"].includes(
                    r.status || "",
                  ) && <RetryRun id={id!} />}
              </div>
            }
          />
          <div className="tabs">
            {["Overview", ...Object.keys(paths), "Configuration"].map((x) => (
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
                <Json
                  value={{
                    models: r.config.models.map(
                      (m: Entity["config"]["model"]) => m.name,
                    ),
                    generation: r.config.generation,
                    execution: r.config.execution,
                    runner_version: r.config.runner_version,
                  }}
                />
              </Panel>
            </div>
          ) : tab === "Hardware performance" ? (
            <PerformancePanel id={id!} />
          ) : tab === "Configuration" ? (
            <Panel title="Immutable configuration">
              <Json value={r.config} />
            </Panel>
          ) : (
            <Panel title={tab}>
              <Remote
                path={`/runs/${id}/${paths[tab]}`}
                refresh={tab === "Execution jobs"}
              >
                {(data) =>
                  tab === "Artifacts" ? (
                    <Table
                      rows={data.items}
                      columns={[
                        { label: "File", render: (a) => a.name },
                        {
                          label: "Size",
                          render: (a) => `${a.size_bytes} bytes`,
                        },
                        {
                          label: "Download",
                          render: (a) => (
                            <Action
                              label="Download"
                              run={() =>
                                download(
                                  `/artifacts/${a.id}/download`,
                                  a.name || a.id,
                                )
                              }
                            />
                          ),
                        },
                      ]}
                    />
                  ) : tab === "Individual samples" ||
                    tab === "Model results" ? (
                    <SampleTable rows={data.items} />
                  ) : tab === "Execution jobs" ? (
                    <Table
                      rows={data.items}
                      columns={[
                        { label: "Model", render: (j) => j.config.model.name },
                        status,
                        { label: "Error", render: (j) => j.error || "?" },
                        {
                          label: "Attempts",
                          render: (j) => (
                            <details>
                              <summary>
                                {j.attempts?.length || 0} attempts
                              </summary>
                              <Json value={j.attempts} />
                            </details>
                          ),
                        },
                      ]}
                    />
                  ) : data.items?.length ? (
                    <Json value={data.items} />
                  ) : (
                    <Empty />
                  )
                }
              </Remote>
            </Panel>
          )}
        </>
      )}
    </Remote>
  );
}
