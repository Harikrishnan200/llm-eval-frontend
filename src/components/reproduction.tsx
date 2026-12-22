import { useState } from "react";
import { useMutation, useQueries, useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../services/api";
import type {
  EvaluationRun,
  Items,
  Model,
  ModelVersion,
  Page,
} from "../services/types";
import { Badge, ErrorBox, Json, Modal, Panel, Remote, Table } from "./shared";
import { Button } from "./ui/button";

type Metric = {
  id: string;
  suite: string;
  dataset_version: string;
  metric: string;
  value: number;
};
type Policy = {
  id: string;
  name: string;
  thresholds?: Record<string, unknown>;
};

export function ReplayRun({
  run,
  regression = false,
}: {
  run: EvaluationRun;
  regression?: boolean;
}) {
  return (
    <Modal
      title={
        regression ? "Compare a new model version" : "Reproduce evaluation"
      }
      trigger={
        <Button variant="outline">
          {regression ? "Compare new version" : "Reproduce"}
        </Button>
      }
    >
      <ReplayForm run={run} regression={regression} />
    </Modal>
  );
}

function ReplayForm({
  run,
  regression,
}: {
  run: EvaluationRun;
  regression: boolean;
}) {
  const navigate = useNavigate();
  const [name, setName] = useState(
    `${run.name} — ${regression ? "regression" : "reproduced"}`.slice(0, 200),
  );
  const [accepted, setAccepted] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [policy, setPolicy] = useState("");
  const [newPolicyId, setNewPolicyId] = useState("");
  const [limits, setLimits] = useState<Record<string, number>>({});
  const [key, setKey] = useState(() => crypto.randomUUID());
  const models = useQuery({
    queryKey: ["replay-models"],
    enabled: regression,
    queryFn: () => api<Page<Model>>("/models?limit=200"),
  });
  const versions = useQueries({
    queries: (models.data?.items || []).map((model) => ({
      queryKey: ["model-versions", model.id],
      queryFn: () =>
        api<Page<ModelVersion>>(`/models/${model.id}/versions?limit=200`),
    })),
  });
  const metrics = useQuery({
    queryKey: ["replay-metrics", run.id],
    enabled: regression,
    queryFn: () => api<Items<Metric>>(`/runs/${run.id}/metrics`),
  });
  const policies = useQuery({
    queryKey: ["replay-policies"],
    enabled: regression,
    queryFn: () => api<Page<Policy>>("/quality-policies"),
  });
  const allVersions = versions.flatMap((result) => result.data?.items || []);
  const lineageIds = new Set(
    allVersions
      .filter((version) =>
        run.config.models.some((model) => model.version_id === version.id),
      )
      .map((version) => version.model_id),
  );
  const candidates = allVersions.filter(
    (version) =>
      lineageIds.has(version.model_id) &&
      version.config.validation_status === "validated",
  );
  const uniqueMetrics = [
    ...new Map(
      (metrics.data?.items || []).map((metric) => [
        `regression.${metric.suite}.${metric.dataset_version}.${metric.metric}`,
        metric,
      ]),
    ).entries(),
  ];
  function changed() {
    setKey(crypto.randomUUID());
    setNewPolicyId("");
  }
  const submit = useMutation({
    mutationFn: async () => {
      let policyId = policy || newPolicyId;
      if (regression && !policyId) {
        const result = await api<Policy>("/quality-policies", {
          method: "POST",
          body: JSON.stringify({
            name: `${name} thresholds`.slice(0, 200),
            thresholds: Object.fromEntries(
              uniqueMetrics.map(([metric]) => [
                metric,
                { operator: "max", value: limits[metric] ?? 0 },
              ]),
            ),
          }),
        });
        policyId = result.id;
        setNewPolicyId(policyId);
      }
      return api<EvaluationRun>(`/runs/${run.id}/reproduce`, {
        method: "POST",
        headers: { "Idempotency-Key": key },
        body: JSON.stringify({
          name,
          data_policy_accepted: accepted,
          ...(regression
            ? {
                candidate_model_version_ids: selected,
                quality_policy_id: policyId,
              }
            : {}),
        }),
      });
    },
    onSuccess: (result) => navigate(`/runs/${result.id}`),
  });
  const error = [models, metrics, policies, ...versions].find(
    (query) => query.isError,
  )?.error;
  return (
    <form
      className="form"
      onSubmit={(event) => {
        event.preventDefault();
        submit.mutate();
      }}
    >
      <p>
        {regression
          ? "The selected documents, benchmark definitions, seed, precision and retained runner stay frozen. Choose candidate model versions and quality thresholds."
          : "The model revision, selected documents, benchmark definitions, seed, precision and retained runner stay frozen."}
      </p>
      <p>
        Source run: {run.id}. Kaggle hardware availability can vary; comparisons
        require compatible measured hardware.
      </p>
      <label>
        Run name
        <input
          aria-label="Reproduction run name"
          maxLength={200}
          required
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            changed();
          }}
        />
      </label>
      {regression && (
        <>
          <fieldset>
            <legend>Candidate model versions</legend>
            {models.isPending || versions.some((query) => query.isPending) ? (
              <p>Loading versions...</p>
            ) : !candidates.length ? (
              <p>
                No compatible model lineage found. Register another version of
                the baseline model first.
              </p>
            ) : (
              candidates.map((version) => (
                <label className="check" key={version.id}>
                  <input
                    type="checkbox"
                    checked={selected.includes(version.id)}
                    onChange={(event) => {
                      setSelected((current) =>
                        event.target.checked
                          ? [
                              ...current.filter(
                                (id) =>
                                  allVersions.find((v) => v.id === id)
                                    ?.model_id !== version.model_id,
                              ),
                              version.id,
                            ]
                          : current.filter((id) => id !== version.id),
                      );
                      changed();
                    }}
                  />
                  {
                    models.data?.items.find(
                      (model) => model.id === version.model_id,
                    )?.name
                  }{" "}
                  | {version.revision.slice(0, 12)}
                </label>
              ))
            )}
          </fieldset>
          <label>
            Quality policy
            <select
              aria-label="Regression quality policy"
              value={policy}
              onChange={(event) => {
                setPolicy(event.target.value);
                changed();
              }}
            >
              <option value="">Create thresholds below</option>
              {policies.data?.items
                .filter((item) => {
                  const keys = Object.keys(item.thresholds || {});
                  return (
                    keys.some((key) => key.startsWith("regression.")) &&
                    keys.every((key) =>
                      uniqueMetrics.some(
                        ([metric]) =>
                          key === metric || "regression." + key === metric,
                      ),
                    )
                  );
                })
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
            </select>
          </label>
          {!policy && (
            <fieldset>
              <legend>Maximum allowed deterioration</legend>
              <p>
                Absolute metric units, with direction handled automatically.
                Zero rejects any deterioration. These are observed changes, not
                statistical significance tests.
              </p>
              {uniqueMetrics.map(([metric, row]) => (
                <label key={metric}>
                  {row.suite} / {row.metric}
                  <input
                    aria-label={`Maximum deterioration ${row.metric}`}
                    type="number"
                    required
                    min={0}
                    step="any"
                    value={limits[metric] ?? 0}
                    onChange={(event) => {
                      setLimits((current) => ({
                        ...current,
                        [metric]: Number(event.target.value),
                      }));
                      changed();
                    }}
                  />
                </label>
              ))}
            </fieldset>
          )}
        </>
      )}
      <label className="check">
        <input
          type="checkbox"
          checked={accepted}
          onChange={(event) => {
            setAccepted(event.target.checked);
            changed();
          }}
        />
        I accept private Kaggle uploads and the GPU budget required for a new
        evaluation.
      </label>
      {error && <ErrorBox error={error} />}
      {submit.error && <ErrorBox error={submit.error} />}
      <Button
        disabled={
          !accepted ||
          !name.trim() ||
          submit.isPending ||
          (regression &&
            (!selected.length ||
              !!error ||
              metrics.isPending ||
              (!policy && !uniqueMetrics.length)))
        }
      >
        {submit.isPending
          ? "Starting..."
          : regression
            ? "Start regression evaluation"
            : "Start reproduced evaluation"}
      </Button>
    </form>
  );
}

