// Generated from backend OpenAPI; flexible JSON remains unknown.
export type Body_upload_api_v1_datasets__identifier__upload_post = {
  file: string;
};
export type CompareRequest = { run_ids: string[] };
export type DatasetCreate = {
  name: string;
  category?: string;
  sensitive?: boolean;
  description?: string;
  license?: string;
};
export type DatasetImport = {
  name: string;
  repository_id: string;
  revision: string;
  filename: string;
  category?: string;
  license: string;
  license_accepted: boolean;
  mappings?: Record<string, string>;
};
export type DatasetPatch = {
  name?: string | null;
  description?: string | null;
};
export type EvaluationSelection = {
  suite: string;
  dataset_version_id: string;
  sample_limit?: number;
};
export type FrameworkImport = {
  name: string;
  benchmark_id: string;
  license_accepted?: boolean;
};
export type Generation = {
  temperature?: number;
  top_p?: number;
  max_new_tokens?: number;
  context_length?: number;
  seed?: number;
};
export type HTTPValidationError = { detail?: ValidationError[] };
export type InputNameRepair = {
  confirmed_name_collision: boolean;
  note: string;
};
export type Login = { email: string; password: string };
export type ModelCreate = {
  name: string;
  source?: "huggingface" | "kaggle";
  repository_id: string;
  revision?: string;
  quantization?: "fp16" | "int8" | "int4" | "prequantized";
  runtime?: string;
  modality?: "text" | "vision";
  context_length?: number;
  description?: string;
};
export type ModelPatch = { name?: string | null; description?: string | null };
export type PlaygroundCreate = {
  name?: string;
  model_version_ids: string[];
  prompts: string[];
  generation?: Generation;
  data_policy_accepted?: boolean;
};
export type PolicyCreate = {
  name: string;
  thresholds: Record<string, ThresholdRule>;
};
export type Preferences = {
  theme: "light" | "dark" | "system";
  default_sample_limit: number;
  default_timeout_seconds: number;
};
export type RankingComponent = {
  suite: string;
  dataset_version_id: string;
  metric: string;
  weight?: number;
  lower_bound: number;
  upper_bound: number;
  higher_is_better: boolean;
  minimum_samples?: number;
};
export type RankingPolicyCreate = {
  name: string;
  description?: string;
  category_weights: Record<string, number>;
  components: RankingComponent[];
};
export type RankingRequest = { run_ids: string[]; policy_id: string };
export type Refresh = { refresh_token: string };
export type RunCreate = {
  name: string;
  model_version_ids: string[];
  evaluations: EvaluationSelection[];
  generation?: Generation;
  repetitions?: number;
  timeout_seconds?: number;
  data_policy_accepted?: boolean;
  quality_policy_id?: string | null;
  baseline_run_id?: string | null;
  mode?:
    | "quick"
    | "standard"
    | "full"
    | "custom"
    | "performance"
    | "regression"
    | "stress";
};
export type RunReproduce = {
  name: string;
  data_policy_accepted?: boolean;
  candidate_model_version_ids?: string[];
  quality_policy_id?: string | null;
};
export type Sample = {
  sample_id: string;
  category?: string;
  input: string;
  expected_output?: unknown;
  context?: string[];
  attachments?: string[];
  metadata?: Record<string, unknown>;
};
export type SamplesCreate = { samples: Sample[] };
export type SubmissionResolution = {
  confirmed_no_remote_execution: boolean;
  note: string;
};
export type SuiteWrite = {
  slug: string;
  name: string;
  definition: Record<string, unknown>;
};
export type ThresholdRule = { operator: "min" | "max"; value: number };
export type UserCreate = {
  email: string;
  password: string;
  role?: "admin" | "evaluator" | "viewer";
};
export type ValidationError = {
  loc: (string | number)[];
  msg: string;
  type: string;
  input?: unknown;
  ctx?: Record<string, unknown>;
};
