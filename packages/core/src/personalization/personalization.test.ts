import { describe, expect, it } from "vitest";
import {
  activeObservations,
  admitProposal,
  appendObservations,
  buildDossier,
  chooseTeaching,
  isIndependent,
  legacyJournal,
  validateConceptGraph,
  type AttemptObservation,
  type Journal,
  type Observation,
} from "./index";

const now = new Date("2026-10-01T12:00:00Z");
function attempt(
  id: string,
  changes: Partial<AttemptObservation> = {},
): AttemptObservation {
  return {
    version: 1,
    id,
    conceptId: "linear-equations",
    sessionId: "session-1",
    occurredAt: "2026-10-01T10:00:00Z",
    provenance: { actor: "application", source: "numeric-check" },
    kind: "attempt",
    task: {
      itemId: id,
      familyId: "balance-numeric",
      objectives: ["procedure"],
      novelty: "familiar",
      noveltyBasis: "authored-task-map",
      rubricId: "numeric-v1",
    },
    support: {
      hints: 0,
      answerVisible: false,
      feedbackAlreadyGiven: false,
      assistance: "none",
    },
    response: { text: "4", steps: [] },
    interpretation: {
      outcome: "correct",
      basis: "deterministic-check",
      reason: "Numeric result verified.",
    },
    ...changes,
  };
}
function teaching(id: string, at = "2026-09-28T10:00:00Z"): Observation {
  return {
    version: 1,
    id,
    conceptId: "linear-equations",
    sessionId: "lesson",
    occurredAt: at,
    provenance: { actor: "application", source: "board" },
    kind: "teaching",
    representation: "visual",
    contentId: "balance",
    delivered: true,
  };
}
function base(id: string, at = "2026-09-28T10:00:00Z") {
  const o = teaching(id, at);
  return {
    version: o.version,
    id: o.id,
    conceptId: o.conceptId,
    sessionId: o.sessionId,
    occurredAt: o.occurredAt,
    provenance: o.provenance,
  };
}
const journal = (...observations: Observation[]): Journal =>
  appendObservations({ version: 1, observations: [] }, observations);
const dossier = (...observations: Observation[]) =>
  buildDossier(journal(...observations), "linear-equations", now);
const context = {
  sessionId: "session-1",
  now,
  mode: "practice" as const,
  requestedClarification: false,
  currentRepresentation: "visual" as const,
  studentDeclinedChecks: false,
};

