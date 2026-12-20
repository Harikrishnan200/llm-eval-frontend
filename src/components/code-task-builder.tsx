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
const initial = (agent: boolean): CodeTaskDraft => ({
  name: "",
  sampleId: "",
  instruction: "",
  entryPoint: "",
  agent,
  entryModule: "",
  maxSteps: 3,
  cases: [{ args: "[]", kwargs: "{}", expected: "", kind: "acceptance" }],
  files: [],
});
function TaskForm({ agent }: { agent: boolean }) {
  const cache = useQueryClient();
  const [draft, setDraft] = useState(() => initial(agent));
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
        Experimental Python {agent ? "repository-agent" : "function"} tasks.{" "}
        {agent
          ? "The agent uses bounded in-memory list/read/write/finish tools. This is not an interactive terminal or a full SWE-bench evaluation."
          : "The model generates a function; an isolated CPU worker checks its return values against your test cases."}{" "}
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
        {agent && (
          <>
            <label>
              Entry module
              <input
                required
                placeholder="package.module"
                value={draft.entryModule}
                onChange={(event) =>
                  update({ entryModule: event.target.value })
                }
              />
            </label>
            <label>
              Maximum agent steps
              <input
                required
                type="number"
                min={1}
                max={6}
                value={draft.maxSteps}
                onChange={(event) =>
                  update({ maxSteps: event.target.valueAsNumber })
                }
              />
            </label>
          </>
        )}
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
        {agent && (
          <>
            <h3>Repository files</h3>
            <p>
              Up to 20 files, 64 KiB per file and 128 KiB total. Supported: .py,
              .md, .txt, .json, .toml, .cfg and .ini. Use relative paths without
              hidden directories.
            </p>
            {draft.files.map((file, index) => (
              <fieldset key={index} className="ranking-component">
                <legend>File {index + 1}</legend>
                <label>
                  Relative file path
                  <input
                    required
                    placeholder="package/module.py"
                    value={file.path}
                    onChange={(event) =>
                      update({
                        files: draft.files.map((row, i) =>
                          i === index
                            ? { ...row, path: event.target.value }
                            : row,
                        ),
                      })
                    }
                  />
                </label>
                <label>
                  File source
                  <textarea
                    rows={8}
                    value={file.source}
                    spellCheck={false}
                    onChange={(event) =>
                      update({
                        files: draft.files.map((row, i) =>
                          i === index
                            ? { ...row, source: event.target.value }
                            : row,
                        ),
                      })
                    }
                  />
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() =>
                    update({ files: draft.files.filter((_, i) => i !== index) })
                  }
                >
                  Remove file {index + 1}
                </Button>
              </fieldset>
            ))}
            <Button
              type="button"
              variant="outline"
              disabled={draft.files.length >= 20}
              onClick={() =>
                update({ files: [...draft.files, { path: "", source: "" }] })
              }
            >
              <Plus size={14} />
              Add repository file
            </Button>
          </>
        )}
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
        const suites = data.items.filter((item) =>
          ["coding", "agentic_coding"].includes(item.definition.scorer || ""),
        );
        return suites.length ? (
          <Panel
            title="Custom code tasks"
            description="Create return-value tests for Python functions or bounded repository repair tasks."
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
            <div className="actions">
              {suites.map((suite) => (
                <Button
                  key={suite.id}
                  variant={mode === suite.slug ? "default" : "outline"}
                  onClick={() => setMode(suite.slug)}
                >
                  {suite.definition.scorer === "agentic_coding"
                    ? "Repository agent task"
                    : "Python function task"}
                </Button>
              ))}
            </div>
            {mode && (
              <TaskForm
                key={mode}
                agent={
                  suites.find((suite) => suite.slug === mode)?.definition
                    .scorer === "agentic_coding"
                }
              />
            )}
          </Panel>
        ) : null;
      }}
    </Remote>
  );
}
