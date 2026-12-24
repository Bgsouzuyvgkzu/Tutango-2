import { activeObservations } from "./journal";
import {
  dimensions,
  type AttemptObservation,
  type Dimension,
  type DimensionDossier,
  type Journal,
  type LearnerDossier,
  type Observation,
} from "./contracts";

export const EVIDENCE_POLICY = Object.freeze({
  version: "evidence-policy-1" as const,
  recallDelayHours: 48,
  freshnessDays: 21,
  minimumDistinctFamilies: 2,
  minimumIndependentContexts: 3,
});
const verified = (a: AttemptObservation) =>
  ["deterministic-check", "teacher-rubric"].includes(a.interpretation.basis) &&
  a.interpretation.outcome !== "uninterpretable";
export const isIndependent = (a: AttemptObservation) =>
  verified(a) &&
  a.support.assistance === "none" &&
  a.support.hints === 0 &&
  a.support.answerVisible === false &&
  a.support.feedbackAlreadyGiven === false;

function opportunities(attempts: AttemptObservation[]): AttemptObservation[] {
  // One item in one session is one opportunity. Repeating the answer after feedback must
  // not turn the original failed attempt into independent evidence.
  const seen = new Set<string>();
  return attempts.filter((a) => {
    const key = `${a.sessionId}:${a.task.itemId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
function summarize(
  dimension: Dimension,
  all: AttemptObservation[],
  now: Date,
): DimensionDossier {
  const positives = all.filter((a) => a.interpretation.outcome === "correct");
  const negatives = all.filter(
    (a) =>
      a.interpretation.outcome === "incorrect" ||
      a.interpretation.outcome === "partial",
  );
  const families = new Set(positives.map((a) => a.task.familyId));
  const sessions = new Set(positives.map((a) => a.sessionId));
  const label: Record<Dimension, string> = {
    "conceptual-reasoning": "Your own explanation of why a method works",
    procedure: "Carrying out a familiar method",
    transfer: "Applying the idea in a different kind of problem",
    retention: "Recalling the idea after time away",
  };
  let state: DimensionDossier["state"] = "unobserved";
  if (all.length) {
    state =
      positives.length && negatives.length
        ? "mixed"
        : !positives.length
          ? "needs-revisit"
          : positives.length >= EVIDENCE_POLICY.minimumIndependentContexts &&
              families.size >= EVIDENCE_POLICY.minimumDistinctFamilies &&
              sessions.size >= 2
            ? "observed-in-context"
            : "emerging";
  }
  const last = all.at(-1);
  const stale =
    last &&
    now.getTime() - Date.parse(last.occurredAt) >
      EVIDENCE_POLICY.freshnessDays * 86400000;
  const limitations: string[] = [];
  if (families.size < 2 && all.length)
    limitations.push("Evidence covers a narrow range of task types.");
  if (stale)
    limitations.push(
      "Evidence is older; current performance has not been checked.",
    );
  if (dimension === "transfer" && !all.length)
    limitations.push(
      "New numbers in the same template do not establish transfer.",
    );
  if (dimension === "retention" && !all.length)
    limitations.push(
      "An unaided later attempt without recent reteaching is needed.",
    );
  if (!all.length)
    limitations.push("No admissible independent evidence for this aspect yet.");
  const detail =
    state === "unobserved"
      ? "has not been observed yet."
      : state === "emerging"
        ? "has encouraging early evidence, limited to the recorded situations."
        : state === "observed-in-context"
          ? "has been demonstrated across the recorded task types; broader mastery is not established."
          : state === "mixed"
            ? "has both successful and difficult examples. The difference between those situations matters."
            : "needs another look based on the recorded attempts; this is not a fixed judgment.";
  return {
    dimension,
    state,
    summary: `${label[dimension]} ${detail}`,
    supportingIds: positives.map((a) => a.id),
    counterEvidenceIds: negatives.map((a) => a.id),
    limitations,
    lastObservedAt: last?.occurredAt,
  };
}
function delayed(a: AttemptObservation, observations: Observation[]): boolean {
  const time = Date.parse(a.occurredAt);
  const exposure = observations
    .filter(
      (o) =>
        Date.parse(o.occurredAt) < time &&
        ((o.kind === "teaching" && o.delivered) ||
          (o.kind === "attempt" &&
            (o.support.answerVisible === true ||
              o.support.assistance !== "none" ||
              o.support.hints === "unknown" ||
              o.support.hints > 0)) ||
          (o.kind === "attempt" && o.interpretation.outcome === "correct")),
    )
    .at(-1);
  return (
    !!exposure &&
    (time - Date.parse(exposure.occurredAt)) / 3600000 >=
      EVIDENCE_POLICY.recallDelayHours
  );
}
export function buildDossier(
  journal: Journal,
  conceptId: string,
  now = new Date(),
): LearnerDossier {
  const observations = activeObservations(journal, now).filter(
    (o) => o.conceptId === conceptId,
  );
  const attempts = opportunities(
    observations.filter((o): o is AttemptObservation => o.kind === "attempt"),
  );
  const independent = attempts.filter(isIndependent);
  const procedure = independent.filter((a) =>
    a.task.objectives.includes("procedure"),
  );
  // Conceptual reasoning needs an actual student explanation and a reviewed rubric,
  // not a correct numeric answer or a model's unreviewed interpretation.
  const reasoning = independent.filter(
    (a) =>
      a.task.objectives.includes("conceptual-reasoning") &&
      a.response.steps.length > 0 &&
      a.interpretation.basis === "teacher-rubric",
  );
  const transfer = independent.filter(
    (a) =>
      a.task.noveltyBasis === "authored-task-map" &&
      ["near-transfer", "far-transfer"].includes(a.task.novelty),
  );
  const retention = independent.filter((a) => delayed(a, observations));
  const facets: Record<Dimension, DimensionDossier> = {
    "conceptual-reasoning": summarize("conceptual-reasoning", reasoning, now),
    procedure: summarize("procedure", procedure, now),
    transfer: summarize("transfer", transfer, now),
    retention: summarize("retention", retention, now),
  };
  const independentSuccessIds = independent
    .filter((a) => a.interpretation.outcome === "correct")
    .map((a) => a.id);
  const supportedSuccessIds = attempts
    .filter(
      (a) =>
        verified(a) &&
        !isIndependent(a) &&
        a.interpretation.outcome === "correct",
    )
    .map((a) => a.id);
  const preferences = new Map<string, LearnerDossier["preferences"][number]>();
  for (const o of observations)
    if (o.kind === "preference" && o.provenance.actor === "student")
      preferences.set(o.setting, {
        setting: o.setting,
        value: o.value,
        evidenceId: o.id,
      });
  const recentConfusionIds = observations
    .filter(
      (o) =>
        o.kind === "annotation" &&
        o.intent === "confused" &&
        o.confirmedByStudent &&
        now.getTime() - Date.parse(o.occurredAt) < 86400000,
    )
    .map((o) => o.id);
  const errorCodes = [
    ...new Set(
      attempts
        .filter(
          (a) =>
            verified(a) &&
            a.interpretation.basis === "teacher-rubric" &&
            a.response.steps.length > 0 &&
            a.interpretation.outcome !== "correct",
        )
        .map((a) => a.interpretation.errorCode)
        .filter((c): c is string => !!c),
    ),
  ];
  const misconceptions = errorCodes.map((code) => {
    const support = attempts.filter(
      (a) =>
        verified(a) &&
        a.interpretation.errorCode === code &&
        a.interpretation.basis === "teacher-rubric" &&
        a.response.steps.length > 0 &&
        a.interpretation.outcome !== "correct",
    );
    const familyIds = new Set(support.map((a) => a.task.familyId));
    const counter = independent.filter(
      (a) =>
        a.interpretation.outcome === "correct" &&
        familyIds.has(a.task.familyId) &&
        a.occurredAt > support[0].occurredAt,
    );
    return {
      code,
      status: counter.length
        ? ("mixed-evidence" as const)
        : familyIds.size >= 2 &&
            new Set(support.map((a) => a.sessionId)).size >= 2
          ? ("recurring-observation" as const)
          : ("tentative" as const),
      supportingIds: support.map((a) => a.id),
      counterEvidenceIds: counter.map((a) => a.id),
      description: counter.length
        ? "A reviewed error pattern has both supporting and later contrary evidence. Investigate context before reteaching."
        : familyIds.size >= 2
          ? "A reviewed error pattern appeared in more than one task family. Keep alternative explanations open."
          : "One reviewed worked-step pattern suggests a possible misconception. It is not established as recurring.",
    };
  });
  const narrative: string[] = [];
  if (!observations.length)
    narrative.push(
      "We do not have enough evidence to describe this part of your learning yet.",
    );
  else if (!attempts.length)
    narrative.push(
      "You have explored this idea. Exposure and interest do not tell us yet how you would use it independently.",
    );
  if (supportedSuccessIds.length)
    narrative.push(
      `${supportedSuccessIds.length} successful ${supportedSuccessIds.length === 1 ? "attempt has" : "attempts have"} support, prior answer exposure, or unknown independence conditions. We keep that separate from independent work.`,
    );
  if (independentSuccessIds.length)
    narrative.push(
      `${independentSuccessIds.length} independent successful ${independentSuccessIds.length === 1 ? "attempt is" : "attempts are"} recorded. The task types and your reasoning tell us how far that evidence goes.`,
    );
  if (facets.procedure.state === "mixed")
    narrative.push(
      "Both correct and incorrect methods are recorded. Kiro should compare the situations instead of averaging them into one label.",
    );
  if (recentConfusionIds.length)
    narrative.push(
      "You have asked for clarification. The next step should respond to that question before asking another one.",
    );
  return {
    version: 1,
    policyVersion: EVIDENCE_POLICY.version,
    conceptId,
    asOf: now.toISOString(),
    dimensions: facets,
    independentSuccessIds,
    supportedSuccessIds,
    uninterpretableIds: attempts.filter((a) => !verified(a)).map((a) => a.id),
    misconceptions,
    preferences: [...preferences.values()],
    recentConfusionIds,
    narrative,
    activeEvidenceIds: observations.map((o) => o.id),
  };
}
