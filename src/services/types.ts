export type Json =
  string | number | boolean | null | Json[] | { [key: string]: Json };
export interface Entity {
  id: string;
  created_at?: string;
}
export interface NamedEntity extends Entity {
  name: string;
}
export interface ModelMetadata {
  version_id?: string;
  name: string;
  quantization: string;
  context_length: number;
  description: string;
  license?: string | null;
  modality: string;
  architectures?: string[];
  parameter_count?: number;
  validation_status?: string;
}
export interface Model extends NamedEntity {
  source: string;
  repository_id: string;
  archived: boolean;
  validation_status: string;
  details: ModelMetadata;
}
export interface ModelVersion extends Entity {
  model_id: string;
  revision: string;
  config: ModelMetadata;
}
export interface Dataset extends NamedEntity {
  category: string;
  source: string;
  sensitive: boolean;
  archived: boolean;
  details: Record<string, Json>;
}
export interface DatasetVersion extends Entity {
  dataset_id: string;
  checksum: string;
  sample_count: number;
  provenance: Record<string, Json>;
}
export interface SampleContent {
  input: string;
  expected_output: Json;
  context: string[];
  metadata?: Record<string, Json>;
}
export interface DatasetSample extends Entity {
  sample_id: string;
  content: SampleContent;
}
export interface SampleResult extends Entity {
  job_id: string;
  run_id: string;
  sample_id: string;
  content: SampleContent & {
    response: string | null;
    output_kind?: string;
    framework_sample_metrics?: Record<string, Json> | null;
    framework_output?: Json;
    generation?: Json;
    scores: Record<string, number>;
    error: Json;
  };
}
export interface SuiteDefinition {
  implementation_origin?:
    "framework" | "legacy_custom" | "resource_measurement" | "not_implemented";
  metrics?: {
    name: string;
    unit: string;
    range: [number | null, number | null];
    higher_is_better: boolean;
    aggregation: string;
  }[];
  description: string;
  capabilities: string[];
  scorer: string | null;
  status: string;
}
export interface Suite extends NamedEntity {
  slug: string;
  definition: SuiteDefinition;
}
export interface RunConfiguration {
  reproduction?: { source_run_id: string; request: Record<string, Json> };
  models: ModelMetadata[];
  generation: Record<string, Json> | null;
  execution: Record<string, Json>;
  runner_version: string;
  quality_thresholds: Record<string, { operator: string; value: number }>;
}
export interface EvaluationRun extends NamedEntity {
  status: string;
  config: RunConfiguration;
  quality_gate: Json;
}
export interface JobAttempt extends Entity {
  job_id: string;
  number: number;
  remote_ref: string;
  remote_status: string;
  submitted_at: string | null;
  error: string | null;
}
export interface RunJob extends Entity {
  model_version_id: string;
  status: string;
  config: { model: ModelMetadata };
  error: string | null;
  attempts: JobAttempt[];
}
export interface Artifact extends Entity {
  job_id: string;
  name: string;
  size_bytes: number;
}
export interface Metric extends Entity {
  model_name?: string;
  model_version_id: string;
  metric: string;
  value: number;
  sample_count: number;
}
export interface User extends Entity {
  workspace_id?: string;
  email: string;
  role: "admin" | "evaluator" | "viewer";
  active: boolean;
}
export interface Page<T = Entity> {
  items: T[];
  limit: number;
  offset: number;
  has_more: boolean;
}
export interface Items<T> {
  items: T[];
}
export interface ComparisonGroup {
  compatibility_key: string;
  suite: string;
  metric: string;
  dataset_version: string;
  higher_is_better: boolean;
  items: Metric[];
}
export interface ComparisonPolicy {
  version: string;
  system_ram_resolution_bytes: number;
  system_ram_rounding: string;
  raw_environment_preserved: boolean;
}
export interface LeaderboardResponse {
  groups: ComparisonGroup[];
  comparison_policy?: ComparisonPolicy;
}
export interface OverviewResponse {
  models: number;
  datasets: number;
  runs: number;
  samples: number;
  run_statuses: Record<string, number>;
  recent_runs: EvaluationRun[];
}
export interface QuotaResponse {
  reserved_upper_bound_hours: number;
  budget_hours: number;
  estimated_remaining_hours: number;
  window_days: number;
  authoritative_balance: {
    checked_at: string;
    resources: { gpu?: { remaining_hours: number } };
  } | null;
}
export interface InfrastructureResponse {
  code_executor?: { ready: boolean; profile: Json | null };
  connection_verified: boolean;
  provider: string;
  accelerator_preference: string;
  concurrency_limit: number;
  worker_heartbeat: { timestamp: string } | null;
}
export interface Preferences {
  theme: string;
  default_sample_limit: number;
  default_timeout_seconds: number;
}
export interface SettingsResponse {
  kaggle_configured: boolean;
  hf_token_configured: boolean;
  preferences: Preferences;
}

export interface EvaluationFramework {
  name: string;
  version?: string;
  variant?: string;
}
