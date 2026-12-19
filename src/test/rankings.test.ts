import { describe, it, expect } from "vitest";
import { validateRanking, type RankingComponent } from "../services/rankings";
const component: RankingComponent = {
  suite: "reasoning",
  dataset_version_id: "data-v1",
  metric: "exact_match",
  weight: 1,
  lower_bound: 0,
  upper_bound: 1,
  higher_is_better: true,
  minimum_samples: 2,
};
describe("Ranking policy validation", () => {
  it("accepts explicit score normalization", () =>
    expect(
      validateRanking("Quality", [component], { reasoning: 1 }),
    ).toBeNull());
  it.each([0, -1, Infinity, NaN])(
    "rejects invalid component weight %s",
    (weight) =>
      expect(
        validateRanking("Quality", [{ ...component, weight }], {
          reasoning: 1,
        }),
      ).toMatch(/weights/),
  );
  it("rejects duplicate measurement coverage", () =>
    expect(
      validateRanking("Quality", [component, { ...component }], {
        reasoning: 1,
      }),
    ).toMatch(/unique/));
  it("requires ordered finite bounds", () => {
    for (const bounds of [
      [1, 1],
      [2, 1],
      [0, Infinity],
    ])
      expect(
        validateRanking(
          "Quality",
          [{ ...component, lower_bound: bounds[0], upper_bound: bounds[1] }],
          { reasoning: 1 },
        ),
      ).toMatch(/bound/);
  });
  it("requires exact category coverage and positive weights", () => {
    expect(
      validateRanking("Quality", [component], { reasoning: 1, rag: 1 }),
    ).toMatch(/match/);
    expect(validateRanking("Quality", [component], { reasoning: 0 })).toMatch(
      /weights/,
    );
  });
  it("requires positive integer sample coverage", () =>
    expect(
      validateRanking("Quality", [{ ...component, minimum_samples: 1.5 }], {
        reasoning: 1,
      }),
    ).toMatch(/integer/));
});