type RegressionMetric = {
  metric: string;
  suite: string;
  baseline_value: number;
  candidate_value: number;
  delta: number;
  absolute_regression: number;
  higher_is_better: boolean;
  passed: boolean | null;
  threshold: { operator: string; value: number } | null;
};
type Report = {
  baseline_run_id: string | null;
  comparable: boolean;
  reason?: string;
  note: string;
  quality_gate: EvaluationRun["quality_gate"];
  items: {
    job_id: string;
    model_name?: string;
    candidate_revision?: string;
    baseline_revision?: string;
    comparable: boolean;
    reason?: string;
    metrics: RegressionMetric[];
  }[];
};

export function RegressionResults({ run }: { run: EvaluationRun }) {
  return (
    <Panel title="Regression results">
      <Remote<Report> path={`/runs/${run.id}/regression`} refresh>
        {(report) => (
          <>
            {!report.baseline_run_id ? (
              <p>
                No baseline configured. Open a completed evaluation and choose
                Compare new version.
              </p>
            ) : (
              <>
                <p>
                  Baseline:{" "}
                  <Link to={`/runs/${report.baseline_run_id}`}>
                    {report.baseline_run_id}
                  </Link>
                </p>
                <Badge
                  value={report.comparable ? "comparable" : "not_comparable"}
                />
                {report.reason && <p>{report.reason.replaceAll("_", " ")}</p>}
                <p>{report.note}</p>
                <p>
                  Quality gate:{" "}
                  <Badge
                    value={
                      report.quality_gate &&
                      typeof report.quality_gate === "object" &&
                      !Array.isArray(report.quality_gate) &&
                      typeof report.quality_gate.passed === "boolean"
                        ? report.quality_gate.passed
                          ? "passed"
                          : "failed"
                        : "pending"
                    }
                  />
                </p>
                <details>
                  <summary>Threshold details</summary>
                  <Json value={report.quality_gate} />
                </details>
                {report.items.map((job) => (
                  <section key={job.job_id}>
                    <h3>{job.model_name || `Job ${job.job_id.slice(0, 8)}`}</h3>
                    <p>
                      {job.baseline_revision?.slice(0, 12) ||
                        "Recorded baseline"}{" "}
                      →{" "}
                      {job.candidate_revision?.slice(0, 12) ||
                        "Recorded candidate"}
                    </p>
                    {job.reason && <p>{job.reason.replaceAll("_", " ")}</p>}
                    <Table
                      rows={job.metrics.map((metric, index) => ({
                        ...metric,
                        id: String(index),
                      }))}
                      columns={[
                        {
                          label: "Metric",
                          render: (row) => `${row.suite} / ${row.metric}`,
                        },
                        {
                          label: "Baseline",
                          render: (row) => row.baseline_value,
                        },
                        {
                          label: "Candidate",
                          render: (row) => row.candidate_value,
                        },
                        {
                          label: "Change",
                          render: (row) => row.delta.toFixed(6),
                        },
                        {
                          label: "Deterioration",
                          render: (row) => row.absolute_regression.toFixed(6),
                        },
                        {
                          label: "Threshold",
                          render: (row) =>
                            row.threshold
                              ? `${row.threshold.operator} ${row.threshold.value}`
                              : "Not configured",
                        },
                        {
                          label: "Result",
                          render: (row) => (
                            <Badge
                              value={
                                row.passed === null
                                  ? "not_configured"
                                  : row.passed
                                    ? "passed"
                                    : "failed"
                              }
                            />
                          ),
                        },
                      ]}
                    />
                  </section>
                ))}
              </>
            )}
          </>
        )}
      </Remote>
    </Panel>
  );
}
