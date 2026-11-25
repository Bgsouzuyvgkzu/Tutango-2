import type { Evidence } from "../types";
import type { Journal, Observation } from "./contracts";
import { appendObservations } from "./journal";

/** Old flat records are migrated conservatively. Missing provenance never becomes mastery. */
export function legacyJournal(evidence: Evidence[]): Journal {
  const events: Observation[] = evidence.map((e) => {
    const base = {
      version: 1 as const,
      id: e.id,
      conceptId: e.conceptId,
      sessionId: e.sessionId ?? `legacy-${e.occurredAt.slice(0, 10)}`,
      occurredAt: e.occurredAt,
      provenance: {
        actor: "application" as const,
        source: "tutango-original-math-v1",
      },
    };
    if (e.kind === "lesson")
      return {
        ...base,
        kind: "teaching" as const,
        representation: "worked-example" as const,
        contentId: e.conceptId,
        delivered: true,
      };
    if (e.kind === "self-report")
      return {
        ...base,
        provenance: { actor: "student" as const, source: "self-rating" },
        kind: "reflection" as const,
        text: "Student reviewed or self-rated a revision card. No independent performance inferred.",
      };
    return {
      ...base,
      kind: "attempt" as const,
      task: {
        itemId: e.questionId ?? e.id,
        familyId: e.taskFamily ?? `${e.conceptId}-legacy-unknown`,
        objectives: ["procedure" as const],
        novelty: "unknown" as const,
        noveltyBasis: "unknown" as const,
        rubricId: "deterministic-numeric-v1",
      },
      support: {
        hints: e.hints,
        answerVisible: e.answerExposed ?? e.kind === "practice",
        feedbackAlreadyGiven: false,
        assistance:
          e.hints > 0
            ? ("prompt" as const)
            : e.kind === "exam"
              ? ("none" as const)
              : ("unknown" as const),
      },
      response: { text: e.answer ?? "", steps: [] },
      interpretation: {
        outcome:
          typeof e.correct === "boolean"
            ? e.correct
              ? ("correct" as const)
              : ("incorrect" as const)
            : ("uninterpretable" as const),
        basis:
          typeof e.correct === "boolean"
            ? ("deterministic-check" as const)
            : ("unverified" as const),
        reason:
          typeof e.correct === "boolean"
            ? "Original question numeric answer checked; conceptual reasoning and transfer not evaluated."
            : "No unambiguous numeric result was available. This response is not evidence of a misconception or inability.",
      },
    };
  });
  return appendObservations({ version: 1, observations: [] }, events);
}
