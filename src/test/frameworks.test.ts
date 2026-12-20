import { it, expect } from "vitest";
import { frameworkImportState, originLabel } from "../services/frameworks";
import type { Dataset } from "../services/types";
const dataset = (details: Dataset["details"]): Dataset => ({
  id: "d",
  name: "Fixture",
  category: "inspect_gsm8k",
  source: "framework",
  sensitive: false,
  archived: false,
  details,
});
it("narrows queued/completed/failed import states without assuming success", () => {
  expect(
    frameworkImportState(dataset({ framework_import: { status: "queued" } })),
  ).toEqual({ status: "queued", error: null, version_id: null });
  expect(
    frameworkImportState(
      dataset({ framework_import: { status: "completed", version_id: "v" } }),
    )?.version_id,
  ).toBe("v");
  expect(
    frameworkImportState(
      dataset({
        framework_import: { status: "failed", error: "Loader error" },
      }),
    )?.error,
  ).toBe("Loader error");
  expect(
    frameworkImportState(dataset({ framework_import: { status: "invented" } })),
  ).toBeNull();
});
it("keeps legacy and framework origins distinct", () => {
  expect(originLabel("legacy_custom")).toBe("Legacy custom scorer");
  expect(originLabel("framework")).toBe("Framework execution");
  expect(originLabel(undefined)).toBeNull();
});
