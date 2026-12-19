import type { EvaluationRun } from "../services/types";
import { useNavigate } from "react-router-dom";
import { Panel } from "../components/shared";
import { Form } from "../components/form";
import { Heading, useCanWrite } from "../components/sections";
export function Playground() {
  const nav = useNavigate();
  const write = useCanWrite();
  return (
    <>
      <Heading
        title="Batch playground"
        description="Queue finite Kaggle inference jobs and compare generated responses."
      />
      <div className="notice">
        This is batch execution. GPU allocation can take time; responses are
        available after the run finishes. Image and document attachments are not
        supported yet.
      </div>
      <Panel title="Configure a batch">
        {write ? (
          <Form<EvaluationRun>
            path="/playground/runs"
            fields={[
              {
                name: "name",
                label: "Batch name",
                value: "Batch playground",
                required: true,
              },
              {
                name: "model_version_ids",
                label: "Model version IDs (comma-separated)",
                required: true,
                hint: "Find immutable version IDs in Model details.",
              },
              {
                name: "prompts",
                label: "Prompts (one per line)",
                type: "textarea",
                required: true,
              },
              {
                name: "data_policy_accepted",
                label:
                  "I accept uploading these prompts to private Kaggle resources",
                type: "checkbox",
              },
            ]}
            transform={(v) => ({
              ...v,
              model_version_ids: String(v.model_version_ids)
                .split(",")
                .map((x: string) => x.trim()),
              prompts: String(v.prompts)
                .split("\n")
                .filter((x: string) => x.trim()),
            })}
            onSuccess={(r) => nav("/runs/" + r.id)}
          />
        ) : (
          <p>
            Evaluator or administrator access is required to submit a batch.
          </p>
        )}
      </Panel>
    </>
  );
}
