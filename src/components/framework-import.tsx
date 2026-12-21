import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { api, post, ApiError } from "../services/api";
import type { Dataset, DatasetVersion, Items } from "../services/types";
import { allPages } from "../services/rankings";
import {
  frameworkImportState,
  type FrameworkBenchmark,
  type FrameworkImportResponse,
  type FrameworkImportBody,
  type FrameworkImportPhase,
} from "../services/frameworks";
import { Panel, Remote, Badge, ErrorBox, Empty } from "./shared";
import { Button } from "./ui/button";
import { useCanWrite } from "./sections";
export function FrameworkImportProgress({
  dataset,
  initialStatus,
}: {
  dataset: Dataset;
  initialStatus?: FrameworkImportPhase;
}) {
  const cache = useQueryClient();
  const write = useCanWrite();
  const retry = useMutation({
    mutationFn: () =>
      post<FrameworkImportResponse>(
        `/datasets/${dataset.id}/framework-import/retry`,
        {},
      ),
    onSuccess: (result) => {
      cache.setQueryData([`/datasets/${dataset.id}`], result.dataset);
      cache.invalidateQueries({ queryKey: ["/framework-benchmarks"] });
    },
  });
  const latest = useQuery({
    queryKey: [`/datasets/${dataset.id}`],
    queryFn: () => api<Dataset>(`/datasets/${dataset.id}`),
    initialData: dataset,
    refetchInterval: (query) => {
      const state = frameworkImportState(query.state.data);
      return state && ["completed", "failed"].includes(state.status)
        ? false
        : 1500;
    },
  });
  const state = frameworkImportState(latest.data);
  const status = state?.status || initialStatus;
  const versions = useQuery({
    queryKey: ["framework-import-versions", dataset.id, state?.version_id],
    queryFn: () => allPages<DatasetVersion>(`/datasets/${dataset.id}/versions`),
    enabled: status === "completed",
  });
  const saved = versions.data?.find(
    (version) => version.id === state?.version_id,
  );
  useEffect(() => {
    if (status === "completed")
      cache.invalidateQueries({
        predicate: (query) =>
          typeof query.queryKey[0] === "string" &&
          (query.queryKey[0].startsWith(`/datasets/${dataset.id}/versions`) ||
            query.queryKey[0].startsWith(`/datasets/${dataset.id}/samples`) ||
            query.queryKey[0] === "wizard-datasets"),
      });
  }, [status, dataset.id, cache]);
  return (
    <div className="framework-import-progress" aria-live="polite">
      <h3>{dataset.name}</h3>
      <Badge value={status || "unavailable"} />
      <p>
        {status === "completed"
          ? "Official framework dataset import completed."
          : status === "failed"
            ? "Dataset import failed."
            : "The dataset worker is loading the official task data. No model inference is running."}
      </p>
      {state?.error && (
        <div className="notice error" role="alert">
          {state.error}
        </div>
      )}
      {latest.error && (
        <ErrorBox error={latest.error} retry={() => latest.refetch()} />
      )}
      {versions.error && (
        <ErrorBox error={versions.error} retry={() => versions.refetch()} />
      )}
      {retry.error && <ErrorBox error={retry.error} />}
      {write && status === "failed" && (
        <Button
          type="button"
          variant="outline"
          disabled={retry.isPending}
          onClick={() => retry.mutate()}
        >
          {retry.isPending ? "Retrying import..." : "Retry dataset import"}
        </Button>
      )}
      {saved && (
        <p>
          {saved.sample_count.toLocaleString()} samples saved in immutable
          version <strong>{saved.id}</strong>.
        </p>
      )}
      <Link to={`/datasets/${dataset.id}`}>View framework dataset</Link>
    </div>
  );
}
function ImportForm({
  benchmark,
  close,
}: {
  benchmark: FrameworkBenchmark;
  close: () => void;
}) {
  const cache = useQueryClient();
  const [name, setName] = useState(benchmark.name);
  const [accepted, setAccepted] = useState(false);
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [ambiguous, setAmbiguous] = useState(false);
  const mutation = useMutation({
    mutationFn: () =>
      post<FrameworkImportResponse>(
        "/datasets/import/framework",
        {
          name: name.trim(),
          benchmark_id: benchmark.id,
          license_accepted: accepted,
        } satisfies FrameworkImportBody,
        { "Idempotency-Key": key },
      ),
    onSuccess: () =>
      cache.invalidateQueries({
        predicate: (query) =>
          typeof query.queryKey[0] === "string" &&
          query.queryKey[0].startsWith("/datasets"),
      }),
    onError: (error) =>
      setAmbiguous(!(error instanceof ApiError) || error.status >= 500),
  });
  if (mutation.data)
    return (
      <FrameworkImportProgress
        dataset={mutation.data.dataset}
        initialStatus={mutation.data.import_status}
      />
    );
  const locked = mutation.isPending || ambiguous;
  return (
    <form
      className="form benchmark-form"
      aria-label="Official framework dataset import"
      onSubmit={(event) => {
        event.preventDefault();
        if (accepted) mutation.mutate();
      }}
    >
      <label>
        Framework dataset name
        <input
          required
          maxLength={200}
          value={name}
          disabled={locked}
          onChange={(event) => {
            setName(event.target.value);
            setKey(crypto.randomUUID());
          }}
        />
      </label>
      <label className="check">
        <input
          type="checkbox"
          required
          checked={accepted}
          disabled={locked}
          onChange={(event) => {
            setAccepted(event.target.checked);
            setKey(crypto.randomUUID());
          }}
        />
        I have reviewed and accept the {benchmark.license} license for this
        official framework dataset
      </label>
      {benchmark.license_url && (
        <a href={benchmark.license_url} target="_blank" rel="noreferrer">
          Read the official {benchmark.license} dataset license
        </a>
      )}
      <p className="muted">
        This queues CPU dataset loading only. Evaluation and GPU inference are
        separate actions.
      </p>
      {mutation.error && <ErrorBox error={mutation.error} />}{" "}
      {ambiguous && (
        <p className="notice">
          The import submission was not confirmed. Retry reuses the same request
          key and dataset submission.
        </p>
      )}
      <div className="actions">
        <Button disabled={!accepted || !name.trim() || mutation.isPending}>
          {mutation.isPending
            ? "Queuing import..."
            : ambiguous
              ? "Retry same framework import"
              : "Queue framework dataset import"}
        </Button>
        <Button type="button" variant="ghost" disabled={locked} onClick={close}>
          Cancel framework import
        </Button>
      </div>
    </form>
  );
}
export function FrameworkImports() {
  const [params] = useSearchParams();
  const benchmarkId = params.get("benchmark");
  const write = useCanWrite();
  const [selected, setSelected] = useState("");
  return (
    <Panel
      title="Official Harness datasets"
      description="Import supported public task data through the configured evaluation framework."
    >
      {benchmarkId && (
        <p>
          <Link to="/datasets">Browse all official datasets</Link>
        </p>
      )}
      <Remote<Items<FrameworkBenchmark>> path="/framework-benchmarks">
        {(data) => {
          const imports = data.items.filter(
            (item) =>
              item.framework === "lm_eval" &&
              item.dataset_kind === "framework" &&
              item.import_available &&
              (!benchmarkId || item.id === benchmarkId),
          );
          return imports.length ? (
            <div className="benchmark-protocols">
              {imports.map((benchmark) => (
                <article key={benchmark.id} className="benchmark-protocol">
                  <div className="row">
                    <h3>{benchmark.name}</h3>
                    <Badge value={benchmark.status} />
                  </div>
                  <p>{benchmark.description}</p>
                  <div className="benchmark-facts">
                    <span>LM Evaluation Harness</span>
                    <span>Official framework dataset</span>
                    {benchmark.expected_sample_count !== undefined && (
                      <span>
                        {benchmark.expected_sample_count.toLocaleString()}{" "}
                        expected tasks
                      </span>
                    )}
                    <span>
                      {benchmark.kaggle_compatibility.replaceAll("_", " ")}
                    </span>
                  </div>
                  <details>
                    <summary>Framework task configuration</summary>
                    <p>{benchmark.binding}</p>
                    <pre className="json">
                      {JSON.stringify(benchmark.task_config, null, 2)}
                    </pre>
                  </details>
                  {write && selected !== benchmark.id && (
                    <Button
                      variant="outline"
                      disabled={!benchmark.license || !benchmark.license_url}
                      onClick={() => setSelected(benchmark.id)}
                    >
                      Import official {benchmark.name}
                    </Button>
                  )}
                  {write && selected === benchmark.id && (
                    <ImportForm
                      key={benchmark.id}
                      benchmark={benchmark}
                      close={() => setSelected("")}
                    />
                  )}
                </article>
              ))}
            </div>
          ) : (
            <Empty message="No official framework dataset imports are currently available." />
          );
        }}
      </Remote>
    </Panel>
  );
}
