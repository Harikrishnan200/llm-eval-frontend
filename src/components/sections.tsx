import type {
  NamedEntity,
  Entity,
  EvaluationRun,
  SampleResult,
  QuotaResponse,
} from "../services/types";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../services/api";
import { useState } from "react";
import { useAuth } from "../services/auth";
import {
  Remote,
  Table,
  Badge,
  Json,
  Action,
  Modal,
  text,
  date,
} from "./shared";
import { Button } from "./ui/button";
import { type Field } from "./form";
export const titles: Record<string, string> = {
  "/": "Overview",
  "/models": "Model registry",
  "/datasets": "Datasets",
  "/suites": "Evaluation suites",
  "/new": "New evaluation",
  "/runs": "Evaluation runs",
  "/leaderboard": "Leaderboard",
  "/explorer": "Result explorer",
  "/playground": "Playground history",
  "/infrastructure": "Kaggle infrastructure",
  "/settings": "Settings",
};
export const useCanWrite = () => useAuth().user?.role !== "viewer";
export const nameColumn = (resource: string) => ({
  label: "Name",
  render: (r: NamedEntity) => (
    <Link className="name-link" to={`/${resource}/${r.id}`}>
      {r.name || r.id.slice(0, 8)}
    </Link>
  ),
});
export const created = {
  label: "Created",
  render: (r: Entity) => date(r.created_at),
};
export const status = {
  label: "Status",
  render: (r: { status?: string; validation_status?: string }) => (
    <Badge value={r.status || r.validation_status} />
  ),
};
export const modelFields: Field[] = [
  { name: "name", label: "Display name", required: true },
  {
    name: "repository_id",
    label: "Hugging Face repository or URL",
    required: true,
  },
  {
    name: "context_length",
    label: "Configured context length",
    type: "number",
    value: 4096,
  },
  {
    name: "quantization",
    label: "Precision",
    options: ["fp16", "int8", "int4"],
    value: "fp16",
  },
  { name: "description", label: "Description", type: "textarea" },
];
export function Heading({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}
export function Quota() {
  return (
    <Remote<QuotaResponse> path="/infrastructure/quota">
      {(q) => (
        <div className="quota">
          <div className="row">
            <span>Reserved upper bound</span>
            <strong>
              {q.reserved_upper_bound_hours.toFixed(2)}h / {q.budget_hours}h
            </strong>
          </div>
          <progress
            max={q.budget_hours || 1}
            value={Math.min(q.reserved_upper_bound_hours, q.budget_hours)}
          />
          <p>
            {q.estimated_remaining_hours.toFixed(2)}h estimated remaining |
            rolling {q.window_days} days
          </p>
          <div className="notice">
            Reservations use full job ceilings. They are not actual GPU usage.
          </div>
          {q.authoritative_balance && (
            <p>
              Last provider snapshot: {date(q.authoritative_balance.checked_at)}
              <br />
              GPU remaining:{" "}
              {q.authoritative_balance.resources?.gpu?.remaining_hours ??
                "Unavailable"}
              h
            </p>
          )}
        </div>
      )}
    </Remote>
  );
}
export function RunTable({ rows }: { rows: EvaluationRun[] }) {
  return (
    <Table
      rows={rows}
      columns={[
        nameColumn("runs"),
        status,
        {
          label: "Models",
          render: (r) => r.config?.models?.map((m) => m.name).join(", "),
        },
        created,
      ]}
    />
  );
}
export function RetryRun({ id }: { id: string }) {
  const nav = useNavigate();
  const [key] = useState(() => crypto.randomUUID());
  return (
    <Action
      label="Retry as new run"
      confirm
      run={async () => {
        const r = await api<EvaluationRun>("/runs/" + id + "/retry", {
          method: "POST",
          headers: { "Idempotency-Key": key },
        });
        nav("/runs/" + r.id);
      }}
    />
  );
}
export function SampleTable({ rows }: { rows: SampleResult[] }) {
  return (
    <Table
      rows={rows}
      columns={[
        { label: "Sample", render: (r) => r.sample_id },
        {
          label: "Recorded output",
          render: (r) => (
            <div className="sample-text">
              {["multiple_choice", "likelihood"].includes(
                r.content.output_kind || "",
              ) && <small>Likelihood evaluation</small>}
              {r.content.output_kind === "loglikelihood_rolling" && (
                <small>Rolling likelihood evaluation</small>
              )}
              {r.content.output_kind === "generate_until" && (
                <small>Text generation</small>
              )}
              <div>{r.content.response ?? "No generated text recorded"}</div>
            </div>
          ),
        },
        { label: "Scores", render: (r) => text(r.content.scores) },
        {
          label: "Details",
          render: (r) => (
            <Modal
              title={`Sample ${r.sample_id}`}
              trigger={<Button variant="outline">Inspect</Button>}
            >
              <Json value={r.content} />
            </Modal>
          ),
        },
      ]}
    />
  );
}
