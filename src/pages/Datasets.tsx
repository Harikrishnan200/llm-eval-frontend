import type { Dataset } from "../services/types";
import { useState } from "react";
import { Panel, Paged, Badge } from "../components/shared";
import { Heading, nameColumn, created } from "../components/sections";
import { FrameworkImports } from "../components/framework-import";
export function Datasets() {
  const [q, setQ] = useState("");
  return (
    <>
      <Heading
        title="Datasets"
        description="Import official LM Evaluation Harness task data, or browse saved dataset versions."
      />
      <FrameworkImports />
      <Panel title="Dataset registry">
        <input
          className="search"
          aria-label="Search datasets"
          placeholder="Search datasets..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="dataset-registry-table">
          <Paged<Dataset>
            path={`/datasets?q=${encodeURIComponent(q)}`}
            columns={[
              nameColumn("datasets"),
              { label: "Source", render: (r) => r.source },
              {
                label: "Category",
                render: (r) => <Badge value={r.category} />,
              },
              {
                label: "Sensitivity",
                render: (r) =>
                  r.sensitive ? "Sensitive" : "Not marked sensitive",
              },
              created,
            ]}
          />
        </div>
      </Panel>
    </>
  );
}
