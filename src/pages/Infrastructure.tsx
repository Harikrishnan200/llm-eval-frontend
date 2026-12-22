import type {
  InfrastructureResponse,
  JobAttempt,
  Page,
} from "../services/types";
import { post } from "../services/api";
import { useAuth } from "../services/auth";
import {
  Panel,
  Remote,
  Table,
  Badge,
  Action,
  text,
  date,
} from "../components/shared";
import { Heading, Quota } from "../components/sections";
export function Infrastructure() {
  const user = useAuth().user;
  const admin =
    user?.role === "admin" &&
    (!user.workspace_id || user.workspace_id === "default");
  return (
    <>
      <Heading
        title="Kaggle infrastructure"
        description="Provider connection, configured reservations and historical remote execution."
        action={
          admin && (
            <Action
              label="Test connection"
              run={() => post("/infrastructure/kaggle/test")}
            />
          )
        }
      />
      <div className="two-col">
        <Panel
          title="GPU budget"
          description="Shared account reservations; individual attempts are workspace-private"
        >
          <Quota />
          {admin && (
            <Action
              label="Refresh provider quota"
              run={() => post("/infrastructure/kaggle/quota/refresh")}
            />
          )}
        </Panel>
        <Panel title="Provider status">
          <Remote<InfrastructureResponse> path="/infrastructure/status" refresh>
            {(d) => (
              <>
                <Badge
                  value={d.connection_verified ? "validated" : "unverified"}
                />
                <dl>
                  {Object.entries({
                    Provider: d.provider,
                    "Accelerator preference": d.accelerator_preference,
                    "Concurrency limit": d.concurrency_limit,
                    "Last worker heartbeat": d.worker_heartbeat?.timestamp,
                    "Remote cancellation": "Unavailable",
                    "Live GPU telemetry":
                      "Unavailable; completed-run telemetry only",
                  }).map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{text(v)}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
          </Remote>
        </Panel>
      </div>
      <Panel title="Remote job attempts">
        <Remote<Page<JobAttempt>> path="/infrastructure/jobs" refresh>
          {(d) => (
            <Table
              rows={d.items}
              columns={[
                { label: "Reference", render: (r) => r.remote_ref },
                {
                  label: "Remote status",
                  render: (r) => <Badge value={r.remote_status} />,
                },
                { label: "Attempt", render: (r) => r.number },
                { label: "Submitted", render: (r) => date(r.submitted_at) },
                { label: "Error", render: (r) => r.error || "?" },
              ]}
            />
          )}
        </Remote>
      </Panel>
    </>
  );
}