describe("an evidence picture, not a disguised quiz score", () => {
  it("does not infer ability from viewing a lesson", () => {
    const d = dossier(teaching("t"));
    expect(
      Object.values(d.dimensions).every((f) => f.state === "unobserved"),
    ).toBe(true);
    expect(d.independentSuccessIds).toEqual([]);
  });
  it.each([
    {
      hints: 1,
      answerVisible: false,
      feedbackAlreadyGiven: false,
      assistance: "prompt" as const,
    },
    {
      hints: 0,
      answerVisible: true,
      feedbackAlreadyGiven: false,
      assistance: "none" as const,
    },
    {
      hints: 0,
      answerVisible: false,
      feedbackAlreadyGiven: true,
      assistance: "none" as const,
    },
    {
      hints: 0,
      answerVisible: false,
      feedbackAlreadyGiven: false,
      assistance: "unknown" as const,
    },
    {
      hints: "unknown" as const,
      answerVisible: "unknown" as const,
      feedbackAlreadyGiven: "unknown" as const,
      assistance: "unknown" as const,
    },
  ])("keeps supported success distinct: %j", (support) => {
    const a = attempt("a", { support });
    expect(isIndependent(a)).toBe(false);
    expect(dossier(a).supportedSuccessIds).toEqual(["a"]);
    expect(dossier(a).dimensions.procedure.state).toBe("unobserved");
  });
  it("does not promote numeric accuracy to reasoning or transfer", () => {
    const d = dossier(
      ...Array.from({ length: 20 }, (_, i) =>
        attempt(String(i), { sessionId: `s${i}` }),
      ),
    );
    expect(d.dimensions.procedure.state).toBe("emerging");
    expect(d.dimensions.transfer.state).toBe("unobserved");
    expect(d.dimensions["conceptual-reasoning"].state).toBe("unobserved");
  });
  it("requires distinct families and sessions for a contextual observation", () => {
    const b = attempt("b", { sessionId: "session-2" });
    b.task.familyId = "reverse-balance";
    const d = dossier(attempt("a"), b, attempt("c"));
    expect(d.dimensions.procedure.state).toBe("observed-in-context");
    expect(d.dimensions.procedure.summary).toContain(
      "broader mastery is not established",
    );
  });
  it("deduplicates replayed event IDs and rejects altered histories", () => {
    const a = attempt("a");
    expect(appendObservations(journal(a), [a]).observations).toHaveLength(1);
    expect(() =>
      appendObservations(journal(a), [
        { ...a, response: { text: "9", steps: [] } },
      ]),
    ).toThrow(/collision/);
  });
  it("does not count an answer after feedback as a fresh opportunity, even with tied timestamps", () => {
    const a = attempt("z-first", {
      interpretation: {
        outcome: "incorrect",
        basis: "deterministic-check",
        reason: "Wrong result.",
      },
    });
    const b = attempt("a-second");
    b.task.itemId = a.task.itemId;
    const d = dossier(a, b);
    expect(d.independentSuccessIds).toHaveLength(0);
    expect(d.dimensions.procedure.counterEvidenceIds).toEqual(["z-first"]);
  });
  it("retains contrary evidence instead of averaging it away", () => {
    const a = attempt("wrong", {
      interpretation: {
        outcome: "incorrect",
        basis: "deterministic-check",
        reason: "Wrong result.",
      },
    });
    expect(dossier(a, attempt("correct")).dimensions.procedure.state).toBe(
      "mixed",
    );
  });
  it("does not count model proposals or uninterpretable work as demonstrated performance", () => {
    const a = attempt("model", {
      interpretation: {
        outcome: "correct",
        basis: "model-proposal",
        reason: "Unreviewed proposal.",
      },
    });
    const b = attempt("ambiguous", {
      interpretation: {
        outcome: "uninterpretable",
        basis: "deterministic-check",
        reason: "Not a numeric answer.",
      },
    });
    const d = dossier(a, b);
    expect(d.independentSuccessIds).toEqual([]);
    expect(d.uninterpretableIds).toEqual(["model", "ambiguous"]);
  });
  it("requires reviewed student reasoning before documenting a misconception", () => {
    const a = attempt("wrong", {
      interpretation: {
        outcome: "incorrect",
        basis: "deterministic-check",
        reason: "Wrong result.",
        errorCode: "inverse-operation",
      },
    });
    expect(dossier(a).misconceptions).toEqual([]);
    a.interpretation.basis = "teacher-rubric";
    a.response.steps = ["2x + 3 = 11; 2x = 14"];
    expect(dossier(a).misconceptions[0].status).toBe("tentative");
  });
  it("uses a reviewed misconception to guide a gentle alternative explanation", () => {
    const a = attempt("wrong", {
      interpretation: {
        outcome: "incorrect",
        basis: "teacher-rubric",
        reason: "The inverse operation was applied in the wrong direction.",
        errorCode: "inverse-operation",
      },
      response: { text: "x = 14", steps: ["2x + 3 = 11; 2x = 14"] },
    });
    const decision = chooseTeaching(dossier(a), journal(a), context);
    expect(decision.action).toBe("explain-differently");
    expect(decision.pace).toBe("gentle");
    expect(decision.reasons[0]).toContain("inverse-operation");
    expect(decision.evidenceIds).toContain("wrong");
  });
  it("records counter evidence to a reviewed misconception", () => {
    const a = attempt("wrong", {
      interpretation: {
        outcome: "incorrect",
        basis: "teacher-rubric",
        reason: "Addition instead of inverse subtraction.",
        errorCode: "inverse-operation",
      },
      response: { text: "7", steps: ["2x=14"] },
    });
    const b = attempt("right", { occurredAt: "2026-10-01T11:00:00Z" });
    expect(dossier(a, b).misconceptions[0].status).toBe("mixed-evidence");
  });
  it("accepts authored near transfer without pretending numeric variants are transfer", () => {
    const a = attempt("a");
    a.task.novelty = "near-transfer";
    expect(dossier(a).dimensions.transfer.supportingIds).toEqual(["a"]);
    a.task.noveltyBasis = "unknown";
    expect(dossier(a).dimensions.transfer.state).toBe("unobserved");
  });
  it("separates delayed recall from recent teaching and flashcard answer exposure", () => {
    const old = teaching("old");
    expect(
      dossier(old, attempt("a")).dimensions.retention.supportingIds,
    ).toEqual(["a"]);
    expect(
      dossier(old, teaching("flashcard", "2026-10-01T09:59:00Z"), attempt("a"))
        .dimensions.retention.state,
    ).toBe("unobserved");
  });
  it("does not infer retention without a previous learning opportunity", () => {
    expect(dossier(attempt("a")).dimensions.retention.state).toBe("unobserved");
  });
  it("makes stale evidence explicit without erasing history", () => {
    const d = dossier(attempt("old", { occurredAt: "2026-08-01T12:00:00Z" }));
    expect(d.dimensions.procedure.supportingIds).toEqual(["old"]);
    expect(d.dimensions.procedure.limitations.join(" ")).toContain("older");
  });
  it("does not use future observations", () => {
    expect(
      dossier(attempt("future", { occurredAt: "2026-10-02T10:00:00Z" }))
        .activeEvidenceIds,
    ).toEqual([]);
  });
  it("stops using an expired preference without erasing its history", () => {
    const preference: Observation = {
      ...base("temporary-preference"),
      provenance: { actor: "student", source: "student-setting" },
      kind: "preference",
      setting: "interest",
      value: "cricket",
      expiresAt: "2026-10-01T11:00:00Z",
    } as Observation;
    const recorded = journal(preference);
    expect(recorded.observations.map((o) => o.id)).toEqual([
      "temporary-preference",
    ]);
    expect(
      activeObservations(
        recorded,
        new Date("2026-10-01T10:30:00Z"),
      ).map((o) => o.id),
    ).toEqual(["temporary-preference"]);
    expect(activeObservations(recorded, now)).toEqual([]);
  });
  it("rebuilds after student corrections and ignores model retractions", () => {
    const a = attempt("a");
    const r: Observation = {
      version: 1,
      id: "r",
      conceptId: a.conceptId,
      sessionId: "correction",
      occurredAt: "2026-10-01T11:00:00Z",
      provenance: { actor: "student", source: "correction" },
      kind: "retraction",
      targetId: "a",
      reason: "Another person entered my response.",
    };
    expect(dossier(a, r).independentSuccessIds).toEqual([]);
    r.provenance.actor = "model";
    expect(dossier(a, r).independentSuccessIds).toEqual(["a"]);
  });
  it("does not let another concept retract an observation", () => {
    const a = attempt("a");
    const r: Observation = {
      ...base("r"),
      conceptId: "fractions",
      kind: "retraction",
      provenance: { actor: "student", source: "correction" },
      targetId: "a",
      reason: "Wrong concept",
      occurredAt: "2026-10-01T11:00:00Z",
    } as Observation;
    expect(
      activeObservations(journal(a, r), now).some((o) => o.id === "a"),
    ).toBe(true);
  });
  it("migrates guided answers conservatively", () => {
    const j = legacyJournal([
      {
        id: "old",
        conceptId: "linear-equations",
        kind: "practice",
        correct: true,
        answer: "4",
        hints: 0,
        occurredAt: now.toISOString(),
      },
    ]);
    expect(
      buildDossier(j, "linear-equations", now).independentSuccessIds,
    ).toEqual([]);
  });
});

