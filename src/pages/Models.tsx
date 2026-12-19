import type { Model } from "../services/types";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { Panel, Paged, Modal } from "../components/shared";
import { Button } from "../components/ui/button";
import { Form } from "../components/form";
import {
  Heading,
  nameColumn,
  created,
  status,
  useCanWrite,
  modelFields,
} from "../components/sections";
export function Models() {
  const [q, setQ] = useState("");
  const write = useCanWrite();
  const nav = useNavigate();
  return (
    <>
      <Heading
        title="Model registry"
        description="Manage immutable model versions and supported inference configurations."
        action={
          write && (
            <Modal
              title="Register a model"
              trigger={
                <Button>
                  <Plus size={16} />
                  Add model
                </Button>
              }
            >
              <p>
                Hugging Face text models are supported. Other architectures are
                validated explicitly.
              </p>
              <Form<Model>
                fields={modelFields}
                path="/models"
                onSuccess={(m) => nav("/models/" + m.id)}
              />
            </Modal>
          )
        }
      />
      <Panel
        title="Registered models"
        description="Model metadata only | weights load on Kaggle"
      >
        <input
          className="search"
          aria-label="Search models"
          placeholder="Search models..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Paged<Model>
          path={`/models?q=${encodeURIComponent(q)}`}
          columns={[
            nameColumn("models"),
            { label: "Repository", render: (r) => r.repository_id },
            { label: "Precision", render: (r) => r.details?.quantization },
            { label: "Context", render: (r) => r.details?.context_length },
            status,
            created,
          ]}
        />
      </Panel>
    </>
  );
}
