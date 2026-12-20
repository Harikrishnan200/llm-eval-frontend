import type { Items, Json as JsonValue } from "../services/types";
import { Panel, Remote, Badge, Empty, Table, Json, date } from "./shared";
export interface CodeCase {
  case_index: number;
  kind: string;
  passed: boolean;
  reason?: string | null;
  duration_ms?: number | null;
}
export interface CodeExecution {
  id: string;
  job_id: string;
  sample_result_id: string;
  status: string;
  error: string | null;
  created_at: string;
  started_at: string | null;
  report: {
    scores?: Record<string, number>;
    cases?: CodeCase[];
    baseline_cases?: CodeCase[];
    agent_steps?: number;
    agent_finished?: boolean;
    reason?: string | null;
    profile?: JsonValue;
  } | null;
}
function Cases({ rows, title }: { rows: CodeCase[]; title: string }) {
  return (
    <section>
      <h3>{title}</h3>
      <p>
        {rows.filter((item) => item.passed).length} passed / {rows.length}{" "}
        checked
      </p>
      <Table
        rows={rows.map((item, index) => ({ ...item, id: String(index) }))}
        columns={[
          { label: "Case", render: (item) => item.case_index + 1 },
          { label: "Purpose", render: (item) => item.kind },
          {
            label: "Result",
            render: (item) => (
              <Badge value={item.passed ? "passed" : "failed"} />
            ),
          },
          {
            label: "Reason",
            render: (item) => item.reason || "No additional reason",
          },
          {
            label: "Duration",
            render: (item) =>
              item.duration_ms == null
                ? "Not measured"
                : `${item.duration_ms.toFixed(2)} ms`,
          },
        ]}
      />
    </section>
  );
}
export function CodeReports({ id }: { id: string }) {
  return (
    <Panel
      title="CPU code verification"
      description="Kaggle model generation finishes before isolated CPU checks determine the final job status."
    >
      <div className="notice">
        Experimental Python function checks and bounded repository repair. Agent
        tools are in-memory list/read/write/finish operations; no interactive
        terminal or full SWE-bench equivalence is claimed.
      </div>
      <Remote<Items<CodeExecution>>
        path={`/runs/${id}/code-executions`}
        refresh
      >
        {(data) =>
          data.items.length ? (
            data.items.map((item) => (
              <section key={item.id} className="code-report">
                <div className="row">
                  <h3>Verification {item.id.slice(0, 8)}</h3>
                  <Badge value={item.status} />
                </div>
                <p>
                  <small>
                    Job {item.job_id} | Created {date(item.created_at)} |
                    Started {date(item.started_at)}
                  </small>
                </p>
                {item.error && <div className="notice error">{item.error}</div>}
                {item.report?.reason && <p>{item.report.reason}</p>}
                {item.report?.scores && (
                  <dl>
                    {Object.entries(item.report.scores).map(
                      ([metric, value]) => (
                        <div key={metric}>
                          <dt>{metric.replaceAll("_", " ")}</dt>
                          <dd>
                            {Number.isFinite(value)
                              ? `${(value * 100).toFixed(2)}%`
                              : "Not available"}
                          </dd>
                        </div>
                      ),
                    )}
                  </dl>
                )}
                {item.report?.agent_steps !== undefined && (
                  <p>
                    Agent steps: <strong>{item.report.agent_steps}</strong> |
                    Finished: {item.report.agent_finished ? "Yes" : "No"}
                  </p>
                )}
                {!!item.report?.baseline_cases?.length && (
                  <Cases
                    rows={item.report.baseline_cases}
                    title="Baseline regression checks"
                  />
                )}
                {!!item.report?.cases?.length && (
                  <Cases rows={item.report.cases} title="Final test cases" />
                )}
                {!item.report && (
                  <p>No verification report has been recorded yet.</p>
                )}
                {item.report?.profile && (
                  <details>
                    <summary>Execution profile</summary>
                    <Json value={item.report.profile} />
                  </details>
                )}
              </section>
            ))
          ) : (
            <Empty message="No CPU code verification records for this run." />
          )
        }
      </Remote>
    </Panel>
  );
}
