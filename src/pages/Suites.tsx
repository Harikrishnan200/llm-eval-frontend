import type { Suite, Page } from "../services/types";

import { Panel, Remote, Badge, Json } from "../components/shared";
import { FrameworkCatalog } from "../components/framework-catalog";
import { originLabel } from "../services/frameworks";
import { Heading } from "../components/sections";
export function Suites() {
  return (
    <>
      <Heading
        title="Evaluation suites"
        description="Official LM Evaluation Harness tasks and their implementation status."
      />
      <FrameworkCatalog />
      <Panel title="What the statuses mean">
        <dl>
          <div>
            <dt>Experimental</dt>
            <dd>
              A supported task with limited validation. Check its Kaggle
              verification status before interpreting or comparing scores.
            </dd>
          </div>
          <div>
            <dt>Not implemented</dt>
            <dd>
              Planned functionality whose input handling, model adapter or
              execution harness has not been built yet.
            </dd>
          </div>
          <div>
            <dt>Requires additional configuration</dt>
            <dd>
              The evaluation path is implemented, but its execution worker is
              not ready. Check the infrastructure page before running it.
            </dd>
          </div>
          <div>
            <dt>Unsupported on current infrastructure</dt>
            <dd>
              The selected setup lacks a required execution capability. This
              describes the current setup, not a permanent limit of Kaggle.
            </dd>
          </div>
        </dl>
        <p>
          A successful GPU smoke test verifies the execution pipeline; it does
          not validate every suite or benchmark listed here.
        </p>
      </Panel>
      <details>
        <summary>Historical suite definitions</summary>
        <p>
          Retained for reading older results. These definitions do not enable
          legacy evaluators for new runs.
        </p>
        <Remote<Page<Suite>> path="/suites">
          {(s) => (
            <div className="suite-grid">
              {s.items
                .filter((item) => item.definition.scorer !== "lm_eval")
                .map((item) => (
                  <Panel
                    key={item.id}
                    title={item.name || item.id}
                    description={item.definition.description}
                    action={<Badge value={item.definition.status} />}
                  >
                    {originLabel(item.definition.implementation_origin) && (
                      <p>
                        {originLabel(item.definition.implementation_origin)}
                      </p>
                    )}
                    <details>
                      <summary>Saved definition</summary>
                      <Json value={item.definition} />
                    </details>
                  </Panel>
                ))}
            </div>
          )}
        </Remote>
      </details>
    </>
  );
}