describe("teaching without exhausting the student", () => {
  it("keeps teaching when evidence is unknown", () => {
    const j = journal();
    expect(
      chooseTeaching(buildDossier(j, "linear-equations", now), j, context),
    ).toMatchObject({ action: "continue", checkIn: "none" });
  });
  it("responds to an existing question instead of demanding a diagnostic", () => {
    const j = journal();
    expect(
      chooseTeaching(buildDossier(j, "linear-equations", now), j, {
        ...context,
        requestedClarification: true,
      }),
    ).toMatchObject({
      action: "explain-differently",
      checkIn: "none",
      pace: "gentle",
    });
  });
  it("honors explicit pace preferences", () => {
    const p: Observation = {
      ...base("preference"),
      provenance: { actor: "student", source: "pace-control" },
      kind: "preference",
      setting: "pace",
      value: "brisk",
    } as Observation;
    const j = journal(p);
    expect(
      chooseTeaching(buildDossier(j, "linear-equations", now), j, {
        ...context,
        requestedClarification: true,
      }).pace,
    ).toBe("brisk");
  });
  it.each(["offered", "declined"] as const)(
    "does not keep asking after a check-in was %s",
    (action) => {
      const c: Observation = {
        ...base("check", "2026-10-01T11:57:00Z"),
        sessionId: "session-1",
        kind: "check-in",
        action,
        initiatedBy: "tutor",
      } as Observation;
      const j = journal(attempt("a"), c);
      expect(
        chooseTeaching(buildDossier(j, "linear-equations", now), j, context)
          .checkIn,
      ).toBe("none");
    },
  );
  it("does not interrupt an explanation to fill missing evidence", () => {
    const j = journal(attempt("a"));
    expect(
      chooseTeaching(buildDossier(j, "linear-equations", now), j, {
        ...context,
        mode: "learn",
      }).checkIn,
    ).toBe("none");
  });
  it("rejects missing prerequisites and cycles", () => {
    expect(() =>
      validateConceptGraph([{ id: "a", label: "A", prerequisites: ["b"] }]),
    ).toThrow(/Missing/);
    expect(() =>
      validateConceptGraph([
        { id: "a", label: "A", prerequisites: ["b"] },
        { id: "b", label: "B", prerequisites: ["a"] },
      ]),
    ).toThrow(/cycle/);
  });
});

