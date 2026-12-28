import { observationSchema, type Journal, type Observation } from "./contracts";

function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  return `{${Object.entries(value)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`)
    .join(",")}}`;
}
export function appendObservations(
  journal: Journal,
  incoming: unknown[],
): Journal {
  const existing = new Map(journal.observations.map((o) => [o.id, o]));
  for (const raw of incoming) {
    const parsed = observationSchema.parse(raw);
    const prior = existing.get(parsed.id);
    if (prior && canonical(prior) !== canonical(parsed))
      throw new Error(`Observation ID collision: ${parsed.id}`);
    if (!prior) existing.set(parsed.id, parsed);
  }
  // Preserve insertion order for equal timestamps. Random IDs are not a chronology.
  return {
    version: 1,
    observations: [...existing.values()].sort(
      (a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt),
    ),
  };
}
export function activeObservations(
  journal: Journal,
  asOf: Date,
): Observation[] {
  const eligible = journal.observations.filter(
    (o) => Date.parse(o.occurredAt) <= asOf.getTime(),
  );
  // Retractions are explicit and irreversible in v1. Undo means recording a new observation.
  const retracted = new Set<string>();
  for (const o of eligible) {
    if (
      o.kind !== "retraction" ||
      !["student", "teacher"].includes(o.provenance.actor)
    )
      continue;
    const target = eligible.find((e) => e.id === o.targetId);
    if (
      target &&
      target.kind !== "retraction" &&
      target.conceptId === o.conceptId &&
      Date.parse(target.occurredAt) <= Date.parse(o.occurredAt)
    )
      retracted.add(o.targetId);
  }
  return eligible
    .filter(
      (o) =>
        o.kind !== "retraction" &&
        !retracted.has(o.id) &&
        (o.kind !== "preference" ||
          !o.expiresAt ||
          Date.parse(o.expiresAt) > asOf.getTime()),
    )
    .sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt));
}
