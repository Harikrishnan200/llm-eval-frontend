import type { Items } from "../services/types";
import type {
  FrameworkCatalog as Catalog,
  FrameworkBenchmark,
} from "../services/frameworks";
import { Panel, Remote, Badge, Table, Json } from "./shared";
export function FrameworkCatalog() {
  return (
    <>
      <Panel
        title="LM Evaluation Harness"
        description="The active evaluation engine. Task availability and Kaggle verification are reported by the backend."
      >
        <Remote<Catalog> path="/evaluation-frameworks">
          {(catalog) => (
            <div className="suite-grid">
              {catalog.items
                .filter((framework) => framework.id === "lm_eval")
                .map((framework) => (
                  <section key={framework.id} className="framework-card">
                    <div className="row">
                      <h3>{framework.name}</h3>
                      <Badge value={framework.kaggle_compatibility} />
                    </div>
                    <p>
                      {framework.categories
                        .map((category) => category.replaceAll("_", " "))
                        .join(", ")}
                    </p>
                    <small>
                      {framework.version
                        ? `Version ${framework.version}`
                        : "Version not reported"}
                      {framework.enabled === false ? " | Disabled" : ""}
                    </small>
                    <details>
                      <summary>Packages and reproducibility</summary>
                      <dl>
                        {Object.entries(framework.packages).map(
                          ([name, version]) => (
                            <div key={name}>
                              <dt>{name}</dt>
                              <dd>{version}</dd>
                            </div>
                          ),
                        )}
                      </dl>
                    </details>
                  </section>
                ))}
            </div>
          )}
        </Remote>
      </Panel>
      <Panel
        title="Official Harness tasks"
        description="Task definitions, metric filters and verification remain specific to each benchmark. Telemetry is a separate measurement, not another evaluation engine."
      >
        <Remote<Items<FrameworkBenchmark>> path="/framework-benchmarks">
          {(data) => (
            <div className="harness-task-table">
              <Table
                rows={data.items.filter(
                  (item) =>
                    item.framework === "lm_eval" &&
                    item.dataset_kind === "framework",
                )}
                columns={[
                  {
                    label: "Task",
                    render: (item) => (
                      <>
                        <strong>{item.name}</strong>
                        <p>{item.description}</p>
                      </>
                    ),
                  },
                  {
                    label: "Dataset",
                    render: (item) => (
                      <>
                        Official Harness dataset
                        {item.expected_sample_count !== undefined && (
                          <p>
                            {item.expected_sample_count.toLocaleString()}{" "}
                            expected samples
                          </p>
                        )}
                      </>
                    ),
                  },
                  {
                    label: "Status",
                    render: (item) => (
                      <>
                        <Badge value={item.status} />
                        <p>{item.kaggle_compatibility.replaceAll("_", " ")}</p>
                      </>
                    ),
                  },
                  {
                    label: "Official metrics",
                    render: (item) =>
                      item.metrics.map((metric) => (
                        <div key={metric.name}>
                          {metric.name} <small>({metric.unit})</small>
                        </div>
                      )),
                  },
                  {
                    label: "Protocol",
                    render: (item) => (
                      <details>
                        <summary>Task definition</summary>
                        <p>{item.binding}</p>
                        <p>
                          Capabilities: {item.model_capabilities.join(", ")}
                        </p>
                        <Json value={item.task_config} />
                        {item.verification && (
                          <>
                            <h3>Verification</h3>
                            <Json value={item.verification} />
                          </>
                        )}
                      </details>
                    ),
                  },
                ]}
              />
            </div>
          )}
        </Remote>
      </Panel>
    </>
  );
}
