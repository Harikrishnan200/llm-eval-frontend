import type { Page, Json as JsonValue } from "../services/types";
import { useState } from "react";
import { Button } from "./ui/button";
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
  const [offset, setOffset] = useState(0);
  return (
    <Panel
      title="CPU code verification"
      description="Kaggle model generation finishes before isolated CPU checks determine the final job status."
    >
      <div className="notice">
        Experimental Python function checks compare generated return values with
        your test cases in an isolated CPU worker. This is a custom function
        evaluation, not a full coding benchmark reproduction.
      </div>
      <Remote<Page<CodeExecution>>
        path={`/runs/${id}/code-executions?limit=100&offset=${offset}`}
        refresh
      >
        {(data) => (
          <>
            {data.items.length ? (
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
                  {item.error && (
                    <div className="notice error">{item.error}</div>
                  )}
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
            )}
            <div className="pagination">
              <Button
                variant="outline"
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - 100))}
              >
                Previous reports
              </Button>
              <span>Page {Math.floor(offset / 100) + 1}</span>
              <Button
                variant="outline"
                disabled={!data.has_more}
                onClick={() => setOffset(offset + 100)}
              >
                Next reports
              </Button>
            </div>
          </>
        )}
      </Remote>
    </Panel>
  );
}
