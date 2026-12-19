import type { Model, ModelVersion, Page } from "../services/types";
import { useParams } from "react-router-dom";
import { api, post } from "../services/api";
import {
  Panel,
  Remote,
  Table,
  Json,
  Action,
  Modal,
  text,
} from "../components/shared";
import { Button } from "../components/ui/button";
import { Form } from "../components/form";
import { Heading, created, useCanWrite } from "../components/sections";
export function ModelDetail() {
  const { id } = useParams();
  const write = useCanWrite();
  return (
    <Remote<Model> path={`/models/${id}`}>
      {(m) => (
        <>
          <Heading
            title={m.name || m.id}
            description={m.repository_id}
            action={
              write && (
                <div className="actions">
                  <Action
                    label="Validate repository"
                    run={() => post(`/models/${id}/validate`)}
                  />
                  <Action
                    label="Archive model"
                    confirm
                    run={() => api(`/models/${id}`, { method: "DELETE" })}
                  />
                </div>
              )
            }
          />
          <div className="two-col">
            <Panel title="Model information">
              <dl>
                {Object.entries({
                  Source: m.source,
                  Status: m.validation_status,
                  License: m.details?.license,
                  Modality: m.details?.modality,
                  Context: m.details?.context_length,
                  Architecture: m.details?.architectures?.join(", "),
                }).map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{text(v)}</dd>
                  </div>
                ))}
              </dl>
              {write && (
                <Modal
                  title="Edit model"
                  trigger={<Button variant="outline">Edit metadata</Button>}
                >
                  <Form
                    path={`/models/${id}`}
                    method="PATCH"
                    fields={[
                      {
                        name: "name",
                        label: "Name",
                        value: m.name,
                        required: true,
                      },
                      {
                        name: "description",
                        label: "Description",
                        value: m.details?.description || "",
                        type: "textarea",
                      },
                    ]}
                  />
                </Modal>
              )}
            </Panel>
            <Panel
              title="Immutable versions"
              action={
                write && (
                  <Modal
                    title="Create immutable model version"
                    trigger={<Button variant="outline">New version</Button>}
                  >
                    <Form
                      path={`/models/${id}/versions`}
                      fields={[
                        {
                          name: "name",
                          label: "Name",
                          value: m.name || m.id,
                          required: true,
                        },
                        {
                          name: "repository_id",
                          label: "Repository ID",
                          value: m.repository_id,
                          required: true,
                        },
                        {
                          name: "revision",
                          label: "Revision",
                          value: "main",
                          required: true,
                        },
                        {
                          name: "context_length",
                          label: "Configured context length",
                          type: "number",
                          value: m.details.context_length,
                        },
                        {
                          name: "quantization",
                          label: "Precision",
                          options: ["fp16", "int8", "int4"],
                          value: m.details.quantization,
                        },
                      ]}
                    />
                  </Modal>
                )
              }
            >
              <Remote<Page<ModelVersion>> path={`/models/${id}/versions`}>
                {(v) => (
                  <Table
                    rows={v.items}
                    columns={[
                      {
                        label: "Version ID",
                        render: (r) => <code>{r.id}</code>,
                      },
                      {
                        label: "Revision",
                        render: (r) => <code>{r.revision.slice(0, 12)}</code>,
                      },
                      {
                        label: "Precision",
                        render: (r) => r.config.quantization,
                      },
                      created,
                    ]}
                  />
                )}
              </Remote>
            </Panel>
          </div>
          <Panel title="Evaluation history">
            <Remote path={`/models/${id}/history`}>
              {(h) => <Json value={h} />}
            </Remote>
          </Panel>
        </>
      )}
    </Remote>
  );
}
