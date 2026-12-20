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
        title="Evaluation frameworks"
        description="Framework roles, pinned packages and Kaggle verification are reported by the backend registry."
      >
        <Remote<Catalog> path="/evaluation-frameworks">
          {(catalog) => (
            <>
              <p>
                Strategy:{" "}
                {catalog.strategy?.replaceAll("_", " ") || "Not reported"}
              </p>
              <p className="notice">
                Category mappings describe framework roles. Availability and
                verification are reported for each benchmark binding below.
              </p>
              <div className="suite-grid">
                {catalog.items.map((framework) => (
                  <section key={framework.id} className="framework-card">
                    <div className="row">
                      <h3>{framework.name}</h3>
                      <Badge value={framework.kaggle_compatibility} />
                    </div>
                    <p>{framework.role.replaceAll("_", " ")}</p>
                    <p>
                      Mapped categories:{" "}
                      {framework.categories
                        .map((category) =>
                          category === "agentic_coding"
                            ? "agentic coding (deferred)"
                            : category.replaceAll("_", " "),
                        )
                        .join(", ")}
                    </p>
                    <small>
                      {framework.version
                        ? `Framework version ${framework.version}`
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
                        <div>
                          <dt>Dependency group</dt>
                          <dd>
                            {framework.dependency_group || "Not configured"}
                          </dd>
                        </div>
                      </dl>
                    </details>
                  </section>
                ))}
              </div>
            </>
          )}
        </Remote>
      </Panel>
      <Panel
        title="Framework benchmark bindings"
        description="Custom task scoring and official public benchmark datasets have separate bindings and verification states."
      >
        <Remote<Items<FrameworkBenchmark>> path="/framework-benchmarks">
          {(data) => (
            <Table
              rows={data.items}
              columns={[
                {
                  label: "Benchmark / task",
                  render: (item) => (
                    <>
                      <strong>{item.name}</strong>
                      <p>{item.description}</p>
                    </>
                  ),
                },
                { label: "Framework", render: (item) => item.framework },
                {
                  label: "Dataset",
                  render: (item) => (
                    <>
                      <span>
                        {item.dataset_kind === "custom"
                          ? "Custom dataset task"
                          : "Official framework dataset"}
                      </span>
                      <br />
                      <small>Category: {item.dataset_category}</small>
                      {item.expected_sample_count !== undefined && (
                        <p>
                          {item.expected_sample_count.toLocaleString()} expected
                          tasks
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
                  label: "Metrics",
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
                      <summary>Inspect binding</summary>
                      <p>{item.binding}</p>
                      <p>Capabilities: {item.model_capabilities.join(", ")}</p>
                      <h3>Task configuration</h3>
                      <Json value={item.task_config} />
                      <h3>Execution</h3>
                      <Json value={item.execution} />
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
          )}
        </Remote>
      </Panel>
    </>
  );
}
