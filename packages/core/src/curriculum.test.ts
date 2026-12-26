import { describe, expect, it } from "vitest";
import {
  curriculumBrief,
  linearEquationsCurriculumPack as pack,
} from "./curriculum";

describe("review-ready curriculum pack", () => {
  it("keeps absent human and edition approvals explicit", () => {
    expect(pack.review.status).toBe("engineering-review-ready");
    expect(pack.coverage.officialEditionVerified).toBe(false);
    expect(pack.review.requiredApprovals).toEqual(
      expect.arrayContaining([
        "Mathematics subject expert",
        "Hindi language and pedagogy reviewer",
        "Current NCERT edition and chapter mapping",
      ]),
    );
  });

  it("has unique, internally linked sources, claims, prerequisites, families, and tasks", () => {
    const unique = (values: string[]) =>
      expect(new Set(values).size).toBe(values.length);
    unique(pack.sources.map((source) => source.id));
    unique(pack.prerequisites.map((item) => item.id));
    unique(pack.claims.map((claim) => claim.id));
    unique(pack.taskFamilies.map((family) => family.id));
    unique(pack.tasks.map((task) => task.id));

    const sourceIds = new Set(pack.sources.map((source) => source.id));
    const prerequisiteIds = new Set(
      pack.prerequisites.map((item) => item.id),
    );
    const claimIds = new Set(pack.claims.map((claim) => claim.id));
    const familyIds = new Set(pack.taskFamilies.map((family) => family.id));
    for (const claim of pack.claims) {
      expect(claim.sourceIds.every((id) => sourceIds.has(id))).toBe(true);
    }
    for (const task of pack.tasks) {
      expect(familyIds.has(task.familyId)).toBe(true);
      expect(task.prerequisiteIds.every((id) => prerequisiteIds.has(id))).toBe(
        true,
      );
      expect(task.claimIds.every((id) => claimIds.has(id))).toBe(true);
      expect(task.answerExposure).toBe("private-rubric");
    }
  });

  it("covers mechanism, procedure, error analysis, and transfer in both languages", () => {
    expect(pack.taskFamilies.map((family) => family.kind).sort()).toEqual([
      "error-analysis",
      "mechanism",
      "procedure",
      "transfer",
    ]);
    for (const task of pack.tasks) {
      expect(task.prompt.en.trim()).not.toBe("");
      expect(task.prompt.hi).toMatch(/[\u0900-\u097f]/u);
    }
  });

  it("checks exact arithmetic keys independently of prose", () => {
    const exact = Object.fromEntries(
      pack.tasks
        .filter((task) => task.expected.kind === "exact")
        .map((task) => [
          task.id,
          task.expected.kind === "exact" ? task.expected.value : "",
        ]),
    );
    expect(exact).toEqual({
      "solve-three-x-plus-five": "5",
      "transfer-variable-both-sides": "8",
    });
    expect(3 * Number(exact["solve-three-x-plus-five"]) + 5).toBe(20);
    expect(5 * (Number(exact["transfer-variable-both-sides"]) - 2)).toBe(
      3 * Number(exact["transfer-variable-both-sides"]) + 6,
    );
  });

  it("does not attach a reviewed slice to a different learner grade", () => {
    expect(curriculumBrief("linear-equations", 7)).toBeUndefined();
    expect(curriculumBrief("linear-equations", 9)).toBeUndefined();
    expect(curriculumBrief("linear-equations", 8)).toBeDefined();
  });

  it("exposes claims and scope without private tasks, keys, or rubrics", () => {
    const brief = curriculumBrief("linear-equations", 8);
    expect(brief).toMatchObject({
      packId: "cbse-grade-8-linear-equations-v1",
      review: { status: "engineering-review-ready" },
    });
    expect(brief).not.toHaveProperty("tasks");
    expect(brief?.sources.every((source) => !("url" in source))).toBe(true);
    const serialized = JSON.stringify(brief);
    expect(serialized).not.toContain("3x + 5 = 20");
    expect(serialized).not.toContain('"value":"5"');
    expect(serialized).not.toContain("subtracting 7 from 19 gives 12");
  });
});
