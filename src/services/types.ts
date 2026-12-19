export type Json =
  string | number | boolean | null | Json[] | { [key: string]: Json };
export interface ModelMetadata {
  name: string;
  quantization: string;
  context_length: number;
  description: string;
  license: string;
  modality: string;
  architectures: string[];
}
export interface Configuration extends ModelMetadata {
  quality_thresholds?: Record<string, { operator: string; value: number }>;
  models: ModelMetadata[];
  model: ModelMetadata & { name: string };
  generation: Record<string, Json>;
  execution: Record<string, Json>;
  runner_version: string;
  parameter_count: number;
}
export interface SuiteDefinition {
  description: string;
  capabilities: string[];
  scorer: string | null;
  status: string;
}
export interface SampleContent {
  input: string;
  response: string | null;
  expected_output: Json;
  context: string[];
  scores: Record<string, number>;
  error: Json;
}
export interface Entity {
  id: string;
  name?: string;
  created_at?: string;
  status?: string;
  source: string;
  repository_id: string;
  validation_status: string;
  details: ModelMetadata;
  config: Configuration;
  revision: string;
  sample_count: number;
  category: string;
  sensitive: boolean;
  slug: string;
  definition: SuiteDefinition;
  content: SampleContent;
  sample_id: string;
  quality_gate: Json;
  attempts: Entity[];
  error: string | null;
  job_id: string;
  model_version_id: string;
  value: number;
  metric: string;
  size_bytes: number;
  email: string;
  role: string;
  active: boolean;
  remote_ref: string;
  remote_status: string;
  number: number;
  submitted_at: string;
  measurement: Record<string, string>;
}
export interface Page<T = Entity> {
  items: T[];
  limit: number;
  offset: number;
  has_more: boolean;
}
export interface ComparisonGroup {
  compatibility_key: string;
  suite: string;
  metric: string;
  dataset_version: string;
  higher_is_better: boolean;
  items: Entity[];
}
export interface EndpointResponse extends Entity, Page {
  models: number;
  datasets: number;
  runs: number;
  samples: number;
  run_statuses: Record<string, number>;
  recent_runs: Entity[];
  groups: ComparisonGroup[];
  dataset: Entity;
  reserved_upper_bound_hours: number;
  budget_hours: number;
  estimated_remaining_hours: number;
  window_days: number;
  authoritative_balance: {
    checked_at: string;
    resources: { gpu: { remaining_hours: number } };
  } | null;
  connection_verified: boolean;
  provider: string;
  accelerator_preference: string;
  concurrency_limit: number;
  worker_heartbeat: { timestamp: string } | null;
  preferences: Record<string, Json>;
}

export type Preferences = {
  theme: string;
  default_sample_limit: number;
  default_timeout_seconds: number;
};
