import { useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  Beaker,
  Brain,
  Sigma,
  ShieldCheck,
  FileText,
  Code,
  Search,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  LockKeyhole,
  Database,
  Layers,
} from "lucide-react";
import type { Items } from "../services/types";
import type {
  FrameworkCatalog as Catalog,
  FrameworkBenchmark,
} from "../services/frameworks";
import { Remote, Json, Empty } from "./shared";
const areas = [
  {
    id: "knowledge",
    name: "Knowledge & understanding",
    description: "Broad subject knowledge and challenging academic questions.",
    icon: BookOpen,
  },
  {
    id: "science",
    name: "Science & reasoning",
    description:
      "Scientific knowledge and reasoning across question difficulties.",
    icon: Beaker,
  },
  {
    id: "commonsense",
    name: "Commonsense",
    description: "Everyday reasoning, context and plausible continuations.",
    icon: Brain,
  },
  {
    id: "math",
    name: "Mathematics",
    description: "Grade-school problems through competition mathematics.",
    icon: Sigma,
  },
  {
    id: "truthfulness",
    name: "Truthfulness",
    description: "Factual answers and resistance to common misconceptions.",
    icon: ShieldCheck,
  },
  {
    id: "language",
    name: "Language modeling",
    description: "Predictive language modeling and perplexity measurements.",
    icon: FileText,
  },
  {
    id: "coding",
    name: "Code generation",
    description:
      "Programming tasks with explicit execution safety requirements.",
    icon: Code,
  },
];
function canRun(item: FrameworkBenchmark) {
  return item.enabled ?? item.import_available;
}
function verified(item: FrameworkBenchmark) {
  return item.kaggle_compatibility === "verified";
}
function BenchmarkCard({ item }: { item: FrameworkBenchmark }) {
  const enabled = canRun(item),
    saved = item.imported_datasets || [];
  const dataset =
    saved.find((dataset) => dataset.status === "completed") || saved[0];
  const shots =
    item.task_config &&
    typeof item.task_config === "object" &&
    !Array.isArray(item.task_config)
      ? item.task_config.num_fewshot
      : undefined;
  const datasetLabel =
    dataset?.status === "completed"
      ? "Dataset saved"
      : dataset?.status === "failed"
        ? "Dataset import failed"
        : dataset?.status === "queued"
          ? "Dataset import queued"
          : dataset?.status === "processing"
            ? "Dataset importing"
            : dataset
              ? "Dataset registered"
              : "Dataset not imported";
  return (
    <article
      className={`evaluation-card${enabled ? "" : " is-blocked"}`}
      aria-labelledby={`benchmark-${item.id}`}
    >
      <div className="evaluation-card-heading">
        <div>
          <p className="evaluation-card-protocol">
            {item.protocol_label ||
              (typeof shots === "number"
                ? `${shots}-shot protocol`
                : "Official task protocol")}
            {item.task_count !== undefined && item.task_count > 1
              ? ` | ${item.task_count} tasks`
              : ""}
          </p>
          <h3 id={`benchmark-${item.id}`}>{item.name}</h3>
        </div>
        <span className={`readiness-tag ${enabled ? "ready" : "blocked"}`}>
          {enabled ? <CheckCircle2 size={13} /> : <LockKeyhole size={13} />}{" "}
          {enabled ? "Available" : "Blocked"}
        </span>
      </div>
      <p className="evaluation-card-description">{item.description}</p>
      <div className="evaluation-card-metrics" aria-label="Official metrics">
        {item.metrics.length ? (
          item.metrics
            .slice(0, 3)
            .map((metric) => <code key={metric.name}>{metric.name}</code>)
        ) : (
          <span>No metric declared</span>
        )}
      </div>
      {item.metrics.length > 3 && (
        <small>
          {item.metrics.length - 3} additional metric streams in protocol
          details
        </small>
      )}
      <div className="evaluation-card-readiness">
        <div>
          <span>
            {verified(item) ? <CheckCircle2 size={15} /> : <Clock3 size={15} />}
            Kaggle
          </span>
          <strong>
            {!enabled
              ? "Unavailable"
              : verified(item)
                ? "Smoke verified"
                : "Verification pending"}
          </strong>
        </div>
        <div>
          <span>
            <Layers size={15} />
            CPU framework check
          </span>
          <strong>
            {item.cpu_verification?.status === "passed"
              ? "Verified"
              : "Not verified"}
          </strong>
        </div>
        <div>
          <span>
            <Database size={15} />
            Dataset
          </span>
          <strong>{datasetLabel}</strong>
        </div>
        {item.expected_sample_count !== undefined && (
          <div>
            <span>
              <Layers size={15} />
              Reference size
            </span>
            <strong>
              {item.expected_sample_count.toLocaleString()} samples
            </strong>
          </div>
        )}
      </div>
      {item.minimum_samples !== undefined && item.minimum_samples > 1 && (
        <p className="evaluation-minimum">
          Minimum run size: {item.minimum_samples.toLocaleString()} samples
          across {item.task_count || item.minimum_samples} tasks.
        </p>
      )}
      {!enabled && (
        <p className="evaluation-blocked-reason">
          {item.unavailable_reason ||
            "This task is not available for execution on the current setup."}
        </p>
      )}
      <div className="evaluation-card-actions">
        {dataset ? (
          <Link className="button btn-outline" to={`/datasets/${dataset.id}`}>
            View dataset
            <ArrowUpRight size={14} />
          </Link>
        ) : item.import_available ? (
          <Link
            className="button btn-outline"
            to={`/datasets?benchmark=${encodeURIComponent(item.id)}`}
          >
            Prepare dataset
            <ArrowUpRight size={14} />
          </Link>
        ) : (
          <span className="evaluation-unavailable">
            Dataset import unavailable
          </span>
        )}
        {enabled && dataset?.status === "completed" && (
          <Link className="text-button" to="/new">
            New evaluation
            <ArrowUpRight size={13} />
          </Link>
        )}
      </div>
      <details className="evaluation-protocol">
        <summary>Protocol & verification</summary>
        <p>{item.binding}</p>
        <Json value={item.task_config} />
        {item.metrics.length > 3 && <Json value={item.metrics} />}
        {item.cpu_verification && <Json value={item.cpu_verification} />}
        {item.verification && <Json value={item.verification} />}
      </details>
    </article>
  );
}
function BenchmarkLibrary({ items }: { items: FrameworkBenchmark[] }) {
  const [search, setSearch] = useState(""),
    [category, setCategory] = useState("all"),
    [readiness, setReadiness] = useState("all");
  const supported = items.filter(
    (item) => item.framework === "lm_eval" && item.dataset_kind === "framework",
  );
  const query = search.trim().toLowerCase();
  const visible = supported.filter(
    (item) =>
      (category === "all" || item.category === category) &&
      (!query ||
        [
          item.name,
          item.description,
          item.category,
          item.binding,
          ...item.metrics.map((metric) => metric.name),
        ].some((value) => value.toLowerCase().includes(query))) &&
      (readiness === "all" ||
        (readiness === "available" && canRun(item)) ||
        (readiness === "verified" && verified(item)) ||
        (readiness === "blocked" && !canRun(item))),
  );
  const groups = [
    ...areas,
    ...[...new Set(supported.map((item) => item.category))]
      .filter((id) => !areas.some((area) => area.id === id))
      .map((id) => ({
        id,
        name: id.replaceAll("_", " "),
        description: "Official Harness benchmarks in this evaluation area.",
        icon: Layers,
      })),
  ].filter((area) => supported.some((item) => item.category === area.id));
  return (
    <>
      <div
        className="evaluation-summary"
        aria-label="Benchmark readiness summary"
      >
        <div>
          <strong>{supported.length}</strong>
          <span>Official benchmarks</span>
        </div>
        <div>
          <strong>{supported.filter(canRun).length}</strong>
          <span>Available to configure</span>
        </div>
        <div>
          <strong>{supported.filter(verified).length}</strong>
          <span>Kaggle smoke verified</span>
        </div>
        <div>
          <strong>{supported.filter((item) => !canRun(item)).length}</strong>
          <span>Blocked</span>
        </div>
      </div>
      <div className="evaluation-toolbar">
        <label className="evaluation-search">
          <Search size={17} />
          <input
            aria-label="Search benchmarks"
            placeholder="Search benchmarks or metrics"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <select
          aria-label="Filter benchmark readiness"
          value={readiness}
          onChange={(event) => setReadiness(event.target.value)}
        >
          <option value="all">All readiness</option>
          <option value="available">Available to configure</option>
          <option value="verified">Kaggle smoke verified</option>
          <option value="blocked">Blocked</option>
        </select>
      </div>
      <div
        className="evaluation-filters"
        role="group"
        aria-label="Evaluation areas"
      >
        <button
          type="button"
          aria-pressed={category === "all"}
          onClick={() => setCategory("all")}
        >
          All areas <span>{supported.length}</span>
        </button>
        {groups.map((area) => (
          <button
            type="button"
            key={area.id}
            aria-pressed={category === area.id}
            onClick={() => setCategory(area.id)}
          >
            {area.name}{" "}
            <span>
              {supported.filter((item) => item.category === area.id).length}
            </span>
          </button>
        ))}
      </div>
      <p className="evaluation-result-count" aria-live="polite">
        {visible.length} of {supported.length} benchmarks
      </p>
      {!visible.length ? (
        <Empty message="No benchmarks match these filters." />
      ) : (
        groups.map((area) => {
          const tasks = visible.filter((item) => item.category === area.id),
            Icon = area.icon;
          return tasks.length ? (
            <section
              key={area.id}
              className="evaluation-area"
              aria-labelledby={`area-${area.id}`}
            >
              <div className="evaluation-area-heading">
                <span className="evaluation-area-icon">
                  <Icon size={20} />
                </span>
                <div>
                  <h2 id={`area-${area.id}`}>{area.name}</h2>
                  <p>{area.description}</p>
                </div>
                <span>{tasks.length.toString().padStart(2, "0")}</span>
              </div>
              <div className="evaluation-card-grid">
                {tasks.map((item) => (
                  <BenchmarkCard key={item.id} item={item} />
                ))}
              </div>
            </section>
          ) : null;
        })
      )}
      <footer className="evaluation-catalog-footer">
        <p>
          Kaggle verification describes a scoped execution check, not a full
          benchmark result. Official metric and filter names are preserved.
        </p>
        <Link to="/runs">
          Browse historical results <ArrowUpRight size={13} />
        </Link>
      </footer>
    </>
  );
}
export function FrameworkCatalog() {
  return (
    <>
      <Remote<Catalog> path="/evaluation-frameworks">
        {(catalog) => {
          const engine = catalog.items.find((item) => item.id === "lm_eval");
          return engine ? (
            <div className="evaluation-engine">
              <div className="evaluation-engine-icon">
                <Layers size={21} />
              </div>
              <div>
                <h2>LM Evaluation Harness</h2>
                <p>
                  One engine. Official task definitions, filters and scoring.
                </p>
              </div>
              <div className="evaluation-engine-meta">
                <span>
                  {engine.version
                    ? `v${engine.version}`
                    : "Version not reported"}
                </span>
                <details>
                  <summary>Reproducibility</summary>
                  <Json value={engine.packages} />
                </details>
              </div>
            </div>
          ) : (
            <Empty message="No Harness engine is currently registered." />
          );
        }}
      </Remote>
      <Remote<Items<FrameworkBenchmark>> path="/framework-benchmarks" refresh>
        {(data) => <BenchmarkLibrary items={data.items} />}
      </Remote>
    </>
  );
}
