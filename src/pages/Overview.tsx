import type { OverviewResponse, LeaderboardResponse } from "../services/types";
import { NewLink } from "./NewLink";
import { Link } from "react-router-dom";
import { ArrowRight, Server, Layers, Activity, Database } from "lucide-react";

import { Panel, Remote, Empty } from "../components/shared";
import { Button } from "../components/ui/button";
import { Chart } from "../components/chart";
import { Heading, Quota, RunTable } from "../components/sections";
export function Overview() {
  return (
    <>
      <Heading
        title="Overview"
        description="Monitor your evaluation workspace, benchmark quality and remote compute."
        action={<NewLink />}
      />
      <Remote<OverviewResponse> path="/analytics/overview" refresh>
        {(data) => (
          <>
            <div className="stats">
              {(
                [
                  ["Registered models", data.models, Layers],
                  ["Evaluation runs", data.runs, Activity],
                  ["Evaluated samples", data.samples, Database],
                  ["Completed runs", data.run_statuses.completed || 0, Server],
                ] as const
              ).map(([label, value, Icon]) => (
                <div className="stat" key={label}>
                  <span>
                    {label}
                    <Icon size={18} />
                  </span>
                  <strong>{value}</strong>
                  <small>Current workspace</small>
                </div>
              ))}
            </div>
            <div className="two-col">
              <Panel
                title="Evaluation quality"
                description="Measured metrics are grouped by compatible configurations."
              >
                <Remote<LeaderboardResponse> path="/leaderboard">
                  {(board) =>
                    board.groups?.length ? (
                      <Chart
                        title="Measured comparison scores"
                        labels={board.groups[0].items.map(
                          (r) => r.model_name || r.model_version_id.slice(0, 8),
                        )}
                        values={board.groups[0].items.map((r) => r.value)}
                      />
                    ) : (
                      <Empty message="No comparable scores yet." />
                    )
                  }
                </Remote>
              </Panel>
              <Panel
                title="Kaggle compute"
                description="Finite batch execution | no local inference"
              >
                <Quota />
                <Button asChild variant="outline">
                  <Link to="/infrastructure">
                    Manage infrastructure <ArrowRight size={15} />
                  </Link>
                </Button>
              </Panel>
            </div>
            <Panel
              title="Recent evaluation runs"
              description="Track execution and inspect results"
              action={<Link to="/runs">All runs</Link>}
            >
              <RunTable rows={data.recent_runs || []} />
            </Panel>
            <div className="quick-links">
              {[
                [
                  "models",
                  "Model registry",
                  "Register model references without downloading weights.",
                ],
                [
                  "suites",
                  "Evaluation suites",
                  "Inspect capability coverage and scorer support.",
                ],
                [
                  "explorer",
                  "Result explorer",
                  "Review real responses and failure reasons.",
                ],
              ].map(([path, title, desc]) => (
                <Link key={path} to={`/${path}`} className="panel quick-link">
                  <Layers />
                  <h2>{title}</h2>
                  <p>{desc}</p>
                  <span>Open module</span>
                </Link>
              ))}
            </div>
          </>
        )}
      </Remote>
    </>
  );
}
