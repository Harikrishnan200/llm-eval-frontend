import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Download, ExternalLink } from "lucide-react";
import type { BenchmarkImport } from "../services/contracts";
import { post } from "../services/api";
import type {
  Dataset,
  DatasetVersion,
  Items,
  EvaluationFramework,
} from "../services/types";
import { Panel, Remote, Badge, ErrorBox, Empty } from "./shared";
import { Button } from "./ui/button";
import { FrameworkProvenance } from "./framework-provenance";
import { useCanWrite } from "./sections";
export interface BenchmarkProtocol {
  id: string;
  name: string;
  status: string;
  suite: string;
  category: string;
  protocol_version: string;
  split: string;
  shots: number;
  license: string;
  license_url: string;
  repository_url: string;
  default_revision: string;
  description: string;
  kind?: "reference_answer" | "python_test_harness";
  expected_sample_count?: number;
  comparison_note?: string;
  framework?: EvaluationFramework;
}
export interface BenchmarkImportResult {
  dataset: Dataset;
  version: DatasetVersion;
}
function ImportForm({
  protocol,
  close,
}: {
  protocol: BenchmarkProtocol;
  close: () => void;
}) {
  const cache = useQueryClient();
  const revisionHint = useId();
  const [name, setName] = useState(protocol.name);
  const [revision, setRevision] = useState(protocol.default_revision);
  const [accepted, setAccepted] = useState(false);
  const mutation = useMutation({
    mutationFn: () =>
      post<BenchmarkImportResult>("/datasets/import/benchmark", {
        name: name.trim(),
        protocol: protocol.id,
        revision: revision.trim() || protocol.default_revision,
        license_accepted: accepted,
      } satisfies BenchmarkImport),
    onSuccess: () => {
      cache.invalidateQueries({
        predicate: (query) =>
          typeof query.queryKey[0] === "string" &&
          (query.queryKey[0].startsWith("/datasets") ||
            query.queryKey[0].includes("datasets") ||
            query.queryKey[0].includes("ranking-resources")),
      });
    },
  });
  if (mutation.data)
    return (
      <div role="status" className="benchmark-success">
        <h3>Benchmark dataset imported</h3>
        <p>
          <strong>{mutation.data.dataset.name}</strong> has{" "}
          {mutation.data.version.sample_count.toLocaleString()} samples in an
          immutable version.
        </p>
        <p>
          <small>Version {mutation.data.version.id}</small>
        </p>
        <div className="actions">
          <Button asChild>
            <Link to={`/datasets/${mutation.data.dataset.id}`}>
              View imported dataset
            </Link>
          </Button>
          <Button variant="outline" onClick={close}>
            Close import
          </Button>
        </div>
      </div>
    );
  return (
    <form
      className="form benchmark-form"
      aria-label="Import benchmark dataset"
      onSubmit={(event) => {
        event.preventDefault();
        if (accepted) mutation.mutate();
      }}
    >
      <label>
        Dataset name
        <input
          required
          maxLength={200}
          value={name}
          disabled={mutation.isPending}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label>
        Source revision
        <input
          aria-label="Source revision"
          aria-describedby={revisionHint}
          maxLength={100}
          pattern="[A-Za-z0-9_./-]+"
          value={revision}
          disabled={mutation.isPending}
          placeholder={protocol.default_revision}
          onChange={(event) => setRevision(event.target.value)}
        />
        <small id={revisionHint}>
          Defaults to {protocol.default_revision}; the backend records the
          resolved source revision for reproducibility.
        </small>
      </label>
      <label className="check">
        <input
          type="checkbox"
          required
          checked={accepted}
          disabled={mutation.isPending}
          onChange={(event) => setAccepted(event.target.checked)}
        />
        I have reviewed and accept the {protocol.license} dataset license
      </label>
      <a href={protocol.license_url} target="_blank" rel="noreferrer">
        Read the canonical {protocol.license} license <ExternalLink size={12} />
      </a>
      {mutation.error && <ErrorBox error={mutation.error} />}
      <div className="actions">
        <Button disabled={!accepted || !name.trim() || mutation.isPending}>
          <Download size={15} />
          {mutation.isPending
            ? "Importing benchmark..."
            : "Confirm benchmark import"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={mutation.isPending}
          onClick={close}
        >
          Cancel import
        </Button>
      </div>
    </form>
  );
}
export function BenchmarkImports() {
  const write = useCanWrite();
  const [selected, setSelected] = useState("");
  return (
    <Panel
      title="Legacy protocol datasets"
      description="Historical protocol imports are separate from framework-backed benchmark coverage."
    >
      <Remote<Items<BenchmarkProtocol>> path="/benchmark-protocols">
        {(data) =>
          data.items.length ? (
            <div className="benchmark-protocols">
              {data.items.map((protocol) => (
                <article key={protocol.id} className="benchmark-protocol">
                  <div className="row">
                    <h3>{protocol.name}</h3>
                    <Badge value={protocol.status} />
                  </div>
                  <p>{protocol.description}</p>
                  <FrameworkProvenance framework={protocol.framework} />
                  <div className="benchmark-facts">
                    <span>
                      {protocol.kind === "python_test_harness"
                        ? "Python test harness"
                        : protocol.kind === "reference_answer"
                          ? "Reference-answer evaluation"
                          : "Evaluation protocol"}
                    </span>
                    <span>{protocol.shots}-shot protocol</span>
                    {typeof protocol.expected_sample_count === "number" &&
                      Number.isSafeInteger(protocol.expected_sample_count) &&
                      protocol.expected_sample_count >= 0 && (
                        <span>
                          {protocol.expected_sample_count.toLocaleString()}{" "}
                          expected source tasks
                        </span>
                      )}
                    <span>Split: {protocol.split}</span>
                    <span>Protocol v{protocol.protocol_version}</span>
                    <span>License: {protocol.license}</span>
                    <span>Suite: {protocol.suite}</span>
                  </div>
                  {(protocol.comparison_note || protocol.shots === 0) && (
                    <div className="notice">
                      {protocol.comparison_note ||
                        (protocol.kind === "python_test_harness"
                          ? "This source-generation protocol must be compared only with matching prompt and generation settings."
                          : "Compare results only with the same shot count, prompt, generation settings and protocol variant.")}
                    </div>
                  )}
                  <div className="actions">
                    <a
                      href={protocol.repository_url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Official dataset source <ExternalLink size={12} />
                    </a>
                    {write && selected !== protocol.id && (
                      <Button
                        variant="outline"
                        onClick={() => setSelected(protocol.id)}
                      >
                        Import {protocol.name}
                      </Button>
                    )}
                  </div>
                  {write && selected === protocol.id && (
                    <ImportForm
                      key={protocol.id}
                      protocol={protocol}
                      close={() => setSelected("")}
                    />
                  )}
                </article>
              ))}
            </div>
          ) : (
            <Empty message="No native benchmark import protocols are available." />
          )
        }
      </Remote>
    </Panel>
  );
}
