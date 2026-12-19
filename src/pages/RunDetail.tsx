import type {
  EvaluationRun,
  ModelMetadata,
  Artifact,
  RunJob,
  SampleResult,
  Items,
  Json as JsonValue,
} from "../services/types";
import { PerformancePanel } from "../components/performance";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { post, download } from "../services/api";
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
                    models: r.config.models.map((m: ModelMetadata) => m.name),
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
      <Remote<Items<SampleResult>> path={url}>
        {(data) => <SampleTable rows={data.items} />}
      </Remote>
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
