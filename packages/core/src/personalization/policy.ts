import { activeObservations } from "./journal";
import {
  representationSchema,
  type ConceptNode,
  type Journal,
  type LearnerDossier,
  type Representation,
} from "./contracts";

export interface TeachingDecision {
  policyVersion: "teaching-policy-1";
  action:
    | "explain-differently"
    | "worked-example"
    | "fade-support"
    | "extend-example"
    | "continue";
  representation: Representation;
  pace: "gentle" | "normal" | "brisk";
  checkIn: "none" | "optional-next-opportunity";
  reasons: string[];
  evidenceIds: string[];
}
export interface TeachingContext {
  sessionId: string;
  now: Date;
  mode: "learn" | "practice";
  requestedClarification: boolean;
  currentRepresentation: Representation;
  studentDeclinedChecks: boolean;
}
export function chooseTeaching(
  dossier: LearnerDossier,
  journal: Journal,
  context: TeachingContext,
): TeachingDecision {
  const observations = activeObservations(journal, context.now).filter(
    (o) => o.conceptId === dossier.conceptId,
  );
  const checks = observations.filter(
    (o) =>
      o.kind === "check-in" &&
      o.sessionId === context.sessionId &&
      o.initiatedBy === "tutor",
  );
  const recentCheck = checks.some(
    (o) => context.now.getTime() - Date.parse(o.occurredAt) < 8 * 60000,
  );
  const declined =
    context.studentDeclinedChecks ||
    checks.some((o) => o.kind === "check-in" && o.action === "declined");
  const explicit = dossier.preferences.find(
    (p) => p.setting === "representation",
  );
  const preference = explicit && representationSchema.safeParse(explicit.value);
  const representation =
    preference && preference.success
      ? preference.data
      : context.currentRepresentation;
  const pacePreference = dossier.preferences.find(
    (p) => p.setting === "pace",
  )?.value;
  const pace =
    pacePreference === "gentle" || pacePreference === "brisk"
      ? pacePreference
      : "normal";
  const base: TeachingDecision = {
    policyVersion: "teaching-policy-1",
    action: "continue",
    representation,
    pace,
    checkIn: "none",
    reasons: [],
    evidenceIds: explicit ? [explicit.evidenceId] : [],
  };
  if (context.requestedClarification || dossier.recentConfusionIds.length) {
    return {
      ...base,
      action: "explain-differently",
      representation: explicit
        ? representation
        : context.currentRepresentation === "concrete-analogy"
          ? "visual"
          : "concrete-analogy",
      pace: pacePreference ? pace : "gentle",
      reasons: [
        "Respond to the student’s existing question before asking for more evidence.",
      ],
      evidenceIds: [...base.evidenceIds, ...dossier.recentConfusionIds],
    };
  }
  if (dossier.misconceptions.length) {
    const hypothesis = dossier.misconceptions[0];
    return {
      ...base,
      action: "explain-differently",
      representation: explicit
        ? representation
        : context.currentRepresentation === "concrete-analogy"
          ? "visual"
          : "concrete-analogy",
      pace: pacePreference ? pace : "gentle",
      reasons: [
        "Investigate the learner's tentative sticking point (" + hypothesis.code + ") without treating it as a fixed ability judgment.",
      ],
      evidenceIds: [
        ...base.evidenceIds,
        ...hypothesis.supportingIds,
        ...hypothesis.counterEvidenceIds,
      ],
    };
  }
  if (
    dossier.dimensions.procedure.state === "mixed" ||
    dossier.dimensions.procedure.state === "needs-revisit"
  ) {
    return {
      ...base,
      action: "worked-example",
      reasons: [
        "Compare the difficult and successful steps; do not equate one error with general inability.",
      ],
      evidenceIds: [
        ...base.evidenceIds,
        ...dossier.dimensions.procedure.counterEvidenceIds,
        ...dossier.dimensions.procedure.supportingIds,
      ],
    };
  }
  if (
    dossier.supportedSuccessIds.length &&
    !dossier.independentSuccessIds.length
  ) {
    return {
      ...base,
      action: "fade-support",
      checkIn:
        context.mode === "practice" && !recentCheck && !declined
          ? "optional-next-opportunity"
          : "none",
      reasons: [
        "Supported success suggests trying one smaller amount of help when the learner is ready.",
      ],
      evidenceIds: [...base.evidenceIds, ...dossier.supportedSuccessIds],
    };
  }
  if (
    dossier.independentSuccessIds.length &&
    dossier.dimensions.transfer.state === "unobserved"
  ) {
    return {
      ...base,
      action: "extend-example",
      checkIn:
        context.mode === "practice" && !recentCheck && !declined
          ? "optional-next-opportunity"
          : "none",
      reasons: [
        "Use a different representation or application; more of the identical question would add little information.",
      ],
      evidenceIds: [...base.evidenceIds, ...dossier.independentSuccessIds],
    };
  }
  return {
    ...base,
    reasons: [
      "Keep teaching from the available context. Unknowns do not require interrupting the learner.",
    ],
  };
}
export function validateConceptGraph(nodes: ConceptNode[]): void {
  const index = new Map(nodes.map((n) => [n.id, n]));
  if (index.size !== nodes.length) throw new Error("Duplicate concept ID.");
  const visiting = new Set<string>(),
    visited = new Set<string>();
  function visit(id: string) {
    if (visiting.has(id)) throw new Error("Concept prerequisite cycle.");
    if (visited.has(id)) return;
    const node = index.get(id);
    if (!node) throw new Error(`Missing prerequisite ${id}.`);
    visiting.add(id);
    node.prerequisites.forEach(visit);
    visiting.delete(id);
    visited.add(id);
  }
  nodes.forEach((n) => visit(n.id));
}
