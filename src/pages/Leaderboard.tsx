import type { LeaderboardResponse, Items } from "../services/types";
import { useState } from "react";
import { toast } from "sonner";

import { Panel, Remote, Table, Empty } from "../components/shared";
import { Form } from "../components/form";
import { Chart } from "../components/chart";
import { Heading } from "../components/sections";
export function Leaderboard() {
  const [suite, setSuite] = useState("");
  return (
    <>
      <Heading
        title="Leaderboard"
        description="Compare measured metrics only within compatible evaluation groups."
      />
      <div className="notice">
        Overall weighted ranking is not yet available. Unsupported and
        incomplete capability coverage is excluded.
      </div>
      <Panel title="Measured comparison groups">
        <input
          aria-label="Filter suite"
          placeholder="Filter by suite..."
          value={suite}
          onChange={(e) => setSuite(e.target.value)}
        />
        <Remote<LeaderboardResponse>
          path={`/leaderboard${suite ? "?suite=" + encodeURIComponent(suite) : ""}`}
        >
          {(d) => (
            <>
              {d.comparison_policy && (
                <p className="muted">
                  Comparison policy {d.comparison_policy.version}: system RAM
                  compared at{" "}
                  {d.comparison_policy.system_ram_resolution_bytes / 1048576}{" "}
                  MiB precision (
                  {d.comparison_policy.system_ram_rounding.replaceAll("_", " ")}
                  ).
                  {d.comparison_policy.raw_environment_preserved &&
                    " Original environment measurements are preserved."}
                </p>
              )}
              {d.groups.length ? (
                d.groups.map(
                  (g: import("../services/types").ComparisonGroup) => (
                    <section
                      key={`${g.compatibility_key}-${g.metric}-${g.dataset_version}`}
                    >
                      <h3>
                        {g.suite} | {g.metric}
                      </h3>
                      <p className="muted">
                        Dataset {g.dataset_version} |{" "}
                        {g.higher_is_better ? "Higher" : "Lower"} is better
                      </p>
                      <Chart
                        title={g.metric}
                        labels={g.items.map(
                          (x) => x.model_name || x.model_version_id.slice(0, 8),
                        )}
                        values={g.items.map((x) => x.value)}
                      />
                      <Table
                        rows={g.items}
                        columns={[
                          {
                            label: "Model",
                            render: (r) => (
                              <div>
                                <strong>
                                  {r.model_name ||
                                    r.model_version_id.slice(0, 8)}
                                </strong>
                                <br />
                                <small title={r.model_version_id}>
                                  Version {r.model_version_id.slice(0, 12)}
                                </small>
                              </div>
                            ),
                          },
                          { label: "Value", render: (r) => r.value },
                          { label: "Samples", render: (r) => r.sample_count },
                        ]}
                      />
                    </section>
                  ),
                )
              ) : (
                <Empty message="No compatible measured scores yet." />
              )}
            </>
          )}
        </Remote>
      </Panel>
      <Panel title="Compare completed runs">
        <Form<Items<unknown>>
          path="/compare"
          fields={[
            {
              name: "run_ids",
              label: "Run IDs, separated by commas",
              required: true,
            },
          ]}
          transform={(v) => ({
            run_ids: String(v.run_ids)
              .split(",")
              .map((x: string) => x.trim())
              .filter(Boolean),
          })}
          onSuccess={(d) =>
            toast.success(`${d.items.length} comparable model jobs`)
          }
        />
      </Panel>
    </>
  );
}
