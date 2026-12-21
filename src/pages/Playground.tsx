import { Link } from "react-router-dom";
import { Panel } from "../components/shared";
import { Heading } from "../components/sections";
export function Playground() {
  return (
    <>
      <Heading
        title="Playground history"
        description="Earlier ad hoc inference runs remain available in run history."
      />
      <Panel title="Official task evaluations">
        <p>
          New evaluations use supported LM Evaluation Harness tasks with
          official datasets.
        </p>
        <div className="actions">
          <Link className="button btn-outline" to="/runs">
            Browse run history
          </Link>
          <Link className="button" to="/new">
            Configure a Harness evaluation
          </Link>
        </div>
      </Panel>
    </>
  );
}
