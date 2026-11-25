import { expect, it } from "vitest";
import { createWorkspace } from "../learning";
import { activeObservations } from "../personalization/journal";
import type { Observation } from "../personalization/contracts";
import { mergeWorkspaces } from "./merge";

const baseEvent = {
  version: 1 as const, conceptId:"linear-equations", sessionId:"lesson-session",
  occurredAt:"2026-10-02T01:00:00.000Z", provenance:{actor:"student" as const,source:"whiteboard"},
};
const confusion: Observation = {...baseEvent,id:"confusion",kind:"annotation",intent:"confused",target:"balance-step",text:"Why both sides?",confirmedByStudent:true};
const preference: Observation = {...baseEvent,id:"pace",kind:"preference",setting:"pace",value:"gentle"};
const correction: Observation = {...baseEvent,id:"correction",kind:"retraction",occurredAt:"2026-10-02T02:00:00.000Z",targetId:"confusion",reason:"I circled the wrong step"};
const workspace=(observations:Observation[])=>({...createWorkspace(),learnerJournal:{version:1 as const,observations}});

it("preserves independent observations, exact provenance and a student correction across devices",()=>{
  const merged=mergeWorkspaces(workspace([confusion]),workspace([confusion,preference]),workspace([confusion,correction]));
  expect(merged.conflicts).toEqual([]);
  expect(merged.workspace.learnerJournal!.observations).toContainEqual(confusion);
  expect(merged.workspace.learnerJournal!.observations).toContainEqual(preference);
  expect(merged.workspace.learnerJournal!.observations).toContainEqual(correction);
  expect(activeObservations(merged.workspace.learnerJournal!,new Date("2026-10-03T00:00:00Z")).map(o=>o.id)).toEqual(["pace"]);
});
it("does not treat a missing event on another device as permission to erase learning history",()=>{
  const result=mergeWorkspaces(workspace([confusion]),workspace([]),workspace([confusion,preference]));
  expect(result.workspace.learnerJournal!.observations.map(o=>o.id)).toEqual(["confusion","pace"]);
});
it("rejects an altered event with an existing ID instead of revising the evidence",()=>{
  expect(()=>mergeWorkspaces(workspace([confusion]),workspace([{...confusion,text:"Altered evidence"}]),workspace([confusion]))).toThrow(/collision/);
});
