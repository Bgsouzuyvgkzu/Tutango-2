import type { Workspace } from "../types";
import type { Journal, Observation } from "./contracts";
import { appendObservations } from "./journal";
import { legacyJournal } from "./legacy";

/** Explicit event records supersede their conservative legacy projection. */
export function workspaceJournal(workspace: Workspace): Journal {
  const current = workspace.learnerJournal ?? { version: 1, observations: [] };
  const recorded = new Set(current.observations.map((o) => o.id));
  const legacy = legacyJournal(
    workspace.evidence.filter((e) => !recorded.has(e.id)),
  );
  return appendObservations(current, legacy.observations);
}

export function observe(
  workspace: Workspace,
  observations: Observation[],
): Workspace {
  return {
    ...workspace,
    learnerJournal: appendObservations(
      workspaceJournal(workspace),
      observations,
    ),
  };
}
