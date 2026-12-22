import type { SampleResult } from "../services/types";
import { useState } from "react";
import { Panel, Paged } from "../components/shared";
import { Heading, SampleTable } from "../components/sections";
export function Explorer() {
  const [run, setRun] = useState("");
  return (
    <>
      <Heading
        title="Result explorer"
        description="Inspect recorded prompts, outputs, official metrics and available measurements."
      />
      <Panel title="Individual samples">
        <input
          aria-label="Filter by run ID"
          placeholder="Filter by run ID..."
          value={run}
          onChange={(e) => setRun(e.target.value)}
        />
        <Paged<SampleResult>
          key={run}
          path={`/results${run ? "?run_id=" + encodeURIComponent(run) : ""}`}
        >
          {(rows) => <SampleTable rows={rows} />}
        </Paged>
      </Panel>
    </>
  );
}
