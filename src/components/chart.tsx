import { lazy, Suspense } from "react";
const Renderer = lazy(() =>
  import("./chart-renderer").then((module) => ({ default: module.Chart })),
);
export function Chart(props: {
  labels: string[];
  values: number[];
  title: string;
}) {
  return (
    <Suspense
      fallback={
        <div className="loading" role="status">
          Loading chart...
        </div>
      }
    >
      <Renderer {...props} />
    </Suspense>
  );
}
