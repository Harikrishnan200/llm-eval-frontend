import { useEffect, useRef } from "react";
import * as echarts from "echarts/core";
import { BarChart } from "echarts/charts";
import { GridComponent, TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
echarts.use([BarChart, GridComponent, TooltipComponent, CanvasRenderer]);
import { Empty } from "./shared";
export function Chart({
  labels,
  values,
  title,
}: {
  labels: string[];
  values: number[];
  title: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current || !values.length) return;
    const chart = echarts.init(ref.current);
    chart.setOption({
      color: ["#6554e8"],
      tooltip: { trigger: "axis" },
      grid: { left: 55, right: 25, bottom: 45, top: 20 },
      xAxis: {
        type: "category",
        data: labels,
        axisLine: { lineStyle: { color: "#dfe5f0" } },
        axisLabel: { color: "#72809a" },
      },
      yAxis: { type: "value", splitLine: { lineStyle: { color: "#edf0f7" } } },
      series: [
        {
          type: "bar",
          data: values,
          barMaxWidth: 36,
          itemStyle: { borderRadius: [5, 5, 0, 0] },
        },
      ],
    });
    const resize = new ResizeObserver(() => chart.resize());
    resize.observe(ref.current);
    return () => {
      resize.disconnect();
      chart.dispose();
    };
  }, [labels, values]);
  return values.length ? (
    <div
      ref={ref}
      role="img"
      aria-label={title}
      style={{ height: 290, width: "100%" }}
    />
  ) : (
    <Empty message="No measured metrics available yet." />
  );
}
