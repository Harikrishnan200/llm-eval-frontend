import type {
  Dataset,
  DatasetVersion,
  DatasetSample,
  Page,
} from "../services/types";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { Upload } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, post } from "../services/api";
import {
  Panel,
  Remote,
  Empty,
  Table,
  Json,
  Action,
  Modal,
  text,
} from "../components/shared";
import { Button } from "../components/ui/button";
import { Form } from "../components/form";
import { PythonBenchmarkPreview } from "../components/python-benchmark-preview";
import { FrameworkImportProgress } from "../components/framework-import";
import { frameworkImportState } from "../services/frameworks";
import { FunctionTestPreview } from "../components/function-test-preview";
import { Heading, created, useCanWrite } from "../components/sections";
export function DatasetDetail() {
  const { id } = useParams();
  return id ? (
    <DatasetDetailContent key={id} id={id} />
  ) : (
    <Empty message="No dataset selected." />
  );
}
function DatasetDetailContent({ id }: { id: string }) {
  const write = useCanWrite();
  const cache = useQueryClient();
  const [preview, setPreview] = useState({ version: "", offset: 0 });
  const { version, offset } = preview;
  const pageSize = 50;
  function selectVersion(version: string) {
    setPreview({ version, offset: 0 });
  }
  const [uploading, setUploading] = useState(false);
  async function upload(file: File) {
    setUploading(true);
    try {
      const data = new FormData();
      data.append("file", file);
      const saved = await api<DatasetVersion>(`/datasets/${id}/upload`, {
        method: "POST",
        body: data,
      });
      selectVersion(saved.id);
      toast.success("Dataset version uploaded");
      cache.invalidateQueries();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setUploading(false);
    }
  }
  return (
    <Remote<Dataset> path={`/datasets/${id}`}>
      {(d) => (
        <>
          <Heading
            title={d.name || d.id}
            description={`${d.category} | ${d.source}`}
            action={
              write && (
                <div className="actions">
                  <label className="button btn-outline">
                    <Upload size={16} />
                    {uploading ? "Uploading..." : "Upload dataset"}
                    <input
                      disabled={uploading}
                      type="file"
                      accept=".json,.jsonl,.csv,.zip"
                      hidden
                      onChange={(e) => {
                        if (e.target.files?.[0]) upload(e.target.files[0]);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  <Action
                    label="Validate"
                    run={() => post(`/datasets/${id}/validate`)}
                  />
                  <Action
                    label="Archive"
                    confirm
                    run={() => api(`/datasets/${id}`, { method: "DELETE" })}
                  />
                </div>
              )
            }
          />
          {frameworkImportState(d) && (
            <Panel title="Framework dataset import">
              <FrameworkImportProgress dataset={d} />
            </Panel>
          )}
          <div className="notice">
            Uploads support normalized JSON, JSONL, CSV and ZIP. Image/PDF
            attachments and coding repositories are not yet supported.
          </div>
          <div className="two-col">
            <Panel title="Dataset metadata">
              <Json value={d.details} />
              {write && (
                <Modal
                  title="Add immutable sample version"
                  trigger={
                    <Button variant="outline">Add samples as JSON</Button>
                  }
                >
                  <Form<DatasetVersion>
                    path={`/datasets/${id}/samples`}
                    onSuccess={(saved) => selectVersion(saved.id)}
                    fields={[
                      {
                        name: "samples",
                        label: "Normalized samples JSON array",
                        type: "textarea",
                        required: true,
                      },
                    ]}
                    transform={(v) => ({
                      samples: JSON.parse(String(v.samples)),
                    })}
                  />
                </Modal>
              )}
            </Panel>
            <Panel title="Version history">
              <Remote<Page<DatasetVersion>> path={`/datasets/${id}/versions`}>
                {(v) => (
                  <Table
                    rows={v.items}
                    columns={[
                      {
                        label: "Version",
                        render: (r) => (
                          <button
                            className="text-button"
                            onClick={() => selectVersion(r.id)}
                          >
                            {r.id.slice(0, 8)}
                          </button>
                        ),
                      },
                      { label: "Samples", render: (r) => r.sample_count },
                      created,
                    ]}
                  />
                )}
              </Remote>
            </Panel>
          </div>
          <Panel
            title="Sample preview"
            description="Select a version above, or inspect the latest version."
          >
            <Remote<Page<DatasetSample>>
              path={`/datasets/${id}/samples?limit=${pageSize}&offset=${offset}${version ? "&version_id=" + encodeURIComponent(version) : ""}`}
            >
              {(s) => (
                <>
                  {d.category === "coding" ||
                  (d.source === "benchmark" &&
                    s.items.some(
                      (sample) =>
                        typeof sample.content.metadata?.benchmark_protocol ===
                          "string" &&
                        typeof sample.content.metadata?.test_harness ===
                          "string",
                    )) ? (
                    s.items.length ? (
                      <div className="function-test-cases">
                        {s.items.map((sample) => (
                          <section
                            key={sample.id}
                            className="coding-sample-preview"
                          >
                            <h3>{sample.sample_id}</h3>
                            <p className="sample-text">
                              {sample.content.input}
                            </p>
                            {d.category === "coding" ? (
                              <FunctionTestPreview
                                metadata={sample.content.metadata}
                              />
                            ) : (
                              <PythonBenchmarkPreview
                                metadata={sample.content.metadata}
                              />
                            )}
                          </section>
                        ))}
                      </div>
                    ) : (
                      <Empty message="No saved coding samples in this version." />
                    )
                  ) : (
                    <Table
                      rows={s.items}
                      columns={[
                        { label: "Sample", render: (r) => r.sample_id },
                        {
                          label: "Input",
                          render: (r) => (
                            <div className="sample-text">{r.content.input}</div>
                          ),
                        },
                        {
                          label: "Expected answer",
                          render: (r) => text(r.content.expected_output),
                        },
                        {
                          label: "Context",
                          render: (r) => text(r.content.context),
                        },
                      ]}
                    />
                  )}
                  <div
                    className="pagination"
                    role="group"
                    aria-label="Sample preview pagination"
                  >
                    <Button
                      variant="outline"
                      disabled={offset === 0}
                      onClick={() =>
                        setPreview((current) => ({
                          ...current,
                          offset: Math.max(0, current.offset - pageSize),
                        }))
                      }
                    >
                      Previous samples
                    </Button>
                    <span>Page {Math.floor(offset / pageSize) + 1}</span>
                    <Button
                      variant="outline"
                      disabled={!s.has_more}
                      onClick={() =>
                        setPreview((current) => ({
                          ...current,
                          offset: current.offset + pageSize,
                        }))
                      }
                    >
                      Next samples
                    </Button>
                  </div>
                </>
              )}
            </Remote>
          </Panel>
        </>
      )}
    </Remote>
  );
}
