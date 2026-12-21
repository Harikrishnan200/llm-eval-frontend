import type { SampleResult, Page } from "../services/types";
import { useState } from "react";
import { Panel, Remote } from "../components/shared";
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
        <Remote<Page<SampleResult>>
          path={`/results${run ? "?run_id=" + encodeURIComponent(run) : ""}`}
        >
          {(d) => <SampleTable rows={d.items} />}
        </Remote>
      </Panel>
    </>
  );
}
