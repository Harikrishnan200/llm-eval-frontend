import type {
  Dataset,
  DatasetVersion,
  DatasetSample,
  Page,
} from "../services/types";
import { useState } from "react";
import { useParams } from "react-router-dom";
import {
  Panel,
  Remote,
  Empty,
  Table,
  Json,
  Modal,
  text,
} from "../components/shared";
import { Button } from "../components/ui/button";
import { PythonBenchmarkPreview } from "../components/python-benchmark-preview";
import { FrameworkImportProgress } from "../components/framework-import";
import { frameworkImportState } from "../services/frameworks";
import { FunctionTestPreview } from "../components/function-test-preview";
import { Heading, created } from "../components/sections";
export function DatasetDetail() {
  const { id } = useParams();
  return id ? (
    <DatasetDetailContent key={id} id={id} />
  ) : (
    <Empty message="No dataset selected." />
  );
}
function DatasetDetailContent({ id }: { id: string }) {
  const [preview, setPreview] = useState({ version: "", offset: 0 });
  const { version, offset } = preview;
  const pageSize = 50;
  function selectVersion(version: string) {
    setPreview({ version, offset: 0 });
  }
  return (
    <Remote<Dataset> path={`/datasets/${id}`}>
      {(d) => (
        <>
          <Heading
            title={d.name || d.id}
            description={`${d.category} | ${d.source}`}
          />
          {frameworkImportState(d) && (
            <Panel title="Framework dataset import">
              <FrameworkImportProgress dataset={d} />
            </Panel>
          )}
          <p className="notice">
            Saved dataset versions are immutable. Import supported official
            Harness tasks from the Datasets page.
          </p>
          <div className="two-col">
            <Panel title="Dataset metadata">
              <Json value={d.details} />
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
                        ...(s.items.some(
                          (sample) =>
                            sample.content.metadata?.framework_doc !==
                            undefined,
                        )
                          ? [
                              {
                                label: "Official task record",
                                render: (sample: DatasetSample) =>
                                  sample.content.metadata?.framework_doc !==
                                  undefined ? (
                                    <Modal
                                      title={`Official task record | ${sample.sample_id}`}
                                      trigger={
                                        <Button variant="outline">
                                          View task record
                                        </Button>
                                      }
                                    >
                                      <Json
                                        value={
                                          sample.content.metadata.framework_doc
                                        }
                                      />
                                    </Modal>
                                  ) : (
                                    "Not available"
                                  ),
                              },
                            ]
                          : []),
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
