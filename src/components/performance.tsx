import { Panel, Remote, Empty, text } from "./shared";
import { Chart } from "./chart";
type Stats = { count: number; mean: number | null; peak: number | null };
type Performance = {
  items: {
    job_id: string;
    model_version_id: string;
    successful_samples: number;
    expected_samples: number;
    latency_ms: Stats & {
      p50: number | null;
      p95: number | null;
      p99: number | null;
    };
    tokens: {
      input: number | null;
      output: number | null;
      output_tokens_per_inference_second: number | null;
    };
    telemetry: {
      row_count: number;
      gpus: { index: number; gpu_percent: Stats; vram_used_bytes: Stats }[];
    };
  }[];
};
export function PerformancePanel({ id }: { id: string }) {
  return (
    <Remote<Performance> path={`/runs/${id}/performance`}>
      {(data) =>
        data.items.length ? (
          data.items.map((job) => (
            <Panel
              key={job.job_id}
              title={`Model version ${job.model_version_id.slice(0, 8)}`}
              description="Historical measurements of the whole Kaggle environment"
            >
              <dl>
                {Object.entries({
                  "Successful samples": `${job.successful_samples} / ${job.expected_samples}`,
                  "Mean latency (ms)": job.latency_ms.mean,
                  "p50 latency (ms)": job.latency_ms.p50,
                  "p95 latency (ms)": job.latency_ms.p95,
                  "p99 latency (ms)": job.latency_ms.p99,
                  "Output tokens": job.tokens.output,
                  "Output tokens per inference second":
                    job.tokens.output_tokens_per_inference_second,
                  "Telemetry records": job.telemetry.row_count,
                }).map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{text(value)}</dd>
                  </div>
                ))}
              </dl>
              <p>
                Timing and token counts are shown only when recorded.
                Likelihood-only tasks may not produce generation measurements.
                Missing measurements are not zero.
              </p>
              <Chart
                title="Peak VRAM bytes per GPU"
                labels={job.telemetry.gpus
                  .filter((g) => g.vram_used_bytes.peak !== null)
                  .map((g) => `GPU ${g.index}`)}
                values={job.telemetry.gpus
                  .filter((g) => g.vram_used_bytes.peak !== null)
                  .map((g) => g.vram_used_bytes.peak!)}
              />
            </Panel>
          ))
        ) : (
          <Empty />
        )
      }
    </Remote>
  );
}
