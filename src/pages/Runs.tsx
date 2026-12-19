import { NewLink } from "./NewLink";
import { useState } from "react";
import { type Entity } from "../services/api";
import { Panel, Paged } from "../components/shared";
import { Heading, nameColumn, created, status } from "../components/sections";
export function Runs() {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("");
  return (
    <>
      <Heading
        title="Evaluation runs"
        description="Track persistent runs from queueing through result collection."
        action={<NewLink />}
      />
      <Panel title="Run history">
        <div className="filters">
          <input
            aria-label="Search runs"
            placeholder="Search runs..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <select
            aria-label="Run status"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            {[
              "queued",
              "running",
              "waiting_for_gpu",
              "completed",
              "failed",
              "interrupted",
              "cancelled",
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        <Paged
          path={`/runs?q=${encodeURIComponent(q)}${filter ? "&status=" + filter : ""}`}
          columns={[
            nameColumn("runs"),
            status,
            {
              label: "Models",
              render: (r) =>
                r.config.models
                  .map((m: Entity["config"]["model"]) => m.name)
                  .join(", "),
            },
            created,
          ]}
        />
      </Panel>
    </>
  );
}
