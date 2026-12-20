import type {
  Model,
  ModelVersion,
  Dataset,
  DatasetVersion,
  Suite,
  EvaluationRun,
  Items,
} from "./services/types";
import type { Preferences } from "./services/types";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueries, useMutation } from "@tanstack/react-query";
import { api, type Page } from "./services/api";
import {
  Panel,
  Remote,
  Empty,
  ErrorBox,
  Badge,
  Json,
} from "./components/shared";
import { Button } from "./components/ui/button";
import { Heading } from "./pages";
import { originLabel, type FrameworkBenchmark } from "./services/frameworks";
import type { BenchmarkProtocol } from "./components/benchmark-import";
import { useAuth } from "./services/auth";
function WizardContent({ defaults }: { defaults: Preferences }) {
  const nav = useNavigate();
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [dataset, setDataset] = useState("");
  const [suiteChoice, setSuite] = useState("");
  const [name, setName] = useState("");
  const [samples, setSamples] = useState(defaults.default_sample_limit);
  const [timeout, setTimeout] = useState(defaults.default_timeout_seconds);
  const [context, setContext] = useState(1024);
  const [tokens, setTokens] = useState(256);
  const [seed, setSeed] = useState(42);
  const [temperature, setTemperature] = useState(0);
  const [repetitions, setRepetitions] = useState(1);
  const [accepted, setAccepted] = useState(false);
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const models = useQuery({
    queryKey: ["wizard-models"],
    queryFn: () => api<Page<Model>>("/models?limit=200"),
  });
  const datasets = useQuery({
    queryKey: ["wizard-datasets"],
    queryFn: () => api<Page<Dataset>>("/datasets?limit=200"),
  });
  const suites = useQuery({
    queryKey: ["wizard-suites"],
    queryFn: () => api<Page<Suite>>("/suites"),
  });
  const protocols = useQuery({
    queryKey: ["benchmark-protocols"],
    queryFn: () => api<Items<BenchmarkProtocol>>("/benchmark-protocols"),
  });
  const frameworkBindings = useQuery({
    queryKey: ["/framework-benchmarks"],
    queryFn: () => api<Items<FrameworkBenchmark>>("/framework-benchmarks"),
  });
  const versions = useQueries({
    queries: (models.data?.items || []).map((m) => ({
      queryKey: ["model-versions", m.id],
      queryFn: () => api<Page<ModelVersion>>(`/models/${m.id}/versions`),
    })),
  });
  const dataVersions = useQueries({
    queries: (datasets.data?.items || []).map((d) => ({
      queryKey: ["dataset-versions", d.id],
      queryFn: () => api<Page<DatasetVersion>>(`/datasets/${d.id}/versions`),
    })),
  });
  const available = versions.flatMap((v, index) =>
    (v.data?.items || []).map(
      (version) =>
        ({ ...version, model: models.data!.items[index] }) as ModelVersion & {
          model: Model;
        },
    ),
  );
  const dataAvailable = dataVersions.flatMap((v, index) =>
    (v.data?.items || []).map(
      (version) =>
        ({
          ...version,
          dataset: datasets.data!.items[index],
        }) as DatasetVersion & {
          dataset: Dataset;
        },
    ),
  );
  const chosen = dataAvailable.find((v) => v.id === dataset);
  function compatible(candidate: Suite) {
    const binding = frameworkBindings.data?.items.find(
      (item) => item.suite === candidate.slug,
    );
    return (
      chosen?.dataset.category === (binding?.dataset_category || candidate.slug)
    );
  }
  function runnable(candidate: Suite) {
    return (
      !!candidate.definition.scorer &&
      ["available", "experimental"].includes(candidate.definition.status) &&
      compatible(candidate)
    );
  }
  const preferred =
    (suites.data?.items || []).find(
      (candidate) =>
        candidate.definition.implementation_origin === "framework" &&
        runnable(candidate) &&
        frameworkBindings.data?.items.some(
          (binding) =>
            binding.suite === candidate.slug && binding.framework === "inspect",
        ),
    ) ||
    (suites.data?.items || []).find(
      (candidate) =>
        candidate.definition.implementation_origin === "framework" &&
        runnable(candidate),
    );
  const suite =
    suiteChoice || preferred?.slug || chosen?.dataset.category || "";
  const selectedBinding = frameworkBindings.data?.items.find(
    (item) => item.suite === suite,
  );
  const selectedProtocol = protocols.data?.items.find(
    (item) =>
      item.id === chosen?.dataset.details?.benchmark_protocol ||
      (chosen?.dataset.source === "benchmark" && item.suite === suite),
  );
  const selectedSuite = suites.data?.items.find((item) => item.slug === suite);
  const suiteReady =
    !!selectedSuite?.definition.scorer &&
    ["available", "experimental"].includes(selectedSuite.definition.status) &&
    !!selectedSuite &&
    compatible(selectedSuite);
  const body: import("./services/contracts").RunCreate = {
    name,
    model_version_ids: selected,
    evaluations: [
      { suite, dataset_version_id: dataset, sample_limit: samples },
    ],
    generation: {
      context_length: context,
      max_new_tokens: tokens,
      seed,
      temperature,
      top_p: 1,
    },
    timeout_seconds: timeout,
    repetitions,
    data_policy_accepted: accepted,
  };
  const mutation = useMutation({
    mutationFn: () =>
      api<EvaluationRun>("/runs", {
        method: "POST",
        headers: { "Idempotency-Key": requestKey },
        body: JSON.stringify(body),
      }),
    onSuccess: (r) => nav("/runs/" + r.id),
  });
  const user = useAuth().user;
  if (user?.role === "viewer")
    return (
      <>
        <Heading
          title="New evaluation"
          description="Evaluator or administrator access is required."
        />
      </>
    );
  const error = [models, datasets, suites, ...versions, ...dataVersions].find(
    (q) => q.isError,
  )?.error;
  function change() {
    setRequestKey(crypto.randomUUID());
  }
  return (
    <>
      <Heading
        title="New evaluation"
        description="Configure a reproducible, remote LLM benchmark run."
      />
      <ol className="steps">
        {["Models", "Suites & data", "Execution", "Review"].map((s, i) => (
          <li className={i === step ? "active" : ""} key={s}>
            <span>{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      {error && <ErrorBox error={error} />}
      <div className="wizard-grid">
        <Panel
          title={
            [
              "Select candidate models",
              "Choose suites and data",
              "Execution settings",
              "Review evaluation",
            ][step]
          }
          description="Models load in Kaggle, never on your machine."
        >
          {step === 0 ? (
            <div className="choice-list">
              {models.isPending ? (
                <p>Loading models...</p>
              ) : !available.length ? (
                <Empty message="Register a supported model first." />
              ) : (
                available.map((v) => (
                  <label className="choice" key={v.id}>
                    <input
                      type="checkbox"
                      checked={selected.includes(v.id)}
                      disabled={v.model.validation_status !== "validated"}
                      onChange={(e) => {
                        setSelected(
                          e.target.checked
                            ? [...selected, v.id]
                            : selected.filter((x) => x !== v.id),
                        );
                        change();
                      }}
                    />
                    <div>
                      <strong>{v.model.name}</strong>
                      <small>
                        {v.revision.slice(0, 12)} | context{" "}
                        {v.config.context_length}
                      </small>
                    </div>
                    <Badge value={v.config.quantization} />
                  </label>
                ))
              )}
            </div>
          ) : step === 1 ? (
            <div className="form">
              <label>
                Dataset version
                <select
                  aria-label="Dataset version"
                  value={dataset}
                  onChange={(e) => {
                    const v = dataAvailable.find(
                      (v) => v.id === e.target.value,
                    );
                    setDataset(e.target.value);
                    setSuite("");
                    change();
                  }}
                >
                  <option value="">Choose an immutable dataset version</option>
                  {dataAvailable.map((v) => (
                    <option value={v.id} key={v.id}>
                      {v.dataset.name} | {v.sample_count} samples |{" "}
                      {v.id.slice(0, 8)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Evaluation suite
                <select
                  aria-label="Evaluation suite"
                  value={suite}
                  onChange={(e) => {
                    setSuite(e.target.value);
                    change();
                  }}
                >
                  <option value="">Choose a suite</option>
                  {suites.data?.items.map((s) => (
                    <option
                      key={s.slug}
                      value={s.slug}
                      disabled={
                        !s.definition.scorer ||
                        !["available", "experimental"].includes(
                          s.definition.status,
                        ) ||
                        (!!chosen && !compatible(s))
                      }
                    >
                      {s.name} | {s.definition.status}
                      {originLabel(s.definition.implementation_origin)
                        ? ` | ${originLabel(s.definition.implementation_origin)}`
                        : ""}
                    </option>
                  ))}
                </select>
              </label>
              {frameworkBindings.error && (
                <ErrorBox
                  error={frameworkBindings.error}
                  retry={() => frameworkBindings.refetch()}
                />
              )}
              {selectedBinding && (
                <div className="notice">
                  <div>
                    <strong>{selectedBinding.name}</strong>
                    <p>
                      {selectedBinding.dataset_kind === "custom"
                        ? "Custom dataset task scoring"
                        : "Official public framework benchmark"}{" "}
                      | Framework: {selectedBinding.framework} |{" "}
                      {selectedBinding.kaggle_compatibility.replaceAll(
                        "_",
                        " ",
                      )}
                    </p>
                    <p>{selectedBinding.description}</p>
                  </div>
                </div>
              )}
              {selectedProtocol && (
                <div className="notice">
                  <div>
                    <strong>{selectedProtocol.name}</strong>
                    <p>
                      Protocol {selectedProtocol.protocol_version} |{" "}
                      {selectedProtocol.shots}-shot | Split{" "}
                      {selectedProtocol.split}
                      {selectedProtocol.kind === "python_test_harness"
                        ? " | Python test harness"
                        : ""}
                    </p>
                    {selectedProtocol.comparison_note && (
                      <p>{selectedProtocol.comparison_note}</p>
                    )}
                  </div>
                </div>
              )}
              <label>
                Maximum sample count
                <input
                  aria-label="Maximum sample count"
                  type="number"
                  min={1}
                  max={10000}
                  value={samples}
                  onChange={(e) => {
                    setSamples(+e.target.value);
                    change();
                  }}
                />
              </label>
              <div className="notice">
                {selectedSuite && !suiteReady
                  ? "This suite is not ready for the selected dataset. Check its status and required worker configuration."
                  : "Only implemented, compatible suites can run. Scores are tied to the selected immutable dataset and protocol."}
              </div>
            </div>
          ) : step === 2 ? (
            <div className="form">
              {(
                [
                  ["Run name", name, setName, "text"],
                  [
                    "Context length",
                    context,
                    (v: string) => setContext(Number(v)),
                    "number",
                  ],
                  [
                    "Maximum output tokens",
                    tokens,
                    (v: string) => setTokens(Number(v)),
                    "number",
                  ],
                  [
                    "Temperature",
                    temperature,
                    (v: string) => setTemperature(Number(v)),
                    "number",
                  ],
                  [
                    "Random seed",
                    seed,
                    (v: string) => setSeed(Number(v)),
                    "number",
                  ],
                  [
                    "Repetitions",
                    repetitions,
                    (v: string) => setRepetitions(Number(v)),
                    "number",
                  ],
                  [
                    "Job timeout (seconds)",
                    timeout,
                    (v: string) => setTimeout(Number(v)),
                    "number",
                  ],
                ] as const
              ).map(([label, value, set, type]) => (
                <label key={label}>
                  {label}
                  <input
                    aria-label={label}
                    type={type}
                    step={label === "Temperature" ? 0.1 : 1}
                    value={value}
                    onChange={(e) => {
                      set(e.target.value);
                      change();
                    }}
                  />
                </label>
              ))}
              <p>
                Accelerator and budget follow backend infrastructure
                configuration.
              </p>
            </div>
          ) : (
            <>
              <Json value={body} />
              <label className="check">
                <input
                  type="checkbox"
                  checked={accepted}
                  onChange={(e) => {
                    setAccepted(e.target.checked);
                    change();
                  }}
                />
                I accept uploading the selected samples to private Kaggle
                resources.
              </label>
              <div className="notice">
                Starting this evaluation submits real batch jobs and consumes
                your configured GPU reservation budget.
              </div>
            </>
          )}
          {mutation.isError && <ErrorBox error={mutation.error} />}
          <div className="row footer">
            <Button
              variant="outline"
              disabled={step === 0 || mutation.isPending}
              onClick={() => setStep(step - 1)}
            >
              Back
            </Button>
            {step < 3 ? (
              <Button
                disabled={
                  step === 0
                    ? !selected.length
                    : step === 1
                      ? !dataset || !suiteReady
                      : !name ||
                        tokens >= context ||
                        timeout < 60 ||
                        repetitions < 1
                }
                onClick={() => setStep(step + 1)}
              >
                Continue
              </Button>
            ) : (
              <Button
                disabled={!accepted || mutation.isPending}
                onClick={() => mutation.mutate()}
              >
                {mutation.isPending ? "Submitting..." : "Start evaluation"}
              </Button>
            )}
          </div>
        </Panel>
        <div>
          <Panel
            title="Run summary"
            description="Updated as you configure the evaluation"
          >
            <dl>
              {Object.entries({
                "Models selected": selected.length,
                Suite: suite || "Not selected",
                "Maximum candidate samples":
                  selected.length *
                  Math.min(samples, chosen?.sample_count || samples) *
                  repetitions,
                "Context limit": `${context} tokens`,
                Execution: "Kaggle GPU batch",
                "Reserved upper bound": `${((selected.length * timeout) / 3600).toFixed(2)} hours`,
              }).map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          <Panel title="Execution plan">
            <p>1. Validate frozen references</p>
            <p>2. Build private input packages</p>
            <p>3. Queue Kaggle GPU execution</p>
            <p>4. Collect and validate artifacts</p>
            <p>5. Publish real measured results</p>
          </Panel>
        </div>
      </div>
    </>
  );
}

export default function Wizard() {
  return (
    <Remote<Preferences> path="/preferences">
      {(defaults) => <WizardContent defaults={defaults} />}
    </Remote>
  );
}
