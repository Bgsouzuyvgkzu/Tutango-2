import { z } from "zod";

export const dimensions = [
  "conceptual-reasoning",
  "procedure",
  "transfer",
  "retention",
] as const;
export type Dimension = (typeof dimensions)[number];
const boundedText = z.string().trim().min(1).max(2000);
const identifier = z.string().min(1).max(160);
const timestamp = z.string().datetime();
export const representationSchema = z.enum([
  "symbolic",
  "visual",
  "concrete-analogy",
  "verbal",
  "worked-example",
]);
export type Representation = z.infer<typeof representationSchema>;

const base = {
  version: z.literal(1),
  id: identifier,
  conceptId: identifier,
  sessionId: identifier,
  occurredAt: timestamp,
  provenance: z
    .object({
      actor: z.enum(["student", "teacher", "application", "model"]),
      source: identifier,
      anchor: z.string().max(300).optional(),
    })
    .strict(),
};
export const taskContextSchema = z
  .object({
    itemId: identifier,
    familyId: identifier,
    objectives: z
      .array(z.enum(["conceptual-reasoning", "procedure"]))
      .min(1)
      .max(2),
    novelty: z.enum(["familiar", "near-transfer", "far-transfer", "unknown"]),
    noveltyBasis: z.enum(["authored-task-map", "unknown"]),
    rubricId: identifier,
  })
  .strict();
export const supportSchema = z
  .object({
    hints: z.union([z.number().int().min(0).max(100), z.literal("unknown")]),
    answerVisible: z.union([z.boolean(), z.literal("unknown")]),
    feedbackAlreadyGiven: z.union([z.boolean(), z.literal("unknown")]),
    assistance: z.enum([
      "none",
      "prompt",
      "step",
      "worked-solution",
      "unknown",
    ]),
  })
  .strict();
export const attemptSchema = z
  .object({
    ...base,
    kind: z.literal("attempt"),
    task: taskContextSchema,
    support: supportSchema,
    response: z
      .object({
        text: z.string().max(6000),
        steps: z.array(z.string().max(1000)).max(30),
        confidence: z.number().min(0).max(1).optional(),
      })
      .strict(),
    interpretation: z
      .object({
        outcome: z.enum(["correct", "incorrect", "partial", "uninterpretable"]),
        basis: z.enum([
          "deterministic-check",
          "teacher-rubric",
          "model-proposal",
          "unverified",
        ]),
        reason: boundedText,
        // Error codes require discriminating worked steps and a reviewed rubric.
        errorCode: identifier.optional(),
      })
      .strict(),
  })
  .strict();
export const observationSchema = z.discriminatedUnion("kind", [
  attemptSchema,
  z
    .object({
      ...base,
      kind: z.literal("teaching"),
      representation: representationSchema,
      contentId: identifier,
      delivered: z.boolean(),
    })
    .strict(),
  z
    .object({
      ...base,
      kind: z.literal("annotation"),
      intent: z.enum([
        "important",
        "revisit",
        "confused",
        "correction",
        "unknown",
      ]),
      target: identifier,
      text: z.string().max(2000),
      confirmedByStudent: z.boolean(),
    })
    .strict(),
  z
    .object({ ...base, kind: z.literal("reflection"), text: boundedText })
    .strict(),
  z
    .object({
      ...base,
      kind: z.literal("preference"),
      setting: z.enum(["representation", "pace", "detail", "interest", "avoidance"]),
      value: boundedText,
      expiresAt: timestamp.optional(),
    })
    .strict(),
  z
    .object({
      ...base,
      kind: z.literal("check-in"),
      action: z.enum(["offered", "declined", "answered"]),
      initiatedBy: z.enum(["student", "tutor"]),
    })
    .strict(),
  z
    .object({
      ...base,
      kind: z.literal("retraction"),
      targetId: identifier,
      reason: boundedText,
    })
    .strict(),
]);
export type Observation = z.infer<typeof observationSchema>;
export type AttemptObservation = z.infer<typeof attemptSchema>;
export type EvidenceState =
  "unobserved" | "emerging" | "observed-in-context" | "mixed" | "needs-revisit";
export interface DimensionDossier {
  dimension: Dimension;
  state: EvidenceState;
  summary: string;
  supportingIds: string[];
  counterEvidenceIds: string[];
  limitations: string[];
  lastObservedAt?: string;
}
export interface MisconceptionHypothesis {
  code: string;
  status: "tentative" | "recurring-observation" | "mixed-evidence";
  supportingIds: string[];
  counterEvidenceIds: string[];
  description: string;
}
export interface LearnerDossier {
  version: 1;
  policyVersion: "evidence-policy-1";
  conceptId: string;
  asOf: string;
  dimensions: Record<Dimension, DimensionDossier>;
  independentSuccessIds: string[];
  supportedSuccessIds: string[];
  uninterpretableIds: string[];
  misconceptions: MisconceptionHypothesis[];
  preferences: {
    setting: "representation" | "pace" | "detail" | "interest" | "avoidance";
    value: string;
    evidenceId: string;
  }[];
  recentConfusionIds: string[];
  narrative: string[];
  activeEvidenceIds: string[];
}
export interface Journal {
  version: 1;
  observations: Observation[];
}
export interface ConceptNode {
  id: string;
  label: string;
  prerequisites: string[];
}

export const proposalSchema = z
  .object({
    version: z.literal(1),
    conceptId: identifier,
    claims: z
      .array(
        z
          .object({
            id: identifier,
            kind: z.enum([
              "reasoning-observation",
              "misconception-hypothesis",
              "teaching-response",
            ]),
            statement: boundedText,
            evidenceIds: z.array(identifier).min(1).max(12),
            counterEvidenceIds: z.array(identifier).max(12),
            alternativeExplanations: z.array(boundedText).min(1).max(5),
            scope: boundedText,
            expiresAt: timestamp,
          })
          .strict(),
      )
      .max(8),
  })
  .strict();
export type PersonalizationProposal = z.infer<typeof proposalSchema>;
export type ProposedClaim = PersonalizationProposal["claims"][number] & {
  status: "requires-semantic-review";
};
