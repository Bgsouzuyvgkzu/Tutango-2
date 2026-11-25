import { proposalSchema, type Journal, type ProposedClaim } from "./contracts";
import { activeObservations } from "./journal";

/** Structural admission is necessary but NOT semantic validation of an LLM claim. */
export function admitProposal(
  raw: unknown,
  journal: Journal,
  conceptId: string,
  now = new Date(),
): ProposedClaim[] {
  const proposal = proposalSchema.parse(raw);
  if (proposal.conceptId !== conceptId)
    throw new Error("Proposal is for a different concept.");
  const evidence = new Map(
    activeObservations(journal, now)
      .filter((o) => o.conceptId === conceptId)
      .map((o) => [o.id, o]),
  );
  const seen = new Set<string>();
  return proposal.claims.map((claim) => {
    if (seen.has(claim.id)) throw new Error("Duplicate proposal claim ID.");
    seen.add(claim.id);
    if (
      Date.parse(claim.expiresAt) <= now.getTime() ||
      Date.parse(claim.expiresAt) > now.getTime() + 30 * 86400000
    )
      throw new Error("Interpretation expiry must be within 30 days.");
    if (new Set(claim.evidenceIds).size !== claim.evidenceIds.length)
      throw new Error("Duplicate supporting evidence.");
    if (claim.evidenceIds.some((id) => claim.counterEvidenceIds.includes(id)))
      throw new Error(
        "The same observation cannot support and contradict one claim.",
      );
    for (const id of [...claim.evidenceIds, ...claim.counterEvidenceIds])
      if (!evidence.has(id))
        throw new Error(
          "Proposal references missing, retracted or unrelated evidence.",
        );
    if (
      claim.kind === "misconception-hypothesis" &&
      !claim.evidenceIds.some((id) => {
        const o = evidence.get(id)!;
        return (
          o.kind === "attempt" &&
          o.response.steps.length > 0 &&
          o.interpretation.outcome !== "uninterpretable"
        );
      })
    )
      throw new Error(
        "A misconception hypothesis requires discriminating student reasoning.",
      );
    return { ...claim, status: "requires-semantic-review" as const };
  });
}
