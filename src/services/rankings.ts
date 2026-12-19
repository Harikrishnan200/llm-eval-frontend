import { api } from "./api";
import type { Page, ComparisonPolicy } from "./types";
import type { RankingComponent as ComponentRequest } from "./contracts";
export type RankingComponent = Required<ComponentRequest>;
export interface RankingDefinition {
  schema_version: "1.0";
  description: string;
  category_weights: Record<string, number>;
  components: RankingComponent[];
}
export interface RankingPolicy {
  id: string;
  name: string;
  created_at: string;
  definition: RankingDefinition;
}
export interface RankingResult {
  algorithm_version: string;
  policy: RankingPolicy;
  comparison_policy: ComparisonPolicy;
  groups: {
    compatibility_key: string;
    items: {
      job_id: string;
      run_id: string;
      model_version_id: string;
      model_name: string;
      rank: number;
      weighted_score: number;
      categories: {
        suite: string;
        score: number;
        weight: number;
        normalized_weight: number;
      }[];
      components: (RankingComponent & {
        raw_value: number;
        normalized_value: number;
        sample_count: number;
        clipped: boolean;
      })[];
    }[];
  }[];
  excluded: {
    job_id: string;
    run_id: string;
    model_version_id: string;
    reason: string;
  }[];
  coverage: { required_components: number; required_suites: string[] };
  statistical_significance: string;
}
export async function allPages<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  let offset = 0;
  for (let page = 0; page < 100; page++) {
    const data = await api<Page<T>>(
      `${path}${path.includes("?") ? "&" : "?"}limit=200&offset=${offset}`,
    );
    items.push(...data.items);
    if (!data.has_more) return items;
    if (!data.items.length)
      throw new Error("Unable to advance resource pagination.");
    offset += data.items.length;
  }
  throw new Error(
    "Too many records to load. Refine the workspace before creating a ranking.",
  );
}
export function validateRanking(
  name: string,
  components: RankingComponent[],
  weights: Record<string, number>,
): string | null {
  if (!name.trim()) return "Enter a policy name.";
  if (components.length > 30) return "A policy supports at most 30 metrics.";
  if (!components.length) return "Add at least one metric.";
  const keys = new Set<string>();
  for (const item of components) {
    if (!item.suite || !item.dataset_version_id || !item.metric.trim())
      return "Choose a suite, dataset version and metric for every component.";
    const key = JSON.stringify([
      item.suite,
      item.dataset_version_id,
      item.metric,
    ]);
    if (keys.has(key))
      return "Each suite, dataset version and metric combination must be unique.";
    keys.add(key);
    if (
      !Number.isFinite(item.weight) ||
      item.weight < 0.000001 ||
      item.weight > 1000000
    )
      return "Metric weights must be finite numbers from 0.000001 to 1000000.";
    if (
      !Number.isFinite(item.lower_bound) ||
      !Number.isFinite(item.upper_bound) ||
      item.lower_bound >= item.upper_bound
    )
      return "Every normalization lower bound must be below its upper bound.";
    if (
      !Number.isInteger(item.minimum_samples) ||
      item.minimum_samples < 1 ||
      item.minimum_samples > 100000
    )
      return "Minimum samples must be a positive integer up to 100000.";
  }
  const used = new Set(components.map((item) => item.suite));
  if (
    Object.keys(weights).length !== used.size ||
    Object.keys(weights).some((suite) => !used.has(suite))
  )
    return "Category weights must match the selected suites.";
  if (
    Object.values(weights).some(
      (weight) =>
        !Number.isFinite(weight) || weight < 0.000001 || weight > 1000000,
    )
  )
    return "Category weights must be finite numbers from 0.000001 to 1000000.";
  return null;
}