describe("qualitative model proposals cannot write their own truth", () => {
  const proposal = {
    version: 1,
    conceptId: "linear-equations",
    claims: [
      {
        id: "claim",
        kind: "reasoning-observation",
        statement: "The result was correct in this recorded example.",
        evidenceIds: ["a"],
        counterEvidenceIds: [],
        alternativeExplanations: [
          "The student may have recognised a familiar example.",
        ],
        scope: "One numeric response only.",
        expiresAt: "2026-10-02T12:00:00Z",
      },
    ],
  };
  it("leaves a structurally valid statement awaiting semantic review", () => {
    const j = journal(attempt("a"));
    expect(admitProposal(proposal, j, "linear-equations", now)[0].status).toBe(
      "requires-semantic-review",
    );
    expect(j.observations).toHaveLength(1);
  });
  it("rejects fabricated evidence references", () => {
    expect(() =>
      admitProposal(proposal, journal(), "linear-equations", now),
    ).toThrow(/missing/);
  });
  it("rejects unrelated evidence", () => {
    expect(() =>
      admitProposal(
        proposal,
        journal(attempt("a", { conceptId: "fractions" })),
        "linear-equations",
        now,
      ),
    ).toThrow(/unrelated/);
  });
  it("does not permit a misconception inference from one numeric result", () => {
    expect(() =>
      admitProposal(
        {
          ...proposal,
          claims: [{ ...proposal.claims[0], kind: "misconception-hypothesis" }],
        },
        journal(attempt("a")),
        "linear-equations",
        now,
      ),
    ).toThrow(/reasoning/);
  });
  it("rejects expired interpretations", () => {
    expect(() =>
      admitProposal(
        {
          ...proposal,
          claims: [
            { ...proposal.claims[0], expiresAt: "2026-09-01T12:00:00Z" },
          ],
        },
        journal(attempt("a")),
        "linear-equations",
        now,
      ),
    ).toThrow(/expiry/);
  });
});
