import type { Workspace } from "../types";
import { parseWorkspace } from "../validation";
import { appendObservations } from "../personalization/journal";

export function canonical(value: unknown): string {
  if (value === undefined) return "undefined";
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  return `{${Object.entries(value)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`)
    .join(",")}}`;
}
export const same = (a: unknown, b: unknown) => canonical(a) === canonical(b);
export interface MergeConflict {
  path: string;
  local: unknown;
  remote: unknown;
}
export type MergeChoices = Record<string, "local" | "remote">;
export function mergeWorkspaces(
  base: Workspace,
  local: Workspace,
  remote: Workspace,
  choices: MergeChoices = {},
) {
  parseWorkspace(base);
  parseWorkspace(local);
  parseWorkspace(remote);
  const conflicts: MergeConflict[] = [];
  function choose(path: string, b: unknown, l: unknown, r: unknown): unknown {
    if (same(l, r) || same(b, r)) return l;
    if (same(b, l)) return r;
    if (choices[path]) return choices[path] === "local" ? l : r;
    conflicts.push({ path, local: l, remote: r });
    return l;
  }
  function records(
    path: string,
    b: { id: string }[],
    l: { id: string }[],
    r: { id: string }[],
  ) {
    const map = (items: { id: string }[]) => {
      const result = new Map(items.map((v) => [v.id, v]));
      if (result.size !== items.length)
        throw new Error(`Duplicate IDs in ${path}. Sync stopped.`);
      return result;
    };
    const bm = map(b),
      lm = map(l),
      rm = map(r);
    return [...new Set([...lm.keys(), ...rm.keys(), ...bm.keys()])]
      .map((id) =>
        choose(
          `${path}/${encodeURIComponent(id)}`,
          bm.get(id),
          lm.get(id),
          rm.get(id),
        ),
      )
      .filter((v) => v !== undefined);
  }
  const value = { ...local } as unknown as Record<string, unknown>;
  for (const field of [
    "notes",
    "cards",
    "tasks",
    "exams",
    "attempts",
    "evidence",
  ] as const)
    value[field] = records(field, base[field], local[field], remote[field]);
  value.profile = Object.fromEntries(
    Object.keys(local.profile).map((k) => {
      const field = k as keyof Workspace["profile"];
      return [
        field,
        choose(
          `profile/${field}`,
          base.profile[field],
          local.profile[field],
          remote.profile[field],
        ),
      ];
    }),
  );
  const boards: Record<string, unknown> = {};
  for (const id of new Set([
    ...Object.keys(base.boards),
    ...Object.keys(local.boards),
    ...Object.keys(remote.boards),
  ])) {
    const cid = id as keyof Workspace["boards"];
    const b = base.boards[cid],
      l = local.boards[cid],
      r = remote.boards[cid];
    if (l && r)
      boards[id] = {
        beat: choose(`boards/${id}/beat`, b?.beat, l.beat, r.beat),
        strokes: records(
          `boards/${id}/strokes`,
          b?.strokes ?? [],
          l.strokes,
          r.strokes,
        ),
      };
    else {
      const board = choose(`boards/${id}`, b, l, r);
      if (board !== undefined) boards[id] = board;
    }
  }
  value.boards = boards;
  // A live scene has spatial references, interrupted speech and a checkpoint.
  // Keep concurrent versions reviewable; merging individual strokes would break those references.
  if (base.liveBoards || local.liveBoards || remote.liveBoards) {
    const liveBoards: Record<string, unknown> = {};
    for (const id of new Set([...Object.keys(base.liveBoards ?? {}), ...Object.keys(local.liveBoards ?? {}), ...Object.keys(remote.liveBoards ?? {})])) {
      const board = choose(`liveBoards/${encodeURIComponent(id)}`, base.liveBoards?.[id], local.liveBoards?.[id], remote.liveBoards?.[id]);
      if (board !== undefined) liveBoards[id] = board;
    }
    value.liveBoards = liveBoards;
  }
  value.completedLessons = [
    // Each reflection keeps its evidence references intact across devices.
    ...new Set([...local.completedLessons, ...remote.completedLessons]),
  ];
  if(base.liveReflections || local.liveReflections || remote.liveReflections) {
    const reflections:Record<string,unknown>={};
    for(const id of new Set([...Object.keys(base.liveReflections??{}),...Object.keys(local.liveReflections??{}),...Object.keys(remote.liveReflections??{})])){
      const reflection=choose(`liveReflections/${encodeURIComponent(id)}`,base.liveReflections?.[id],local.liveReflections?.[id],remote.liveReflections?.[id]);
      if(reflection!==undefined)reflections[id]=reflection;
    }
    value.liveReflections=reflections;
  }
  // Evidence is append-only. A retraction travels as its own event, never as a deletion.
  if (base.learnerJournal || local.learnerJournal || remote.learnerJournal)
    value.learnerJournal = appendObservations(
      appendObservations(
        base.learnerJournal ?? { version: 1, observations: [] },
        remote.learnerJournal?.observations ?? [],
      ),
      local.learnerJournal?.observations ?? [],
    );
  return { workspace: parseWorkspace(value), conflicts };
}
