import type { User, SettingsResponse, Items } from "../services/types";
import type { Preferences } from "../services/types";

import { useAuth } from "../services/auth";
import { Panel, Remote, Table, Badge, Json, Modal } from "../components/shared";
import { Button } from "../components/ui/button";
import { Form } from "../components/form";
import { Heading } from "../components/sections";
import { AppearancePanel } from "../components/appearance";
export function Settings() {
  const admin = useAuth().user?.role === "admin";
  const account = useAuth().user;
  if (!admin)
    return (
      <>
        <Heading
          title="Settings"
          description="Administrator access is required to manage application settings."
        />
        <AppearancePanel />
        <Panel title="Account">
          <p>Signed-in role: {account?.role}</p>
        </Panel>
      </>
    );
  return (
    <>
      <Heading
        title="Settings"
        description="Manage preferences, credential status, users and quality policies."
      />
      <AppearancePanel />
      <div className="notice">
        Secrets and infrastructure budgets are configured through the backend
        environment. Stored secrets are never displayed.
      </div>
      <div className="two-col">
        <Panel title="Integration configuration">
          <Remote<SettingsResponse> path="/settings">
            {(s) => <Json value={s} />}
          </Remote>
        </Panel>
        <Panel title="Default evaluation preferences">
          <Remote<Preferences> path="/preferences">
            {(defaults) => (
              <Form
                path="/settings"
                method="PATCH"
                fields={[
                  {
                    name: "default_sample_limit",
                    label: "Default sample limit",
                    type: "number",
                    value: defaults.default_sample_limit,
                  },
                  {
                    name: "default_timeout_seconds",
                    label: "Default timeout (seconds)",
                    type: "number",
                    value: defaults.default_timeout_seconds,
                  },
                ]}
              />
            )}
          </Remote>
        </Panel>
      </div>
      <Panel title="Users">
        <Remote<User[]> path="/users">
          {(u) => (
            <Table
              rows={u}
              columns={[
                { label: "Email", render: (r) => r.email },
                { label: "Role", render: (r) => <Badge value={r.role} /> },
                { label: "Active", render: (r) => (r.active ? "Yes" : "No") },
              ]}
            />
          )}
        </Remote>
        <Modal
          title="Create user"
          trigger={<Button variant="outline">Add user</Button>}
        >
          <Form
            path="/users"
            fields={[
              { name: "email", label: "Email", type: "email", required: true },
              {
                name: "password",
                label: "Password (12+ characters)",
                type: "password",
                required: true,
              },
              {
                name: "role",
                label: "Role",
                options: ["viewer", "evaluator", "admin"],
                value: "viewer",
              },
            ]}
          />
        </Modal>
      </Panel>
      <Panel title="Quality policies">
        <Remote<Items<unknown>> path="/quality-policies">
          {(d) => <Json value={d.items} />}
        </Remote>
        <Modal
          title="Create quality policy"
          trigger={<Button variant="outline">Add policy</Button>}
        >
          <Form
            path="/quality-policies"
            fields={[
              { name: "name", label: "Policy name", required: true },
              {
                name: "thresholds",
                label: "Threshold rules JSON",
                type: "textarea",
                required: true,
              },
            ]}
            transform={(v) => ({
              ...v,
              thresholds: JSON.parse(String(v.thresholds)),
            })}
          />
        </Modal>
      </Panel>
    </>
  );
}
