import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Plus, Trash2 } from "lucide-react";
import type { DatasetCreate, SamplesCreate } from "../services/contracts";
import { post, ApiError } from "../services/api";
import type {
  Dataset,
  DatasetVersion,
  DatasetSample,
  Page,
  Suite,
  InfrastructureResponse,
} from "../services/types";
import { allPages } from "../services/rankings";
import {
  buildCodeSample,
  canonical,
  type CodeTaskDraft,
} from "../services/code-tasks";
import { Panel, Remote, ErrorBox } from "./shared";
import { Button } from "./ui/button";
import { useCanWrite } from "./sections";
const initial = (): CodeTaskDraft => ({
  name: "",
  sampleId: "",
  instruction: "",
  entryPoint: "",
  cases: [{ args: "[]", kwargs: "{}", expected: "", kind: "acceptance" }],
});
function TaskForm() {
  const cache = useQueryClient();
  const [draft, setDraft] = useState(initial);
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [version, setVersion] = useState<DatasetVersion | null>(null);
  const [frozen, setFrozen] = useState<ReturnType<
    typeof buildCodeSample
  > | null>(null);
  const [busy, setBusy] = useState(false);
  const [ambiguous, setAmbiguous] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const locked = busy || !!frozen;
  function update(patch: Partial<CodeTaskDraft>) {
    setError(null);
    setDraft((current) => ({ ...current, ...patch }));
  }
  async function reconcile(
    id: string,
    sample: ReturnType<typeof buildCodeSample>,
  ) {
    const versions = await allPages<DatasetVersion>(`/datasets/${id}/versions`);
    for (const candidate of versions) {
      const samples = await allPages<DatasetSample>(
        `/datasets/${id}/samples?version_id=${candidate.id}`,
      );
      if (
        samples.some(
          (row) =>
            row.sample_id === sample.sample_id &&
            canonical(row.content.input) === canonical(sample.input) &&
            canonical(row.content.metadata) === canonical(sample.metadata),
        )
      ) {
        setVersion(candidate);
        setAmbiguous(false);
        cache.invalidateQueries();
        return true;
      }
    }
    return false;
  }
  async function save() {
    setBusy(true);
    setError(null);
    try {
      const sample = frozen ?? buildCodeSample(draft);
      setFrozen(sample);
      let target = dataset;
      if (!target) {
        try {
          target = await post<Dataset>("/datasets", {
            name: draft.name.trim(),
            category: sample.category,
            sensitive: true,
          } satisfies DatasetCreate);
          setDataset(target);
        } catch (error) {
          if (
            error instanceof ApiError &&
            error.status >= 400 &&
            error.status < 500
          ) {
            setFrozen(null);
            throw error;
          }
          setAmbiguous(true);
          throw new Error(
            "Dataset creation could not be confirmed. Check the dataset registry before creating another task.",
            { cause: error },
          );
        }
      }
      if (ambiguous) {
        if (await reconcile(target.id, sample)) return;
        setAmbiguous(false);
      }
      try {
        const saved = await post<DatasetVersion>(
          `/datasets/${target.id}/samples`,
          { samples: [sample] } satisfies SamplesCreate,
        );
        setVersion(saved);
        cache.invalidateQueries();
      } catch (error) {
        if (error instanceof ApiError && error.status === 409) {
          setAmbiguous(true);
          if (await reconcile(target.id, sample)) return;
          throw new Error(
            "Task save conflicted with another request. Reconcile and retry the same task.",
            { cause: error },
          );
        }
        if (
          error instanceof ApiError &&
          error.status >= 400 &&
          error.status < 500
        ) {
          setFrozen(null);
          throw error;
        }
        setAmbiguous(true);
        if (!(await reconcile(target.id, sample)))
          throw new Error(
            "Task save could not be confirmed. Keep this dataset and use Reconcile and retry task save; a new dataset will not be created.",
            { cause: error },
          );
      }
    } catch (error) {
      setError(error as Error);
    } finally {
      setBusy(false);
    }
  }
  if (version && dataset)
    return (
      <div role="status">
        <h3>Code task saved</h3>
        <p>
          One task was saved in immutable version {version.id}. This dataset is
          marked sensitive.
        </p>
        <Button asChild>
          <Link to={`/datasets/${dataset.id}`}>View code task dataset</Link>
        </Button>
      </div>
    );
  return (
    <form
      className="form"
      aria-label="Code task creator"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <div className="notice">
        Experimental Python function tasks. The model generates a function; an
        isolated CPU worker checks its return values against your test cases.
        Inference runs on Kaggle before CPU verification.
      </div>
      <fieldset className="code-task-fields" disabled={locked}>
        <label>
          Code dataset name
          <input
            required
            maxLength={200}
            disabled={!!dataset}
            value={draft.name}
            onChange={(event) => update({ name: event.target.value })}
          />
        </label>
        <label>
          Sample ID
          <input
            required
            value={draft.sampleId}
            onChange={(event) => update({ sampleId: event.target.value })}
          />
        </label>
        <label>
          Task instruction
          <textarea
            required
            rows={4}
            value={draft.instruction}
            onChange={(event) => update({ instruction: event.target.value })}
          />
        </label>
        <label>
          Function entry point
          <input
            required
            placeholder="function_name"
            value={draft.entryPoint}
            onChange={(event) => update({ entryPoint: event.target.value })}
          />
        </label>

        <h3>Test cases</h3>
        <p>
          Arguments and expected return values use JSON. Use an array for
          positional arguments and an object for keyword arguments. Maximum 12
          cases.
        </p>
        {draft.cases.map((item, index) => (
          <fieldset key={index} className="ranking-component">
            <legend>Test case {index + 1}</legend>
            <div className="ranking-fields">
              <label>
                Positional arguments JSON
                <textarea
                  required
                  value={item.args}
                  onChange={(event) =>
                    update({
                      cases: draft.cases.map((row, i) =>
                        i === index
                          ? { ...row, args: event.target.value }
                          : row,
                      ),
                    })
                  }
                />
              </label>
              <label>
                Keyword arguments JSON
                <textarea
                  required
                  value={item.kwargs}
                  onChange={(event) =>
                    update({
                      cases: draft.cases.map((row, i) =>
                        i === index
                          ? { ...row, kwargs: event.target.value }
                          : row,
                      ),
                    })
                  }
                />
              </label>
              <label>
                Expected return JSON
                <textarea
                  required
                  value={item.expected}
                  onChange={(event) =>
                    update({
                      cases: draft.cases.map((row, i) =>
                        i === index
                          ? { ...row, expected: event.target.value }
                          : row,
                      ),
                    })
                  }
                />
              </label>
              <label>
                Test purpose
                <select
                  value={item.kind}
                  onChange={(event) =>
                    update({
                      cases: draft.cases.map((row, i) =>
                        i === index
                          ? {
                              ...row,
                              kind: event.target.value as
                                "acceptance" | "regression",
                            }
                          : row,
                      ),
                    })
                  }
                >
                  <option value="acceptance">Acceptance</option>
                  <option value="regression">Regression</option>
                </select>
              </label>
            </div>
            <Button
              type="button"
              variant="ghost"
              disabled={draft.cases.length === 1}
              onClick={() =>
                update({ cases: draft.cases.filter((_, i) => i !== index) })
              }
            >
              <Trash2 size={14} />
              Remove case {index + 1}
            </Button>
          </fieldset>
        ))}
        <Button
          type="button"
          variant="outline"
          disabled={draft.cases.length >= 12}
          onClick={() =>
            update({
              cases: [
                ...draft.cases,
                { args: "[]", kwargs: "{}", expected: "", kind: "acceptance" },
              ],
            })
          }
        >
          <Plus size={14} />
          Add test case
        </Button>
      </fieldset>
      {dataset && (
        <p>
          Dataset created:{" "}
          <Link to={`/datasets/${dataset.id}`}>{dataset.name}</Link>. Recovery
          keeps this ID.
        </p>
      )}
      {error && <ErrorBox error={error} />}
      <Button disabled={busy || (ambiguous && !dataset)}>
        {busy
          ? "Saving task..."
          : ambiguous
            ? "Reconcile and retry task save"
            : "Save code task dataset"}
      </Button>
    </form>
  );
}
export function CodeTaskBuilder() {
  const write = useCanWrite();
  const [mode, setMode] = useState<string | null>(null);
  if (!write) return null;
  return (
    <Remote<Page<Suite>> path="/suites">
      {(data) => {
        const suites = data.items.filter(
          (item) => item.definition.scorer === "coding",
        );
        return suites.length ? (
          <Panel
            title="Custom code tasks"
            description="Create return-value tests for ordinary Python functions."
          >
            <Remote<InfrastructureResponse> path="/infrastructure/status">
              {(status) => (
                <p className="notice">
                  {status.code_executor?.ready
                    ? "The isolated CPU verification worker is ready."
                    : "The isolated CPU worker is not ready. You can save tasks now; configure the worker before running evaluations."}
                </p>
              )}
            </Remote>
            {suites.some(
              (suite) =>
                suite.definition.implementation_origin === "legacy_custom",
            ) && (
              <p className="notice">
                Legacy custom Python function checks remain available. Framework
                benchmark coverage is listed in the evaluation framework
                catalog.
              </p>
            )}
            <div className="actions">
              {suites.map((suite) => (
                <Button
                  key={suite.id}
                  variant={mode === suite.slug ? "default" : "outline"}
                  onClick={() => setMode(suite.slug)}
                >
                  Python function task
                </Button>
              ))}
            </div>
            {mode && <TaskForm key={mode} />}
          </Panel>
        ) : null;
      }}
    </Remote>
  );
}
