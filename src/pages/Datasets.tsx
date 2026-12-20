import type { Dataset } from "../services/types";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { Panel, Paged, Badge, Modal } from "../components/shared";
import { Button } from "../components/ui/button";
import { Form } from "../components/form";
import {
  Heading,
  nameColumn,
  created,
  useCanWrite,
  datasetFields,
} from "../components/sections";
import { FrameworkImports } from "../components/framework-import";
import { CodeTaskBuilder } from "../components/code-task-builder";
import { BenchmarkImports } from "../components/benchmark-import";
export function Datasets() {
  const [q, setQ] = useState("");
  const write = useCanWrite();
  const nav = useNavigate();
  return (
    <>
      <Heading
        title="Datasets"
        description="Version your evaluation data, reference answers and evidence."
        action={
          write && (
            <div className="actions">
              <Modal
                title="Import a Hub dataset file"
                trigger={<Button variant="outline">Import dataset</Button>}
              >
                <Form<{ dataset: Dataset }>
                  path="/datasets/import"
                  fields={[
                    { name: "name", label: "Name", required: true },
                    {
                      name: "repository_id",
                      label: "Repository ID",
                      required: true,
                    },
                    {
                      name: "revision",
                      label: "Revision",
                      value: "main",
                      required: true,
                    },
                    {
                      name: "filename",
                      label: "JSON / JSONL / CSV / ZIP file",
                      required: true,
                    },
                    {
                      name: "category",
                      label: "Category",
                      value: "reasoning",
                      required: true,
                    },
                    { name: "license", label: "License", required: true },
                    {
                      name: "license_accepted",
                      label: "I have reviewed and accept this dataset license",
                      type: "checkbox",
                    },
                  ]}
                  onSuccess={(r) => nav("/datasets/" + r.dataset.id)}
                />
              </Modal>
              <Modal
                title="Create dataset"
                trigger={
                  <Button>
                    <Plus size={16} />
                    Create dataset
                  </Button>
                }
              >
                <Form<Dataset>
                  fields={datasetFields}
                  path="/datasets"
                  onSuccess={(d) => nav("/datasets/" + d.id)}
                />
              </Modal>
            </div>
          )
        }
      />
      <FrameworkImports />
      <CodeTaskBuilder />
      <BenchmarkImports />
      <Panel title="Dataset registry">
        <input
          className="search"
          aria-label="Search datasets"
          placeholder="Search datasets..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Paged<Dataset>
          path={`/datasets?q=${encodeURIComponent(q)}`}
          columns={[
            nameColumn("datasets"),
            { label: "Source", render: (r) => r.source },
            { label: "Category", render: (r) => <Badge value={r.category} /> },
            {
              label: "Sensitivity",
              render: (r) =>
                r.sensitive ? "Sensitive" : "Not marked sensitive",
            },
            created,
          ]}
        />
      </Panel>
    </>
  );
}
