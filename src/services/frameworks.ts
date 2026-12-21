import type { FrameworkImport } from "./contracts";
import type { Json, SuiteDefinition, Dataset } from "./types";
export interface FrameworkRecord {
  id: string;
  name: string;
  version?: string;
  role: string;
  packages: Record<string, string>;
  categories: string[];
  dependency_group: string | null;
  kaggle_compatibility: string;
  enabled?: boolean;
}
export interface FrameworkCatalog {
  schema_version: string;
  strategy: string;
  items: FrameworkRecord[];
}
export interface FrameworkBenchmark {
  id: string;
  name: string;
  category: string;
  framework: string;
  suite: string;
  binding: string;
  status: string;
  dataset_kind: "custom" | "framework";
  output_type?: "multiple_choice" | "generate_until" | "loglikelihood_rolling";
  enabled?: boolean;
  unavailable_reason?: string | null;
  task_count?: number;
  minimum_samples?: number;
  protocol_label?: string;
  cpu_verification?: {
    status: "passed" | "pending";
    [key: string]: Json;
  } | null;
  imported_datasets?: {
    id: string;
    name: string;
    status: string;
    version_id: string | null;
  }[];
  dataset_category: string;
  metrics: NonNullable<SuiteDefinition["metrics"]>;
  model_capabilities: string[];
  execution: Json;
  task_config: Json;
  description: string;
  license?: string;
  license_url?: string;
  expected_sample_count?: number;
  kaggle_compatibility: string;
  verification: Record<string, Json> | null;
  import_available: boolean;
}
export type FrameworkImportPhase =
  "queued" | "processing" | "completed" | "failed";
export interface FrameworkImportResponse {
  dataset: Dataset;
  import_status: FrameworkImportPhase;
}
export type FrameworkImportBody = FrameworkImport;
export function benchmarkReadiness(
  item?: Pick<FrameworkBenchmark, "enabled" | "kaggle_compatibility">,
) {
  if (item?.enabled === false || item?.kaggle_compatibility === "unavailable")
    return "blocked";
  return item?.kaggle_compatibility === "verified"
    ? "kaggle_smoke_verified"
    : "kaggle_verification_pending";
}
export function frameworkImportState(dataset: Dataset | undefined) {
  const value = dataset?.details?.framework_import;
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    typeof value.status !== "string" ||
    !["queued", "processing", "completed", "failed"].includes(value.status)
  )
    return null;
  return {
    status: value.status as FrameworkImportPhase,
    error: typeof value.error === "string" ? value.error : null,
    version_id: typeof value.version_id === "string" ? value.version_id : null,
  };
}
export function originLabel(origin: string | undefined) {
  return origin === "framework"
    ? "Framework execution"
    : origin === "legacy_custom"
      ? "Legacy custom scorer"
      : origin === "resource_measurement"
        ? "Resource measurement"
        : origin === "not_implemented"
          ? "Not implemented"
          : null;
}
