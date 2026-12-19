import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Plus, Trash2, Download, Trophy } from "lucide-react";
import type {
  RankingPolicyCreate,
  RankingRequest,
} from "../services/contracts";
import { post } from "../services/api";
import {
  allPages,
  validateRanking,
  type RankingComponent,
  type RankingPolicy,
  type RankingResult,
} from "../services/rankings";
import type {
  Dataset,
  DatasetVersion,
  EvaluationRun,
  Suite,
} from "../services/types";
import { useCanWrite } from "./sections";
import { Panel, Table, Empty, ErrorBox } from "./shared";
import { Button } from "./ui/button";
const newComponent = (): RankingComponent => ({
  suite: "",
  dataset_version_id: "",
  metric: "",
  weight: 1,
  lower_bound: 0,
  upper_bound: 1,
  higher_is_better: true,
  minimum_samples: 1,
});
function PolicyBuilder({ saved }: { saved: (policy: RankingPolicy) => void }) {
  const cache = useQueryClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [components, setComponents] = useState([newComponent()]);
  const [weights, setWeights] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const resources = useQuery({
    queryKey: ["ranking-resources"],
    queryFn: async () => {
      const [suites, datasets] = await Promise.all([
        allPages<Suite>("/suites"),
        allPages<Dataset>("/datasets"),
      ]);
      const versions = await Promise.all(
        datasets
          .filter((d) => !d.archived)
          .map(async (dataset) =>
            (
              await allPages<DatasetVersion>(`/datasets/${dataset.id}/versions`)
            ).map((version) => ({ ...version, dataset })),
          ),
      );
      return { suites, versions: versions.flat() };
    },
  });
  const suites = [
    ...new Set(components.map((item) => item.suite).filter(Boolean)),
  ];
  const categoryWeights = Object.fromEntries(
    suites.map((suite) => [suite, weights[suite] ?? 1]),
  );
  const save = useMutation({
    mutationFn: () =>
      post<RankingPolicy>("/ranking-policies", {
        name: name.trim(),
        description,
        components,
        category_weights: categoryWeights,
      } satisfies RankingPolicyCreate),
    onSuccess: (policy) => {
      cache.invalidateQueries({ queryKey: ["ranking-policies"] });
      saved(policy);
    },
  });
  function update(index: number, patch: Partial<RankingComponent>) {
    setComponents((items) =>
      items.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  }
  return (
    <Panel
      title="Create ranking policy"
      description="Policies are immutable. Save a new policy when your scoring choices change."
    >
      {resources.isPending ? (
        <div role="status">Loading suites and dataset versions...</div>
      ) : resources.error ? (
        <ErrorBox error={resources.error} retry={() => resources.refetch()} />
      ) : (
        <form
          className="form"
          onSubmit={(event) => {
            event.preventDefault();
            const issue = validateRanking(name, components, categoryWeights);
            setError(issue);
            if (!issue) save.mutate();
          }}
        >
          <label>
            Policy name
            <input
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label>
            Description
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Describe what this ranking measures."
            />
          </label>
          <div className="notice">
            Choose explicit bounds for every metric. Scores outside those bounds
            are clipped. Weights are normalized within each suite, then across
            suites; incomplete coverage is excluded.
          </div>
          {components.map((item, index) => (
            <fieldset key={index} className="ranking-component">
              <legend>Metric {index + 1}</legend>
              <div className="ranking-fields">
                <label>
                  Suite
                  <select
                    required
                    value={item.suite}
                    onChange={(event) =>
                      update(index, {
                        suite: event.target.value,
                        metric: "",
                        dataset_version_id: "",
                      })
                    }
                  >
                    <option value="">Choose suite</option>
                    {resources.data?.suites
                      .filter((s) => s.definition.scorer)
                      .map((suite) => (
                        <option key={suite.id} value={suite.slug}>
                          {suite.name}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Dataset version
                  <select
                    required
                    value={item.dataset_version_id}
                    onChange={(event) =>
                      update(index, { dataset_version_id: event.target.value })
                    }
                  >
                    <option value="">Choose version</option>
                    {resources.data?.versions
                      .filter(
                        (version) => version.dataset.category === item.suite,
                      )
                      .map((version) => (
                        <option key={version.id} value={version.id}>
                          {version.dataset.name} | {version.id.slice(0, 8)} |{" "}
                          {version.sample_count} samples
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Metric
                  <select
                    required
                    value={item.metric}
                    onChange={(event) => {
                      const metric = resources.data?.suites
                        .find((s) => s.slug === item.suite)
                        ?.definition.metrics?.find(
                          (m) => m.name === event.target.value,
                        );
                      update(index, {
                        metric: event.target.value,
                        ...(metric
                          ? {
                              higher_is_better: metric.higher_is_better,
                              lower_bound: metric.range[0] ?? NaN,
                              upper_bound: metric.range[1] ?? NaN,
                            }
                          : {}),
                      });
                    }}
                  >
                    <option value="">Choose metric</option>
                    {resources.data?.suites
                      .find((s) => s.slug === item.suite)
                      ?.definition.metrics?.map((metric) => (
                        <option key={metric.name} value={metric.name}>
                          {metric.name} ({metric.unit})
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Metric weight
                  <input
                    type="number"
                    required
                    min="0.000001"
                    max="1000000"
                    step="any"
                    value={item.weight}
                    onChange={(event) =>
                      update(index, { weight: event.target.valueAsNumber })
                    }
                  />
                </label>
                <label>
                  Lower bound
                  <input
                    type="number"
                    required
                    step="any"
                    value={
                      Number.isNaN(item.lower_bound) ? "" : item.lower_bound
                    }
                    onChange={(event) =>
                      update(index, { lower_bound: event.target.valueAsNumber })
                    }
                  />
                </label>
                <label>
                  Upper bound
                  <input
                    type="number"
                    required
                    step="any"
                    value={
                      Number.isNaN(item.upper_bound) ? "" : item.upper_bound
                    }
                    onChange={(event) =>
                      update(index, { upper_bound: event.target.valueAsNumber })
                    }
                  />
                </label>
                <label>
                  Direction
                  <select
                    disabled
                    value={String(item.higher_is_better)}
                    onChange={(event) =>
                      update(index, {
                        higher_is_better: event.target.value === "true",
                      })
                    }
                  >
                    <option value="true">Higher is better</option>
                    <option value="false">Lower is better</option>
                  </select>
                </label>
                <label>
                  Minimum samples
                  <input
                    type="number"
                    required
                    min="1"
                    max="100000"
                    step="1"
                    value={item.minimum_samples}
                    onChange={(event) =>
                      update(index, {
                        minimum_samples: event.target.valueAsNumber,
                      })
                    }
                  />
                </label>
              </div>
              <Button
                type="button"
                variant="ghost"
                disabled={components.length === 1}
                onClick={() =>
                  setComponents((items) => items.filter((_, i) => i !== index))
                }
              >
                <Trash2 size={14} />
                Remove metric {index + 1}
              </Button>
            </fieldset>
          ))}
          <Button
            type="button"
            variant="outline"
            disabled={components.length >= 30}
            onClick={() => setComponents((items) => [...items, newComponent()])}
          >
            <Plus size={15} />
            Add metric
          </Button>
          {suites.length > 0 && (
            <fieldset className="ranking-component">
              <legend>Category weights</legend>
              <div className="ranking-fields">
                {suites.map((suite) => (
                  <label key={suite}>
                    {suite} weight
                    <input
                      type="number"
                      required
                      min="0.000001"
                      max="1000000"
                      step="any"
                      value={weights[suite] ?? 1}
                      onChange={(event) =>
                        setWeights((current) => ({
                          ...current,
                          [suite]: event.target.valueAsNumber,
                        }))
                      }
                    />
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {error && (
            <div className="notice error" role="alert">
              {error}
            </div>
          )}
          {save.error && <ErrorBox error={save.error} />}
          <Button disabled={save.isPending}>
            {save.isPending ? "Saving..." : "Save policy"}
          </Button>
        </form>
      )}
    </Panel>
  );
}
function PolicyDetails({ policy }: { policy: RankingPolicy }) {
  return (
    <details className="ranking-policy">
      <summary>Policy definition | {policy.name}</summary>
      <p>{policy.definition.description}</p>
      <p>
        Categories:{" "}
        {Object.entries(policy.definition.category_weights)
          .map(([suite, weight]) => `${suite} (${weight})`)
          .join(", ")}
      </p>
      <Table
        rows={policy.definition.components.map((item, index) => ({
          ...item,
          id: String(index),
        }))}
        columns={[
          { label: "Suite", render: (item) => item.suite },
          {
            label: "Dataset version",
            render: (item) => item.dataset_version_id,
          },
          { label: "Metric", render: (item) => item.metric },
          { label: "Weight", render: (item) => item.weight },
          {
            label: "Bounds",
            render: (item) => `${item.lower_bound} to ${item.upper_bound}`,
          },
          {
            label: "Direction",
            render: (item) => (item.higher_is_better ? "Higher" : "Lower"),
          },
          { label: "Minimum samples", render: (item) => item.minimum_samples },
        ]}
      />
    </details>
  );
}
function exportResult(result: RankingResult) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(result, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `ranking-${result.policy.id}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function WeightedRankings() {
  const write = useCanWrite();
  const [policyId, setPolicyId] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [building, setBuilding] = useState(false);
  const policies = useQuery({
    queryKey: ["ranking-policies"],
    queryFn: () => allPages<RankingPolicy>("/ranking-policies"),
  });
  const runs = useQuery({
    queryKey: ["ranking-runs"],
    queryFn: () => allPages<EvaluationRun>("/runs?status=completed"),
  });
  const ranking = useMutation({
    mutationFn: () =>
      post<RankingResult>("/rankings", {
        policy_id: policyId,
        run_ids: selected,
      } satisfies RankingRequest),
  });
  const selectedPolicy = policies.data?.find(
    (policy) => policy.id === policyId,
  );
  return (
    <>
      <Panel
        title="Weighted rankings"
        description="Combine measured metrics using an explicit policy. Only complete, comparable model jobs can rank."
        action={
          write && (
            <Button variant="outline" onClick={() => setBuilding(!building)}>
              {building ? "Close policy builder" : "Create policy"}
            </Button>
          )
        }
      >
        {policies.isPending || runs.isPending ? (
          <div role="status">Loading policies and completed runs...</div>
        ) : policies.error || runs.error ? (
          <ErrorBox
            error={policies.error || runs.error}
            retry={() => {
              policies.refetch();
              runs.refetch();
            }}
          />
        ) : !policies.data?.length ? (
          <Empty message="No ranking policies yet. Create a policy to define metrics and weights." />
        ) : (
          <form
            className="form"
            onSubmit={(event) => {
              event.preventDefault();
              ranking.mutate();
            }}
          >
            <label>
              Ranking policy
              <select
                required
                value={policyId}
                onChange={(event) => {
                  setPolicyId(event.target.value);
                  ranking.reset();
                }}
              >
                <option value="">Choose a policy</option>
                {policies.data.map((policy) => (
                  <option key={policy.id} value={policy.id}>
                    {policy.name}
                  </option>
                ))}
              </select>
            </label>
            {selectedPolicy && <PolicyDetails policy={selectedPolicy} />}
            <fieldset className="ranking-component">
              <legend>Completed evaluation runs</legend>
              {runs.data?.length ? (
                <div className="ranking-run-list">
                  {runs.data.map((run) => (
                    <label key={run.id} className="check">
                      <input
                        type="checkbox"
                        checked={selected.includes(run.id)}
                        onChange={(event) => {
                          setSelected((ids) =>
                            event.target.checked
                              ? [...ids, run.id]
                              : ids.filter((id) => id !== run.id),
                          );
                          ranking.reset();
                        }}
                      />
                      {run.name} <small>{run.id.slice(0, 8)}</small>
                    </label>
                  ))}
                </div>
              ) : (
                <p>No completed runs are available.</p>
              )}
            </fieldset>
            <Button
              disabled={!policyId || !selected.length || ranking.isPending}
            >
              {ranking.isPending ? "Computing..." : "Compute weighted ranking"}
            </Button>
          </form>
        )}
        {ranking.error && <ErrorBox error={ranking.error} />}
      </Panel>
      {building && write && (
        <PolicyBuilder
          saved={(policy) => {
            setPolicyId(policy.id);
            setBuilding(false);
            ranking.reset();
          }}
        />
      )}
      {ranking.data && (
        <Panel
          title="Weighted ranking results"
          action={
            <Button
              variant="outline"
              onClick={() => exportResult(ranking.data!)}
            >
              <Download size={15} />
              Export JSON
            </Button>
          }
        >
          <p>
            Policy: <strong>{ranking.data.policy.name}</strong> | Algorithm{" "}
            {ranking.data.algorithm_version} | Comparison policy{" "}
            {ranking.data.comparison_policy.version}
          </p>
          <div className="notice">
            Required coverage: {ranking.data.coverage.required_components}{" "}
            metrics across {ranking.data.coverage.required_suites.join(", ")}.
            Statistical significance:{" "}
            {ranking.data.statistical_significance.replaceAll("_", " ")}. Scores
            describe the selected policy, not general model ability.
          </div>
          {!ranking.data.groups.length && (
            <Empty message="No model jobs meet this policy's complete coverage and compatibility requirements." />
          )}
          {ranking.data.groups.map((group, index) => (
            <section key={group.compatibility_key} className="ranking-group">
              <h3>
                <Trophy size={17} /> Compatibility group {index + 1}
              </h3>
              <small>Environment key: {group.compatibility_key}</small>
              <Table
                rows={group.items.map((item) => ({ ...item, id: item.job_id }))}
                columns={[
                  { label: "Rank", render: (item) => item.rank },
                  {
                    label: "Model",
                    render: (item) => (
                      <>
                        <strong>
                          {item.model_name || item.model_version_id.slice(0, 8)}
                        </strong>
                        <br />
                        <Link to={`/runs/${item.run_id}`}>View run</Link>
                      </>
                    ),
                  },
                  {
                    label: "Weighted score / 100",
                    render: (item) => item.weighted_score.toFixed(2),
                  },
                  {
                    label: "Categories",
                    render: (item) =>
                      item.categories.map((category) => (
                        <div key={category.suite}>
                          {category.suite}: {(category.score * 100).toFixed(2)}{" "}
                          | {(category.normalized_weight * 100).toFixed(1)}%
                          weight
                        </div>
                      )),
                  },
                ]}
              />
              {group.items.map((item) => (
                <details key={item.job_id} className="ranking-breakdown">
                  <summary>
                    Inspect raw metrics |{" "}
                    {item.model_name || item.model_version_id.slice(0, 8)}
                  </summary>
                  <Table
                    rows={item.components.map((component, index) => ({
                      ...component,
                      id: String(index),
                    }))}
                    columns={[
                      {
                        label: "Metric",
                        render: (c) => `${c.suite} / ${c.metric}`,
                      },
                      {
                        label: "Dataset",
                        render: (c) => c.dataset_version_id,
                      },
                      { label: "Raw", render: (c) => c.raw_value },
                      {
                        label: "Normalized",
                        render: (c) => c.normalized_value.toFixed(4),
                      },
                      {
                        label: "Bounds",
                        render: (c) => `${c.lower_bound} to ${c.upper_bound}`,
                      },
                      {
                        label: "Direction",
                        render: (c) =>
                          c.higher_is_better ? "Higher" : "Lower",
                      },
                      { label: "Weight", render: (c) => c.weight },
                      { label: "Samples", render: (c) => c.sample_count },
                      {
                        label: "Clipped",
                        render: (c) => (c.clipped ? "Yes" : "No"),
                      },
                    ]}
                  />
                </details>
              ))}
            </section>
          ))}
          <h3>Excluded jobs ({ranking.data.excluded.length})</h3>
          {ranking.data.excluded.length ? (
            <Table
              rows={ranking.data.excluded.map((item) => ({
                ...item,
                id: item.job_id,
              }))}
              columns={[
                {
                  label: "Model version",
                  render: (item) => item.model_version_id,
                },
                {
                  label: "Run",
                  render: (item) => (
                    <Link to={`/runs/${item.run_id}`}>
                      {item.run_id.slice(0, 8)}
                    </Link>
                  ),
                },
                { label: "Reason", render: (item) => item.reason },
              ]}
            />
          ) : (
            <p>No jobs were excluded.</p>
          )}
        </Panel>
      )}
    </>
  );
}
